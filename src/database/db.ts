import Dexie, { type Table } from 'dexie';
import type {
  ActivityEventRecord,
  AppSettings,
  BookmarkRecord,
  CollectionRecord,
  FlashcardRecord,
  LinkedFolderRecord,
  NoteRecord,
  PdfAnnotationRecord,
  PdfBlobRecord,
  PdfDocumentRecord,
  ReadingProgressRecord,
  ReadingSessionRecord,
  StudySessionRecord,
  TagRecord,
} from '../types/holyread';
import { DEFAULT_SHORTCUTS } from '../services/shortcuts/shortcutManager';

export const DEFAULT_TOOLBAR_VISIBILITY = {
  zoom: true,
  rotate: true,
  search: true,
  bookmark: true,
  fit: true,
  fullscreen: true,
  focusMode: true,
  notes: true,
  readingMode: true,
};

export const DEFAULT_MODULES_VISIBILITY = {
  statsAndGoals: true,
  flashcards: true,
  collections: true,
  history: true,
  studyTimer: true,
};

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user-settings',
  theme: 'light',
  visualStyle: 'paper',
  paperPreset: 'lined',
  paperCrumpleIntensity: 35,
  showNotebookMargin: true,
  showNotebookLines: true,
  pdfPageTint: 'original',
  animationIntensity: 'expressive',
  readerToolbarPosition: 'top',
  sidebarMode: 'expanded',
  defaultReadingMode: 'course',
  toolbarVisibility: { ...DEFAULT_TOOLBAR_VISIBILITY },
  modulesVisibility: { ...DEFAULT_MODULES_VISIBILITY },
  accentColor: 'cobalt',
  density: 'balanced',
  reduceAnimations: false,
  uiScale: 'standard',
  defaultZoom: 1.25,
  defaultZoomMode: 'fit-width',
  defaultDisplayMode: 'continuous',
  openBehavior: 'ask',
  autoResume: true,
  storeLocalPdfCopy: true,
  dailyGoalPages: 20,
  dailyGoalMinutes: 30,
  weeklyGoalNotes: 5,
  dailyGoalFlashcards: 10,
  showTextLayer: true,
  shortcuts: { ...DEFAULT_SHORTCUTS },
};

export class HolyReadDatabase extends Dexie {
  documents!: Table<PdfDocumentRecord, string>;
  pdfBlobs!: Table<PdfBlobRecord, string>;
  readingProgress!: Table<ReadingProgressRecord, string>;
  notes!: Table<NoteRecord, string>;
  bookmarks!: Table<BookmarkRecord, string>;
  flashcards!: Table<FlashcardRecord, string>;
  readingHistory!: Table<ReadingSessionRecord, string>;
  settings!: Table<AppSettings, string>;
  collections!: Table<CollectionRecord, string>;
  tags!: Table<TagRecord, string>;
  annotations!: Table<PdfAnnotationRecord, string>;
  activityEvents!: Table<ActivityEventRecord, string>;
  studySessions!: Table<StudySessionRecord, string>;
  linkedFolders!: Table<LinkedFolderRecord, string>;

