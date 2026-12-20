import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  FileText,
  FolderKanban,
  Menu,
  Minus,
  NotebookPen,
  Palette,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Timer,
  X,
} from 'lucide-react';
import type {
  AppRoute,
  NotificationItem,
  SidebarMode,
  ThemeMode,
  VisualStyle,
} from '../../types/holyread';
import type { CustomizeTab } from '../../features/settings/CustomizeView';
import { formatShortcutLabel } from '../../services/shortcuts/shortcutManager';
import {
  closeDesktopWindow,
  minimizeDesktopWindow,
  toggleMaximizeDesktopWindow,
} from '../../services/desktop/tauriBridge';
import { IconButton, SidebarButton } from '../buttons/Buttons';
import { HolyReadLogo } from '../brand/HolyReadLogo';
import { PaperCrumpleOverlay } from '../decor/PaperEffects';
import { OfflineBanner } from '../feedback/PWAInstallButton';

export interface ActiveSessionState {
  documentId: string;
  documentName: string;
  startedAt: number;
  elapsedSeconds: number;
  paused: boolean;
  pagesViewed: number;
  notesCreated: number;
  goalMinutes: number;
}

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, options?: { customizeTab?: CustomizeTab }) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onImportClick: () => void;
  onOpenGlobalSearch: () => void;
  onOpenShortcutsHelp: () => void;
  shortcuts?: Record<string, string>;
  focusMode: boolean;
  onExitFocusMode?: () => void;
  sidebarMode?: SidebarMode;
  onChangeSidebarMode?: (mode: SidebarMode) => void;
  paperCrumpleIntensity?: number;
  visualStyle?: VisualStyle;
  showStudyTimer?: boolean;
  counts: {
    documents: number;
    openTabs: number;
    notes: number;
    favorites: number;
    flashcardsDue: number;
  };
  notifications: NotificationItem[];
  onMarkAllNotificationsRead: () => void;
  onClearNotifications: () => void;
  activeSession: ActiveSessionState | null;
  onTogglePauseSession: () => void;
  onStopSession: () => void;
  children: React.ReactNode;
}

