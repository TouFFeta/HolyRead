import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type {
  ActivityEventRecord,
  AppRoute,
  AppSettings,
  BookmarkRecord,
  CollectionRecord,
  FlashcardRecord,
  LinkedFolderRecord,
  LocalPdfFileEntry,
  NoteRecord,
  NotificationItem,
  OpenReaderTab,
  PdfAnnotationRecord,
  PdfDocumentRecord,
  ReadingProgressRecord,
  ReadingSessionRecord,
  StudySessionRecord,
  TagRecord,
} from './types/holyread';
import { db, DEFAULT_SETTINGS } from './database/db';
import { libraryService } from './services/storage/libraryService';
import { linkedFoldersService } from './services/storage/linkedFoldersService';
import { buildFolderTreeFromWebFiles } from './services/folders/folderTreeUtils';
import { notesService } from './services/storage/notesService';
import { bookmarkService } from './services/storage/bookmarkService';
import { flashcardService } from './services/storage/flashcardService';
import { collectionsAndTagsService } from './services/storage/collectionsAndTagsService';
import { annotationsService } from './services/storage/annotationsService';
import {
  activityService,
  type RealActivityAnalytics,
} from './services/storage/activityService';
import { readingProgressService } from './services/reading-progress/readingProgressService';
import { settingsService } from './services/storage/settingsService';
import { AppShell, type ActiveSessionState } from './components/navigation/AppShell';
import { ToastContainer, type ToastItem, type ToastType } from './components/feedback/ToastContainer';
import { GlobalSearchModal } from './components/modals/GlobalSearchModal';
import { LibraryHomeHubView, type LibraryHubTab } from './features/home/LibraryHomeHubView';
import {
  DEFAULT_SHORTCUTS,
  isAllowedWhileEditing,
  isEditableTarget,
  matchesShortcut,
  SHORTCUT_DEFINITIONS,
  type ShortcutActionId,
} from './services/shortcuts/shortcutManager';
import {
  getLaunchPdfPayloads,
  isTauriDesktop,
  pickLocalFolderDialog,
  readLocalPdfBytes,
  scanLocalFolder,
  toggleDesktopFullscreen,
} from './services/desktop/tauriBridge';

import type { CustomizeTab } from './features/settings/CustomizeView';

const PdfReaderView = lazy(() =>
  import('./features/reader/PdfReaderView').then((m) => ({
    default: m.PdfReaderView,
  }))
);

const ShortcutsHelpModal = lazy(() =>
  import('./components/modals/ShortcutsHelpModal').then((m) => ({
    default: m.ShortcutsHelpModal,
  }))
);
const NotesRevisionHubView = lazy(() =>
  import('./features/notes/NotesRevisionHubView').then((m) => ({
    default: m.NotesRevisionHubView,
  }))
);
const SettingsView = lazy(() =>
  import('./features/settings/SettingsView').then((m) => ({
    default: m.SettingsView,
  }))
);

type NotesHubTab = 'notes' | 'remember' | 'flashcards';

function ViewLoadingFallback() {
  return (
    <div className="flex h-64 items-center justify-center p-8 text-sm font-semibold text-[var(--hr-text-muted)]">
      <span className="mr-3 h-5 w-5 animate-spin rounded-full border-2 border-[var(--hr-accent)]/25 border-t-[var(--hr-accent)]" />
      <span>Chargement de l’espace…</span>
    </div>
  );
}

