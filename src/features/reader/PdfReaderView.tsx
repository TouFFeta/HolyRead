import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  FileText,
  FolderOpen,
  Highlighter,
  Info,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  MoreHorizontal,
  NotebookPen,
  PanelLeft,
  PanelRight,
  Pause,
  Pin,
  Play,
  Plus,
  Quote,
  RotateCw,
  Scan,
  ScrollText,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Underline,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  NOTE_CATEGORIES,
  NoteCategory,
  type AnnotationType,
  type AppSettings,
  type BookmarkRecord,
  type CollectionRecord,
  type NormalizedRect,
  type NoteRecord,
  type OpenReaderTab,
  type PdfAnnotationRecord,
  type PdfDocumentRecord,
  type PdfOutlineItem,
  type PdfPageTint,
  type PdfSearchMatch,
  type ReadingExperienceMode,
  type SaveIndicatorState,
} from '../../types/holyread';
import { DEFAULT_MODULES_VISIBILITY, DEFAULT_TOOLBAR_VISIBILITY } from '../../database/db';
import {
  ContextualButton,
  IconButton,
  PrimaryButton,
  SecondaryButton,
  ToolbarButton,
} from '../../components/buttons/Buttons';
import {
  NoteFormattingToolbar,
  NoteMarkdownRenderer,
} from '../../components/notes/NoteMarkdownRenderer';
import { PaperClipSvg, WashiTapeStrip } from '../../components/decor/PaperEffects';
import { Modal } from '../../components/modals/Modal';
import type { ActiveSessionState } from '../../components/navigation/AppShell';
import {
  destroyPdfDocument,
  extractPdfOutline,
  generatePageThumbnail,
  loadPdfDocument,
  searchPdfFullText,
} from '../../services/pdf/pdfEngine';
import {
  DEFAULT_SHORTCUTS,
  formatShortcutLabel,
  isAllowedWhileEditing,
  isEditableTarget,
  matchesShortcut,
  SHORTCUT_DEFINITIONS,
  type ShortcutActionId,
} from '../../services/shortcuts/shortcutManager';
import {
  getDesktopFullscreenState,
  isTauriDesktop,
  setDesktopFullscreen,
  toggleDesktopFullscreen,
} from '../../services/desktop/tauriBridge';
import { PdfPageCanvas } from './PdfPageCanvas';

interface PdfReaderViewProps {
  tabs: OpenReaderTab[];
  activeTabId: string | null;
  documents: PdfDocumentRecord[];
  collections: CollectionRecord[];
  pdfBuffers: Record<string, ArrayBuffer>;
  settings: AppSettings;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onExitFocusMode?: () => void;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onUpdateTab: (tabId: string, patch: Partial<OpenReaderTab>) => void;
  onResolveResume: (tabId: string, action: 'resume' | 'restart') => void;
  onImportClick: () => void;
  onRequestFileReopen: (documentId: string) => void;
  onChangeReadingMode?: (documentId: string, mode: ReadingExperienceMode) => void;
  onChangePdfTint?: (tint: PdfPageTint) => void;
  onOpenCustomize?: () => void;
  notes: NoteRecord[];
  bookmarks: BookmarkRecord[];
  annotations: PdfAnnotationRecord[];
  onCreateNote: (input: {
    title: string;
    content: string;
    category: NoteCategory;
    documentId: string;
    documentName: string;
    pageNumber: number;
    pinnedToRemember?: boolean;
  }) => Promise<NoteRecord>;
  onUpdateNote: (id: string, patch: Partial<NoteRecord>) => Promise<NoteRecord>;
  onDeleteNote: (id: string) => Promise<void>;
  onAddBookmark: (documentId: string, pageNumber: number, title?: string) => Promise<void>;
  onRenameBookmark: (id: string, title: string) => Promise<void>;
  onDeleteBookmark: (id: string) => Promise<void>;
  onCreateAnnotation: (input: {
    documentId: string;
    pageNumber: number;
    type: AnnotationType;
    text: string;
    comment?: string;
    rects: NormalizedRect[];
  }) => Promise<void>;
  onDeleteAnnotation: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  activeSession: ActiveSessionState | null;
  onStartSession: (docId: string, docTitle: string) => void;
  onTogglePauseSession: () => void;
  onStopSession: () => void;
}

type LeftTab = 'thumbnails' | 'outline' | 'bookmarks';
type RightTab = 'notes' | 'annotations' | 'remember' | 'info';

interface SelectionSnapshot {
  text: string;
  pageNumber: number;
  rects: NormalizedRect[];
  menuTop: number;
  menuLeft: number;
}

