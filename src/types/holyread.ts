export enum NoteCategory {
  Definition = 'definition',
  ImportantDate = 'important_date',
  Formula = 'formula',
  Concept = 'concept',
  Quote = 'quote',
  PersonalRemark = 'personal_remark',
  QuestionToReview = 'question_to_review',
  Idea = 'idea',
  ImportantInfo = 'important_info',
  Other = 'other',
}

export interface CategoryMeta {
  id: NoteCategory;
  label: string;
  shortLabel: string;
  dotColor: string;
}

export const NOTE_CATEGORIES: Record<NoteCategory, CategoryMeta> = {
  [NoteCategory.Definition]: {
    id: NoteCategory.Definition,
    label: 'Définition',
    shortLabel: 'Définition',
    dotColor: '#1D4ED8',
  },
  [NoteCategory.ImportantDate]: {
    id: NoteCategory.ImportantDate,
    label: 'Date importante',
    shortLabel: 'Date',
    dotColor: '#D97706',
  },
  [NoteCategory.Formula]: {
    id: NoteCategory.Formula,
    label: 'Formule',
    shortLabel: 'Formule',
    dotColor: '#7C3AED',
  },
  [NoteCategory.Concept]: {
    id: NoteCategory.Concept,
    label: 'Concept',
    shortLabel: 'Concept',
    dotColor: '#0F766E',
  },
  [NoteCategory.Quote]: {
    id: NoteCategory.Quote,
    label: 'Citation',
    shortLabel: 'Citation',
    dotColor: '#BE185D',
  },
  [NoteCategory.ImportantInfo]: {
    id: NoteCategory.ImportantInfo,
    label: 'Information importante',
    shortLabel: 'À retenir',
    dotColor: '#DC2626',
  },
  [NoteCategory.PersonalRemark]: {
    id: NoteCategory.PersonalRemark,
    label: 'Remarque',
    shortLabel: 'Remarque',
    dotColor: '#0284C7',
  },
  [NoteCategory.Idea]: {
    id: NoteCategory.Idea,
    label: 'Idée',
    shortLabel: 'Idée',
    dotColor: '#16A34A',
  },
  [NoteCategory.QuestionToReview]: {
    id: NoteCategory.QuestionToReview,
    label: 'Question à revoir',
    shortLabel: 'Question',
    dotColor: '#EA580C',
  },
  [NoteCategory.Other]: {
    id: NoteCategory.Other,
    label: 'Autre',
    shortLabel: 'Autre',
    dotColor: '#64748B',
  },
};

export type DisplayMode = 'continuous' | 'single';
export type ZoomMode = 'custom' | 'fit-width' | 'fit-page';
export type ThemeMode = 'light' | 'dark';
export type VisualStyle = 'paper' | 'tryhard';
export type PaperPreset = 'lined' | 'grid' | 'dotted' | 'pure' | 'night' | 'tryhard';
export type PdfPageTint = 'original' | 'cream' | 'sepia' | 'soft-invert';
export type AnimationIntensity = 'none' | 'subtle' | 'expressive';
export type ReaderToolbarPosition = 'top' | 'bottom' | 'auto-hide';
export type SidebarMode = 'expanded' | 'compact' | 'hidden';
export type ReadingExperienceMode = 'novel' | 'course';
export type UiScale = 'compact' | 'standard' | 'comfortable';
export type UiDensity = 'compact' | 'balanced' | 'airy';
export type AccentPalette =
  | 'cobalt'
  | 'charcoal'
  | 'sage'
  | 'ochre'
  | 'coral'
  | 'lavender'
  | 'indigo'
  | 'teal'
  | 'amber';
export type OpenBehavior = 'ask' | 'auto-resume' | 'restart';

export interface ToolbarVisibilityConfig {
  zoom: boolean;
  rotate: boolean;
  search: boolean;
  bookmark: boolean;
  fit: boolean;
  fullscreen: boolean;
  focusMode: boolean;
  notes: boolean;
  readingMode: boolean;
}

export interface ModulesVisibilityConfig {
  statsAndGoals: boolean;
  flashcards: boolean;
  collections: boolean;
  history: boolean;
  studyTimer: boolean;
}

export const ACCENT_PALETTES: Record<
  AccentPalette,
  { id: AccentPalette; label: string; hex: string; hoverHex: string; softLight: string; darkHex: string }
