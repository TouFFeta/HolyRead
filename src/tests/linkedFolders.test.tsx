import Dexie from 'dexie';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HolyReadLogo } from '../components/brand/HolyReadLogo';
import { db, HolyReadDatabase } from '../database/db';
import { LocalFoldersExplorer } from '../features/library/LocalFoldersExplorer';
import {
  buildFolderTreeFromWebFiles,
  collectFilesInSubtree,
  filterFolderTree,
  findFolderNodeByPath,
  getBreadcrumbTrail,
} from '../services/folders/folderTreeUtils';
import { buildValidStudyPdf } from '../services/pdf/samplePdfGenerator';
import { readingProgressService } from '../services/reading-progress/readingProgressService';
import { libraryService } from '../services/storage/libraryService';
import { linkedFoldersService } from '../services/storage/linkedFoldersService';
import { notesService } from '../services/storage/notesService';
import { NoteCategory } from '../types/holyread';

function makeWebFile(name: string, relativePath: string, size = 2048): File {
  const file = new File([new Uint8Array(size)], name, {
    type: name.endsWith('.pdf') ? 'application/pdf' : 'text/plain',
    lastModified: 1_700_000_000_000,
  });
  Object.defineProperty(file, 'webkitRelativePath', {
    value: relativePath,
    configurable: true,
  });
  return file;
}

describe('Arborescence des dossiers locaux (folderTreeUtils)', () => {
  it('construit exactement la hiérarchie dossiers/sous-dossiers, filtre les fichiers cachés/non-PDF et trie alphabétiquement', () => {
    const files = [
      makeWebFile('z_intro.pdf', 'Cours/z_intro.pdf'),
      makeWebFile('a_syllabus.pdf', 'Cours/a_syllabus.pdf'),
      makeWebFile('notes.txt', 'Cours/notes.txt'),
      makeWebFile('.hidden.pdf', 'Cours/.hidden.pdf'),
      makeWebFile('chapitre1.pdf', 'Cours/Maths/Algèbre/chapitre1.pdf'),
      makeWebFile('td1.pdf', 'Cours/Maths/Algèbre/td1.pdf'),
      makeWebFile('optique.pdf', 'Cours/Physique/optique.pdf'),
      makeWebFile('cache.pdf', 'Cours/.git/cache.pdf'),
      makeWebFile('brouillon.docx', 'Cours/Vide/brouillon.docx'),
    ];

    const { rootName, rootPath, tree, fileMap } = buildFolderTreeFromWebFiles('root1', files);

    expect(rootName).toBe('Cours');
    expect(rootPath).toBe('web://root1');
    expect(tree.totalPdfCount).toBe(5);
    expect(tree.files.map((f) => f.name)).toEqual(['a_syllabus.pdf', 'z_intro.pdf']);

    // Dossier "Vide" et ".git" exclus automatiquement
    expect(tree.subfolders.map((s) => s.name)).toEqual(['Maths', 'Physique']);

    const mathsNode = tree.subfolders[0];
    expect(mathsNode.totalPdfCount).toBe(2);
    expect(mathsNode.subfolders.map((s) => s.name)).toEqual(['Algèbre']);

    const algebreNode = mathsNode.subfolders[0];
    expect(algebreNode.files.map((f) => f.name)).toEqual(['chapitre1.pdf', 'td1.pdf']);
    expect(fileMap.has('web://root1/Maths/Algèbre/chapitre1.pdf')).toBe(true);

    // Breadcrumb et recherche de nœud
    const found = findFolderNodeByPath(tree, algebreNode.path);
    expect(found?.name).toBe('Algèbre');

    const crumbs = getBreadcrumbTrail(tree, algebreNode.path);
    expect(crumbs.map((c) => c.name)).toEqual(['Cours', 'Maths', 'Algèbre']);

    expect(collectFilesInSubtree(tree)).toHaveLength(5);

    const filtered = filterFolderTree(tree, 'chapitre');
    expect(filtered?.totalPdfCount).toBe(1);
    expect(filtered?.subfolders.map((s) => s.name)).toEqual(['Maths']);
  });
});

