import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  NotebookPen,
  PanelLeft,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  LinkedFolderRecord,
  LocalFolderNode,
  LocalPdfFileEntry,
  NoteRecord,
  PdfDocumentRecord,
  ReadingProgressRecord,
} from '../../types/holyread';
import {
  collectFilesInSubtree,
  filterFolderTree,
  findFolderNodeByPath,
  getBreadcrumbTrail,
} from '../../services/folders/folderTreeUtils';
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/buttons/Buttons';
import { ConfirmModal } from '../../components/modals/Modal';

interface LocalFoldersExplorerProps {
  linkedFolders: LinkedFolderRecord[];
  documents: PdfDocumentRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  notes: NoteRecord[];
  scanningFolderId: string | null;
  onAddFolder: () => void;
  onRefreshFolder: (folder: LinkedFolderRecord) => void;
  onRefreshAllFolders: () => void;
  onRemoveFolder: (folderId: string) => void;
  onOpenLocalPdf: (folder: LinkedFolderRecord, entry: LocalPdfFileEntry) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function normalizePath(p?: string): string {
  return (p || '').trim().replace(/[\\/]+$/, '').toLowerCase();
}

interface TreeBranchProps {
  node: LocalFolderNode;
  depth: number;
  selectedPath: string;
  expandedPaths: Set<string>;
  onToggleExpand: (path: string) => void;
  onSelectFolder: (path: string) => void;
}

const FolderTreeBranch: React.FC<TreeBranchProps> = ({
  node,
  depth,
  selectedPath,
  expandedPaths,
  onToggleExpand,
  onSelectFolder,
}) => {
  const isSelected = node.path === selectedPath;
  const hasChildren = node.subfolders.length > 0;
  const isExpanded = expandedPaths.has(node.path);

  return (
    <div>
      <div
        className={`group flex items-center gap-1 rounded-xl border-2 px-2 py-1.5 text-xs transition-colors ${
          isSelected
            ? 'border-[var(--hr-border)] hr-accent-soft font-bold text-[var(--hr-text)] shadow-[2px_2px_0px_var(--hr-shadow-color)]'
            : 'border-transparent font-medium text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface-subtle)] hover:text-[var(--hr-text)]'
        }`}
        style={{ paddingLeft: `${Math.min(depth, 5) * 12 + 6}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isExpanded ? `Replier ${node.name}` : `Déplier ${node.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.path);
            }}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[var(--hr-surface)]"
          >
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : (
          <span className="inline-block h-5 w-5 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => {
            onSelectFolder(node.path);
            if (hasChildren && !isExpanded) {
              onToggleExpand(node.path);
            }
          }}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          {isSelected || isExpanded ? (
            <FolderOpen className="hr-accent-text h-3.5 w-3.5 shrink-0" />
          ) : (
            <Folder className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="truncate">{node.name}</span>
          <span className="hr-stamp ml-auto shrink-0 text-[10px] tabular-nums">
            {node.totalPdfCount}
          </span>
        </button>
      </div>

      {hasChildren && isExpanded && (
        <div className="mt-0.5 space-y-0.5">
          {node.subfolders.map((sub) => (
            <FolderTreeBranch
              key={sub.path}
              node={sub}
              depth={depth + 1}
              selectedPath={selectedPath}
              expandedPaths={expandedPaths}
              onToggleExpand={onToggleExpand}
              onSelectFolder={onSelectFolder}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const LocalFoldersExplorer: React.FC<LocalFoldersExplorerProps> = ({
  linkedFolders,
  documents,
  progressMap,
  notes,
  scanningFolderId,
  onAddFolder,
  onRefreshFolder,
  onRefreshAllFolders,
  onRemoveFolder,
  onOpenLocalPdf,
}) => {
  const [selectedRootId, setSelectedRootId] = useState<string | null>(
    linkedFolders[0]?.id ?? null
  );
  const [selectedFolderPath, setSelectedFolderPath] = useState<string>(
    linkedFolders[0]?.rootPath ?? ''
  );
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => {
    const set = new Set<string>();
    for (const folder of linkedFolders) {
      if (folder.cachedTree) set.add(folder.cachedTree.path);
    }
    return set;
  });
  const [treeOpen, setTreeOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'current' | 'all'>('current');
  const [folderToRemove, setFolderToRemove] = useState<LinkedFolderRecord | null>(null);

  // Sync active root & expanded state when linkedFolders list changes
  useEffect(() => {
    if (linkedFolders.length === 0) {
      setSelectedRootId(null);
      setSelectedFolderPath('');
      return;
    }

    const active = linkedFolders.find((f) => f.id === selectedRootId) || linkedFolders[0];
    if (active.id !== selectedRootId) {
      setSelectedRootId(active.id);
      setSelectedFolderPath(active.cachedTree?.path || active.rootPath);
    } else if (active.cachedTree) {
      const exists = findFolderNodeByPath(active.cachedTree, selectedFolderPath);
      if (!exists) {
        setSelectedFolderPath(active.cachedTree.path);
      }
    }

    setExpandedPaths((prev) => {
      const next = new Set(prev);
      for (const f of linkedFolders) {
        if (f.cachedTree) next.add(f.cachedTree.path);
      }
      return next;
    });
  }, [linkedFolders, selectedRootId, selectedFolderPath]);

  const activeRoot = useMemo(
    () => linkedFolders.find((f) => f.id === selectedRootId) || linkedFolders[0] || null,
    [linkedFolders, selectedRootId]
  );

  // Quick lookup maps for reading progress & note count per document
  const notesCountByDocId = useMemo(() => {
    const map = new Map<string, number>();
    for (const note of notes) {
      if (note.documentId) {
        map.set(note.documentId, (map.get(note.documentId) || 0) + 1);
      }
    }
    return map;
  }, [notes]);

  const docBySourcePath = useMemo(() => {
    const map = new Map<string, PdfDocumentRecord>();
    for (const doc of documents) {
      if (doc.sourcePath) {
        map.set(normalizePath(doc.sourcePath), doc);
      }
    }
    return map;
  }, [documents]);

  const findMatchedDocument = (entry: LocalPdfFileEntry): PdfDocumentRecord | undefined => {
    const byPath = docBySourcePath.get(normalizePath(entry.path));
    if (byPath) return byPath;
    return documents.find(
      (d) => d.fileName === entry.name && d.fileSize === entry.sizeBytes
    );
  };

  const totalPdfsAcrossAllFolders = useMemo(
    () =>
      linkedFolders.reduce(
        (sum, folder) => sum + (folder.cachedTree?.totalPdfCount ?? 0),
        0
      ),
    [linkedFolders]
  );

  const activeTree = activeRoot?.cachedTree ?? null;
  const currentNode = useMemo(() => {
    if (!activeTree) return null;
    return findFolderNodeByPath(activeTree, selectedFolderPath) || activeTree;
  }, [activeTree, selectedFolderPath]);

  const breadcrumbs = useMemo(() => {
    if (!activeTree || !currentNode) return [];
    return getBreadcrumbTrail(activeTree, currentNode.path);
  }, [activeTree, currentNode]);

  const displayedResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    if (searchScope === 'all' && q) {
      const items: Array<{ folder: LinkedFolderRecord; entry: LocalPdfFileEntry }> = [];
      for (const folder of linkedFolders) {
        if (!folder.cachedTree) continue;
        const filteredTree = filterFolderTree(folder.cachedTree, q);
        if (!filteredTree) continue;
        for (const entry of collectFilesInSubtree(filteredTree)) {
          items.push({ folder, entry });
        }
      }
      return {
        subfolders: [] as LocalFolderNode[],
        files: items,
        isCrossFolderSearch: true,
      };
    }

    if (!activeRoot || !currentNode) {
      return {
        subfolders: [] as LocalFolderNode[],
        files: [] as Array<{ folder: LinkedFolderRecord; entry: LocalPdfFileEntry }>,
        isCrossFolderSearch: false,
      };
    }

    if (!q) {
      return {
        subfolders: currentNode.subfolders,
        files: currentNode.files.map((entry) => ({ folder: activeRoot, entry })),
        isCrossFolderSearch: false,
      };
    }

    const filteredSub = filterFolderTree(currentNode, q);
    if (!filteredSub) {
      return {
        subfolders: [] as LocalFolderNode[],
        files: [] as Array<{ folder: LinkedFolderRecord; entry: LocalPdfFileEntry }>,
        isCrossFolderSearch: false,
      };
    }

    return {
      subfolders: filteredSub.subfolders,
      files: collectFilesInSubtree(filteredSub).map((entry) => ({
        folder: activeRoot,
        entry,
      })),
      isCrossFolderSearch: false,
    };
  }, [activeRoot, currentNode, linkedFolders, searchQuery, searchScope]);

  const toggleExpand = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  return (
    <section className="hr-card-lg overflow-hidden">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b-2 border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="hr-accent-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--hr-border)] shadow-[2px_2px_0px_var(--hr-shadow-color)]">
            <HardDrive className="hr-accent-text h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--hr-text)]">
                Mes dossiers du PC
              </h2>
              {linkedFolders.length > 0 && (
                <span className="hr-stamp text-[11px] tabular-nums">
                  {linkedFolders.length} dossier{linkedFolders.length > 1 ? 's' : ''} ·{' '}
                  {totalPdfsAcrossAllFolders} PDF
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--hr-text-muted)]">
              Parcourez vos dossiers et sous-dossiers locaux directement sans dupliquer les fichiers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {linkedFolders.length > 0 && (
            <SecondaryButton
              onClick={onRefreshAllFolders}
              loading={scanningFolderId !== null}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              className="py-1.5 px-3 text-xs"
            >
              Actualiser
            </SecondaryButton>
          )}
          <PrimaryButton
            onClick={onAddFolder}
            icon={<FolderPlus className="h-3.5 w-3.5" />}
            className="py-1.5 px-3.5 text-xs"
          >
            + Ajouter un dossier
          </PrimaryButton>
        </div>
      </div>

      {linkedFolders.length === 0 ? (
        <div className="p-8 text-center">
          <FolderOpen className="mx-auto h-9 w-9 text-[var(--hr-text-muted)]" />
          <p className="font-display mt-3 text-sm font-bold text-[var(--hr-text)]">
            Aucun dossier PC connecté pour l’instant
          </p>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[var(--hr-text-muted)]">
            Reliez un dossier (ex. <span className="font-mono">Bureau\Cours</span>) pour conserver exactement vos dossiers et sous-dossiers dans HolyRead. Vos notes, signets et pages lues restent enregistrés automatiquement.
          </p>
          <div className="mt-4 flex justify-center">
            <SecondaryButton
              onClick={onAddFolder}
              icon={<FolderPlus className="h-4 w-4" />}
              className="text-xs"
            >
              Connecter un dossier du PC
            </SecondaryButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-col">
          {/* Toolbar: Tree toggle + Search + Active Root Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--hr-border-soft)] bg-[var(--hr-surface)] px-4 py-2.5">
            <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[240px]">
              <IconButton
                label={treeOpen ? 'Masquer l’arborescence' : 'Afficher l’arborescence'}
                active={treeOpen}
                onClick={() => setTreeOpen((o) => !o)}
                className="h-8 w-8"
              >
                <PanelLeft className="h-4 w-4" />
              </IconButton>

              <div className="relative flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--hr-text-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrer les PDF de l’arborescence…"
                  className="hr-drawn-input w-full py-1.5 pl-8 pr-2.5 text-xs"
                />
              </div>

              <div className="hr-drawn-box flex items-center rounded-xl p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSearchScope('current')}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    searchScope === 'current'
                      ? 'hr-accent-soft text-[var(--hr-text)]'
                      : 'text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]'
                  }`}
                >
                  Dossier courant
                </button>
                <button
                  type="button"
                  onClick={() => setSearchScope('all')}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    searchScope === 'all'
                      ? 'hr-accent-soft text-[var(--hr-text)]'
                      : 'text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]'
                  }`}
                >
                  Tous les dossiers
                </button>
              </div>
            </div>

            {activeRoot && (
              <div className="flex items-center gap-2">
                <SecondaryButton
                  onClick={() => onRefreshFolder(activeRoot)}
                  loading={scanningFolderId === activeRoot.id}
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                  className="py-1 px-2.5 text-xs"
                  title="Rescanner ce dossier sur le disque"
                >
                  Rescanner
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => setFolderToRemove(activeRoot)}
                  icon={<Trash2 className="h-3.5 w-3.5 text-red-600" />}
                  className="py-1 px-2.5 text-xs hover:border-red-500"
                >
                  Retirer ce dossier de HolyRead
                </SecondaryButton>
              </div>
            )}
          </div>

          {/* Two-Pane Explorer Body */}
          <div className="flex min-h-[320px] flex-col lg:flex-row">
            {/* Left Pane: Hierarchical Tree */}
            {treeOpen && (
              <aside className="max-h-72 overflow-y-auto border-b-2 border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/50 p-3 lg:max-h-[460px] lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r-2">
                <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  Arborescence
                </p>
                <div className="space-y-2">
                  {linkedFolders.map((folder) => {
                    const tree = folder.cachedTree;
                    if (!tree) {
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => {
                            setSelectedRootId(folder.id);
                            setSelectedFolderPath(folder.rootPath);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left text-xs font-bold ${
                            activeRoot?.id === folder.id
                              ? 'border-[var(--hr-border)] hr-accent-soft'
                              : 'border-transparent hover:bg-[var(--hr-surface)]'
                          }`}
                        >
                          <Folder className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{folder.name}</span>
                        </button>
                      );
                    }

                    return (
                      <div key={folder.id} className="space-y-0.5">
                        <FolderTreeBranch
                          node={tree}
                          depth={0}
                          selectedPath={
                            activeRoot?.id === folder.id ? selectedFolderPath : '__none__'
                          }
                          expandedPaths={expandedPaths}
                          onToggleExpand={toggleExpand}
                          onSelectFolder={(path) => {
                            setSelectedRootId(folder.id);
                            setSelectedFolderPath(path);
                            if (searchScope === 'all') setSearchScope('current');
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </aside>
            )}

            {/* Right Pane: Breadcrumb + Subfolders + PDF Grid */}
            <div className="min-w-0 flex-1 space-y-4 p-4">
              {/* Clickable Breadcrumb */}
              {!displayedResults.isCrossFolderSearch && breadcrumbs.length > 0 && (
                <nav
                  aria-label="Fil d'Ariane des dossiers"
                  className="flex flex-wrap items-center gap-1 rounded-xl border-2 border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/70 px-3 py-1.5 text-xs"
                >
                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <React.Fragment key={crumb.path}>
                        {idx > 0 && (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--hr-text-muted)]" />
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedFolderPath(crumb.path)}
                          className={`rounded-md px-1.5 py-0.5 transition-colors ${
                            isLast
                              ? 'font-bold text-[var(--hr-text)]'
                              : 'font-medium text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)] hover:text-[var(--hr-text)]'
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </React.Fragment>
                    );
                  })}
                  {activeRoot && (
                    <span className="ml-auto hidden font-mono text-[10px] text-[var(--hr-text-muted)] sm:inline truncate max-w-[260px]">
                      {activeRoot.rootPath}
                    </span>
                  )}
                </nav>
              )}

              {/* Subfolder Cards */}
              {displayedResults.subfolders.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                    Sous-dossiers ({displayedResults.subfolders.length})
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {displayedResults.subfolders.map((sub) => (
                      <button
                        key={sub.path}
                        type="button"
                        onClick={() => {
                          setSelectedFolderPath(sub.path);
                          setExpandedPaths((prev) => {
                            const next = new Set(prev);
                            if (currentNode) next.add(currentNode.path);
                            next.add(sub.path);
                            return next;
                          });
                        }}
                        className="hr-drawn-box flex items-center justify-between gap-2 rounded-xl bg-[var(--hr-surface-subtle)]/60 px-3 py-2.5 text-left transition-colors hover:bg-[var(--hr-accent-soft)]/50"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Folder className="hr-accent-text h-4 w-4 shrink-0" />
                          <span className="truncate text-xs font-bold text-[var(--hr-text)]">
                            {sub.name}
                          </span>
                        </div>
                        <span className="hr-stamp shrink-0 text-[10px] tabular-nums">
                          {sub.totalPdfCount} PDF
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PDF Files in Current View */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  Documents PDF ({displayedResults.files.length})
                </p>

                {displayedResults.files.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-[var(--hr-border-soft)] p-6 text-center text-xs text-[var(--hr-text-muted)]">
                    {searchQuery.trim()
                      ? 'Aucun PDF ne correspond à cette recherche dans ce dossier.'
                      : displayedResults.subfolders.length > 0
                        ? 'Ce dossier contient des sous-dossiers ci-dessus — sélectionnez-en un pour voir ses PDF.'
                        : 'Aucun fichier PDF trouvé dans ce dossier.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {displayedResults.files.map(({ folder, entry }) => {
                      const matchedDoc = findMatchedDocument(entry);
                      const prog = matchedDoc ? progressMap[matchedDoc.id] : undefined;
                      const currentPage = prog?.page || 1;
                      const pct =
                        matchedDoc && prog
                          ? Math.min(
                              100,
                              Math.round((currentPage / Math.max(1, matchedDoc.pageCount)) * 100)
                            )
                          : 0;
                      const noteCount = matchedDoc
                        ? notesCountByDocId.get(matchedDoc.id) || 0
                        : 0;
                      const modifiedStr = entry.lastModifiedMs
                        ? new Date(entry.lastModifiedMs).toLocaleDateString('fr-FR')
                        : 'Disque local';

                      return (
                        <button
                          key={`${folder.id}:${entry.path}`}
                          type="button"
                          onClick={() => onOpenLocalPdf(folder, entry)}
                          className="hr-card hr-card-interactive group flex flex-col justify-between p-3.5 text-left"
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="hr-accent-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--hr-border)]">
                              <FileText className="hr-accent-text h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-display line-clamp-2 text-xs font-bold leading-snug text-[var(--hr-text)] group-hover:underline">
                                {matchedDoc?.title || entry.name.replace(/\.pdf$/i, '')}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[var(--hr-text-muted)] tabular-nums">
                                {formatBytes(entry.sizeBytes)} · {modifiedStr}
                              </p>
                              {displayedResults.isCrossFolderSearch && (
                                <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--hr-text-muted)]">
                                  {folder.name}/{entry.relativePath}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 space-y-1.5">
                            {matchedDoc ? (
                              <>
                                <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--hr-text-muted)] tabular-nums">
                                  <span>
                                    Page {currentPage}/{matchedDoc.pageCount} ({pct} %)
                                  </span>
                                  {noteCount > 0 && (
                                    <span className="inline-flex items-center gap-1 font-bold text-[var(--hr-text)]">
                                      <NotebookPen className="h-3 w-3" />
                                      {noteCount} note{noteCount > 1 ? 's' : ''}
                                    </span>
                                  )}
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]">
                                  <div
                                    className="hr-accent-bg h-full transition-all duration-200"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </>
                            ) : (
                              <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--hr-text-muted)]">
                                <span>Lecture directe depuis le disque</span>
                                <span className="hr-stamp text-[10px]">Ouvrir</span>
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(folderToRemove)}
        onClose={() => setFolderToRemove(null)}
        onConfirm={() => {
          if (folderToRemove) onRemoveFolder(folderToRemove.id);
        }}
        title="Retirer ce dossier de HolyRead ?"
        message={`Le lien vers « ${folderToRemove?.name} » sera supprimé de HolyRead. Vos fichiers et sous-dossiers réels sur le disque restent totalement intacts.`}
        confirmLabel="Retirer de HolyRead"
        danger
      />
    </section>
  );
};