function formatChrono(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentRoute,
  onNavigate,
  onImportClick,
  shortcuts,
  focusMode,
  onExitFocusMode,
  sidebarMode = 'expanded',
  onChangeSidebarMode,
  paperCrumpleIntensity = 35,
  visualStyle = 'paper',
  showStudyTimer = true,
  activeSession,
  onTogglePauseSession,
  onStopSession,
  children,
}) => {
  const [localCollapsed, setLocalCollapsed] = useState(sidebarMode === 'compact');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setLocalCollapsed(sidebarMode === 'compact');
  }, [sidebarMode]);

  const collapsed = sidebarMode === 'compact' || (sidebarMode !== 'expanded' && localCollapsed);
  const sidebarHidden = sidebarMode === 'hidden';
  const openPdfHint = formatShortcutLabel(shortcuts?.openPdf || 'Ctrl+O');

  if (focusMode && currentRoute === 'reader') {
    return (
      <div className="hr-paper-bg relative h-screen w-screen overflow-hidden text-[var(--hr-text)]">
        <PaperCrumpleOverlay intensity={paperCrumpleIntensity} disabled={visualStyle === 'tryhard'} />
        {onExitFocusMode && (
          <div className="fixed top-3 right-3 z-50">
            <button
              type="button"
              onClick={onExitFocusMode}
              className="hr-btn-shadow inline-flex items-center gap-2 rounded-xl bg-[var(--hr-surface)] px-3 py-1.5 text-xs font-bold text-[var(--hr-text)]"
            >
              <span>Quitter le mode Focus</span>
              <kbd className="hr-kbd">Échap</kbd>
            </button>
          </div>
        )}
        <div className="relative z-10 h-full w-full">{children}</div>
      </div>
    );
  }

  const isLibraryHub =
    currentRoute === 'home' ||
    currentRoute === 'library' ||
    currentRoute === 'organization' ||
    currentRoute === 'progress' ||
    currentRoute === 'history';
  const isFavorites = currentRoute === 'favorites';
  const isNotesHub = currentRoute === 'notes' || currentRoute === 'flashcards';

  const primaryNav: Array<{
    route: AppRoute;
    label: string;
    icon: React.ReactNode;
    active: boolean;
  }> = [
    {
      route: 'home',
      label: 'Bibliothèque',
      icon: <FolderKanban className="h-[17px] w-[17px]" />,
      active: isLibraryHub || isFavorites,
    },
    {
      route: 'reader',
      label: 'Lecteur',
      icon: <BookOpen className="h-[17px] w-[17px]" />,
      active: currentRoute === 'reader',
    },
    {
      route: 'notes',
      label: 'Notes',
      icon: <NotebookPen className="h-[17px] w-[17px]" />,
      active: isNotesHub,
    },
  ];

  // 5 intercalaires de cahier sur la tranche droite de la barre latérale (fidèles à la maquette)
  const dividerTabs: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'tab-library',
      label: 'Bibliothèque et dossiers du PC',
      icon: <FileText className="h-4 w-4" />,
      active: isLibraryHub,
      onClick: () => onNavigate('home'),
    },
    {
      id: 'tab-reader',
      label: 'Lecteur actif',
      icon: <BookOpen className="h-4 w-4" />,
      active: currentRoute === 'reader',
      onClick: () => onNavigate('reader'),
    },
    {
      id: 'tab-notes',
      label: 'Notes et fiches',
      icon: <NotebookPen className="h-4 w-4" />,
      active: isNotesHub,
      onClick: () => onNavigate('notes'),
    },
    {
      id: 'tab-bookmarks',
      label: 'Signets et favoris',
      icon: <Bookmark className="h-4 w-4" />,
      active: isFavorites,
      onClick: () => onNavigate('favorites'),
    },
    {
      id: 'tab-appearance',
      label: 'Apparence et personnalisation',
      icon: <Palette className="h-4 w-4" />,
      active: currentRoute === 'settings',
      onClick: () => onNavigate('settings', { customizeTab: 'paper' }),
    },
  ];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div className="min-h-0 flex-1 overflow-y-auto pt-4">
        {/* Bouton principal + Ouvrir PDF */}
        <div className={`px-3.5 pb-4 ${collapsed && !isMobile ? 'flex justify-center px-2' : ''}`}>
          {collapsed && !isMobile ? (
            <button
              type="button"
              onClick={() => {
                onImportClick();
                if (isMobile) setMobileMenuOpen(false);
              }}
              title={`Ouvrir PDF (${openPdfHint})`}
              aria-label="Ouvrir PDF"
              className="hr-open-pdf-btn flex h-10 w-10 items-center justify-center rounded-xl"
            >
              <Plus className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onImportClick();
                if (isMobile) setMobileMenuOpen(false);
              }}
              title={`Ouvrir PDF (${openPdfHint})`}
              className="hr-open-pdf-btn flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Ouvrir PDF</span>
            </button>
          )}
        </div>

        {/* 3 entrées principales épurées */}
        <nav aria-label="Navigation principale" className="space-y-1 px-2.5">
          {primaryNav.map((item) => (
            <SidebarButton
              key={item.route}
              icon={item.icon}
              label={item.label}
              active={item.active}
              collapsed={collapsed && !isMobile}
              onClick={() => {
                onNavigate(item.route);
                if (isMobile) setMobileMenuOpen(false);
              }}
            />
          ))}
        </nav>
      </div>

      {/* Bas de tranche : fin séparateur + Personnaliser */}
      <div className="border-t border-[var(--hr-border-soft)] p-2.5">
        <SidebarButton
          icon={<SlidersHorizontal className="h-[17px] w-[17px]" />}
          label="Personnaliser"
          active={currentRoute === 'settings'}
          collapsed={collapsed && !isMobile}
          onClick={() => {
            onNavigate('settings');
            if (isMobile) setMobileMenuOpen(false);
          }}
        />
      </div>
    </div>
  );

  return (
    <div className="hr-paper-bg relative flex h-screen w-screen flex-col overflow-hidden text-[var(--hr-text)]">
      <PaperCrumpleOverlay intensity={paperCrumpleIntensity} disabled={visualStyle === 'tryhard'} />

      {/* 1. Barre de titre fine et sobre sur fond papier crème */}
      <header
        data-tauri-drag-region
        className="relative z-30 flex h-11 shrink-0 items-center justify-between border-b border-[var(--hr-border-soft)] bg-[var(--hr-bg)]/96 px-3 sm:px-4 select-none"
      >
        <div className="flex min-w-0 items-center gap-2.5" data-tauri-drag-region>
          {sidebarHidden ? (
            <IconButton
              label="Afficher la barre latérale"
              title="Afficher le menu latéral"
              onClick={() => onChangeSidebarMode?.('expanded')}
              className="h-7 w-7"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </IconButton>
          ) : (
            <IconButton
              label="Ouvrir le menu"
              className="h-7 w-7 lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </IconButton>
          )}

          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="HolyRead — Bibliothèque"
            className="flex items-center gap-2 rounded-lg py-0.5 pr-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--hr-accent)]"
          >
            <HolyReadLogo size={24} />
            <div className="min-w-0 leading-none">
              <span className="font-display block text-[13.5px] font-bold tracking-tight text-[var(--hr-text)]">
                HolyRead
              </span>
              <span className="mt-0.5 block text-[10px] font-medium text-[var(--hr-text-muted)]">
                Lire • Noter • Apprendre
              </span>
            </div>
          </button>

          <OfflineBanner />
        </div>

        {/* Droite : chrono discret si actif + boutons fenêtre discrets (—, □, ×) */}
        <div className="flex shrink-0 items-center gap-1.5">
          {activeSession && showStudyTimer && (
            <div className="mr-2 hidden sm:flex items-center gap-1.5 rounded-lg border border-[var(--hr-border-soft)] bg-[var(--hr-surface)] px-2 py-0.5 text-[11px]">
              <Timer className="h-3 w-3 text-[var(--hr-accent)]" />
              <span className="font-mono font-bold tabular-nums">
                {formatChrono(activeSession.elapsedSeconds)}
              </span>
              <button
                type="button"
                onClick={onTogglePauseSession}
                aria-label={activeSession.paused ? 'Reprendre la session' : 'Mettre en pause'}
                className="rounded p-0.5 text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]"
              >
                {activeSession.paused ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
              </button>
              <button
                type="button"
                onClick={onStopSession}
                aria-label="Terminer la session"
                className="rounded p-0.5 text-[var(--hr-text-muted)] hover:text-red-600"
              >
                <Square className="h-2.5 w-2.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            aria-label="Réduire la fenêtre"
            title="Réduire"
            onClick={() => void minimizeDesktopWindow()}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--hr-text-muted)] transition-colors hover:bg-[var(--hr-surface-subtle)] hover:text-[var(--hr-text)]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Agrandir ou restaurer la fenêtre"
            title="Agrandir / Restaurer"
            onClick={() => void toggleMaximizeDesktopWindow()}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--hr-text-muted)] transition-colors hover:bg-[var(--hr-surface-subtle)] hover:text-[var(--hr-text)]"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Fermer l’application"
            title="Fermer"
            onClick={() => void closeDesktopWindow()}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--hr-text-muted)] transition-colors hover:bg-red-500/12 hover:text-red-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Corps principal : Barre latérale gauche + 5 intercalaires + Feuille de cahier centrale */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        {/* 2. Barre latérale gauche épurée */}
        {!sidebarHidden && (
          <aside
            className={`relative z-20 hidden lg:flex shrink-0 flex-col border-r border-[var(--hr-border-soft)] bg-[var(--hr-sidebar-bg)] transition-[width] duration-200 ease-out ${
              collapsed ? 'w-[68px]' : 'w-[205px]'
            }`}
          >
            {renderSidebarContent(false)}

            {/* 3. 5 intercalaires de cahier sur la tranche droite de la barre latérale */}
            <div
              aria-label="Intercalaires de navigation"
              className="pointer-events-none absolute top-6 -right-[31px] z-20 flex flex-col gap-2"
            >
              {dividerTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  title={tab.label}
                  aria-label={tab.label}
                  aria-current={tab.active ? 'page' : undefined}
                  onClick={tab.onClick}
                  className={`pointer-events-auto flex h-10 w-8 items-center justify-center rounded-r-xl border border-l-0 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[var(--hr-accent)] ${
                    tab.active
                      ? 'translate-x-[1px] border-[var(--hr-accent)]/60 bg-[var(--hr-surface)] text-[var(--hr-accent)] shadow-[2px_2px_6px_rgba(31,35,46,0.08)]'
                      : 'border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]/90 text-[var(--hr-text-muted)] shadow-[1px_1px_3px_rgba(31,35,46,0.05)] hover:bg-[var(--hr-surface)] hover:text-[var(--hr-text)]'
                  }`}
                >
                  {tab.icon}
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Menu mobile */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#1F232E]/45 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col border-r border-[var(--hr-border)] bg-[var(--hr-sidebar-bg)] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[var(--hr-border-soft)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <HolyReadLogo size={22} />
                  <span className="font-display text-sm font-bold">HolyRead</span>
                </div>
                <IconButton label="Fermer le menu" onClick={() => setMobileMenuOpen(false)}>
                  <X className="h-4 w-4" />
                </IconButton>
              </div>
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* 4. Zone centrale : feuille de cahier lignée continue + marge verticale rose */}
        <main className="hr-notebook-sheet relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          {/* Double marge verticale rose discrète (fidèle à la maquette) */}
          <div
            aria-hidden="true"
            className="pointer-events-none sticky top-0 z-0 h-0 w-full hidden lg:block"
          >
            <span className="hr-notebook-margin-line absolute top-0 left-[74px] h-screen w-[1px]" />
            <span className="hr-notebook-margin-line absolute top-0 left-[79px] h-screen w-[1px] opacity-60" />
          </div>

          <div className={`relative z-10 h-full min-h-full ${!sidebarHidden ? 'lg:pl-[38px]' : ''}`}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