describe('Stockage Dexie v4, migration v2 -> v4 et ouverture disque sans duplication', () => {
  it('migre proprement une base HolyRead v2 vers v4 sans perdre les documents, notes ni progression', async () => {
    const migrationDbName = `HolyRead_MigTest_${Date.now()}`;
    const legacyDb = new Dexie(migrationDbName);
    legacyDb.version(1).stores({
      documents: 'id, title, fileName, subject, addedAt, lastOpenedAt, isFavorite',
      pdfBlobs: 'id, storedAt',
      readingProgress: 'documentId, updatedAt',
      notes: 'id, category, documentId, pageNumber, pinnedToRemember, createdAt, updatedAt',
      bookmarks: 'id, documentId, pageNumber, createdAt',
      flashcards: 'id, category, documentId, createdAt, updatedAt',
      readingHistory: 'id, documentId, openedAt',
      settings: 'id',
    });
    legacyDb.version(2).stores({
      documents: 'id, title, fileName, subject, addedAt, lastOpenedAt, isFavorite, *collectionIds, *tags',
      pdfBlobs: 'id, storedAt',
      readingProgress: 'documentId, updatedAt',
      notes: 'id, category, documentId, pageNumber, pinnedToRemember, isFavorite, createdAt, updatedAt, *collectionIds, *tags',
      bookmarks: 'id, documentId, pageNumber, createdAt',
      flashcards: 'id, category, documentId, nextReviewAt, needsReview, createdAt, updatedAt, *tags',
      readingHistory: 'id, documentId, openedAt',
      settings: 'id',
      collections: 'id, name, createdAt',
      tags: 'id, name, createdAt',
      annotations: 'id, documentId, pageNumber, type, createdAt',
      activityEvents: 'id, type, documentId, createdAt',
      studySessions: 'id, documentId, startedAt, endedAt',
    });

    await legacyDb.open();
    await legacyDb.table('documents').put({
      id: 'legacy_doc_1',
      title: 'Ancien Cours',
      fileName: 'ancien.pdf',
      fileSize: 1024,
      pageCount: 12,
      subject: 'Droit',
      collectionIds: [],
      tags: [],
      addedAt: 1000,
      lastOpenedAt: 2000,
      isFavorite: true,
      hasLocalCopy: false,
    });
    await legacyDb.table('readingProgress').put({
      documentId: 'legacy_doc_1',
      page: 7,
      scrollRatio: 0.4,
      zoom: 1.25,
      zoomMode: 'fit-width',
      rotation: 0,
      displayMode: 'continuous',
      updatedAt: 2500,
    });
    await legacyDb.table('notes').put({
      id: 'legacy_note_1',
      title: 'Note v2',
      content: 'Contenu conservé',
      category: NoteCategory.Definition,
      documentId: 'legacy_doc_1',
      documentName: 'Ancien Cours',
      pageNumber: 7,
      pinnedToRemember: true,
      isFavorite: false,
      tags: [],
      collectionIds: [],
      createdAt: 2600,
      updatedAt: 2600,
    });
    legacyDb.close();

    const upgradedDb = new HolyReadDatabase(migrationDbName);
    await upgradedDb.open();

    const migratedDoc = await upgradedDb.documents.get('legacy_doc_1');
    const migratedProg = await upgradedDb.readingProgress.get('legacy_doc_1');
    const migratedNote = await upgradedDb.notes.get('legacy_note_1');

    expect(migratedDoc?.title).toBe('Ancien Cours');
    expect(migratedDoc?.isFavorite).toBe(true);
    expect(migratedProg?.page).toBe(7);
    expect(migratedNote?.content).toBe('Contenu conservé');

    await upgradedDb.linkedFolders.put({
      id: 'folder_mig',
      name: 'Bureau/Cours',
      rootPath: 'C:\\Users\\Test\\Desktop\\Cours',
      addedAt: 3000,
      lastScannedAt: 3000,
      autoSync: true,
    });
    expect(await upgradedDb.linkedFolders.count()).toBe(1);

    upgradedDb.close();
    await Dexie.delete(migrationDbName);
  });

  it('enregistre un dossier lié, ouvre un PDF disque sans dupliquer le blob et préserve la progression/notes', async () => {
    const buf = await buildValidStudyPdf({ title: 'Algèbre Linéaire', pages: 4 });
    const entry = {
      name: 'algebre.pdf',
      path: 'C:\\Cours\\Maths\\algebre.pdf',
      relativePath: 'Maths/algebre.pdf',
      sizeBytes: buf.byteLength,
      lastModifiedMs: 1_700_000_000_000,
    };

    const folder = await linkedFoldersService.addOrUpdateFolder({
      name: 'Cours',
      rootPath: 'C:\\Cours',
      tree: {
        name: 'Cours',
        path: 'C:\\Cours',
        relativePath: '',
        files: [],
        subfolders: [
          {
            name: 'Maths',
            path: 'C:\\Cours\\Maths',
            relativePath: 'Maths',
            files: [entry],
            subfolders: [],
            totalPdfCount: 1,
          },
        ],
        totalPdfCount: 1,
      },
    });

    const opened = await libraryService.openOrRegisterDiskPdf(entry, buf, {
      linkedFolderId: folder.id,
      generateThumbnail: false,
    });

    expect(opened.document.hasLocalCopy).toBe(false);
    expect(opened.document.sourcePath).toBe(entry.path);
    expect(opened.document.linkedFolderId).toBe(folder.id);
    expect(await db.pdfBlobs.count()).toBe(0);

    await readingProgressService.saveProgress({
      documentId: opened.document.id,
      page: 3,
      scrollRatio: 0,
      zoom: 1.5,
      zoomMode: 'custom',
      rotation: 0,
      displayMode: 'continuous',
      updatedAt: Date.now(),
    });
    await notesService.createNote({
      title: 'Matrice orthogonale',
      content: 'Q^T Q = I',
      category: NoteCategory.Definition,
      documentId: opened.document.id,
      documentName: opened.document.title,
      pageNumber: 3,
    });

    // Réouverture depuis le même ou un autre chemin avec contenu identique -> conserve l'ID et la progression
    const reopened = await libraryService.openOrRegisterDiskPdf(
      { ...entry, path: 'C:\\Cours\\Maths\\algebre_renomme.pdf', name: 'algebre_renomme.pdf' },
      buf,
      { linkedFolderId: folder.id, generateThumbnail: false }
    );
    expect(reopened.alreadyExists).toBe(true);
    expect(reopened.document.id).toBe(opened.document.id);
    expect((await readingProgressService.getProgress(opened.document.id))?.page).toBe(3);

    await linkedFoldersService.removeFolder(folder.id);
    expect(await linkedFoldersService.listFolders()).toHaveLength(0);
  });
});