const EMPTY_ANALYTICS: RealActivityAnalytics = {
  totalMinutesStudied: 0,
  todayMinutesStudied: 0,
  totalPagesViewed: 0,
  todayPagesViewed: 0,
  weeklyNotesCreated: 0,
  todayFlashcardsReviewed: 0,
  totalFlashcardsReviewed: 0,
  activeStreakDays: 0,
  dailySeries: [],
  weeklySeries: [],
  monthlySeries: [],
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [libraryTab, setLibraryTab] = useState<LibraryHubTab>('overview');
  const [notesTab, setNotesTab] = useState<NotesHubTab>('notes');
  const [customizeInitialTab, setCustomizeInitialTab] = useState<CustomizeTab>('paper');
  const [focusMode, setFocusMode] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [isRecordingShortcut, setIsRecordingShortcut] = useState(false);

  const [documents, setDocuments] = useState<PdfDocumentRecord[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, ReadingProgressRecord>>({});
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardRecord[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [tags, setTags] = useState<TagRecord[]>([]);
  const [annotations, setAnnotations] = useState<PdfAnnotationRecord[]>([]);
  const [history, setHistory] = useState<ReadingSessionRecord[]>([]);
  const [studySessions, setStudySessions] = useState<StudySessionRecord[]>([]);
  const [recentEvents, setRecentEvents] = useState<ActivityEventRecord[]>([]);
  const [analytics, setAnalytics] = useState<RealActivityAnalytics>(EMPTY_ANALYTICS);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [linkedFolders, setLinkedFolders] = useState<LinkedFolderRecord[]>([]);
  const [scanningFolderId, setScanningFolderId] = useState<string | null>(null);

  // In-memory open reader tabs, active PDF binary buffers, notifications, and active timer session
  const [tabs, setTabs] = useState<OpenReaderTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [pdfBuffers, setPdfBuffers] = useState<Record<string, ArrayBuffer>>({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const webFolderFilesRef = useRef<Map<string, File>>(new Map());
  const syncedRootsRef = useRef<Set<string>>(new Set());
  const startupFoldersSyncedRef = useRef(false);
  const lastAutoSyncAtRef = useRef<number>(0);
  const reopenTargetDocIdRef = useRef<string | null>(null);
  const lastLoggedPageRef = useRef<Record<string, number>>({});
  const launchPdfsHandledRef = useRef(false);

  const notify = useCallback((type: ToastType, message: string, title?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);

    const defaultTitle =
      type === 'success'
        ? 'Action réussie'
        : type === 'error'
          ? 'Attention'
          : 'Information';
    setNotifications((prev) => [
      {
        id: `notif_${id}`,
        type,
        title: title || defaultTitle,
        message,
        createdAt: Date.now(),
        read: false,
      },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const refreshAllData = useCallback(async () => {
    const [
      docs,
      progs,
      allNotes,
      allBookmarks,
      allCards,
      allCols,
      allTags,
      allAnns,
      hist,
      sessions,
      events,
      computedAnalytics,
      loadedSettings,
      loadedFolders,
    ] = await Promise.all([
      libraryService.listDocuments(),
      readingProgressService.getAllProgress(),
      notesService.listNotes(),
      bookmarkService.listAll(),
      flashcardService.listAll(),
      collectionsAndTagsService.listCollections(),
      collectionsAndTagsService.listTags(),
      annotationsService.listAll(),
      libraryService.listHistory(),
      activityService.listStudySessions(),
      activityService.listRecentEvents(30),
      activityService.computeAnalytics(),
      settingsService.getSettings(),
      linkedFoldersService.listFolders(),
    ]);
    setDocuments(docs);
    setProgressMap(progs);
    setNotes(allNotes);
    setBookmarks(allBookmarks);
    setFlashcards(allCards);
    setCollections(allCols);
    setTags(allTags);
    setAnnotations(allAnns);
    setHistory(hist);
    setStudySessions(sessions);
    setRecentEvents(events);
    setAnalytics(computedAnalytics);
    setSettings(loadedSettings);
    setLinkedFolders(loadedFolders);
  }, []);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, []);

  // Initialize IndexedDB state & register PWA Service Worker (Web only, disabled in Tauri)
  useEffect(() => {
    refreshAllData().catch((err) => {
      console.error(err);
      notify('error', 'Erreur lors du chargement de la base locale IndexedDB.');
    });

    const isDesktopApp =
      isTauriDesktop() ||
      (typeof window !== 'undefined' && window.location.protocol === 'file:');

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (isDesktopApp) {
        void navigator.serviceWorker
          .getRegistrations()
          .then((registrations) => {
            registrations.forEach((registration) => {
              void registration.unregister();
            });
          })
          .catch(() => {});
      } else {
        void import('virtual:pwa-register')
          .then(({ registerSW }) => {
            registerSW({ immediate: true });
          })
          .catch(() => {
            // Ignore in unsupported contexts
          });
      }
    }
  }, [refreshAllData, notify]);

  // Light automatic refresh of linked Tauri PC folders at startup and when returning to library
  const syncLinkedFoldersSilently = useCallback(async () => {
    if (!isTauriDesktop() || linkedFolders.length === 0) return;
    let changed = false;
    for (const folder of linkedFolders) {
      if (!folder.autoSync || folder.rootPath.startsWith('web://')) continue;
      try {
        const tree = await scanLocalFolder(folder.rootPath);
        syncedRootsRef.current.add(folder.rootPath);
        await linkedFoldersService.updateFolderScan(folder.id, tree);
        changed = true;
      } catch {
        // Folder temporarily unavailable or moved on disk
      }
    }
    lastAutoSyncAtRef.current = Date.now();
    if (changed) {
      await refreshAllData();
    }
  }, [linkedFolders, refreshAllData]);

  useEffect(() => {
    if (!isTauriDesktop() || linkedFolders.length === 0 || startupFoldersSyncedRef.current) {
      return;
    }
    startupFoldersSyncedRef.current = true;
    void syncLinkedFoldersSilently();
  }, [linkedFolders, syncLinkedFoldersSilently]);

  useEffect(() => {
    if (!isTauriDesktop() || linkedFolders.length === 0) return;
    if (route === 'library' && Date.now() - lastAutoSyncAtRef.current > 15_000) {
      void syncLinkedFoldersSilently();
    }
  }, [route, linkedFolders.length, syncLinkedFoldersSilently]);

  // Apply theme, paper preset, notebook lines/margin, PDF tint, animations, accent palette, UI density, and UI scale on <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = settings.theme === 'dark';
    const isTryhard = settings.visualStyle === 'tryhard';
    const animIntensity = settings.reduceAnimations
      ? 'none'
      : settings.animationIntensity || 'expressive';

    root.classList.toggle('dark', isDark);
    root.classList.toggle('reduce-animations', animIntensity === 'none');
    root.dataset.style = settings.visualStyle || 'paper';
    root.dataset.paper = isTryhard
      ? 'tryhard'
      : isDark
        ? 'night'
        : settings.paperPreset || 'lined';
    root.dataset.lines = String(settings.showNotebookLines ?? true);
    root.dataset.margin = String(settings.showNotebookMargin ?? true);
    root.dataset.anim = animIntensity;
    root.dataset.pdfTint = settings.pdfPageTint || 'original';
    root.dataset.accent = settings.accentColor || 'cobalt';

    root.classList.remove('ui-scale-compact', 'ui-scale-standard', 'ui-scale-comfortable');
    root.classList.add(`ui-scale-${settings.uiScale}`);

    root.classList.remove('density-compact', 'density-balanced', 'density-airy');
    root.classList.add(`density-${settings.density || 'balanced'}`);

    try {
      localStorage.setItem('holyread-theme', settings.theme);
    } catch {
      // ignore
    }
  }, [
    settings.theme,
    settings.visualStyle,
    settings.paperPreset,
    settings.showNotebookLines,
    settings.showNotebookMargin,
    settings.animationIntensity,
    settings.pdfPageTint,
    settings.accentColor,
    settings.density,
    settings.reduceAnimations,
    settings.uiScale,
  ]);

  const navigateToRoute = useCallback(
    (next: AppRoute, options?: { scrollToShortcuts?: boolean; customizeTab?: CustomizeTab }) => {
      setFocusMode(false);
      setRoute(next);
      if (next === 'home') setLibraryTab('overview');
      else if (next === 'library') setLibraryTab('all');
      else if (next === 'favorites') setLibraryTab('favorites');
      else if (next === 'organization') setLibraryTab('collections');
      else if (next === 'progress') setLibraryTab('progress');
      else if (next === 'history') setLibraryTab('history');
      else if (next === 'notes') setNotesTab('notes');
      else if (next === 'flashcards') setNotesTab('flashcards');
      else if (next === 'settings') {
        if (options?.scrollToShortcuts) {
          setCustomizeInitialTab('shortcuts');
        } else if (options?.customizeTab) {
          setCustomizeInitialTab(options.customizeTab);
        } else if (route !== 'settings') {
          setCustomizeInitialTab('paper');
        }
      }
    },
    [route]
  );

  // Global Keyboard Shortcuts (Ctrl+O, Ctrl+K, F10, ?, Escape) via centralized shortcutManager
  useEffect(() => {
    const defById = new Map(SHORTCUT_DEFINITIONS.map((d) => [d.id, d]));
    const activeMap = settings.shortcuts ?? DEFAULT_SHORTCUTS;

    const matches = (e: KeyboardEvent, id: ShortcutActionId): boolean => {
      const def = defById.get(id);
      const combo = activeMap[id] || DEFAULT_SHORTCUTS[id];
      return matchesShortcut(e, combo, def?.secondaryCombos);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isRecordingShortcut || e.defaultPrevented) return;

      const editing = isEditableTarget(e.target);
      const guard = (id: ShortcutActionId): boolean => {
        if (!editing) return true;
        return isAllowedWhileEditing(e, defById.get(id));
      };

      if (matches(e, 'escape')) {
        if (shortcutsHelpOpen) {
          e.preventDefault();
          setShortcutsHelpOpen(false);
          return;
        }
        if (globalSearchOpen) {
          e.preventDefault();
          setGlobalSearchOpen(false);
          return;
        }
        if (focusMode && route !== 'reader') {
          e.preventDefault();
          setFocusMode(false);
          return;
        }
        return;
      }

      if (guard('openPdf') && matches(e, 'openPdf')) {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }

      if (guard('globalSearch') && matches(e, 'globalSearch')) {
        e.preventDefault();
        setShortcutsHelpOpen(false);
        setGlobalSearchOpen((o) => !o);
        return;
      }

      if (guard('focusMode') && matches(e, 'focusMode')) {
        e.preventDefault();
        if (route === 'reader') {
          setFocusMode((f) => !f);
        } else if (tabs.length > 0) {
          setRoute('reader');
          setFocusMode(true);
        } else {
          notify('info', 'Ouvrez un PDF pour activer le Mode Focus.');
        }
        return;
      }

      if (guard('fullscreen') && matches(e, 'fullscreen')) {
        if (route !== 'reader' || tabs.length === 0) {
          e.preventDefault();
          void toggleDesktopFullscreen(document.documentElement).catch(() => {});
        }
        return;
      }

      if (guard('helpShortcuts') && matches(e, 'helpShortcuts')) {
        e.preventDefault();
        setGlobalSearchOpen(false);
        setShortcutsHelpOpen((o) => !o);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.shortcuts,
    isRecordingShortcut,
    shortcutsHelpOpen,
    globalSearchOpen,
    focusMode,
    route,
    tabs.length,
    notify,
  ]);

  // Study Session 1-second stopwatch loop
  useEffect(() => {
    if (!activeSession || activeSession.paused) return;
    const timer = window.setInterval(() => {
      setActiveSession((prev) =>
        prev && !prev.paused ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 } : prev
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession?.documentId, activeSession?.paused]);

  const handleStopSession = useCallback(async () => {
    if (!activeSession) return;
    const current = activeSession;
    setActiveSession(null);
    if (current.elapsedSeconds >= 1) {
      await activityService.saveStudySession({
        documentId: current.documentId,
        documentName: current.documentName,
        startedAt: current.startedAt,
        endedAt: Date.now(),
        durationSeconds: current.elapsedSeconds,
        pagesViewed: current.pagesViewed,
        notesCreated: current.notesCreated,
        goalMinutes: current.goalMinutes,
        completed: current.elapsedSeconds >= current.goalMinutes * 60,
      });
      await refreshAllData();
      const mins = Math.max(1, Math.round(current.elapsedSeconds / 60));
      notify(
        'success',
        `Séance d’étude enregistrée : ${mins} min sur « ${current.documentName} ».`,
        'Séance terminée'
      );
    }
  }, [activeSession, refreshAllData, notify]);

  const handleStartSession = useCallback(
    async (docId: string, docTitle: string) => {
      if (activeSession && activeSession.documentId !== docId) {
        await handleStopSession();
      }
      setActiveSession({
        documentId: docId,
        documentName: docTitle,
        startedAt: Date.now(),
        elapsedSeconds: 0,
        paused: false,
        pagesViewed: 1,
        notesCreated: 0,
        goalMinutes: settings.dailyGoalMinutes || 30,
      });
      notify('info', `Séance d’étude démarrée sur « ${docTitle} ».`, 'Chrono actif');
    },
    [activeSession, handleStopSession, settings.dailyGoalMinutes, notify]
  );

  // Open a document in a reader tab (restoring saved buffer from IndexedDB or disk)
  const openDocumentInReader = useCallback(
    async (doc: PdfDocumentRecord, options?: { targetPage?: number; providedBuffer?: ArrayBuffer }) => {
      let resolvedBuffer =
        options?.providedBuffer || pdfBuffers[doc.id] || (await libraryService.getDocumentBlob(doc.id));

      if (!resolvedBuffer && doc.sourcePath) {
        if (isTauriDesktop() && !doc.sourcePath.startsWith('web://')) {
          try {
            const parentFolder = doc.linkedFolderId
              ? linkedFolders.find((f) => f.id === doc.linkedFolderId)
              : undefined;
            if (parentFolder && !syncedRootsRef.current.has(parentFolder.rootPath)) {
              try {
                await scanLocalFolder(parentFolder.rootPath);
                syncedRootsRef.current.add(parentFolder.rootPath);
              } catch {
                // readLocalPdfBytes below will surface the exact missing path error
              }
            }
            resolvedBuffer = await readLocalPdfBytes(doc.sourcePath);
          } catch (err) {
            notify(
              'error',
              err instanceof Error
                ? err.message
                : `Le fichier « ${doc.fileName} » est introuvable sur le disque (déplacé, renommé ou supprimé).`
            );
            return;
          }
        } else if (doc.sourcePath.startsWith('web://')) {
          const webFile = webFolderFilesRef.current.get(doc.sourcePath);
          if (webFile) {
            resolvedBuffer = await webFile.arrayBuffer();
          }
        }
      }

      if (resolvedBuffer) {
        setPdfBuffers((prev) => ({ ...prev, [doc.id]: resolvedBuffer }));
      }

      await libraryService.markOpened(doc.id);
      const saved = await readingProgressService.getProgress(doc.id);

      setTabs((prevTabs) => {
        const existingTab = prevTabs.find((t) => t.documentId === doc.id);
        if (existingTab) {
          setActiveTabId(existingTab.tabId);
          if (options?.targetPage) {
            lastLoggedPageRef.current[doc.id] = options.targetPage;
            return prevTabs.map((t) =>
              t.tabId === existingTab.tabId
                ? { ...t, currentPage: options.targetPage!, needsResumePrompt: false }
                : t
            );
          }
          return prevTabs;
        }

        let initialPage = 1;
        let initialZoom = settings.defaultZoom;
        let initialZoomMode = settings.defaultZoomMode;
        let initialRotation = 0;
        let initialDisplayMode = settings.defaultDisplayMode;
        let needsResumePrompt = false;

        if (options?.targetPage) {
          initialPage = Math.max(1, Math.min(doc.pageCount, options.targetPage));
        } else if (saved && saved.page > 1 && settings.autoResume) {
          if (settings.openBehavior === 'auto-resume') {
            initialPage = saved.page;
            initialZoom = saved.zoom;
            initialZoomMode = saved.zoomMode;
            initialRotation = saved.rotation;
            initialDisplayMode = saved.displayMode;
          } else if (settings.openBehavior === 'ask') {
            needsResumePrompt = true;
          }
        }

        lastLoggedPageRef.current[doc.id] = initialPage;

        const newTab: OpenReaderTab = {
          tabId: `tab_${doc.id}`,
          documentId: doc.id,
          title: doc.title,
          fileName: doc.fileName,
          pageCount: doc.pageCount,
          currentPage: initialPage,
          scrollRatio: saved?.scrollRatio ?? 0,
          zoom: initialZoom,
          zoomMode: initialZoomMode,
          rotation: initialRotation,
          displayMode: initialDisplayMode,
          readingMode: doc.readingMode ?? settings.defaultReadingMode ?? 'course',
          needsResumePrompt,
          savedProgress: saved,
        };

        setActiveTabId(newTab.tabId);
        return [...prevTabs, newTab];
      });

      setRoute('reader');
      await refreshAllData();
    },
    [pdfBuffers, settings, linkedFolders, notify, refreshAllData]
  );

  // Local PC folder actions (Tauri native dialog + scan, with clean web directory fallback)
  const handleRefreshFolder = useCallback(
    async (folder: LinkedFolderRecord, options?: { silent?: boolean }) => {
      if (folder.rootPath.startsWith('web://')) {
        if (!options?.silent) {
          notify(
            'info',
            'Dans le navigateur, cliquez sur « + Ajouter un dossier » pour actualiser ce dossier local.'
          );
        }
        return;
      }
      if (!isTauriDesktop()) return;

      setScanningFolderId(folder.id);
      try {
        const tree = await scanLocalFolder(folder.rootPath);
        syncedRootsRef.current.add(folder.rootPath);
        await linkedFoldersService.updateFolderScan(folder.id, tree);
        await refreshAllData();
        if (!options?.silent) {
          notify(
            'success',
            `Dossier « ${tree.name} » actualisé (${tree.totalPdfCount} PDF détectés).`
          );
        }
      } catch (err) {
        if (!options?.silent) {
          notify(
            'error',
            err instanceof Error
              ? err.message
              : `Impossible d’actualiser le dossier « ${folder.name} ».`
          );
        }
      } finally {
        setScanningFolderId(null);
      }
    },
    [notify, refreshAllData]
  );

  const handleRefreshAllFolders = useCallback(async () => {
    if (!isTauriDesktop()) {
      notify(
        'info',
        'Dans le navigateur, re-sélectionnez un dossier via « + Ajouter un dossier » pour actualiser.'
      );
      return;
    }
    let updatedCount = 0;
    for (const folder of linkedFolders) {
      if (folder.rootPath.startsWith('web://')) continue;
      setScanningFolderId(folder.id);
      try {
        const tree = await scanLocalFolder(folder.rootPath);
        syncedRootsRef.current.add(folder.rootPath);
        await linkedFoldersService.updateFolderScan(folder.id, tree);
        updatedCount += 1;
      } catch (err) {
        notify(
          'error',
          err instanceof Error
            ? err.message
            : `Dossier « ${folder.name} » inaccessible sur le disque.`
        );
      }
    }
    setScanningFolderId(null);
    await refreshAllData();
    if (updatedCount > 0) {
      notify('success', `${updatedCount} dossier(s) actualisé(s).`);
    }
  }, [linkedFolders, notify, refreshAllData]);

  const handleAddFolderClick = useCallback(async () => {
    if (isTauriDesktop()) {
      try {
        const selectedPath = await pickLocalFolderDialog();
        if (!selectedPath) return;
        setScanningFolderId(`scan_${Date.now()}`);
        const tree = await scanLocalFolder(selectedPath);
        syncedRootsRef.current.add(tree.path || selectedPath);
        const saved = await linkedFoldersService.addOrUpdateFolder({
          name: tree.name,
          rootPath: tree.path || selectedPath,
          tree,
          autoSync: true,
        });
        await refreshAllData();
        setRoute('library');
        setLibraryTab('all');
        notify(
          'success',
          `Dossier « ${saved.name} » connecté (${tree.totalPdfCount} PDF détectés).`
        );
      } catch (err) {
        notify(
          'error',
          err instanceof Error ? err.message : 'Impossible d’ouvrir ce dossier local.'
        );
      } finally {
        setScanningFolderId(null);
      }
      return;
    }

    folderInputRef.current?.click();
  }, [notify, refreshAllData]);

  const handleWebFolderSelected = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      if (fileArray.length === 0) return;

      const folderId = `web_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const { rootName, rootPath, tree, fileMap } = buildFolderTreeFromWebFiles(
        folderId,
        fileArray
      );

      if (tree.totalPdfCount === 0) {
        notify('info', `Aucun fichier PDF détecté dans « ${rootName} ».`);
        return;
      }

      fileMap.forEach((file, virtualPath) => {
        webFolderFilesRef.current.set(virtualPath, file);
      });

      await linkedFoldersService.addOrUpdateFolder({
        name: rootName,
        rootPath,
        tree,
        autoSync: false,
      });
      await refreshAllData();
      setRoute('library');
      setLibraryTab('all');
      notify(
        'success',
        `Dossier « ${rootName} » connecté (${tree.totalPdfCount} PDF détectés).`
      );
    },
    [notify, refreshAllData]
  );

  const handleRemoveLinkedFolder = useCallback(
    async (folderId: string) => {
      const target = linkedFolders.find((f) => f.id === folderId);
      await linkedFoldersService.removeFolder(folderId);
      if (target?.rootPath.startsWith('web://')) {
        for (const key of Array.from(webFolderFilesRef.current.keys())) {
          if (key.startsWith(`${target.rootPath}/`)) {
            webFolderFilesRef.current.delete(key);
          }
        }
      }
      await refreshAllData();
      notify(
        'info',
        target
          ? `Dossier « ${target.name} » retiré de HolyRead (vos fichiers PC restent intacts).`
          : 'Dossier retiré de HolyRead.'
      );
    },
    [linkedFolders, notify, refreshAllData]
  );

  const handleOpenLocalPdf = useCallback(
    async (folder: LinkedFolderRecord, entry: LocalPdfFileEntry) => {
      try {
        let buffer: ArrayBuffer | undefined;
        if (isTauriDesktop() && !entry.path.startsWith('web://')) {
          if (!syncedRootsRef.current.has(folder.rootPath)) {
            await scanLocalFolder(folder.rootPath);
            syncedRootsRef.current.add(folder.rootPath);
          }
          buffer = await readLocalPdfBytes(entry.path);
        } else {
          const webFile = webFolderFilesRef.current.get(entry.path);
          if (!webFile) {
            notify(
              'info',
              `Accès navigateur expiré pour « ${entry.name} ». Re-sélectionnez « ${folder.name} » pour l’ouvrir.`
            );
            return;
          }
          buffer = await webFile.arrayBuffer();
        }

        const result = await libraryService.openOrRegisterDiskPdf(entry, buffer, {
          linkedFolderId: folder.id,
        });
        setPdfBuffers((prev) => ({ ...prev, [result.document.id]: result.buffer }));
        await openDocumentInReader(result.document, { providedBuffer: result.buffer });
      } catch (err) {
        notify(
          'error',
          err instanceof Error
            ? err.message
            : `Le fichier « ${entry.name} » est introuvable (déplacé, renommé ou supprimé).`
        );
        if (isTauriDesktop() && !folder.rootPath.startsWith('web://')) {
          void handleRefreshFolder(folder, { silent: true });
        }
      }
    },
    [notify, openDocumentInReader, handleRefreshFolder]
  );

  // Import files from input or drag-and-drop
  const handleFilesSelected = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      for (const file of fileArray) {
        try {
          const result = await libraryService.importPdfFile(file, {
            storeLocalCopy: settings.storeLocalPdfCopy,
          });
          setPdfBuffers((prev) => ({ ...prev, [result.document.id]: result.buffer }));
          await refreshAllData();

          if (
            reopenTargetDocIdRef.current &&
            reopenTargetDocIdRef.current === result.document.id
          ) {
            reopenTargetDocIdRef.current = null;
            notify('success', `Fichier « ${result.document.title} » rechargé.`);
          } else {
            notify(
              'success',
              result.alreadyExists
                ? `« ${result.document.title} » déjà présent dans votre bibliothèque — progression conservée.`
                : `« ${result.document.title} » importé (${result.document.pageCount} pages).`
            );
          }

          await openDocumentInReader(result.document, { providedBuffer: result.buffer });
        } catch (err) {
          notify(
            'error',
            err instanceof Error ? err.message : `Échec de l’import de ${file.name}.`
          );
        }
      }
    },
    [settings.storeLocalPdfCopy, refreshAllData, notify, openDocumentInReader]
  );

  // Open .pdf files passed via Windows Explorer ("Ouvrir avec HolyRead" / double-click) in Tauri v2
  useEffect(() => {
    if (!isTauriDesktop() || launchPdfsHandledRef.current) return;
    launchPdfsHandledRef.current = true;

    void (async () => {
      try {
        const payloads = await getLaunchPdfPayloads();
        for (const { fileName, buffer } of payloads) {
          try {
            const result = await libraryService.importPdfBuffer(fileName, buffer, {
              storeLocalCopy: settings.storeLocalPdfCopy,
            });
            setPdfBuffers((prev) => ({ ...prev, [result.document.id]: result.buffer }));
            await refreshAllData();
            notify('success', `« ${result.document.title} » ouvert depuis l’explorateur.`);
            await openDocumentInReader(result.document, { providedBuffer: result.buffer });
          } catch (err) {
            notify(
              'error',
              err instanceof Error ? err.message : `Impossible d’ouvrir ${fileName}.`
            );
          }
        }
      } catch (err) {
        console.error('Erreur lors de la lecture des arguments PDF Tauri :', err);
      }
    })();
  }, [settings.storeLocalPdfCopy, refreshAllData, notify, openDocumentInReader]);

  const handleCreateSamplePdf = async () => {
    setLoadingSample(true);
    try {
      const { buildValidStudyPdf } = await import('./services/pdf/samplePdfGenerator');
      const buffer = await buildValidStudyPdf({
        title: 'Algorithmique et Systèmes — Support de cours',
        pages: 6,
      });
      const result = await libraryService.importPdfBuffer(
        'Algorithmique-et-Systemes-HolyRead.pdf',
        buffer,
        { storeLocalCopy: true, subject: 'Informatique' }
      );
      setPdfBuffers((prev) => ({ ...prev, [result.document.id]: result.buffer }));
      await refreshAllData();
      notify('success', 'Document de démonstration généré et ajouté à votre bibliothèque.');
      await openDocumentInReader(result.document, { providedBuffer: result.buffer });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Impossible de générer le document d’exemple.'
      );
    } finally {
      setLoadingSample(false);
    }
  };

  // Persist reading progress whenever tab state changes
  const persistTabProgress = useCallback(
    async (tab: OpenReaderTab) => {
      if (!settings.autoResume) return;
      const record: ReadingProgressRecord = {
        documentId: tab.documentId,
        page: tab.currentPage,
        scrollRatio: tab.scrollRatio,
        zoom: tab.zoom,
        zoomMode: tab.zoomMode,
        rotation: tab.rotation,
        displayMode: tab.displayMode,
        updatedAt: Date.now(),
      };
      await readingProgressService.saveProgress(record);
      setProgressMap((prev) => ({ ...prev, [tab.documentId]: record }));
    },
    [settings.autoResume]
  );

  const handleUpdateTab = useCallback(
    (tabId: string, patch: Partial<OpenReaderTab>) => {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.tabId !== tabId) return tab;
          const updated = { ...tab, ...patch };
          void persistTabProgress(updated);

          if (
            typeof patch.currentPage === 'number' &&
            lastLoggedPageRef.current[updated.documentId] !== patch.currentPage
          ) {
            lastLoggedPageRef.current[updated.documentId] = patch.currentPage;
            setActiveSession((sess) =>
              sess && sess.documentId === updated.documentId
                ? { ...sess, pagesViewed: sess.pagesViewed + 1 }
                : sess
            );
            void activityService
              .logEvent('page_viewed', `Lecture : ${updated.title}`, {
                detail: `Page ${patch.currentPage}`,
                documentId: updated.documentId,
              })
              .then(() => activityService.computeAnalytics())
              .then(setAnalytics)
              .catch(() => {});
          }

          return updated;
        })
      );
    },
    [persistTabProgress]
  );

  // Flush active tab progress before page unload / accidental close
  useEffect(() => {
    const onBeforeUnload = () => {
      tabs.forEach((tab) => {
        void persistTabProgress(tab);
      });
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [tabs, persistTabProgress]);

  const handleCloseTab = (tabId: string) => {
    setTabs((prev) => {
      const closing = prev.find((t) => t.tabId === tabId);
      if (closing) void persistTabProgress(closing);
      const next = prev.filter((t) => t.tabId !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(next.length > 0 ? next[next.length - 1].tabId : null);
      }
      return next;
    });
  };

  const handleResolveResume = (tabId: string, action: 'resume' | 'restart') => {
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.tabId !== tabId) return tab;
        if (action === 'resume' && tab.savedProgress) {
          return {
            ...tab,
            currentPage: tab.savedProgress.page,
            zoom: tab.savedProgress.zoom,
            zoomMode: tab.savedProgress.zoomMode,
            rotation: tab.savedProgress.rotation,
            displayMode: tab.savedProgress.displayMode,
            needsResumePrompt: false,
          };
        }
        return {
          ...tab,
          currentPage: 1,
          needsResumePrompt: false,
        };
      })
    );
  };

  const handleOpenNoteSource = async (note: NoteRecord) => {
    if (!note.documentId) return;
    const doc = documents.find((d) => d.id === note.documentId);
    if (!doc) {
      notify('info', 'Le document source a été retiré de votre bibliothèque.');
      return;
    }
    await openDocumentInReader(doc, { targetPage: note.pageNumber ?? 1 });
  };

  const handleUpdateGoals = async (goals: {
    dailyGoalPages: number;
    dailyGoalMinutes: number;
    weeklyGoalNotes: number;
    dailyGoalFlashcards: number;
  }) => {
    const updated = await settingsService.updateSettings(goals);
    setSettings(updated);
    notify('success', 'Objectifs personnels mis à jour.');
  };

  const handleFullReset = async () => {
    await db.transaction(
      'rw',
      [
        db.documents,
        db.pdfBlobs,
        db.readingProgress,
        db.notes,
        db.bookmarks,
        db.flashcards,
        db.readingHistory,
        db.collections,
        db.tags,
        db.annotations,
        db.activityEvents,
        db.studySessions,
        db.linkedFolders,
      ],
      async () => {
        await Promise.all([
          db.documents.clear(),
          db.pdfBlobs.clear(),
          db.readingProgress.clear(),
          db.notes.clear(),
          db.bookmarks.clear(),
          db.flashcards.clear(),
          db.readingHistory.clear(),
          db.collections.clear(),
          db.tags.clear(),
          db.annotations.clear(),
          db.activityEvents.clear(),
          db.studySessions.clear(),
          db.linkedFolders.clear(),
        ]);
      }
    );
    webFolderFilesRef.current.clear();
    syncedRootsRef.current.clear();
    setTabs([]);
    setActiveTabId(null);
    setPdfBuffers({});
    setActiveSession(null);
    await refreshAllData();
    notify('info', 'L’espace local HolyRead a été réinitialisé.');
  };

  const flashcardsDueCount = useMemo(() => {
    const now = Date.now();
    return flashcards.filter((f) => f.nextReviewAt <= now || f.needsReview).length;
  }, [flashcards]);

  return (
    <MotionConfig reducedMotion={settings.reduceAnimations ? 'always' : 'user'}>
      <div
        onDragOver={(e) => {
          if (e.dataTransfer?.types.includes('Files')) {
            e.preventDefault();
            setDragActive(true);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragActive(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer?.files?.length) {
            void handleFilesSelected(e.dataTransfer.files);
          }
        }}
        className="relative"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFilesSelected(e.target.files);
            }
            e.target.value = '';
          }}
          className="hidden"
        />

        <input
          ref={folderInputRef}
          type="file"
          multiple
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleWebFolderSelected(e.target.files);
            }
            e.target.value = '';
          }}
          className="hidden"
        />

        <AppShell
          currentRoute={route}
          onNavigate={navigateToRoute}
          theme={settings.theme}
          onToggleTheme={async () => {
            const updated = await settingsService.updateSettings({
              theme: settings.theme === 'dark' ? 'light' : 'dark',
            });
            setSettings(updated);
          }}
          onImportClick={() => fileInputRef.current?.click()}
          onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
          onOpenShortcutsHelp={() => setShortcutsHelpOpen(true)}
          shortcuts={settings.shortcuts}
          focusMode={focusMode}
          onExitFocusMode={() => setFocusMode(false)}
          sidebarMode={settings.sidebarMode ?? 'expanded'}
          onChangeSidebarMode={async (mode) => {
            const updated = await settingsService.updateSettings({ sidebarMode: mode });
            setSettings(updated);
          }}
          paperCrumpleIntensity={settings.paperCrumpleIntensity ?? 35}
          visualStyle={settings.visualStyle || 'paper'}
          showStudyTimer={settings.modulesVisibility?.studyTimer !== false}
          counts={{
            documents: documents.length,
            openTabs: tabs.length,
            notes: notes.length,
            favorites: documents.filter((d) => d.isFavorite).length,
            flashcardsDue: flashcardsDueCount,
          }}
          notifications={notifications}
          onMarkAllNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onClearNotifications={() => setNotifications([])}
          activeSession={activeSession}
          onTogglePauseSession={() =>
            setActiveSession((prev) => (prev ? { ...prev, paused: !prev.paused } : null))
          }
          onStopSession={handleStopSession}
        >
          {(route === 'home' ||
            route === 'library' ||
            route === 'favorites' ||
            route === 'organization' ||
            route === 'progress' ||
            route === 'history') && (
            <LibraryHomeHubView
              activeTab={libraryTab}
              onChangeTab={(tab) => {
                setLibraryTab(tab);
                if (tab === 'overview') setRoute('home');
                else if (tab === 'favorites') setRoute('favorites');
                else if (tab === 'collections') setRoute('organization');
                else if (tab === 'progress') setRoute('progress');
                else if (tab === 'history') setRoute('history');
                else setRoute('library');
              }}
              documents={documents}
              progressMap={progressMap}
              notes={notes}
              flashcards={flashcards}
              flashcardsDueCount={flashcardsDueCount}
              collections={collections}
              tags={tags}
              linkedFolders={linkedFolders}
              scanningFolderId={scanningFolderId}
              analytics={analytics}
              recentEvents={recentEvents}
              studySessions={studySessions}
              history={history}
              settings={settings}
              loadingSample={loadingSample}
              onImportClick={() => fileInputRef.current?.click()}
              onAddFolderClick={() => void handleAddFolderClick()}
              onRefreshFolder={(folder) => void handleRefreshFolder(folder)}
              onRefreshAllFolders={() => void handleRefreshAllFolders()}
              onRemoveLinkedFolder={(folderId) => void handleRemoveLinkedFolder(folderId)}
              onOpenLocalPdf={(folder, entry) => void handleOpenLocalPdf(folder, entry)}
              onCreateSamplePdf={handleCreateSamplePdf}
              onOpenDocument={(doc) => openDocumentInReader(doc)}
              onOpenNoteSource={handleOpenNoteSource}
              onNavigate={navigateToRoute}
              onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
              onStartStudySession={async (doc) => {
                await openDocumentInReader(doc);
                await handleStartSession(doc.id, doc.title);
              }}
              onUpdateGoals={handleUpdateGoals}
              onClearHistory={async () => {
                await libraryService.clearHistory();
                await refreshAllData();
                notify('info', 'Historique effacé.');
              }}
              onToggleFavorite={async (id) => {
                await libraryService.toggleFavorite(id);
                await refreshAllData();
              }}
              onUpdateDocumentCollections={async (id, collectionIds) => {
                await libraryService.updateDocumentCollections(id, collectionIds);
                await refreshAllData();
                notify('success', 'Collections du document mises à jour.');
              }}
              onUpdateDocumentTags={async (id, nextTags) => {
                await libraryService.updateDocumentTags(id, nextTags);
                await refreshAllData();
              }}
              onCreateCollectionQuick={async (name, color) => {
                await collectionsAndTagsService.createCollection({ name, color });
                await refreshAllData();
                notify('success', `Collection « ${name} » créée.`);
              }}
              onCreateCollectionFull={async (input) => {
                await collectionsAndTagsService.createCollection(input);
                await refreshAllData();
                notify('success', `Collection « ${input.name} » créée.`);
              }}
              onUpdateCollection={async (id, patch) => {
                await collectionsAndTagsService.updateCollection(id, patch);
                await refreshAllData();
                notify('success', 'Collection mise à jour.');
              }}
              onDeleteCollection={async (id) => {
                await collectionsAndTagsService.deleteCollection(id);
                await refreshAllData();
                notify('info', 'Collection supprimée.');
              }}
              onCreateTag={async (name) => {
                await collectionsAndTagsService.createTag(name);
                await refreshAllData();
                notify('success', `Tag #${name} créé.`);
              }}
              onDeleteTag={async (id) => {
                await collectionsAndTagsService.deleteTag(id);
                await refreshAllData();
                notify('info', 'Tag supprimé.');
              }}
              onRemoveDocument={async (id, removeNotes) => {
                await libraryService.removeFromLibrary(id, removeNotes);
                setTabs((prev) => prev.filter((t) => t.documentId !== id));
                await refreshAllData();
                notify('info', 'Document retiré de la bibliothèque.');
              }}
            />
          )}

          {route === 'reader' && (
            <Suspense fallback={<ViewLoadingFallback />}>
              <PdfReaderView
                tabs={tabs}
                activeTabId={activeTabId}
                documents={documents}
                collections={collections}
                pdfBuffers={pdfBuffers}
                settings={settings}
                focusMode={focusMode}
                onToggleFocusMode={() => setFocusMode((f) => !f)}
                onExitFocusMode={() => setFocusMode(false)}
                onSelectTab={setActiveTabId}
                onCloseTab={handleCloseTab}
                onUpdateTab={handleUpdateTab}
                onResolveResume={handleResolveResume}
                onImportClick={() => fileInputRef.current?.click()}
                onRequestFileReopen={(docId) => {
                  reopenTargetDocIdRef.current = docId;
                  fileInputRef.current?.click();
                }}
                onChangeReadingMode={async (docId, mode) => {
                  setTabs((prev) =>
                    prev.map((t) => (t.documentId === docId ? { ...t, readingMode: mode } : t))
                  );
                  setDocuments((prev) =>
                    prev.map((d) => (d.id === docId ? { ...d, readingMode: mode } : d))
                  );
                  await libraryService.updateReadingMode(docId, mode);
                  notify(
                    'info',
                    mode === 'novel'
                      ? 'Mode Roman activé pour ce livre.'
                      : 'Mode Cours PDF activé pour ce document.'
                  );
                }}
                onChangePdfTint={async (tint) => {
                  const updated = await settingsService.updateSettings({ pdfPageTint: tint });
                  setSettings(updated);
                }}
                onOpenCustomize={() => navigateToRoute('settings', { customizeTab: 'layout' })}
                notes={notes}
                bookmarks={bookmarks}
                annotations={annotations}
                onCreateNote={async (input) => {
                  const created = await notesService.createNote(input);
                  setActiveSession((sess) =>
                    sess && sess.documentId === input.documentId
                      ? { ...sess, notesCreated: sess.notesCreated + 1 }
                      : sess
                  );
                  await refreshAllData();
                  return created;
                }}
                onUpdateNote={async (id, patch) => {
                  const updated = await notesService.updateNote(id, patch);
                  await refreshAllData();
                  return updated;
                }}
                onDeleteNote={async (id) => {
                  await notesService.deleteNote(id);
                  await refreshAllData();
                }}
                onAddBookmark={async (docId, pageNumber, title) => {
                  await bookmarkService.addBookmark(docId, pageNumber, title);
                  await refreshAllData();
                  notify('success', `Signet enregistré pour la page ${pageNumber}.`);
                }}
                onRenameBookmark={async (id, title) => {
                  await bookmarkService.renameBookmark(id, title);
                  await refreshAllData();
                }}
                onDeleteBookmark={async (id) => {
                  await bookmarkService.removeBookmark(id);
                  await refreshAllData();
                }}
                onCreateAnnotation={async (input) => {
                  await annotationsService.create(input);
                  await activityService.logEvent('annotation_added', 'Annotation PDF enregistrée', {
                    detail: `Page ${input.pageNumber} · ${input.type}`,
                    documentId: input.documentId,
                  });
                  await refreshAllData();
                  notify('success', `Annotation ajoutée (page ${input.pageNumber}).`);
                }}
                onDeleteAnnotation={async (id) => {
                  await annotationsService.remove(id);
                  await refreshAllData();
                }}
                onNotify={(type, message) => notify(type, message)}
                activeSession={activeSession}
                onStartSession={handleStartSession}
                onTogglePauseSession={() =>
                  setActiveSession((prev) => (prev ? { ...prev, paused: !prev.paused } : null))
                }
                onStopSession={handleStopSession}
              />
            </Suspense>
          )}

          {(route === 'notes' || route === 'flashcards') && (
            <Suspense fallback={<ViewLoadingFallback />}>
              <NotesRevisionHubView
                activeTab={notesTab}
                onChangeTab={(tab) => {
                  setNotesTab(tab);
                  setRoute(tab === 'flashcards' ? 'flashcards' : 'notes');
                }}
                settings={settings}
                notes={notes}
                flashcards={flashcards}
                flashcardsDueCount={flashcardsDueCount}
                documents={documents}
                collections={collections}
                tags={tags}
                onCreateNote={async (input) => {
                  const created = await notesService.createNote(input);
                  await refreshAllData();
                  notify('success', 'Note enregistrée dans IndexedDB.');
                  return created;
                }}
                onUpdateNote={async (id, patch) => {
                  const updated = await notesService.updateNote(id, patch);
                  await refreshAllData();
                  return updated;
                }}
                onDeleteNote={async (id) => {
                  await notesService.deleteNote(id);
                  await refreshAllData();
                  notify('info', 'Note supprimée.');
                }}
                onCreateTag={async (name) => {
                  const tag = await collectionsAndTagsService.createTag(name);
                  await refreshAllData();
                  return tag;
                }}
                onCreateFlashcardFromNote={async (note) => {
                  await flashcardService.createFromNote(note);
                  await refreshAllData();
                  notify('success', `Fiche créée depuis « ${note.title} ».`);
                }}
                onOpenNoteSource={handleOpenNoteSource}
                onCreateFlashcard={async (input) => {
                  await flashcardService.create(input);
                  await refreshAllData();
                  notify('success', 'Fiche de révision créée.');
                }}
                onUpdateFlashcard={async (id, patch) => {
                  await flashcardService.update(id, patch);
                  await refreshAllData();
                  notify('success', 'Fiche mise à jour.');
                }}
                onReviewFlashcard={async (id, difficulty) => {
                  await flashcardService.recordReview(id, difficulty);
                  await refreshAllData();
                }}
                onDeleteFlashcard={async (id) => {
                  await flashcardService.remove(id);
                  await refreshAllData();
                  notify('info', 'Fiche supprimée.');
                }}
              />
            </Suspense>
          )}

          {route === 'settings' && (
            <Suspense fallback={<ViewLoadingFallback />}>
              <SettingsView
                settings={settings}
                collectionsCount={collections.length}
                tagsCount={tags.length}
                linkedFolders={linkedFolders}
                initialTab={customizeInitialTab}
                onUpdateSettings={async (patch) => {
                  const updated = await settingsService.updateSettings(patch);
                  setSettings(updated);
                }}
                onResetAppearance={async () => {
                  const reset = await settingsService.resetAppearanceSettings();
                  setSettings(reset);
                }}
                onResetSettings={async () => {
                  const reset = await settingsService.resetSettings();
                  setSettings(reset);
                  notify('info', 'Préférences réinitialisées.');
                }}
                onFullReset={handleFullReset}
                onNavigate={navigateToRoute}
                onDataChanged={refreshAllData}
                onNotify={(type, message) => notify(type, message)}
                onRecordingShortcutChange={setIsRecordingShortcut}
                onAddFolderClick={() => void handleAddFolderClick()}
                onRefreshFolder={(folder) => void handleRefreshFolder(folder)}
                onRemoveLinkedFolder={(folderId) => void handleRemoveLinkedFolder(folderId)}
              />
            </Suspense>
          )}
        </AppShell>

        {/* Drag & Drop Global Overlay */}
        {dragActive && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--hr-accent-soft)] backdrop-blur-xs">
            <div className="hr-card-lg border-dashed border-[var(--hr-accent)] px-10 py-8 text-center">
              <p className="font-display text-xl font-extrabold text-[var(--hr-text)]">
                Déposez votre document PDF ici
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--hr-text-muted)]">
                Ouverture immédiate et stockage local hors ligne
              </p>
            </div>
          </div>
        )}

        <GlobalSearchModal
          open={globalSearchOpen}
          onClose={() => setGlobalSearchOpen(false)}
          documents={documents}
          notes={notes}
          flashcards={flashcards}
          bookmarks={bookmarks}
          collections={collections}
          theme={settings.theme}
          onOpenDocument={(doc, targetPage) => openDocumentInReader(doc, { targetPage })}
          onOpenNoteSource={handleOpenNoteSource}
          onNavigate={(r) => navigateToRoute(r)}
          onImportClick={() => fileInputRef.current?.click()}
          onToggleTheme={async () => {
            const updated = await settingsService.updateSettings({
              theme: settings.theme === 'dark' ? 'light' : 'dark',
            });
            setSettings(updated);
          }}
          onOpenShortcutsHelp={() => {
            setGlobalSearchOpen(false);
            setShortcutsHelpOpen(true);
          }}
        />

        {shortcutsHelpOpen && (
          <Suspense fallback={null}>
            <ShortcutsHelpModal
              open={shortcutsHelpOpen}
              onClose={() => setShortcutsHelpOpen(false)}
              shortcuts={settings.shortcuts}
              onOpenSettingsShortcuts={() =>
                navigateToRoute('settings', { scrollToShortcuts: true })
              }
            />
          </Suspense>
        )}

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    </MotionConfig>
  );
}