function formatChrono(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PdfReaderView: React.FC<PdfReaderViewProps> = ({
  tabs,
  activeTabId,
  documents,
  collections,
  pdfBuffers,
  settings,
  focusMode,
  onToggleFocusMode,
  onExitFocusMode,
  onSelectTab,
  onCloseTab,
  onUpdateTab,
  onResolveResume,
  onImportClick,
  onRequestFileReopen,
  onChangeReadingMode,
  onChangePdfTint,
  onOpenCustomize,
  notes,
  bookmarks,
  annotations,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onAddBookmark,
  onRenameBookmark,
  onDeleteBookmark,
  onCreateAnnotation,
  onDeleteAnnotation,
  onNotify,
  activeSession,
  onStartSession,
  onTogglePauseSession,
  onStopSession,
}) => {
  const activeTab = tabs.find((t) => t.tabId === activeTabId) || null;
  const activeDoc = activeTab
    ? documents.find((d) => d.id === activeTab.documentId) || null
    : null;
  const activeBuffer = activeTab ? pdfBuffers[activeTab.documentId] : undefined;

  const toolbarVis = {
    ...DEFAULT_TOOLBAR_VISIBILITY,
    ...(settings.toolbarVisibility ?? {}),
  };
  const modulesVis = {
    ...DEFAULT_MODULES_VISIBILITY,
    ...(settings.modulesVisibility ?? {}),
  };
  const toolbarPosition = settings.readerToolbarPosition ?? 'top';
  const readingMode: ReadingExperienceMode =
    activeTab?.readingMode ?? activeDoc?.readingMode ?? settings.defaultReadingMode ?? 'course';
  const isNovelMode = readingMode === 'novel';

  const readerRootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const quickNoteTitleRef = useRef<HTMLInputElement | null>(null);
  const quickNoteRef = useRef<HTMLTextAreaElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 880, height: 700 });

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [outline, setOutline] = useState<PdfOutlineItem[]>([]);
  const [pageThumbs, setPageThumbs] = useState<Record<number, string>>({});

  const [pageInput, setPageInput] = useState('1');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [autoHideVisible, setAutoHideVisible] = useState(true);

  const [leftOpen, setLeftOpen] = useState(false);
  const [leftWidth, setLeftWidth] = useState(232);
  const [leftTab, setLeftTab] = useState<LeftTab>('thumbnails');

  const [rightOpen, setRightOpen] = useState(true);
  const [rightWidth, setRightWidth] = useState(336);
  const [rightTab, setRightTab] = useState<RightTab>('notes');

  // Search state (Ctrl+F)
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [lastSearchedQuery, setLastSearchedQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<PdfSearchMatch[]>([]);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [searching, setSearching] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  // Notes quick editor + crumple-exit animation state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<NoteCategory>(NoteCategory.Definition);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [deletingNoteIds, setDeletingNoteIds] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<SaveIndicatorState>('idle');
  const saveTimerRef = useRef<number | null>(null);

  // Text selection snapshot + comment modal
  const [selectionSnap, setSelectionSnap] = useState<SelectionSnapshot | null>(null);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [commentInput, setCommentInput] = useState('');

  // Bookmark rename inline
  const [renamingBmId, setRenamingBmId] = useState<string | null>(null);
  const [renamingBmTitle, setRenamingBmTitle] = useState('');

  const shortcuts = settings.shortcuts ?? DEFAULT_SHORTCUTS;
  const getCombo = (id: ShortcutActionId) => shortcuts[id] || DEFAULT_SHORTCUTS[id];
  const getHint = (id: ShortcutActionId) => formatShortcutLabel(getCombo(id));

  // Keep rightTab valid when switching to Mode Roman
  useEffect(() => {
    if (isNovelMode && (rightTab === 'annotations' || rightTab === 'remember')) {
      setRightTab('notes');
    }
  }, [isNovelMode, rightTab]);

  // Auto-hide toolbar hover logic
  useEffect(() => {
    if (toolbarPosition !== 'auto-hide') {
      setAutoHideVisible(true);
      return;
    }
    setAutoHideVisible(true);
    const t = window.setTimeout(() => setAutoHideVisible(false), 2600);
    return () => window.clearTimeout(t);
  }, [toolbarPosition, activeTab?.tabId]);

  // Observe center scroll viewport size (debounced 100 ms)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let resizeDebounceTimer: number | null = null;

    const updateSize = (width: number, height: number) => {
      const nextW = Math.round(width);
      const nextH = Math.round(height);
      if (nextW > 120 && nextH > 120) {
        setViewportSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      }
    };

    const measureNow = () => {
      const rect = el.getBoundingClientRect();
      updateSize(rect.width, rect.height);
    };

    const scheduleMeasure = (width?: number, height?: number) => {
      if (resizeDebounceTimer !== null) {
        window.clearTimeout(resizeDebounceTimer);
      }
      resizeDebounceTimer = window.setTimeout(() => {
        resizeDebounceTimer = null;
        if (typeof width === 'number' && typeof height === 'number') {
          updateSize(width, height);
        } else {
          measureNow();
        }
      }, 100);
    };

    measureNow();
    const ro = new ResizeObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) {
        scheduleMeasure(last.contentRect.width, last.contentRect.height);
      }
    });
    ro.observe(el);
    const onWindowResize = () => scheduleMeasure();
    window.addEventListener('resize', onWindowResize);
    return () => {
      if (resizeDebounceTimer !== null) {
        window.clearTimeout(resizeDebounceTimer);
      }
      ro.disconnect();
      window.removeEventListener('resize', onWindowResize);
    };
  }, [activeTab?.tabId, leftOpen, rightOpen, leftWidth, rightWidth, focusMode, isFullscreen]);

  // Load PDF document
  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;

    if (!activeTab || !activeBuffer) {
      setPdfDoc(null);
      setOutline([]);
      setPageThumbs({});
      setPdfError(null);
      return;
    }

    setLoadingPdf(true);
    setPdfError(null);
    setSearchMatches([]);
    setLastSearchedQuery('');
    setPageThumbs({});

    loadPdfDocument(activeBuffer)
      .then(async (doc) => {
        if (cancelled) {
          await destroyPdfDocument(doc);
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        if (doc.numPages !== activeTab.pageCount) {
          onUpdateTab(activeTab.tabId, { pageCount: doc.numPages });
        }
        const toc = await extractPdfOutline(doc);
        if (!cancelled) setOutline(toc);
      })
      .catch((err) => {
        if (!cancelled) {
          setPdfError(
            err instanceof Error ? err.message : 'Erreur lors du chargement du document PDF.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPdf(false);
      });

    return () => {
      cancelled = true;
      if (loadedDoc) {
        void destroyPdfDocument(loadedDoc);
      }
    };
  }, [activeTab?.documentId, activeBuffer]);

  // Lazily generate left-panel page thumbnails
  useEffect(() => {
    if (!pdfDoc || !leftOpen || leftTab !== 'thumbnails' || !activeTab) return;
    let cancelled = false;

    const start = Math.max(1, activeTab.currentPage - 4);
    const end = Math.min(pdfDoc.numPages, activeTab.currentPage + 8);

    (async () => {
      for (let p = start; p <= end; p++) {
        if (cancelled || pageThumbs[p]) continue;
        const url = await generatePageThumbnail(pdfDoc, p, 140);
        if (!cancelled && url) {
          setPageThumbs((prev) => (prev[p] ? prev : { ...prev, [p]: url }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, leftOpen, leftTab, activeTab?.currentPage]);

  useEffect(() => {
    if (activeTab) {
      setPageInput(String(activeTab.currentPage));
    }
  }, [activeTab?.currentPage, activeTab?.tabId]);

  useEffect(() => {
    let active = true;
    void getDesktopFullscreenState()
      .then((fs) => {
        if (active) setIsFullscreen(fs);
      })
      .catch(() => {});

    const onFsChange = () => {
      if (!isTauriDesktop()) {
        setIsFullscreen(Boolean(document.fullscreenElement));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);

    let unlistenResize: (() => void) | null = null;
    if (isTauriDesktop()) {
      void import('@tauri-apps/api/window')
        .then(({ getCurrentWindow }) =>
          getCurrentWindow().onResized(() => {
            void getDesktopFullscreenState()
              .then((fs) => {
                if (active) setIsFullscreen(fs);
              })
              .catch(() => {});
          })
        )
        .then((unlisten) => {
          if (active) unlistenResize = unlisten;
          else unlisten();
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      document.removeEventListener('fullscreenchange', onFsChange);
      unlistenResize?.();
    };
  }, []);

  // Capture normalized selection coordinates
  useEffect(() => {
    const captureSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        setSelectionSnap(null);
        return;
      }
      const text = sel.toString().trim();
      if (text.length < 2 || text.length > 1500) {
        setSelectionSnap(null);
        return;
      }
      const range = sel.getRangeAt(0);
      const anchorNode = range.commonAncestorContainer;
      const el =
        anchorNode instanceof HTMLElement ? anchorNode : anchorNode.parentElement;
      const pageEl = el?.closest('.hr-pdf-page') as HTMLElement | null;
      if (!pageEl) {
        setSelectionSnap(null);
        return;
      }

      const pageRect = pageEl.getBoundingClientRect();
      const rangeRect = range.getBoundingClientRect();
      const pageNumAttr = Number(pageEl.dataset.pageNumber || activeTab?.currentPage || 1);
      const rawRects = Array.from(range.getClientRects()).filter(
        (r) => r.width > 1 && r.height > 1
      );

      const normalizedRects: NormalizedRect[] = rawRects.map((r) => ({
        x: Math.max(0, Math.min(1, (r.left - pageRect.left) / pageRect.width)),
        y: Math.max(0, Math.min(1, (r.top - pageRect.top) / pageRect.height)),
        width: Math.max(0.005, Math.min(1, r.width / pageRect.width)),
        height: Math.max(0.005, Math.min(1, r.height / pageRect.height)),
      }));

      const menuWidth = isNovelMode ? 310 : 390;
      const menuHeight = 56;
      const preferredTop = rangeRect.top - menuHeight - 10;
      const menuTop =
        preferredTop > 70
          ? preferredTop
          : Math.min(window.innerHeight - menuHeight - 16, rangeRect.bottom + 10);
      const menuLeft = Math.max(
        16,
        Math.min(
          window.innerWidth - menuWidth - 16,
          rangeRect.left + rangeRect.width / 2 - menuWidth / 2
        )
      );

      setSelectionSnap({
        text,
        pageNumber: pageNumAttr,
        rects: normalizedRects,
        menuTop,
        menuLeft,
      });
    };

    document.addEventListener('mouseup', captureSelection);
    return () => document.removeEventListener('mouseup', captureSelection);
  }, [activeTab?.currentPage, isNovelMode]);

  const startResizeLeft = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = leftWidth;
    const onMove = (ev: MouseEvent) => {
      setLeftWidth(Math.max(180, Math.min(360, startW + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResizeRight = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = rightWidth;
    const onMove = (ev: MouseEvent) => {
      setRightWidth(Math.max(260, Math.min(480, startW - (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const exitFullscreen = useCallback(async () => {
    try {
      const next = await setDesktopFullscreen(false);
      setIsFullscreen(next);
    } catch {
      setIsFullscreen(false);
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      const next = await toggleDesktopFullscreen(readerRootRef.current);
      setIsFullscreen(next);
    } catch {
      onToggleFocusMode();
    }
  }, [onToggleFocusMode]);

  const jumpToPage = useCallback(
    (targetPage: number) => {
      if (!activeTab) return;
      const clamped = Math.max(1, Math.min(activeTab.pageCount, targetPage));
      onUpdateTab(activeTab.tabId, { currentPage: clamped });
      if (activeTab.displayMode === 'continuous' && scrollContainerRef.current) {
        const el = scrollContainerRef.current.querySelector(
          `[data-page-number="${clamped}"]`
        ) as HTMLElement | null;
        if (el) {
          el.scrollIntoView({
            behavior: settings.reduceAnimations ? 'auto' : 'smooth',
            block: 'start',
          });
        }
      }
    },
    [activeTab, onUpdateTab, settings.reduceAnimations]
  );

  const handleVisiblePageChange = useCallback(
    (visiblePage: number) => {
      if (!activeTab || activeTab.displayMode !== 'continuous') return;
      if (visiblePage !== activeTab.currentPage) {
        onUpdateTab(activeTab.tabId, { currentPage: visiblePage });
      }
    },
    [activeTab, onUpdateTab]
  );

  const runSearch = async (query: string) => {
    searchAbortRef.current?.abort();
    const clean = query.trim();
    if (!pdfDoc || !clean) {
      setSearchMatches([]);
      setLastSearchedQuery('');
      setActiveMatchIndex(0);
      return;
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setSearching(true);
    try {
      const results = await searchPdfFullText(pdfDoc, clean, undefined, controller.signal);
      if (!controller.signal.aborted) {
        setSearchMatches(results);
        setLastSearchedQuery(clean);
        setActiveMatchIndex(0);
        if (results.length > 0) jumpToPage(results[0].pageNumber);
      }
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  };

  const navigateMatch = (delta: number) => {
    if (searchMatches.length === 0) return;
    const nextIdx = (activeMatchIndex + delta + searchMatches.length) % searchMatches.length;
    setActiveMatchIndex(nextIdx);
    jumpToPage(searchMatches[nextIdx].pageNumber);
  };

  const docBookmarks = activeTab
    ? bookmarks.filter((b) => b.documentId === activeTab.documentId)
    : [];

  const handleToggleBookmarkCurrentPage = useCallback(async () => {
    if (!activeTab) return;
    const existing = docBookmarks.find((b) => b.pageNumber === activeTab.currentPage);
    if (existing) {
      await onDeleteBookmark(existing.id);
      onNotify(
        'info',
        isNovelMode
          ? `Marque-page retiré de la page ${activeTab.currentPage}.`
          : `Signet retiré de la page ${activeTab.currentPage}.`
      );
    } else {
      await onAddBookmark(
        activeTab.documentId,
        activeTab.currentPage,
        isNovelMode ? `Marque-page · p. ${activeTab.currentPage}` : `Page ${activeTab.currentPage}`
      );
      onNotify(
        'success',
        isNovelMode
          ? `Marque-page posé à la page ${activeTab.currentPage}.`
          : `Page ${activeTab.currentPage} ajoutée aux signets.`
      );
    }
  }, [activeTab, docBookmarks, isNovelMode, onAddBookmark, onDeleteBookmark, onNotify]);

  const handleSwitchReadingMode = useCallback(
    (nextMode: ReadingExperienceMode) => {
      if (!activeTab) return;
      onUpdateTab(activeTab.tabId, { readingMode: nextMode });
      onChangeReadingMode?.(activeTab.documentId, nextMode);
    },
    [activeTab, onUpdateTab, onChangeReadingMode]
  );

  // Reader Keyboard Shortcuts
  useEffect(() => {
    if (!activeTab) return;

    const defById = new Map(SHORTCUT_DEFINITIONS.map((d) => [d.id, d]));
    const matches = (e: KeyboardEvent, id: ShortcutActionId): boolean => {
      const def = defById.get(id);
      return matchesShortcut(e, getCombo(id), def?.secondaryCombos);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const editing = isEditableTarget(e.target);

      const guard = (id: ShortcutActionId): boolean => {
        if (!editing) return true;
        return isAllowedWhileEditing(e, defById.get(id));
      };

      if (matches(e, 'escape')) {
        if (zoomMenuOpen) {
          e.preventDefault();
          setZoomMenuOpen(false);
          return;
        }
        if (moreMenuOpen) {
          e.preventDefault();
          setMoreMenuOpen(false);
          return;
        }
        if (commentModalOpen) return;
        if (selectionSnap) {
          e.preventDefault();
          setSelectionSnap(null);
          window.getSelection()?.removeAllRanges();
          return;
        }
        if (searchOpen) {
          e.preventDefault();
          setSearchOpen(false);
          setSearchMatches([]);
          setSearchInput('');
          return;
        }
        if (isFullscreen || document.fullscreenElement) {
          e.preventDefault();
          void exitFullscreen();
          return;
        }
        if (focusMode) {
          e.preventDefault();
          if (onExitFocusMode) onExitFocusMode();
          else onToggleFocusMode();
          return;
        }
        return;
      }

      if (guard('findInPdf') && matches(e, 'findInPdf')) {
        e.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 30);
        return;
      }

      if (guard('fullscreen') && matches(e, 'fullscreen')) {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (guard('toggleBookmark') && matches(e, 'toggleBookmark')) {
        e.preventDefault();
        void handleToggleBookmarkCurrentPage();
        return;
      }

      if (guard('quickNote') && matches(e, 'quickNote')) {
        e.preventDefault();
        setRightOpen(true);
        setRightTab('notes');
        window.setTimeout(() => quickNoteTitleRef.current?.focus(), 40);
        return;
      }

      if (guard('closeTab') && matches(e, 'closeTab')) {
        e.preventDefault();
        onCloseTab(activeTab.tabId);
        return;
      }

      if (guard('zoomIn') && matches(e, 'zoomIn')) {
        e.preventDefault();
        onUpdateTab(activeTab.tabId, {
          zoomMode: 'custom',
          zoom: Math.min(3.5, Number((activeTab.zoom + 0.15).toFixed(2))),
        });
        return;
      }

      if (guard('zoomOut') && matches(e, 'zoomOut')) {
        e.preventDefault();
        onUpdateTab(activeTab.tabId, {
          zoomMode: 'custom',
          zoom: Math.max(0.5, Number((activeTab.zoom - 0.15).toFixed(2))),
        });
        return;
      }

      if (guard('zoomReset') && matches(e, 'zoomReset')) {
        e.preventDefault();
        onUpdateTab(activeTab.tabId, { zoomMode: 'custom', zoom: 1 });
        return;
      }

      if (guard('fitWidth') && matches(e, 'fitWidth')) {
        e.preventDefault();
        onUpdateTab(activeTab.tabId, { zoomMode: 'fit-width' });
        return;
      }

      if (guard('fitPage') && matches(e, 'fitPage')) {
        e.preventDefault();
        onUpdateTab(activeTab.tabId, { zoomMode: 'fit-page' });
        return;
      }

      if (guard('rotate') && matches(e, 'rotate')) {
        e.preventDefault();
        onUpdateTab(activeTab.tabId, { rotation: (activeTab.rotation + 90) % 360 });
        return;
      }

      if (guard('prevPage') && matches(e, 'prevPage')) {
        e.preventDefault();
        jumpToPage(activeTab.currentPage - 1);
        return;
      }

      if (guard('nextPage') && matches(e, 'nextPage')) {
        e.preventDefault();
        jumpToPage(activeTab.currentPage + 1);
        return;
      }

      if (guard('firstPage') && matches(e, 'firstPage')) {
        e.preventDefault();
        jumpToPage(1);
        return;
      }

      if (guard('lastPage') && matches(e, 'lastPage')) {
        e.preventDefault();
        jumpToPage(activeTab.pageCount);
        return;
      }

      if (guard('scrollOrTurnPrev') && matches(e, 'scrollOrTurnPrev')) {
        e.preventDefault();
        const container = scrollContainerRef.current;
        if (!container) {
          jumpToPage(activeTab.currentPage - 1);
          return;
        }
        const atTop = container.scrollTop <= 2;
        if (atTop) {
          jumpToPage(activeTab.currentPage - 1);
        } else {
          container.scrollBy({
            top: -160,
            behavior: settings.reduceAnimations ? 'auto' : 'smooth',
          });
        }
        return;
      }

      if (guard('scrollOrTurnNext') && matches(e, 'scrollOrTurnNext')) {
        e.preventDefault();
        const container = scrollContainerRef.current;
        if (!container) {
          jumpToPage(activeTab.currentPage + 1);
          return;
        }
        const atBottom =
          container.scrollTop + container.clientHeight >= container.scrollHeight - 2;
        if (atBottom) {
          jumpToPage(activeTab.currentPage + 1);
        } else {
          container.scrollBy({
            top: 160,
            behavior: settings.reduceAnimations ? 'auto' : 'smooth',
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTab,
    shortcuts,
    zoomMenuOpen,
    moreMenuOpen,
    commentModalOpen,
    selectionSnap,
    searchOpen,
    focusMode,
    isFullscreen,
    exitFullscreen,
    onExitFocusMode,
    onToggleFocusMode,
    toggleFullscreen,
    handleToggleBookmarkCurrentPage,
    onCloseTab,
    onUpdateTab,
    jumpToPage,
    settings.reduceAnimations,
  ]);

  const triggerAutoSave = (id: string, patch: Partial<NoteRecord>) => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaveState('saving');
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await onUpdateNote(id, patch);
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 320);
  };

  const handleDeleteNoteWithCrumple = (id: string) => {
    if (settings.reduceAnimations || settings.animationIntensity === 'none') {
      void onDeleteNote(id);
      return;
    }
    setDeletingNoteIds((prev) => [...prev, id]);
    window.setTimeout(() => {
      void onDeleteNote(id).finally(() => {
        setDeletingNoteIds((prev) => prev.filter((item) => item !== id));
      });
    }, 220);
  };

  const handleCreateQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab || (!noteTitle.trim() && !noteContent.trim())) return;
    setSaveState('saving');
    try {
      const created = await onCreateNote({
        title:
          noteTitle.trim() ||
          (isNovelMode
            ? `Passage p. ${activeTab.currentPage}`
            : `Note page ${activeTab.currentPage}`),
        content: noteContent.trim(),
        category: isNovelMode ? NoteCategory.Quote : noteCategory,
        documentId: activeTab.documentId,
        documentName: activeTab.title,
        pageNumber: activeTab.currentPage,
      });
      setSaveState('saved');
      setNoteTitle('');
      setNoteContent('');
      setEditingNoteId(created.id);
    } catch {
      setSaveState('error');
    }
  };

  const applySelectionAction = async (
    action: 'copy' | 'highlight' | 'underline' | 'comment' | 'note' | 'definition' | 'remember'
  ) => {
    if (!selectionSnap || !activeTab) return;
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(selectionSnap.text);
        onNotify('info', 'Texte copié dans le presse-papiers.');
      } catch {
        onNotify('error', 'Impossible d’accéder au presse-papiers.');
      }
      setSelectionSnap(null);
      return;
    }

    if (action === 'highlight' || action === 'underline') {
      await onCreateAnnotation({
        documentId: activeTab.documentId,
        pageNumber: selectionSnap.pageNumber,
        type: action,
        text: selectionSnap.text,
        rects: selectionSnap.rects,
      });
      onNotify('success', action === 'highlight' ? 'Passage surligné.' : 'Passage souligné.');
      window.getSelection()?.removeAllRanges();
      setSelectionSnap(null);
      return;
    }

    if (action === 'comment') {
      setCommentInput('');
      setCommentModalOpen(true);
      return;
    }

    if (action === 'definition' || action === 'remember') {
      const isDef = action === 'definition';
      await onCreateNote({
        title: isDef
          ? `Définition (p. ${selectionSnap.pageNumber})`
          : `À retenir (p. ${selectionSnap.pageNumber})`,
        content: selectionSnap.text,
        category: isDef ? NoteCategory.Definition : NoteCategory.ImportantInfo,
        documentId: activeTab.documentId,
        documentName: activeTab.title,
        pageNumber: selectionSnap.pageNumber,
        pinnedToRemember: true,
      });
      setRightOpen(true);
      setRightTab(isDef ? 'notes' : 'remember');
      onNotify(
        'success',
        isDef ? 'Définition enregistrée avec la page source.' : 'Ajouté à « À retenir ».'
      );
      window.getSelection()?.removeAllRanges();
      setSelectionSnap(null);
      return;
    }

    if (action === 'note') {
      setRightOpen(true);
      setRightTab('notes');
      setNoteTitle(
        isNovelMode
          ? `Citation p. ${selectionSnap.pageNumber}`
          : `Extrait p. ${selectionSnap.pageNumber}`
      );
      setNoteContent(`> ${selectionSnap.text}\n\n`);
      window.getSelection()?.removeAllRanges();
      setSelectionSnap(null);
      window.setTimeout(() => {
        quickNoteRef.current?.focus();
      }, 40);
    }
  };

  const docNotes = useMemo(
    () => (activeTab ? notes.filter((n) => n.documentId === activeTab.documentId) : []),
    [activeTab?.documentId, notes]
  );

  const docAnnotations = useMemo(
    () => (activeTab ? annotations.filter((a) => a.documentId === activeTab.documentId) : []),
    [activeTab?.documentId, annotations]
  );

  const docRememberNotes = useMemo(
    () => docNotes.filter((n) => n.pinnedToRemember || n.isFavorite),
    [docNotes]
  );

  const docCollections = useMemo(
    () => (activeDoc ? collections.filter((c) => activeDoc.collectionIds.includes(c.id)) : []),
    [activeDoc, collections]
  );

  const handleSelectAnnotation = useCallback(() => {
    setRightOpen(true);
    setRightTab(isNovelMode ? 'notes' : 'annotations');
  }, [isNovelMode]);

  if (tabs.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center hr-page-enter">
        <div className="hr-card-lg max-w-md p-8">
          <FolderOpen className="hr-accent-text mx-auto h-10 w-10" />
          <h2 className="font-display mt-4 text-xl font-bold text-[var(--hr-text)]">
            Lecteur prêt
          </h2>
          <p className="mt-1.5 text-sm text-[var(--hr-text-muted)]">
            Ouvrez un PDF depuis votre Bibliothèque ou glissez-déposez un document ici pour commencer à lire.
          </p>
          <div className="mt-5 flex justify-center">
            <PrimaryButton onClick={onImportClick} icon={<Plus className="h-4 w-4" />}>
              Ouvrir PDF ({getHint('openPdf')})
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  const isCurrentPageBookmarked = activeTab
    ? docBookmarks.some((b) => b.pageNumber === activeTab.currentPage)
    : false;

  const isSessionForActiveDoc =
    activeSession && activeTab && activeSession.documentId === activeTab.documentId;

  const readingPct = activeTab
    ? Math.max(1, Math.min(100, Math.round((activeTab.currentPage / activeTab.pageCount) * 100)))
    : 0;

  const zoomPercentLabel =
    activeTab?.zoomMode === 'fit-width'
      ? `${Math.round((activeTab?.zoom ?? 1) * 100)} %`
      : activeTab?.zoomMode === 'fit-page'
        ? 'Page'
        : `${Math.round((activeTab?.zoom ?? 1) * 100)} %`;

  const renderFloatingToolbar = () => {
    if (!activeTab) return null;

    const isBottom = toolbarPosition === 'bottom';
    const isAutoHide = toolbarPosition === 'auto-hide';

    return (
      <div
        onMouseEnter={() => isAutoHide && setAutoHideVisible(true)}
        onMouseLeave={() =>
          isAutoHide && !moreMenuOpen && !zoomMenuOpen && setAutoHideVisible(false)
        }
        className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 transition-all duration-200 ${
          isBottom ? 'bottom-4' : 'top-3.5'
        } ${
          isAutoHide && !autoHideVisible
            ? 'opacity-15 -translate-y-1 hover:opacity-100 hover:translate-y-0'
            : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="pointer-events-auto relative flex max-w-[94vw] items-center gap-0.5 rounded-2xl border border-[var(--hr-border)] bg-[var(--hr-surface)]/96 px-2 py-1 shadow-[0_8px_24px_rgba(31,35,46,0.10),0_1px_3px_rgba(31,35,46,0.05)] backdrop-blur-sm">
          {/* Segment 1 : [ ‹ 24 / 312 › ] */}
          <ToolbarButton
            icon={<ChevronLeft className="h-3.5 w-3.5" />}
            title={`Page précédente (${getHint('prevPage')})`}
            aria-label="Page précédente"
            disabled={activeTab.currentPage <= 1}
            onClick={() => jumpToPage(activeTab.currentPage - 1)}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseInt(pageInput, 10);
              if (!Number.isNaN(parsed)) jumpToPage(parsed);
            }}
            className="flex items-center gap-1 text-xs font-medium text-[var(--hr-text-muted)]"
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Numéro de page"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) jumpToPage(parsed);
                else setPageInput(String(activeTab.currentPage));
              }}
              className="hr-drawn-input w-10 rounded-md border-[var(--hr-border-soft)] bg-[var(--hr-bg)]/80 px-1 py-0.5 text-center font-mono text-xs font-semibold tabular-nums"
            />
            <span className="font-mono text-xs tabular-nums">/ {activeTab.pageCount}</span>
          </form>
          <ToolbarButton
            icon={<ChevronRight className="h-3.5 w-3.5" />}
            title={`Page suivante (${getHint('nextPage')})`}
            aria-label="Page suivante"
            disabled={activeTab.currentPage >= activeTab.pageCount}
            onClick={() => jumpToPage(activeTab.currentPage + 1)}
          />

          {/* Segment 2 : [ 🔍+ 100% ] avec menu popover */}
          {toolbarVis.zoom && (
            <>
              <div className="mx-1 h-4 w-[1px] bg-[var(--hr-border-soft)]" />
              <div className="relative">
                <button
                  type="button"
                  aria-label="Zoom"
                  aria-expanded={zoomMenuOpen}
                  title="Options de zoom"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setZoomMenuOpen((o) => !o);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                    zoomMenuOpen
                      ? 'hr-accent-soft text-[var(--hr-accent)]'
                      : 'text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]'
                  }`}
                >
                  <ZoomIn className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
                  <span className="font-mono tabular-nums">{zoomPercentLabel}</span>
                </button>

                {zoomMenuOpen && (
                  <div
                    className={`absolute left-1/2 -translate-x-1/2 ${
                      isBottom ? 'bottom-full mb-2' : 'top-full mt-2'
                    } z-40 w-56 rounded-2xl border border-[var(--hr-border)] bg-[var(--hr-surface)] p-2.5 shadow-[0_14px_34px_rgba(31,35,46,0.16)]`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <ToolbarButton
                        icon={<ZoomOut className="h-3.5 w-3.5" />}
                        title={`Zoom arrière (${getHint('zoomOut')})`}
                        aria-label="Zoom arrière"
                        onClick={() =>
                          onUpdateTab(activeTab.tabId, {
                            zoomMode: 'custom',
                            zoom: Math.max(0.5, Number((activeTab.zoom - 0.15).toFixed(2))),
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateTab(activeTab.tabId, { zoomMode: 'custom', zoom: 1 });
                          setZoomMenuOpen(false);
                        }}
                        className="rounded-lg px-2 py-1 font-mono text-xs font-bold text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]"
                      >
                        100 %
                      </button>
                      <ToolbarButton
                        icon={<ZoomIn className="h-3.5 w-3.5" />}
                        title={`Zoom avant (${getHint('zoomIn')})`}
                        aria-label="Zoom avant"
                        onClick={() =>
                          onUpdateTab(activeTab.tabId, {
                            zoomMode: 'custom',
                            zoom: Math.min(3.5, Number((activeTab.zoom + 0.15).toFixed(2))),
                          })
                        }
                      />
                    </div>
                    {toolbarVis.fit && (
                      <div className="mt-2 grid grid-cols-2 gap-1 border-t border-[var(--hr-border-soft)] pt-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTab(activeTab.tabId, { zoomMode: 'fit-width' });
                            setZoomMenuOpen(false);
                          }}
                          className={`rounded-lg border px-2 py-1 font-semibold ${
                            activeTab.zoomMode === 'fit-width'
                              ? 'border-[var(--hr-accent)]/50 hr-accent-soft text-[var(--hr-accent)]'
                              : 'border-[var(--hr-border-soft)] text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]'
                          }`}
                        >
                          Largeur
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTab(activeTab.tabId, { zoomMode: 'fit-page' });
                            setZoomMenuOpen(false);
                          }}
                          className={`rounded-lg border px-2 py-1 font-semibold ${
                            activeTab.zoomMode === 'fit-page'
                              ? 'border-[var(--hr-accent)]/50 hr-accent-soft text-[var(--hr-accent)]'
                              : 'border-[var(--hr-border-soft)] text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]'
                          }`}
                        >
                          Page
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Segment 3 : [ 🔍 ] [ Signet ] [ Plein écran ] */}
          {(toolbarVis.search || toolbarVis.bookmark || toolbarVis.fullscreen) && (
            <div className="mx-1 h-4 w-[1px] bg-[var(--hr-border-soft)]" />
          )}

          {toolbarVis.search && (
            <ToolbarButton
              icon={<Search className="h-3.5 w-3.5" />}
              active={searchOpen}
              title={`Rechercher (${getHint('findInPdf')})`}
              aria-label="Rechercher dans le PDF"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                window.setTimeout(() => searchInputRef.current?.focus(), 40);
              }}
            />
          )}

          {toolbarVis.bookmark && (
            <ToolbarButton
              icon={
                <Bookmark
                  className={`h-3.5 w-3.5 ${
                    isCurrentPageBookmarked ? 'fill-current text-[#D9786C]' : ''
                  }`}
                />
              }
              active={isCurrentPageBookmarked}
              title={
                isNovelMode
                  ? `Marque-page (${getHint('toggleBookmark')})`
                  : `Signet (${getHint('toggleBookmark')})`
              }
              aria-label={isNovelMode ? 'Marque-page' : 'Signet'}
              onClick={() => void handleToggleBookmarkCurrentPage()}
            />
          )}

          {toolbarVis.fullscreen && (
            <ToolbarButton
              icon={
                isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )
              }
              title={`Plein écran (${getHint('fullscreen')})`}
              aria-label="Plein écran"
              onClick={() => void toggleFullscreen()}
            />
          )}

          {/* Segment 4 : [ Mode Focus ] */}
          {toolbarVis.focusMode && (
            <>
              <div className="mx-1 h-4 w-[1px] bg-[var(--hr-border-soft)]" />
              <ToolbarButton
                icon={<Scan className="h-3.5 w-3.5" />}
                active={focusMode}
                label="Mode Focus"
                title={`Mode Focus (${getHint('focusMode')})`}
                onClick={onToggleFocusMode}
              />
            </>
          )}

          {/* Discret bouton "..." pour outils secondaires */}
          <ToolbarButton
            icon={<MoreHorizontal className="h-3.5 w-3.5" />}
            active={moreMenuOpen}
            title="Plus d’outils"
            aria-label="Plus d’outils"
            onClick={() => {
              setZoomMenuOpen(false);
              setMoreMenuOpen((o) => !o);
            }}
          />

          {moreMenuOpen && (
            <div
              className={`absolute right-0 ${
                isBottom ? 'bottom-full mb-2' : 'top-full mt-2'
              } z-40 w-72 rounded-2xl border border-[var(--hr-border)] bg-[var(--hr-surface)] p-3 shadow-[0_14px_34px_rgba(31,35,46,0.16)]`}
            >
              <div className="space-y-3 text-xs">
                {toolbarVis.notes && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--hr-text-muted)]">Carnet de notes</span>
                    <ToolbarButton
                      icon={<PanelRight className="h-3.5 w-3.5" />}
                      active={rightOpen}
                      label={rightOpen ? 'Masquer' : 'Afficher'}
                      onClick={() => setRightOpen((o) => !o)}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--hr-text-muted)]">Pages / Sommaire</span>
                  <ToolbarButton
                    icon={<PanelLeft className="h-3.5 w-3.5" />}
                    active={leftOpen}
                    label={leftOpen ? 'Masquer' : 'Afficher'}
                    onClick={() => setLeftOpen((o) => !o)}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--hr-text-muted)]">Défilement</span>
                  <ToolbarButton
                    icon={
                      activeTab.displayMode === 'continuous' ? (
                        <ScrollText className="h-3.5 w-3.5" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )
                    }
                    label={activeTab.displayMode === 'continuous' ? 'Continu' : 'Page à page'}
                    onClick={() =>
                      onUpdateTab(activeTab.tabId, {
                        displayMode:
                          activeTab.displayMode === 'continuous' ? 'single' : 'continuous',
                      })
                    }
                  />
                </div>

                {toolbarVis.rotate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--hr-text-muted)]">Rotation</span>
                    <ToolbarButton
                      icon={<RotateCw className="h-3.5 w-3.5" />}
                      label={`Pivoter (${activeTab.rotation}°)`}
                      onClick={() =>
                        onUpdateTab(activeTab.tabId, {
                          rotation: (activeTab.rotation + 90) % 360,
                        })
                      }
                    />
                  </div>
                )}

                {onChangePdfTint && (
                  <div className="space-y-1">
                    <span className="block font-bold text-[var(--hr-text-muted)]">
                      Teinte du papier PDF
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 'original', label: 'Blanc' },
                          { id: 'cream', label: 'Crème' },
                          { id: 'sepia', label: 'Sépia' },
                          { id: 'soft-invert', label: 'Nuit' },
                        ] as Array<{ id: PdfPageTint; label: string }>
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onChangePdfTint(t.id)}
                          className={`rounded-lg border px-1.5 py-1 text-[11px] font-semibold ${
                            settings.pdfPageTint === t.id
                              ? 'border-[var(--hr-accent)] hr-accent-soft hr-accent-text'
                              : 'border-[var(--hr-border-soft)] text-[var(--hr-text)]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {modulesVis.studyTimer && !isNovelMode && (
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--hr-border-soft)] pt-2.5">
                    <span className="font-bold text-[var(--hr-text-muted)]">Chrono d’étude</span>
                    {isSessionForActiveDoc ? (
                      <div className="flex items-center gap-1 rounded-lg border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] px-2 py-1">
                        <Timer className="hr-accent-text h-3.5 w-3.5" />
                        <span className="font-mono font-bold tabular-nums">
                          {formatChrono(activeSession.elapsedSeconds)}
                        </span>
                        <button
                          type="button"
                          onClick={onTogglePauseSession}
                          aria-label={activeSession.paused ? 'Reprendre' : 'Pause'}
                          className="rounded p-0.5 hover:bg-[var(--hr-surface)]"
                        >
                          {activeSession.paused ? (
                            <Play className="h-3 w-3" />
                          ) : (
                            <Pause className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={onStopSession}
                          aria-label="Terminer la session"
                          className="rounded p-0.5 hover:text-red-600"
                        >
                          <Square className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <ToolbarButton
                        icon={<Timer className="h-3.5 w-3.5" />}
                        label="Démarrer"
                        onClick={() => {
                          onStartSession(activeTab.documentId, activeTab.title);
                          setMoreMenuOpen(false);
                        }}
                      />
                    )}
                  </div>
                )}

                {onOpenCustomize && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onOpenCustomize();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/70 py-1.5 font-bold text-[var(--hr-text)] hover:border-[var(--hr-border)]"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Personnaliser la barre</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div ref={readerRootRef} className="relative flex h-full flex-col overflow-hidden bg-transparent">
      {/* Floating exit bar when Fullscreen is active */}
      {isFullscreen && (
        <div className="fixed top-3 right-3 z-50">
          <button
            type="button"
            onClick={() => void exitFullscreen()}
            className="hr-btn-shadow inline-flex items-center gap-2 rounded-xl bg-[var(--hr-surface)] px-3 py-1.5 text-xs font-bold text-[var(--hr-text)]"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Quitter plein écran</span>
            <kbd className="hr-kbd">Échap</kbd>
          </button>
        </div>
      )}

      {/* Onglets de documents affichés uniquement si 2+ PDF sont ouverts (zéro encombrement pour 1 PDF) */}
      {tabs.length > 1 && (
        <div className="flex items-end justify-between gap-2 overflow-x-auto border-b border-[var(--hr-border-soft)] bg-[var(--hr-bg)]/75 px-4 pt-1.5 backdrop-blur-xs">
          <div className="flex items-end gap-1.5 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = tab.tabId === activeTab?.tabId;
              return (
                <div
                  key={tab.tabId}
                  className={`group -mb-[1px] flex max-w-[220px] shrink-0 items-center gap-2 rounded-t-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-[var(--hr-border)] border-b-[var(--hr-surface)] bg-[var(--hr-surface)] text-[var(--hr-text)] z-10'
                      : 'border-transparent text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)]/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTab(tab.tabId)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <FileText className="hr-accent-text h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tab.title}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Fermer ${tab.title}`}
                    title={`Fermer (${getHint('closeTab')})`}
                    onClick={() => onCloseTab(tab.tabId)}
                    className="rounded p-0.5 opacity-60 hover:bg-[var(--hr-surface-subtle)] hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              onClick={onImportClick}
              title={`Ouvrir un autre PDF (${getHint('openPdf')})`}
              aria-label="Ouvrir un autre PDF"
              className="mb-1 ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Non-blocking Drawn Resume Banner */}
      {activeTab?.needsResumePrompt && activeTab.savedProgress && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--hr-border)] bg-[var(--hr-note-yellow)] px-4 py-2 text-xs">
          <div className="flex items-center gap-2.5 text-[var(--hr-text)]">
            <span className="font-display text-sm font-bold">Reprendre votre lecture ?</span>
            <span className="hr-stamp">
              Page {activeTab.savedProgress.page} / {activeTab.pageCount}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <SecondaryButton
              className="py-1 px-2.5 text-xs"
              onClick={() => onResolveResume(activeTab.tabId, 'restart')}
            >
              Recommencer page 1
            </SecondaryButton>
            <PrimaryButton
              className="py-1 px-2.5 text-xs"
              onClick={() => {
                onResolveResume(activeTab.tabId, 'resume');
                if (activeTab.savedProgress) jumpToPage(activeTab.savedProgress.page);
              }}
            >
              Reprendre page {activeTab.savedProgress.page}
            </PrimaryButton>
          </div>
        </div>
      )}

      {/* Search Bar */}
      {searchOpen && activeTab && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] px-4 py-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                searchInput.trim() === lastSearchedQuery &&
                searchMatches.length > 0
              ) {
                navigateMatch(1);
              } else {
                void runSearch(searchInput);
              }
            }}
            className="flex flex-1 max-w-md items-center gap-2"
          >
            <input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.shiftKey) {
                  e.preventDefault();
                  if (searchMatches.length > 0) navigateMatch(-1);
                }
              }}
              placeholder="Rechercher un mot… (Entrée: suiv. / Maj+Entrée: préc.)"
              className="hr-drawn-input flex-1 px-3 py-1.5 text-xs"
            />
            <PrimaryButton type="submit" loading={searching} className="py-1.5 px-3 text-xs">
              Trouver
            </PrimaryButton>
          </form>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--hr-text-muted)] tabular-nums">
            <span>
              {searchMatches.length > 0
                ? `${activeMatchIndex + 1} / ${searchMatches.length}`
                : searchInput.trim() && !searching
                  ? '0 résultat'
                  : ''}
            </span>
            <IconButton
              label="Occurrence précédente (Maj+Entrée)"
              disabled={searchMatches.length === 0}
              onClick={() => navigateMatch(-1)}
              className="h-7 w-7"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Occurrence suivante (Entrée)"
              disabled={searchMatches.length === 0}
              onClick={() => navigateMatch(1)}
              className="h-7 w-7"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Fermer (Échap)"
              onClick={() => {
                setSearchOpen(false);
                setSearchMatches([]);
                setSearchInput('');
              }}
              className="h-7 w-7"
            >
              <X className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>
      )}

      {/* 3-ZONE WORKSPACE */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* ZONE 1 (GAUCHE) : Miniatures / Sommaire / Signets */}
        {leftOpen && activeTab && (
          <>
            <aside
              style={{ width: leftWidth }}
              className="hidden md:flex shrink-0 flex-col border-r border-[var(--hr-border)] bg-[var(--hr-surface)]"
            >
              <div className="flex items-center gap-1 border-b border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)] p-1.5">
                {[
                  { id: 'thumbnails', label: 'Pages' },
                  { id: 'outline', label: 'Sommaire' },
                  {
                    id: 'bookmarks',
                    label: `${isNovelMode ? 'Marque-pages' : 'Signets'} (${docBookmarks.length})`,
                  },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLeftTab(t.id as LeftTab)}
                    className={`flex-1 rounded-lg border py-1 text-[11px] font-bold transition-colors ${
                      leftTab === t.id
                        ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)]'
                        : 'border-transparent text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {leftTab === 'thumbnails' && (
                  <div className="space-y-3">
                    {Array.from({ length: activeTab.pageCount }, (_, i) => i + 1).map((p) => {
                      const isCurr = p === activeTab.currentPage;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => jumpToPage(p)}
                          className={`block w-full rounded-xl border p-1.5 text-center transition-all ${
                            isCurr
                              ? 'border-[var(--hr-accent)] hr-accent-soft shadow-xs'
                              : 'border-[var(--hr-border-soft)] hover:border-[var(--hr-border)]'
                          }`}
                        >
                          <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg bg-[var(--hr-surface-subtle)]">
                            {pageThumbs[p] ? (
                              <img
                                src={pageThumbs[p]}
                                alt={`Page ${p}`}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <span className="font-mono text-xs font-bold text-[var(--hr-text-muted)] tabular-nums">
                                {p}
                              </span>
                            )}
                          </div>
                          <span className="mt-1.5 block font-mono text-[11px] font-bold tabular-nums text-[var(--hr-text-muted)]">
                            Page {p}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {leftTab === 'outline' && (
                  <div>
                    {outline.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--hr-text-muted)]">
                        Aucun sommaire interne dans ce PDF.
                      </p>
                    ) : (
                      <OutlineTree items={outline} onSelectPage={jumpToPage} />
                    )}
                  </div>
                )}

                {leftTab === 'bookmarks' && (
                  <div className="space-y-2.5">
                    <PrimaryButton
                      onClick={() => void handleToggleBookmarkCurrentPage()}
                      icon={<Bookmark className="h-3.5 w-3.5" />}
                      className="w-full py-1.5 text-xs"
                    >
                      {isCurrentPageBookmarked
                        ? `Retirer p. ${activeTab.currentPage}`
                        : `Marquer p. ${activeTab.currentPage}`}
                    </PrimaryButton>
                    {docBookmarks.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--hr-text-muted)]">
                        Aucun repère enregistré ({getHint('toggleBookmark')}).
                      </p>
                    ) : (
                      docBookmarks.map((bm) => (
                        <div
                          key={bm.id}
                          className="hr-drawn-box flex items-center justify-between gap-2 rounded-xl px-2.5 py-2"
                        >
                          {renamingBmId === bm.id ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                await onRenameBookmark(bm.id, renamingBmTitle);
                                setRenamingBmId(null);
                              }}
                              className="flex flex-1 gap-1"
                            >
                              <input
                                type="text"
                                value={renamingBmTitle}
                                onChange={(e) => setRenamingBmTitle(e.target.value)}
                                className="hr-drawn-input flex-1 px-1.5 py-0.5 text-xs"
                                autoFocus
                              />
                              <button type="submit" className="hr-accent-text text-xs font-bold">
                                OK
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => jumpToPage(bm.pageNumber)}
                              onDoubleClick={() => {
                                setRenamingBmId(bm.id);
                                setRenamingBmTitle(bm.title);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <p className="truncate text-xs font-bold">{bm.title}</p>
                              <p className="font-mono text-[10px] text-[var(--hr-text-muted)] tabular-nums">
                                Page {bm.pageNumber}
                              </p>
                            </button>
                          )}
                          <IconButton
                            label="Supprimer le signet"
                            onClick={() => onDeleteBookmark(bm.id)}
                            className="h-6 w-6"
                          >
                            <Trash2 className="h-3 w-3" />
                          </IconButton>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </aside>
            <div
              onMouseDown={startResizeLeft}
              title="Glisser pour redimensionner"
              className="hidden md:block w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-[var(--hr-accent)]/40 transition-colors"
            />
          </>
        )}

        {/* ZONE 2 (CENTRE) : Document PDF centré sur feuille lignée + Barre flottante capsule */}
        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {renderFloatingToolbar()}

          <div
            ref={scrollContainerRef}
            className={`hr-reader-canvas-backdrop relative flex-1 overflow-y-auto overflow-x-auto bg-transparent px-4 sm:px-8 ${
              toolbarPosition === 'bottom' ? 'pt-6 pb-20' : 'pt-18 pb-10'
            }`}
          >
            {!activeBuffer && activeTab ? (
              <div className="hr-card-lg mx-auto mt-12 max-w-md p-6 text-center">
                <FileText className="hr-accent-text mx-auto h-9 w-9" />
                <h3 className="font-display mt-3 text-base font-bold">Copie locale non stockée</h3>
                <p className="mt-1.5 text-xs text-[var(--hr-text-muted)]">
                  Sélectionnez le fichier « {activeTab.fileName} » pour rouvrir son rendu PDF (vos notes et signets sont déjà restaurés).
                </p>
                <div className="mt-4 flex justify-center">
                  <PrimaryButton onClick={() => onRequestFileReopen(activeTab.documentId)}>
                    Sélectionner le PDF
                  </PrimaryButton>
                </div>
              </div>
            ) : loadingPdf ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-sm font-semibold text-[var(--hr-text-muted)]">
                <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--hr-accent)]/25 border-t-[var(--hr-accent)]" />
                <span>Déplissage du document haute définition…</span>
              </div>
            ) : pdfError ? (
              <div className="hr-card mx-auto mt-12 max-w-md p-6 text-center">
                <p className="text-sm font-bold text-red-600">Erreur d’ouverture</p>
                <p className="mt-1 text-xs text-[var(--hr-text-muted)]">{pdfError}</p>
              </div>
            ) : pdfDoc && activeTab ? (
              <div
                key={`pdf_unfold_${activeTab.documentId}`}
                className="hr-pdf-unfold flex flex-col items-center gap-6"
              >
                {activeTab.displayMode === 'single' ? (
                  <PdfPageCanvas
                    pdfDoc={pdfDoc}
                    pageNumber={activeTab.currentPage}
                    isNearViewport
                    zoom={activeTab.zoom}
                    zoomMode={activeTab.zoomMode}
                    rotation={activeTab.rotation}
                    viewportWidth={viewportSize.width}
                    viewportHeight={viewportSize.height}
                    showTextLayer={settings.showTextLayer}
                    showFoldCorner={settings.visualStyle !== 'tryhard'}
                    searchQuery={searchOpen ? searchInput : undefined}
                    annotations={docAnnotations}
                    onSelectAnnotation={handleSelectAnnotation}
                  />
                ) : (
                  Array.from({ length: activeTab.pageCount }, (_, i) => i + 1).map((pageNum) => {
                    const distance = Math.abs(pageNum - activeTab.currentPage);
                    return (
                      <PdfPageCanvas
                        key={`${activeTab.documentId}_p_${pageNum}`}
                        pdfDoc={pdfDoc}
                        pageNumber={pageNum}
                        isNearViewport={distance <= 2}
                        zoom={activeTab.zoom}
                        zoomMode={activeTab.zoomMode}
                        rotation={activeTab.rotation}
                        viewportWidth={viewportSize.width}
                        viewportHeight={viewportSize.height}
                        showTextLayer={settings.showTextLayer}
                        showFoldCorner={settings.visualStyle !== 'tryhard'}
                        searchQuery={searchOpen ? searchInput : undefined}
                        annotations={docAnnotations}
                        onBecomeVisible={handleVisiblePageChange}
                        onSelectAnnotation={handleSelectAnnotation}
                      />
                    );
                  })
                )}
              </div>
            ) : null}

            {/* Menu contextuel de sélection adapté au mode Roman / Cours PDF */}
            {selectionSnap && activeTab && (
              <div
                style={{ top: selectionSnap.menuTop, left: selectionSnap.menuLeft }}
                className="hr-card-lg fixed z-40 flex max-w-[92vw] flex-wrap items-center gap-1 bg-[var(--hr-surface)] p-1.5"
              >
                <button
                  type="button"
                  onClick={() => void applySelectionAction('highlight')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hr-border)] bg-[var(--hr-note-yellow)] px-2.5 py-1 text-xs font-bold text-[var(--hr-text)]"
                >
                  <Highlighter className="h-3.5 w-3.5 text-[#B98324]" />
                  <span>Surligner</span>
                </button>
                <button
                  type="button"
                  onClick={() => void applySelectionAction('note')}
                  className="hr-accent-bg inline-flex items-center gap-1.5 rounded-lg border border-[var(--hr-border)] px-2.5 py-1 text-xs font-bold"
                >
                  {isNovelMode ? (
                    <>
                      <Quote className="h-3.5 w-3.5" />
                      <span>Garder la citation</span>
                    </>
                  ) : (
                    <>
                      <NotebookPen className="h-3.5 w-3.5" />
                      <span>Créer une note avec cet extrait</span>
                    </>
                  )}
                </button>

                {!isNovelMode && (
                  <>
                    <div className="mx-0.5 h-5 w-[1px] bg-[var(--hr-border-soft)]" />
                    <ContextualButton
                      icon={<Underline className="h-3.5 w-3.5 text-[#2B59C3]" />}
                      onClick={() => void applySelectionAction('underline')}
                    >
                      Souligner
                    </ContextualButton>
                    <ContextualButton
                      icon={<MessageSquarePlus className="h-3.5 w-3.5 text-[#5E9C76]" />}
                      onClick={() => void applySelectionAction('comment')}
                    >
                      Commenter
                    </ContextualButton>
                    <ContextualButton
                      icon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={() => void applySelectionAction('definition')}
                    >
                      Définition
                    </ContextualButton>
                    <ContextualButton
                      icon={<Pin className="h-3.5 w-3.5" />}
                      onClick={() => void applySelectionAction('remember')}
                    >
                      À retenir
                    </ContextualButton>
                  </>
                )}

                <ContextualButton
                  icon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() => void applySelectionAction('copy')}
                >
                  Copier
                </ContextualButton>
              </div>
            )}
          </div>
        </div>

        {/* ZONE 3 (DROITE) : Panneau carnet flottant kraft-crème épinglé par trombone */}
        {rightOpen && activeTab && (
          <aside className="hidden md:flex shrink-0 items-start py-5 pr-5 pl-2 z-20">
            <div
              style={{ width: Math.min(316, Math.max(270, rightWidth - 20)) }}
              className="hr-kraft-card relative flex max-h-[calc(100vh-8.5rem)] flex-col rounded-2xl p-3.5 pt-4"
            >
              {/* Trombone métallique épinglé en haut à droite */}
              <PaperClipSvg className="pointer-events-none absolute -top-5 right-4 z-30 h-13 w-8" />

              {/* Poignée de redimensionnement discrète à gauche */}
              <div
                onMouseDown={startResizeRight}
                title="Glisser pour ajuster la largeur"
                className="absolute top-4 bottom-4 -left-1.5 w-2 cursor-col-resize rounded-full hover:bg-[var(--hr-accent)]/25"
              />

              {/* Pilule supérieure : Mode Roman / Mode Cours PDF */}
              <div
                role="group"
                aria-label="Basculer entre Mode Roman et Mode Cours PDF"
                className="mx-auto flex w-full items-center rounded-full border border-[var(--hr-border-soft)] bg-[var(--hr-surface)] p-0.5 shadow-[0_1px_2px_rgba(31,35,46,0.05)]"
              >
                <button
                  type="button"
                  onClick={() => handleSwitchReadingMode('novel')}
                  className={`flex-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                    isNovelMode
                      ? 'bg-[var(--hr-accent-soft)] text-[var(--hr-accent)] font-bold'
                      : 'text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]'
                  }`}
                >
                  Mode Roman
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchReadingMode('course')}
                  className={`flex-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                    !isNovelMode
                      ? 'bg-[var(--hr-accent-soft)] text-[var(--hr-accent)] font-bold'
                      : 'text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]'
                  }`}
                >
                  Mode Cours PDF
                </button>
              </div>

              {/* Fiche crème intérieure « Notes rapides » fixée par ruban masking-tape */}
              <div className="hr-notepad-inner hr-bristol-ruled relative mt-5 flex min-h-0 flex-1 flex-col rounded-xl px-3.5 pt-5 pb-3.5">
                <WashiTapeStrip className="absolute -top-2.5 left-1/2 h-4 w-16 -translate-x-1/2" />

                <div className="flex items-center justify-between gap-2 pb-2">
                  <h2 className="font-display text-[13.5px] font-bold text-[var(--hr-text)]">
                    Notes rapides
                  </h2>
                  <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[var(--hr-text-muted)]">
                    <span className="font-mono tabular-nums">
                      p. {activeTab.currentPage} · {readingPct}%
                    </span>
                    <button
                      type="button"
                      aria-label="Masquer le carnet flottant"
                      title="Masquer le carnet"
                      onClick={() => setRightOpen(false)}
                      className="rounded p-0.5 hover:bg-[var(--hr-surface-subtle)] hover:text-[var(--hr-text)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Sous-onglets discrets uniquement en Mode Cours PDF */}
                {!isNovelMode && (
                  <div className="mb-2.5 flex items-center gap-1 border-b border-[var(--hr-border-soft)] pb-2">
                    {[
                      { id: 'notes', label: `Notes (${docNotes.length})` },
                      { id: 'annotations', label: `Annot. (${docAnnotations.length})` },
                      { id: 'remember', label: 'À retenir' },
                      { id: 'info', label: 'Infos' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setRightTab(t.id as RightTab)}
                        className={`flex-1 rounded-md py-1 text-[10.5px] font-semibold transition-colors ${
                          rightTab === t.id
                            ? 'bg-[var(--hr-accent-soft)] text-[var(--hr-accent)] font-bold'
                            : 'text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface-subtle)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
                  {(isNovelMode || rightTab === 'notes') && (
                    <div className="space-y-3">
                      {docNotes.length === 0 ? (
                        <ul className="space-y-4 py-1 pl-3 text-xs text-[var(--hr-text-muted)]/70">
                          <li className="flex items-center gap-2 border-b border-[var(--hr-border-soft)]/70 pb-2">
                            <span className="h-1 w-1 rounded-full bg-[var(--hr-text-muted)]/55" />
                            <span>Aucune note sur ce passage…</span>
                          </li>
                          <li className="flex items-center gap-2 border-b border-[var(--hr-border-soft)]/70 pb-2">
                            <span className="h-1 w-1 rounded-full bg-[var(--hr-text-muted)]/40" />
                            <span className="opacity-0">.</span>
                          </li>
                          <li className="flex items-center gap-2 border-b border-[var(--hr-border-soft)]/70 pb-2">
                            <span className="h-1 w-1 rounded-full bg-[var(--hr-text-muted)]/40" />
                            <span className="opacity-0">.</span>
                          </li>
                        </ul>
                      ) : (
                        <div className="space-y-2">
                          {docNotes.map((note) => {
                            const cat = NOTE_CATEGORIES[note.category];
                            const isEditing = editingNoteId === note.id;
                            const isDeleting = deletingNoteIds.includes(note.id);
                            return (
                              <div
                                key={note.id}
                                className={`group rounded-lg border border-[var(--hr-border-soft)]/80 bg-[var(--hr-surface)]/85 px-2.5 py-2 ${
                                  isDeleting ? 'hr-note-crumple-exit' : 'hr-note-enter'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                  {!isNovelMode ? (
                                    <span className="font-bold" style={{ color: cat.dotColor }}>
                                      {cat.label}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--hr-text-muted)]">
                                      <span className="h-1 w-1 rounded-full bg-[var(--hr-text-muted)]" />
                                      Passage
                                    </span>
                                  )}
                                  <div className="flex items-center gap-1">
                                    {note.pageNumber && (
                                      <button
                                        type="button"
                                        onClick={() => jumpToPage(note.pageNumber!)}
                                        className="font-mono text-[10px] font-semibold text-[var(--hr-accent)] hover:underline"
                                      >
                                        p. {note.pageNumber}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      aria-label="Supprimer la note"
                                      onClick={() => handleDeleteNoteWithCrumple(note.id)}
                                      className="rounded p-0.5 text-[var(--hr-text-muted)] opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-600"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>

                                {isEditing ? (
                                  <div className="mt-1.5 space-y-1.5">
                                    <input
                                      type="text"
                                      defaultValue={note.title}
                                      onChange={(e) =>
                                        triggerAutoSave(note.id, { title: e.target.value })
                                      }
                                      className="hr-drawn-input w-full px-2 py-1 text-xs font-semibold"
                                    />
                                    <textarea
                                      rows={2}
                                      defaultValue={note.content}
                                      onChange={(e) =>
                                        triggerAutoSave(note.id, { content: e.target.value })
                                      }
                                      className="hr-drawn-input w-full p-1.5 text-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setEditingNoteId(null)}
                                      className="hr-accent-text text-[10.5px] font-bold"
                                    >
                                      Terminer
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setEditingNoteId(note.id)}
                                    className="mt-0.5 block w-full text-left"
                                  >
                                    <p className="text-xs font-semibold text-[var(--hr-text)]">
                                      {note.title}
                                    </p>
                                    {note.content && (
                                      <div className="mt-0.5 text-[11.5px] text-[var(--hr-text-muted)]">
                                        <NoteMarkdownRenderer content={note.content} compact />
                                      </div>
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Saisie rapide épurée */}
                      <form
                        onSubmit={handleCreateQuickNote}
                        className="space-y-2 border-t border-dashed border-[var(--hr-border-soft)] pt-3"
                      >
                        {!isNovelMode && (
                          <>
                            <input
                              ref={quickNoteTitleRef}
                              type="text"
                              value={noteTitle}
                              onChange={(e) => setNoteTitle(e.target.value)}
                              placeholder="Titre de la note…"
                              className="hr-drawn-input w-full px-2.5 py-1 text-xs"
                            />
                            <select
                              aria-label="Catégorie"
                              value={noteCategory}
                              onChange={(e) => setNoteCategory(e.target.value as NoteCategory)}
                              className="hr-drawn-input w-full px-2.5 py-1 text-[11px] font-semibold"
                            >
                              {Object.values(NOTE_CATEGORIES).map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.label}
                                </option>
                              ))}
                            </select>
                            <NoteFormattingToolbar
                              textareaRef={quickNoteRef}
                              value={noteContent}
                              onChange={setNoteContent}
                            />
                          </>
                        )}
                        <textarea
                          ref={isNovelMode ? quickNoteRef : quickNoteRef}
                          rows={isNovelMode ? 2 : 3}
                          value={noteContent}
                          onChange={(e) => setNoteContent(e.target.value)}
                          placeholder={
                            isNovelMode
                              ? `Note rapide sur la page ${activeTab.currentPage}…`
                              : 'Définition, formule, remarque…'
                          }
                          className="hr-drawn-input w-full bg-[var(--hr-surface)]/80 p-2 text-xs leading-relaxed"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-medium text-[var(--hr-text-muted)]">
                            {saveState === 'saving'
                              ? 'Enregistrement…'
                              : saveState === 'saved'
                                ? 'Enregistré'
                                : getHint('quickNote')}
                          </span>
                          <button
                            type="submit"
                            className="hr-open-pdf-btn rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                          >
                            Ajouter
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {rightTab === 'annotations' && !isNovelMode && (
                    <div className="space-y-2.5">
                      <p className="text-[11px] text-[var(--hr-text-muted)]">
                        Sélectionnez du texte dans le PDF pour surligner, souligner ou commenter.
                      </p>
                      {docAnnotations.length === 0 ? (
                        <p className="py-5 text-center text-xs text-[var(--hr-text-muted)]">
                          Aucune annotation sur ce document.
                        </p>
                      ) : (
                        docAnnotations.map((ann) => (
                          <div
                            key={ann.id}
                            className="rounded-lg border border-[var(--hr-border-soft)] bg-[var(--hr-surface)] p-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold">
                                {ann.type === 'highlight'
                                  ? 'Surlignage'
                                  : ann.type === 'underline'
                                    ? 'Soulignement'
                                    : 'Commentaire'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => jumpToPage(ann.pageNumber)}
                                  className="font-mono text-[10px] font-semibold text-[var(--hr-accent)]"
                                >
                                  p. {ann.pageNumber}
                                </button>
                                <button
                                  type="button"
                                  aria-label="Supprimer l’annotation"
                                  onClick={() => onDeleteAnnotation(ann.id)}
                                  className="text-[var(--hr-text-muted)] hover:text-red-600"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                            <p className="italic text-[var(--hr-text-muted)]">« {ann.text} »</p>
                            {ann.comment && (
                              <p className="rounded bg-[var(--hr-note-yellow)] px-2 py-1 text-[var(--hr-text)]">
                                {ann.comment}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {rightTab === 'remember' && !isNovelMode && (
                    <div className="space-y-2.5">
                      {docRememberNotes.length === 0 ? (
                        <p className="py-5 text-center text-xs text-[var(--hr-text-muted)]">
                          Aucun élément épinglé pour ce document.
                        </p>
                      ) : (
                        docRememberNotes.map((note) => (
                          <button
                            key={note.id}
                            type="button"
                            onClick={() => note.pageNumber && jumpToPage(note.pageNumber)}
                            className="block w-full rounded-lg border border-[var(--hr-border-soft)] bg-[var(--hr-note-yellow)] p-2.5 text-left"
                          >
                            <div className="flex items-center justify-between text-[10.5px]">
                              <span
                                className="font-bold"
                                style={{ color: NOTE_CATEGORIES[note.category].dotColor }}
                              >
                                {NOTE_CATEGORIES[note.category].label}
                              </span>
                              {note.pageNumber && (
                                <span className="font-mono text-[10px]">p. {note.pageNumber}</span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs font-bold">{note.title}</p>
                            <p className="mt-0.5 text-[11px] text-[var(--hr-text-muted)]">
                              {note.content}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {rightTab === 'info' && activeDoc && (
                    <div className="space-y-3 text-xs">
                      <div className="rounded-lg border border-[var(--hr-border-soft)] bg-[var(--hr-surface)] p-3 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-[var(--hr-text)]">
                          <Info className="h-3.5 w-3.5" />
                          <span>Document</span>
                        </div>
                        <p>
                          <span className="text-[var(--hr-text-muted)]">Fichier :</span> {activeDoc.fileName}
                        </p>
                        <p>
                          <span className="text-[var(--hr-text-muted)]">Pages :</span>{' '}
                          <span className="font-mono font-bold tabular-nums">{activeDoc.pageCount}</span>
                        </p>
                        <p>
                          <span className="text-[var(--hr-text-muted)]">Collections :</span>{' '}
                          {docCollections.length > 0
                            ? docCollections.map((c) => c.name).join(', ')
                            : 'Aucune'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Add Comment Annotation Modal */}
      <Modal
        open={commentModalOpen}
        onClose={() => setCommentModalOpen(false)}
        title="Ajouter un commentaire local"
        description={
          selectionSnap
            ? `Page ${selectionSnap.pageNumber} · « ${selectionSnap.text.slice(0, 80)} »`
            : undefined
        }
        maxWidthClass="max-w-md"
        footer={
          <>
            <SecondaryButton onClick={() => setCommentModalOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton
              onClick={async () => {
                if (!selectionSnap || !activeTab) return;
                await onCreateAnnotation({
                  documentId: activeTab.documentId,
                  pageNumber: selectionSnap.pageNumber,
                  type: 'comment',
                  text: selectionSnap.text,
                  comment: commentInput,
                  rects: selectionSnap.rects,
                });
                setCommentModalOpen(false);
                setRightOpen(true);
                setRightTab('annotations');
                window.getSelection()?.removeAllRanges();
                setSelectionSnap(null);
                onNotify('success', 'Commentaire enregistré sur le passage.');
              }}
            >
              Enregistrer
            </PrimaryButton>
          </>
        }
      >
        <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
          Votre commentaire
          <textarea
            rows={3}
            autoFocus
            value={commentInput}
            onChange={(e) => setCommentInput(e.target.value)}
            placeholder="Ex. Point clé pour le partiel, vérifier la démonstration…"
            className="hr-drawn-input mt-1.5 w-full p-2.5 text-sm"
          />
        </label>
      </Modal>
    </div>
  );
};

const OutlineTree: React.FC<{
  items: PdfOutlineItem[];
  onSelectPage: (page: number) => void;
  depth?: number;
}> = ({ items, onSelectPage, depth = 0 }) => (
  <ul className="space-y-1">
    {items.map((item, idx) => (
      <li key={`${item.title}_${idx}`}>
        <button
          type="button"
          disabled={!item.pageNumber}
          onClick={() => item.pageNumber && onSelectPage(item.pageNumber)}
          style={{ paddingLeft: `${8 + depth * 12}px` }}
          className="flex w-full items-center justify-between gap-2 rounded-lg py-1.5 pr-2 text-left text-xs font-semibold text-[var(--hr-text)] transition-colors hover:bg-[var(--hr-surface-subtle)] disabled:opacity-50"
        >
          <span className="truncate">{item.title}</span>
          {item.pageNumber && (
            <span className="hr-stamp shrink-0 text-[10px]">p. {item.pageNumber}</span>
          )}
        </button>
        {item.items.length > 0 && (
          <OutlineTree items={item.items} onSelectPage={onSelectPage} depth={depth + 1} />
        )}
      </li>
    ))}
  </ul>
);