> = {
  cobalt: {
    id: 'cobalt',
    label: 'Bleu Stylo',
    hex: '#2B59C3',
    hoverHex: '#1F449C',
    softLight: '#E4ECFA',
    darkHex: '#6E95F7',
  },
  charcoal: {
    id: 'charcoal',
    label: 'Encre Graphite',
    hex: '#1F232E',
    hoverHex: '#11141C',
    softLight: '#EAE6DD',
    darkHex: '#D8D3C7',
  },
  sage: {
    id: 'sage',
    label: 'Vert Sauge',
    hex: '#5E9C76',
    hoverHex: '#467D5C',
    softLight: '#E6F2EA',
    darkHex: '#7BC496',
  },
  ochre: {
    id: 'ochre',
    label: 'Ocre Doré',
    hex: '#B98324',
    hoverHex: '#946616',
    softLight: '#F9EFD6',
    darkHex: '#E6B655',
  },
  coral: {
    id: 'coral',
    label: 'Corail Cahier',
    hex: '#D9786C',
    hoverHex: '#B95B50',
    softLight: '#FBEAE7',
    darkHex: '#EC9388',
  },
  lavender: {
    id: 'lavender',
    label: 'Lavande Douce',
    hex: '#7A77B9',
    hoverHex: '#5F5C9C',
    softLight: '#ECEBF8',
    darkHex: '#A29FE0',
  },
  indigo: {
    id: 'indigo',
    label: 'Bleu Nuit Indigo',
    hex: '#3730A3',
    hoverHex: '#312E81',
    softLight: '#E0E7FF',
    darkHex: '#818CF8',
  },
  teal: {
    id: 'teal',
    label: 'Bleu Canard',
    hex: '#0F766E',
    hoverHex: '#115E59',
    softLight: '#CCFBF1',
    darkHex: '#2DD4BF',
  },
  amber: {
    id: 'amber',
    label: 'Ambre Studio',
    hex: '#B45309',
    hoverHex: '#92400E',
    softLight: '#FEF3C7',
    darkHex: '#FBBF24',
  },
};

export interface CollectionRecord {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: number;
}