describe('Logo vectoriel HolyRead & Explorateur de dossiers PC', () => {
  it('rend le logo HolyReadLogo avec dimensions explicites et variables de thème CSS', () => {
    const { container } = render(<HolyReadLogo size={40} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('viewBox', '0 0 28 24');
    expect(svg).toHaveAttribute('width', '40');
    expect(svg).toHaveAttribute('height', '34');
    expect(container.innerHTML).toContain('var(--hr-text)');
  });

  it('permet de naviguer dans l’arborescence, filtrer les PDF et confirmer la dissociation sans suppression disque', () => {
    const entry = {
      name: 'analyse.pdf',
      path: 'C:\\Cours\\Maths\\analyse.pdf',
      relativePath: 'Maths/analyse.pdf',
      sizeBytes: 51200,
      lastModifiedMs: 1_700_000_000_000,
    };

    const folder = {
      id: 'fld_1',
      name: 'Cours',
      rootPath: 'C:\\Cours',
      addedAt: 1000,
      lastScannedAt: 2000,
      autoSync: true,
      cachedTree: {
        name: 'Cours',
        path: 'C:\\Cours',
        relativePath: '',
        files: [],
        subfolders: [
          {
            name: 'Maths',
            path: 'C:\\Cours\\Maths',
            relativePath: 'Maths',
            files: [entry],
            subfolders: [],
            totalPdfCount: 1,
          },
        ],
        totalPdfCount: 1,
      },
    };

    const onOpenLocalPdf = vi.fn();
    const onRemoveFolder = vi.fn();

    render(
      <LocalFoldersExplorer
        linkedFolders={[folder]}
        documents={[]}
        progressMap={{}}
        notes={[]}
        scanningFolderId={null}
        onAddFolder={vi.fn()}
        onRefreshFolder={vi.fn()}
        onRefreshAllFolders={vi.fn()}
        onRemoveFolder={onRemoveFolder}
        onOpenLocalPdf={onOpenLocalPdf}
      />
    );

    expect(screen.getByText('Mes dossiers du PC')).toBeInTheDocument();
    expect(screen.getAllByText('Maths').length).toBeGreaterThanOrEqual(1);

    // Clic sur le sous-dossier Maths dans la grille
    fireEvent.click(screen.getByRole('button', { name: /Maths 1 PDF/i }));
    const pdfBtn = screen.getByRole('button', { name: /analyse/i });
    fireEvent.click(pdfBtn);
    expect(onOpenLocalPdf).toHaveBeenCalledWith(folder, entry);

    // Dissocier avec confirmation
    fireEvent.click(screen.getByRole('button', { name: /Retirer ce dossier de HolyRead/i }));
    expect(screen.getByText(/restent totalement intacts/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retirer de HolyRead' }));
    expect(onRemoveFolder).toHaveBeenCalledWith('fld_1');
  });
});
