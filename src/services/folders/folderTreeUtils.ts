import type { LocalFolderNode, LocalPdfFileEntry } from '../../types/holyread';

interface MutableFolderNode {
  name: string;
  path: string;
  relativePath: string;
  files: LocalPdfFileEntry[];
  subfoldersMap: Map<string, MutableFolderNode>;
}

function finalizeNode(node: MutableFolderNode, includeEmptyFolders: boolean): LocalFolderNode {
  const files = [...node.files].sort((a, b) =>
    a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
  );

  const subfolders = Array.from(node.subfoldersMap.values())
    .map((child) => finalizeNode(child, includeEmptyFolders))
    .filter((child) => includeEmptyFolders || child.totalPdfCount > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));

  const totalPdfCount =
    files.length + subfolders.reduce((acc, sub) => acc + sub.totalPdfCount, 0);

  return {
    name: node.name,
    path: node.path,
    relativePath: node.relativePath,
    files,
    subfolders,
    totalPdfCount,
  };
}

/**
 * Builds a deterministic LocalFolderNode tree from browser `<input webkitdirectory>` FileList/File[].
 * Also returns a `fileMap` keyed by virtual path (`web://<rootId>/<relativePath>`) so PDFs can be opened directly.
 */
export function buildFolderTreeFromWebFiles(
  rootId: string,
  filesInput: FileList | File[],
  options?: { fallbackRootName?: string; includeEmptyFolders?: boolean }
): {
  rootName: string;
  rootPath: string;
  tree: LocalFolderNode;
  fileMap: Map<string, File>;
} {
  const allFiles = Array.from(filesInput);
  const firstRel = allFiles.find((f) => f.webkitRelativePath)?.webkitRelativePath || '';
  const detectedRoot = firstRel.includes('/') ? firstRel.split('/')[0] : '';
  const rootName = (detectedRoot || options?.fallbackRootName || 'Dossier local').trim();
  const rootPath = `web://${rootId}`;
  const includeEmptyFolders = Boolean(options?.includeEmptyFolders);

  const rootMutable: MutableFolderNode = {
    name: rootName,
    path: rootPath,
    relativePath: '',
    files: [],
    subfoldersMap: new Map(),
  };

  const fileMap = new Map<string, File>();

  for (const file of allFiles) {
    if (!file.name.toLowerCase().endsWith('.pdf')) continue;
    if (file.name.startsWith('.')) continue;

    const rawRel = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
    const segments = rawRel.split('/').filter(Boolean);
    // Strip root folder segment if webkitRelativePath begins with rootName
    const innerSegments =
      segments.length > 1 && segments[0] === rootName ? segments.slice(1) : segments;

    if (innerSegments.some((seg) => seg.startsWith('.'))) continue;

    const fileName = innerSegments[innerSegments.length - 1] || file.name;
    const dirSegments = innerSegments.slice(0, -1);

    let cursor = rootMutable;
    let currentRel = '';
    for (const seg of dirSegments) {
      currentRel = currentRel ? `${currentRel}/${seg}` : seg;
      let child = cursor.subfoldersMap.get(seg);
      if (!child) {
        child = {
          name: seg,
          path: `${rootPath}/${currentRel}`,
          relativePath: currentRel,
          files: [],
          subfoldersMap: new Map(),
        };
        cursor.subfoldersMap.set(seg, child);
      }
      cursor = child;
    }

    const fileRelPath = innerSegments.join('/');
    const fileFullPath = `${rootPath}/${fileRelPath}`;
    fileMap.set(fileFullPath, file);

    cursor.files.push({
      name: fileName,
      path: fileFullPath,
      relativePath: fileRelPath,
      sizeBytes: file.size,
      lastModifiedMs: file.lastModified || 0,
    });
  }

  return {
    rootName,
    rootPath,
    tree: finalizeNode(rootMutable, includeEmptyFolders),
    fileMap,
  };
}

export function findFolderNodeByPath(
  root: LocalFolderNode,
  targetPath: string
): LocalFolderNode | null {
  if (root.path === targetPath) return root;
  for (const sub of root.subfolders) {
    const match = findFolderNodeByPath(sub, targetPath);
    if (match) return match;
  }
  return null;
}

export function getBreadcrumbTrail(
  root: LocalFolderNode,
  targetPath: string
): Array<{ name: string; path: string }> {
  if (root.path === targetPath) {
    return [{ name: root.name, path: root.path }];
  }
  for (const sub of root.subfolders) {
    const subTrail = getBreadcrumbTrail(sub, targetPath);
    if (subTrail.length > 0) {
      return [{ name: root.name, path: root.path }, ...subTrail];
    }
  }
  return [];
}

export function collectFilesInSubtree(node: LocalFolderNode): LocalPdfFileEntry[] {
  const collected: LocalPdfFileEntry[] = [...node.files];
  for (const sub of node.subfolders) {
    collected.push(...collectFilesInSubtree(sub));
  }
  return collected;
}

export function filterFolderTree(
  node: LocalFolderNode,
  rawQuery: string
): LocalFolderNode | null {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return node;

  const folderMatches = node.name.toLowerCase().includes(query);
  const matchingFiles = folderMatches
    ? node.files
    : node.files.filter(
        (f) =>
          f.name.toLowerCase().includes(query) ||
          f.relativePath.toLowerCase().includes(query)
      );

  const matchingSubfolders = node.subfolders
    .map((sub) => (folderMatches ? sub : filterFolderTree(sub, query)))
    .filter((sub): sub is LocalFolderNode => sub !== null);

  if (!folderMatches && matchingFiles.length === 0 && matchingSubfolders.length === 0) {
    return null;
  }

  const totalPdfCount =
    matchingFiles.length +
    matchingSubfolders.reduce((acc, sub) => acc + sub.totalPdfCount, 0);

  return {
    ...node,
    files: matchingFiles,
    subfolders: matchingSubfolders,
    totalPdfCount,
  };
}