export interface TagRecord {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface NormalizedRect {
  x: number; // 0..1 relative to page width (rotation 0)
  y: number; // 0..1 relative to page height (rotation 0)
  width: number;
  height: number;
}

export type AnnotationType = 'highlight' | 'underline' | 'comment';

export interface PdfAnnotationRecord {
  id: string;
  documentId: string;
  pageNumber: number;
  type: AnnotationType;
  text: string;
  comment: string;
  color: string;
  rects: NormalizedRect[];
  createdAt: number;
  updatedAt: number;
}

export interface PdfDocumentRecord {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  subject: string;
  collectionIds: string[];
  tags: string[];
  addedAt: number;
  lastOpenedAt: number | null;
  isFavorite: boolean;
  hasLocalCopy: boolean;
  thumbnailDataUrl?: string;
  sourcePath?: string;
  linkedFolderId?: string;
  fileLastModifiedMs?: number;
  readingMode?: ReadingExperienceMode;
}

export interface LocalPdfFileEntry {
  name: string;
  path: string;
  relativePath: string;
  sizeBytes: number;
  lastModifiedMs: number;
}

export interface LocalFolderNode {
  name: string;
  path: string;
  relativePath: string;
  files: LocalPdfFileEntry[];
  subfolders: LocalFolderNode[];
  totalPdfCount: number;
}

export interface LinkedFolderRecord {
  id: string;
  name: string;
  rootPath: string;
  addedAt: number;
  lastScannedAt: number;
  autoSync: boolean;
  cachedTree?: LocalFolderNode;
}

export interface PdfBlobRecord {
  id: string;
  data: ArrayBuffer;
  mimeType: string;
  storedAt: number;
}

export interface ReadingProgressRecord {
  documentId: string;
  page: number;
  scrollRatio: number;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
  displayMode: DisplayMode;
  updatedAt: number;
}

export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  documentId: string | null;
  documentName: string | null;
  pageNumber: number | null;
  pinnedToRemember: boolean;
  isFavorite: boolean;
  tags: string[];
  collectionIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkRecord {
  id: string;
  documentId: string;
  pageNumber: number;
  title: string;
  createdAt: number;
}

export type ReviewDifficulty = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardRecord {
  id: string;
  question: string;
  answer: string;
  category: NoteCategory;
  documentId: string | null;
  documentName: string | null;
  sourceNoteId?: string | null;
  tags: string[];
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  lastReviewedAt: number | null;
  lastDifficulty: ReviewDifficulty | null;
  reviewCount: number;
  needsReview: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ReadingSessionRecord {
  id: string;
  documentId: string;
  documentName: string;
  openedAt: number;
  pagesViewed: number;
  durationSeconds: number;
}

export interface StudySessionRecord {
  id: string;
  documentId: string;
  documentName: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  pagesViewed: number;
  notesCreated: number;
  goalMinutes: number;
  completed: boolean;
}

export type ActivityEventType =
  | 'doc_opened'
  | 'doc_imported'
  | 'page_viewed'
  | 'note_created'
  | 'bookmark_added'
  | 'annotation_added'
  | 'flashcard_reviewed'
  | 'session_completed';

export interface ActivityEventRecord {
  id: string;
  type: ActivityEventType;
  title: string;
  detail?: string;
  documentId?: string;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
  createdAt: number;
  read: boolean;
}

export interface AppSettings {
  id: 'user-settings';
  theme: ThemeMode;
  visualStyle: VisualStyle;
  paperPreset: PaperPreset;
  paperCrumpleIntensity: number;
  showNotebookMargin: boolean;
  showNotebookLines: boolean;
  pdfPageTint: PdfPageTint;
  animationIntensity: AnimationIntensity;
  readerToolbarPosition: ReaderToolbarPosition;
  sidebarMode: SidebarMode;
  defaultReadingMode: ReadingExperienceMode;
  toolbarVisibility: ToolbarVisibilityConfig;
  modulesVisibility: ModulesVisibilityConfig;
  accentColor: AccentPalette;
  density: UiDensity;
  reduceAnimations: boolean;
  uiScale: UiScale;
  defaultZoom: number;
  defaultZoomMode: ZoomMode;
  defaultDisplayMode: DisplayMode;
  openBehavior: OpenBehavior;
  autoResume: boolean;
  storeLocalPdfCopy: boolean;
  dailyGoalPages: number;
  dailyGoalMinutes: number;
  weeklyGoalNotes: number;
  dailyGoalFlashcards: number;
  showTextLayer: boolean;
  shortcuts?: Record<string, string>;
}

export interface PdfOutlineItem {
  title: string;
  pageNumber: number | null;
  items: PdfOutlineItem[];
}

export interface PdfSearchMatch {
  pageNumber: number;
  matchIndexInPage: number;
  snippet: string;
  query: string;
}

export interface OpenReaderTab {
  tabId: string;
  documentId: string;
  title: string;
  fileName: string;
  pageCount: number;
  currentPage: number;
  scrollRatio: number;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
  displayMode: DisplayMode;
  readingMode?: ReadingExperienceMode;
  needsResumePrompt: boolean;
  savedProgress?: ReadingProgressRecord;
}

export type AppRoute =
  | 'home'
  | 'library'
  | 'reader'
  | 'notes'
  | 'favorites'
  | 'flashcards'
  | 'organization'
  | 'progress'
  | 'history'
  | 'settings';

export type SaveIndicatorState = 'idle' | 'saving' | 'saved' | 'error';

export interface BackupPayload {
  schemaVersion: 4;
  app: 'HolyRead';
  exportedAt: string;
  notes: NoteRecord[];
  bookmarks: BookmarkRecord[];
  flashcards: FlashcardRecord[];
  collections: CollectionRecord[];
  tags: TagRecord[];
  annotations: PdfAnnotationRecord[];
  readingProgress: ReadingProgressRecord[];
  documentsMetadata: PdfDocumentRecord[];
  settings?: AppSettings;
}

export interface ImportReport {
  notesAdded: number;
  notesSkipped: number;
  bookmarksAdded: number;
  bookmarksSkipped: number;
  flashcardsAdded: number;
  flashcardsSkipped: number;
  collectionsAdded: number;
  tagsAdded: number;
  annotationsAdded: number;
  progressRestored: number;
  settingsRestored: boolean;
}

/**
 * Architectural contract for an optional future AI reading assistant.
 * HolyRead never transmits document bytes or invokes external models without explicit user configuration.
 */
export interface OptionalReadingAssistantAdapter {
  readonly isConfigured: boolean;
  summarizeSelection?: (text: string, documentTitle: string) => Promise<string>;
  explainConcept?: (text: string) => Promise<string>;
  generateFlashcardsFromNotes?: (notes: NoteRecord[]) => Promise<Array<{ question: string; answer: string }>>;
}
