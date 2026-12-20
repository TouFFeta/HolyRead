import {
  db,
  DEFAULT_MODULES_VISIBILITY,
  DEFAULT_SETTINGS,
  DEFAULT_TOOLBAR_VISIBILITY,
  withStorageGuard,
} from '../../database/db';
import { DEFAULT_SHORTCUTS } from '../shortcuts/shortcutManager';
import {
  NOTE_CATEGORIES,
  NoteCategory,
  type AppSettings,
  type BackupPayload,
  type BookmarkRecord,
  type CollectionRecord,
  type FlashcardRecord,
  type ImportReport,
  type NoteRecord,
  type PdfAnnotationRecord,
  type PdfDocumentRecord,
  type ReadingProgressRecord,
  type TagRecord,
} from '../../types/holyread';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const VALID_CATEGORIES = new Set<string>(Object.values(NoteCategory));

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!isRecord(raw)) {
    throw new Error('Le fichier JSON doit contenir un objet de sauvegarde valide.');
  }
  if (raw.app !== 'HolyRead') {
    throw new Error("Ce fichier n'est pas une sauvegarde HolyRead reconnue (champ 'app' manquant).");
  }
  if (!Array.isArray(raw.notes)) {
    throw new Error("Structure invalide : le tableau 'notes' est manquant.");
  }

  const sanitizedNotes: NoteRecord[] = [];
  for (const item of raw.notes) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string') {
      throw new Error('Structure de note invalide dans la sauvegarde.');
    }
    const cat =
      typeof item.category === 'string' && VALID_CATEGORIES.has(item.category)
        ? (item.category as NoteCategory)
        : NoteCategory.Other;
    sanitizedNotes.push({
      id: item.id,
      title: item.title,
      content: typeof item.content === 'string' ? item.content : '',
      category: cat,
      documentId: typeof item.documentId === 'string' ? item.documentId : null,
      documentName: typeof item.documentName === 'string' ? item.documentName : null,
      pageNumber: typeof item.pageNumber === 'number' ? item.pageNumber : null,
      pinnedToRemember: Boolean(item.pinnedToRemember),
      isFavorite: Boolean(item.isFavorite),
      tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === 'string') : [],
      collectionIds: Array.isArray(item.collectionIds)
        ? item.collectionIds.filter((c): c is string => typeof c === 'string')
        : [],
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    });
  }

  const sanitizedBookmarks: BookmarkRecord[] = Array.isArray(raw.bookmarks)
    ? raw.bookmarks
        .filter(
          (b): b is Record<string, unknown> =>
            isRecord(b) && typeof b.id === 'string' && typeof b.documentId === 'string' && typeof b.pageNumber === 'number'
        )
        .map((b) => ({
          id: b.id as string,
          documentId: b.documentId as string,
          pageNumber: b.pageNumber as number,
          title: typeof b.title === 'string' ? b.title : `Page ${b.pageNumber}`,
          createdAt: typeof b.createdAt === 'number' ? b.createdAt : Date.now(),
        }))
    : [];

  const sanitizedFlashcards: FlashcardRecord[] = Array.isArray(raw.flashcards)
    ? raw.flashcards
        .filter(
          (f): f is Record<string, unknown> =>
            isRecord(f) && typeof f.id === 'string' && typeof f.question === 'string' && typeof f.answer === 'string'
        )
        .map((f) => ({
          id: f.id as string,
          question: f.question as string,
          answer: f.answer as string,
          category:
            typeof f.category === 'string' && VALID_CATEGORIES.has(f.category)
              ? (f.category as NoteCategory)
              : NoteCategory.Other,
          documentId: typeof f.documentId === 'string' ? f.documentId : null,
          documentName: typeof f.documentName === 'string' ? f.documentName : null,
          sourceNoteId: typeof f.sourceNoteId === 'string' ? f.sourceNoteId : null,
          tags: Array.isArray(f.tags) ? f.tags.filter((t): t is string => typeof t === 'string') : [],
          easeFactor: typeof f.easeFactor === 'number' ? f.easeFactor : 2.5,
          intervalDays: typeof f.intervalDays === 'number' ? f.intervalDays : 0,
          repetitions: typeof f.repetitions === 'number' ? f.repetitions : 0,
          nextReviewAt: typeof f.nextReviewAt === 'number' ? f.nextReviewAt : Date.now(),
          lastReviewedAt: typeof f.lastReviewedAt === 'number' ? f.lastReviewedAt : null,
          lastDifficulty:
            f.lastDifficulty === 'again' ||
            f.lastDifficulty === 'hard' ||
            f.lastDifficulty === 'good' ||
            f.lastDifficulty === 'easy'
              ? f.lastDifficulty
              : null,
          reviewCount: typeof f.reviewCount === 'number' ? f.reviewCount : 0,
          needsReview: typeof f.needsReview === 'boolean' ? f.needsReview : true,
          createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
          updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : Date.now(),
        }))
    : [];

  const sanitizedCollections: CollectionRecord[] = Array.isArray(raw.collections)
    ? raw.collections
        .filter((c): c is Record<string, unknown> => isRecord(c) && typeof c.id === 'string' && typeof c.name === 'string')
        .map((c) => ({
          id: c.id as string,
          name: c.name as string,
          description: typeof c.description === 'string' ? c.description : '',
          color: typeof c.color === 'string' ? c.color : '#1D4ED8',
          createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
        }))
    : [];

  const sanitizedTags: TagRecord[] = Array.isArray(raw.tags)
    ? raw.tags
        .filter((t): t is Record<string, unknown> => isRecord(t) && typeof t.id === 'string' && typeof t.name === 'string')
        .map((t) => ({
          id: t.id as string,
          name: t.name as string,
          color: typeof t.color === 'string' ? t.color : '#0F766E',
          createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
        }))
    : [];

  const sanitizedAnnotations: PdfAnnotationRecord[] = Array.isArray(raw.annotations)
    ? raw.annotations
        .filter(
          (a): a is Record<string, unknown> =>
            isRecord(a) && typeof a.id === 'string' && typeof a.documentId === 'string' && typeof a.pageNumber === 'number'
        )
        .map((a) => ({
          id: a.id as string,
          documentId: a.documentId as string,
          pageNumber: a.pageNumber as number,
          type: a.type === 'underline' || a.type === 'comment' ? a.type : 'highlight',
          text: typeof a.text === 'string' ? a.text : '',
          comment: typeof a.comment === 'string' ? a.comment : '',
          color: typeof a.color === 'string' ? a.color : '#FACC15',
          rects: Array.isArray(a.rects) ? (a.rects as PdfAnnotationRecord['rects']) : [],
          createdAt: typeof a.createdAt === 'number' ? a.createdAt : Date.now(),
          updatedAt: typeof a.updatedAt === 'number' ? a.updatedAt : Date.now(),
        }))
    : [];

  const sanitizedProgress: ReadingProgressRecord[] = Array.isArray(raw.readingProgress)
    ? raw.readingProgress
        .filter((p): p is Record<string, unknown> => isRecord(p) && typeof p.documentId === 'string' && typeof p.page === 'number')
        .map((p) => ({
          documentId: p.documentId as string,
          page: Math.max(1, p.page as number),
          scrollRatio: typeof p.scrollRatio === 'number' ? p.scrollRatio : 0,
          zoom: typeof p.zoom === 'number' ? p.zoom : 1.25,
          zoomMode: p.zoomMode === 'fit-width' || p.zoomMode === 'fit-page' ? p.zoomMode : 'custom',
          rotation: typeof p.rotation === 'number' ? p.rotation : 0,
          displayMode: p.displayMode === 'single' ? 'single' : 'continuous',
          updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
        }))
    : [];

  const sanitizedDocsMeta: PdfDocumentRecord[] = Array.isArray(raw.documentsMetadata)
    ? raw.documentsMetadata
        .filter((d): d is Record<string, unknown> => isRecord(d) && typeof d.id === 'string' && typeof d.fileName === 'string')
        .map((d) => ({
          id: d.id as string,
          title: typeof d.title === 'string' ? d.title : (d.fileName as string),
          fileName: d.fileName as string,
          fileSize: typeof d.fileSize === 'number' ? d.fileSize : 0,
          pageCount: typeof d.pageCount === 'number' ? d.pageCount : 1,
          subject: typeof d.subject === 'string' ? d.subject : 'Général',
          collectionIds: Array.isArray(d.collectionIds)
            ? d.collectionIds.filter((c): c is string => typeof c === 'string')
            : [],
          tags: Array.isArray(d.tags) ? d.tags.filter((t): t is string => typeof t === 'string') : [],
          addedAt: typeof d.addedAt === 'number' ? d.addedAt : Date.now(),
          lastOpenedAt: typeof d.lastOpenedAt === 'number' ? d.lastOpenedAt : null,
          isFavorite: Boolean(d.isFavorite),
          hasLocalCopy: false,
          thumbnailDataUrl: undefined,
          readingMode: d.readingMode === 'novel' || d.readingMode === 'course' ? d.readingMode : undefined,
        }))
    : [];

  const rawSettings = isRecord(raw.settings) && raw.settings.id === 'user-settings' ? raw.settings : null;
  const settings: AppSettings | undefined = rawSettings
    ? {
        ...DEFAULT_SETTINGS,
        ...(rawSettings as Partial<AppSettings>),
        toolbarVisibility: {
          ...DEFAULT_TOOLBAR_VISIBILITY,
          ...(isRecord(rawSettings.toolbarVisibility)
            ? (rawSettings.toolbarVisibility as Partial<AppSettings['toolbarVisibility']>)
            : {}),
        },
        modulesVisibility: {
          ...DEFAULT_MODULES_VISIBILITY,
          ...(isRecord(rawSettings.modulesVisibility)
            ? (rawSettings.modulesVisibility as Partial<AppSettings['modulesVisibility']>)
            : {}),
        },
        shortcuts: {
          ...DEFAULT_SHORTCUTS,
          ...(isRecord(rawSettings.shortcuts)
            ? (rawSettings.shortcuts as Record<string, string>)
            : {}),
        },
        id: 'user-settings',
      }
    : undefined;

  return {
    schemaVersion: 4,
    app: 'HolyRead',
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    notes: sanitizedNotes,
    bookmarks: sanitizedBookmarks,
    flashcards: sanitizedFlashcards,
    collections: sanitizedCollections,
    tags: sanitizedTags,
    annotations: sanitizedAnnotations,
    readingProgress: sanitizedProgress,
    documentsMetadata: sanitizedDocsMeta,
    settings,
  };
}