  constructor(name = 'HolyReadDB_v3') {
    super(name);
    this.version(1).stores({
      documents: 'id, title, fileName, subject, addedAt, lastOpenedAt, isFavorite',
      pdfBlobs: 'id, storedAt',
      readingProgress: 'documentId, updatedAt',
      notes: 'id, category, documentId, pageNumber, pinnedToRemember, createdAt, updatedAt',
      bookmarks: 'id, documentId, pageNumber, createdAt',
      flashcards: 'id, category, documentId, createdAt, updatedAt',
      readingHistory: 'id, documentId, openedAt',
      settings: 'id',
    });

    this.version(2)
      .stores({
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
      })
      .upgrade(async (tx) => {
        await tx
          .table('documents')
          .toCollection()
          .modify((doc: Partial<PdfDocumentRecord>) => {
            if (!Array.isArray(doc.collectionIds)) doc.collectionIds = [];
            if (!Array.isArray(doc.tags)) doc.tags = [];
          });
        await tx
          .table('notes')
          .toCollection()
          .modify((note: Partial<NoteRecord>) => {
            if (!Array.isArray(note.tags)) note.tags = [];
            if (!Array.isArray(note.collectionIds)) note.collectionIds = [];
            if (typeof note.isFavorite !== 'boolean') note.isFavorite = false;
          });
        await tx
          .table('flashcards')
          .toCollection()
          .modify((fc: Partial<FlashcardRecord>) => {
            if (!Array.isArray(fc.tags)) fc.tags = [];
            if (typeof fc.easeFactor !== 'number') fc.easeFactor = 2.5;
            if (typeof fc.intervalDays !== 'number') fc.intervalDays = 0;
            if (typeof fc.repetitions !== 'number') fc.repetitions = 0;
            if (typeof fc.nextReviewAt !== 'number') fc.nextReviewAt = Date.now();
            if (typeof fc.reviewCount !== 'number') fc.reviewCount = 0;
            if (typeof fc.needsReview !== 'boolean') fc.needsReview = true;
            if (fc.lastReviewedAt === undefined) fc.lastReviewedAt = null;
            if (fc.lastDifficulty === undefined) fc.lastDifficulty = null;
          });
        await tx
          .table('settings')
          .toCollection()
          .modify((s: Partial<AppSettings>) => {
            if (!s.visualStyle) s.visualStyle = DEFAULT_SETTINGS.visualStyle;
            if (!s.accentColor) s.accentColor = DEFAULT_SETTINGS.accentColor;
            if (!s.density) s.density = DEFAULT_SETTINGS.density;
            if (typeof s.dailyGoalMinutes !== 'number') s.dailyGoalMinutes = DEFAULT_SETTINGS.dailyGoalMinutes;
            if (typeof s.weeklyGoalNotes !== 'number') s.weeklyGoalNotes = DEFAULT_SETTINGS.weeklyGoalNotes;
            if (typeof s.dailyGoalFlashcards !== 'number') s.dailyGoalFlashcards = DEFAULT_SETTINGS.dailyGoalFlashcards;
          });
      });

    this.version(4)
      .stores({
        documents:
          'id, title, fileName, subject, addedAt, lastOpenedAt, isFavorite, sourcePath, linkedFolderId, *collectionIds, *tags',
        pdfBlobs: 'id, storedAt',
        readingProgress: 'documentId, updatedAt',
        notes:
          'id, category, documentId, pageNumber, pinnedToRemember, isFavorite, createdAt, updatedAt, *collectionIds, *tags',
        bookmarks: 'id, documentId, pageNumber, createdAt',
        flashcards: 'id, category, documentId, nextReviewAt, needsReview, createdAt, updatedAt, *tags',
        readingHistory: 'id, documentId, openedAt',
        settings: 'id',
        collections: 'id, name, createdAt',
        tags: 'id, name, createdAt',
        annotations: 'id, documentId, pageNumber, type, createdAt',
        activityEvents: 'id, type, documentId, createdAt',
        studySessions: 'id, documentId, startedAt, endedAt',
        linkedFolders: 'id, name, rootPath, addedAt, lastScannedAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('documents')
          .toCollection()
          .modify((doc: Partial<PdfDocumentRecord>) => {
            if (!Array.isArray(doc.collectionIds)) doc.collectionIds = [];
            if (!Array.isArray(doc.tags)) doc.tags = [];
          });
      });
  }
}

export const db = new HolyReadDatabase();

export class StorageQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageQuotaError';
  }
}

export async function withStorageGuard<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22)) {
      throw new StorageQuotaError(
        "L'espace de stockage local du navigateur est plein. Libérez de l'espace en retirant d'anciens PDF en cache dans Paramètres."
      );
    }
    throw err;
  }
}

export async function ensureDefaultSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('user-settings');
  if (existing) {
    return {
      ...DEFAULT_SETTINGS,
      ...existing,
      toolbarVisibility: {
        ...DEFAULT_TOOLBAR_VISIBILITY,
        ...(existing.toolbarVisibility ?? {}),
      },
      modulesVisibility: {
        ...DEFAULT_MODULES_VISIBILITY,
        ...(existing.modulesVisibility ?? {}),
      },
      shortcuts: {
        ...DEFAULT_SHORTCUTS,
        ...(existing.shortcuts ?? {}),
      },
      id: 'user-settings',
    };
  }
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}