function noteSignature(note: Pick<NoteRecord, 'title' | 'content' | 'category' | 'documentId' | 'pageNumber'>): string {
  return `${note.title.trim().toLowerCase()}|${note.content.trim().toLowerCase()}|${note.category}|${note.documentId ?? ''}|${note.pageNumber ?? ''}`;
}

function bookmarkSignature(bm: Pick<BookmarkRecord, 'documentId' | 'pageNumber'>): string {
  return `${bm.documentId}|${bm.pageNumber}`;
}

function flashcardSignature(fc: Pick<FlashcardRecord, 'question' | 'answer'>): string {
  return `${fc.question.trim().toLowerCase()}|${fc.answer.trim().toLowerCase()}`;
}

export const backupService = {
  async exportJsonPayload(): Promise<BackupPayload> {
    const [notes, bookmarks, flashcards, collections, tags, annotations, readingProgress, documents, settings] =
      await Promise.all([
        db.notes.toArray(),
        db.bookmarks.toArray(),
        db.flashcards.toArray(),
        db.collections.toArray(),
        db.tags.toArray(),
        db.annotations.toArray(),
        db.readingProgress.toArray(),
        db.documents.toArray(),
        db.settings.get('user-settings'),
      ]);

    return {
      schemaVersion: 4,
      app: 'HolyRead',
      exportedAt: new Date().toISOString(),
      notes,
      bookmarks,
      flashcards,
      collections,
      tags,
      annotations,
      readingProgress,
      documentsMetadata: documents.map((d) => ({ ...d, thumbnailDataUrl: undefined })),
      settings,
    };
  },

  async exportNotesMarkdown(): Promise<string> {
    const notes = await db.notes.orderBy('updatedAt').reverse().toArray();
    const lines: string[] = [
      '# HolyRead — Export des Notes',
      `Exporté le ${new Date().toLocaleString('fr-FR')}`,
      '',
    ];

    if (notes.length === 0) {
      lines.push('_Aucune note enregistrée._');
      return lines.join('\n');
    }

    const grouped = new Map<string, NoteRecord[]>();
    for (const note of notes) {
      const key = note.documentName || 'Notes indépendantes';
      const list = grouped.get(key) || [];
      list.push(note);
      grouped.set(key, list);
    }

    for (const [docTitle, docNotes] of grouped.entries()) {
      lines.push(`## ${docTitle}`);
      lines.push('');
      for (const note of docNotes) {
        const catLabel = NOTE_CATEGORIES[note.category]?.label || 'Autre';
        const pageInfo = note.pageNumber ? ` — Page ${note.pageNumber}` : '';
        const tagsInfo = note.tags?.length ? ` · Tags : ${note.tags.join(', ')}` : '';
        lines.push(`### ${note.title}`);
        lines.push(
          `**Catégorie :** ${catLabel}${pageInfo}${tagsInfo} · **Modifiée le :** ${new Date(note.updatedAt).toLocaleDateString('fr-FR')}`
        );
        lines.push('');
        lines.push(note.content.trim() || '_Contenu vide_');
        lines.push('');
        lines.push('---');
        lines.push('');
      }
    }

    return lines.join('\n');
  },

  async importBackupJson(rawText: string, mode: 'merge' | 'replace'): Promise<ImportReport> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('Fichier JSON corrompu ou syntaxiquement invalide.');
    }

    const payload = validateBackupPayload(parsed);

    const report: ImportReport = {
      notesAdded: 0,
      notesSkipped: 0,
      bookmarksAdded: 0,
      bookmarksSkipped: 0,
      flashcardsAdded: 0,
      flashcardsSkipped: 0,
      collectionsAdded: 0,
      tagsAdded: 0,
      annotationsAdded: 0,
      progressRestored: 0,
      settingsRestored: false,
    };

    await withStorageGuard(async () => {
      await db.transaction(
        'rw',
        [
          db.notes,
          db.bookmarks,
          db.flashcards,
          db.collections,
          db.tags,
          db.annotations,
          db.readingProgress,
          db.settings,
        ],
        async () => {
          if (mode === 'replace') {
            await db.notes.clear();
            await db.bookmarks.clear();
            await db.flashcards.clear();
            await db.collections.clear();
            await db.tags.clear();
            await db.annotations.clear();
            await db.readingProgress.clear();
          }

          const existingNotes = await db.notes.toArray();
          const existingNoteIds = new Set(existingNotes.map((n) => n.id));
          const existingNoteSigs = new Set(existingNotes.map(noteSignature));

          for (const note of payload.notes) {
            const sig = noteSignature(note);
            if (existingNoteIds.has(note.id) || existingNoteSigs.has(sig)) {
              report.notesSkipped += 1;
              continue;
            }
            await db.notes.put(note);
            existingNoteIds.add(note.id);
            existingNoteSigs.add(sig);
            report.notesAdded += 1;
          }

          const existingBookmarks = await db.bookmarks.toArray();
          const existingBmIds = new Set(existingBookmarks.map((b) => b.id));
          const existingBmSigs = new Set(existingBookmarks.map(bookmarkSignature));

          for (const bm of payload.bookmarks) {
            const sig = bookmarkSignature(bm);
            if (existingBmIds.has(bm.id) || existingBmSigs.has(sig)) {
              report.bookmarksSkipped += 1;
              continue;
            }
            await db.bookmarks.put(bm);
            existingBmIds.add(bm.id);
            existingBmSigs.add(sig);
            report.bookmarksAdded += 1;
          }

          const existingFlashcards = await db.flashcards.toArray();
          const existingFcIds = new Set(existingFlashcards.map((f) => f.id));
          const existingFcSigs = new Set(existingFlashcards.map(flashcardSignature));

          for (const fc of payload.flashcards) {
            const sig = flashcardSignature(fc);
            if (existingFcIds.has(fc.id) || existingFcSigs.has(sig)) {
              report.flashcardsSkipped += 1;
              continue;
            }
            await db.flashcards.put(fc);
            existingFcIds.add(fc.id);
            existingFcSigs.add(sig);
            report.flashcardsAdded += 1;
          }

          const existingCols = await db.collections.toArray();
          const colNames = new Set(existingCols.map((c) => c.name.toLowerCase()));
          for (const col of payload.collections) {
            if (!colNames.has(col.name.toLowerCase())) {
              await db.collections.put(col);
              colNames.add(col.name.toLowerCase());
              report.collectionsAdded += 1;
            }
          }

          const existingTags = await db.tags.toArray();
          const tagNames = new Set(existingTags.map((t) => t.name.toLowerCase()));
          for (const tag of payload.tags) {
            if (!tagNames.has(tag.name.toLowerCase())) {
              await db.tags.put(tag);
              tagNames.add(tag.name.toLowerCase());
              report.tagsAdded += 1;
            }
          }

          const existingAnnIds = new Set((await db.annotations.toArray()).map((a) => a.id));
          for (const ann of payload.annotations) {
            if (!existingAnnIds.has(ann.id)) {
              await db.annotations.put(ann);
              existingAnnIds.add(ann.id);
              report.annotationsAdded += 1;
            }
          }

          for (const prog of payload.readingProgress) {
            const existing = await db.readingProgress.get(prog.documentId);
            if (!existing || prog.updatedAt > existing.updatedAt) {
              await db.readingProgress.put(prog);
              report.progressRestored += 1;
            }
          }

          if (payload.settings && mode === 'replace') {
            await db.settings.put(payload.settings);
            report.settingsRestored = true;
          }
        }
      );
    });

    return report;
  },
};
