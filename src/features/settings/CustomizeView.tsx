import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Download,
  FileText,
  FolderOpen,
  FolderPlus,
  Keyboard,
  LayoutTemplate,
  Network,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ACCENT_PALETTES,
  type AccentPalette,
  type AnimationIntensity,
  type AppRoute,
  type AppSettings,
  type DisplayMode,
  type ImportReport,
  type LinkedFolderRecord,
  type ModulesVisibilityConfig,
  type OpenBehavior,
  type PaperPreset,
  type PdfPageTint,
  type ReaderToolbarPosition,
  type ReadingExperienceMode,
  type SidebarMode,
  type ToolbarVisibilityConfig,
  type UiDensity,
  type UiScale,
  type ZoomMode,
} from '../../types/holyread';
import { DEFAULT_MODULES_VISIBILITY, DEFAULT_TOOLBAR_VISIBILITY } from '../../database/db';
import { PrimaryButton, SecondaryButton } from '../../components/buttons/Buttons';
import { BinderTabs } from '../../components/navigation/BinderTabs';
import { ConfirmModal, Modal } from '../../components/modals/Modal';
import { libraryService } from '../../services/storage/libraryService';
import { backupService } from '../../services/backup/backupService';
import {
  DEFAULT_SHORTCUTS,
  eventToCombo,
  findShortcutConflict,
  formatShortcutLabel,
  getShortcutParts,
  mergeShortcuts,
  SHORTCUT_DEFINITIONS,
  type ShortcutActionId,
} from '../../services/shortcuts/shortcutManager';

export type CustomizeTab = 'paper' | 'layout' | 'shortcuts' | 'folders';

export interface CustomizeViewProps {
  settings: AppSettings;
  collectionsCount: number;
  tagsCount: number;
  linkedFolders?: LinkedFolderRecord[];
  initialTab?: CustomizeTab;
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'id'>>) => Promise<void>;
  onResetAppearance?: () => Promise<void>;
  onResetSettings: () => Promise<void>;
  onFullReset: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onRecordingShortcutChange?: (recording: boolean) => void;
  onAddFolderClick?: () => void;
  onRefreshFolder?: (folder: LinkedFolderRecord) => void;
  onRemoveLinkedFolder?: (folderId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

const PAPER_PRESETS: Array<{
  id: PaperPreset;
  title: string;
  subtitle: string;
  previewBg: string;
  previewCard: string;
  previewInk: string;
  previewLine: string;
  patch: Partial<Omit<AppSettings, 'id'>>;
}> = [
  {
    id: 'lined',
    title: 'Cahier Ligné',
    subtitle: 'Papier crème chaud, lignes fines et marge rose.',
    previewBg: '#F8F4EC',
    previewCard: '#FFFDF8',
    previewInk: '#1F232E',
    previewLine: '#E6DFD2',
    patch: {
      paperPreset: 'lined',
      visualStyle: 'paper',
      theme: 'light',
      showNotebookLines: true,
      showNotebookMargin: true,
    },
  },
  {
    id: 'grid',
    title: 'Cahier Quadrillé',
    subtitle: 'Grille fine façon cahier de sciences & brouillon.',
    previewBg: '#F8F4EC',
    previewCard: '#FFFDF8',
    previewInk: '#1F232E',
    previewLine: '#DFD8CA',
    patch: {
      paperPreset: 'grid',
      visualStyle: 'paper',
      theme: 'light',
      showNotebookLines: true,
    },
  },
  {
    id: 'dotted',
    title: 'Papier Pointillé',
    subtitle: 'Trame à points discrets type carnet de notes.',
    previewBg: '#F8F4EC',
    previewCard: '#FFFDF8',
    previewInk: '#1F232E',
    previewLine: '#CFC6B6',
    patch: {
      paperPreset: 'dotted',
      visualStyle: 'paper',
      theme: 'light',
      showNotebookLines: true,
    },
  },
  {
    id: 'pure',
    title: 'Papier Blanc Pur',
    subtitle: 'Feuille blanche épurée sans lignes ni marge.',
    previewBg: '#FAF9F5',
    previewCard: '#FFFFFF',
    previewInk: '#1F232E',
    previewLine: 'transparent',
    patch: {
      paperPreset: 'pure',
      visualStyle: 'paper',
      theme: 'light',
      showNotebookLines: false,
      showNotebookMargin: false,
    },
  },
  {
    id: 'night',
    title: 'Cahier Nocturne',
    subtitle: 'Ardoise chaude douce pour la lecture du soir.',
    previewBg: '#151821',
    previewCard: '#1D212E',
    previewInk: '#F0EBE1',
    previewLine: '#2B3143',
    patch: {
      paperPreset: 'night',
      visualStyle: 'paper',
      theme: 'dark',
    },
  },
  {
    id: 'tryhard',
    title: 'Tryhard Ink',
    subtitle: 'Encre noire, contours marqués, ratures & hachures.',
    previewBg: '#F4F4F1',
    previewCard: '#FFFFFF',
    previewInk: '#0B0B0D',
    previewLine: '#0B0B0D',
    patch: {
      paperPreset: 'tryhard',
      visualStyle: 'tryhard',
    },
  },
];

const TOOLBAR_BUTTON_OPTIONS: Array<{
  key: keyof ToolbarVisibilityConfig;
  label: string;
  hint: string;
}> = [
  { key: 'zoom', label: 'Zoom (− / % / +)', hint: 'Contrôle rapide du grossissement' },
  { key: 'fit', label: 'Ajustement Largeur / Page', hint: 'Dans le menu rapide « … »' },
  { key: 'rotate', label: 'Pivoter de 90°', hint: 'Rotation des pages numérisées' },
  { key: 'search', label: 'Recherche dans le PDF', hint: 'Raccourci Ctrl+F' },
  { key: 'bookmark', label: 'Signet / Marque-page', hint: 'Raccourci Ctrl+B' },
  { key: 'fullscreen', label: 'Plein écran', hint: 'Raccourci F11' },
  { key: 'focusMode', label: 'Mode Focus', hint: 'Masque les barres (F10)' },
  { key: 'readingMode', label: 'Switch Roman / Cours', hint: 'Bascule rapide dans la capsule' },
  { key: 'notes', label: 'Carnet de notes droit', hint: 'Ouvrir ou fermer le volet droit' },
];

const MODULE_VISIBILITY_OPTIONS: Array<{
  key: keyof ModulesVisibilityConfig;
  label: string;
  hint: string;
}> = [
  { key: 'statsAndGoals', label: 'Statistiques & Objectifs', hint: 'Tableau d’activité et onglet Progression' },
  { key: 'flashcards', label: 'Mini-fiches / Révision', hint: 'Onglet Révision dans Notes & accueil' },
  { key: 'collections', label: 'Collections & Tags', hint: 'Onglet d’organisation dans Bibliothèque' },
  { key: 'history', label: 'Historique de lecture', hint: 'Journal des séances dans Bibliothèque' },
  { key: 'studyTimer', label: 'Chrono d’étude', hint: 'Minuteur en barre haute et lecteur' },
];

export const CustomizeView: React.FC<CustomizeViewProps> = ({
  settings,
  collectionsCount,
  tagsCount,
  linkedFolders = [],
  initialTab = 'paper',
  onUpdateSettings,
  onResetAppearance,
  onResetSettings,
  onFullReset,
  onNavigate,
  onDataChanged,
  onNotify,
  onRecordingShortcutChange,
  onAddFolderClick,
  onRefreshFolder,
  onRemoveLinkedFolder,
}) => {
  const [activeTab, setActiveTab] = useState<CustomizeTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [stats, setStats] = useState({
    documentCount: 0,
    cachedBlobCount: 0,
    cachedBytes: 0,
    noteCount: 0,
    bookmarkCount: 0,
    flashcardCount: 0,
    annotationCount: 0,
  });
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [confirmResetSettings, setConfirmResetSettings] = useState(false);
  const [confirmFullReset, setConfirmFullReset] = useState(false);
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [lastImportReport, setLastImportReport] = useState<ImportReport | null>(null);

  const [recordingId, setRecordingId] = useState<ShortcutActionId | null>(null);
  const [shortcutConflictMsg, setShortcutConflictMsg] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const activeShortcuts = mergeShortcuts(
    settings.shortcuts as Partial<Record<ShortcutActionId, string>>
  );

  const toolbarVis = {
    ...DEFAULT_TOOLBAR_VISIBILITY,
    ...(settings.toolbarVisibility ?? {}),
  };
  const modulesVis = {
    ...DEFAULT_MODULES_VISIBILITY,
    ...(settings.modulesVisibility ?? {}),
  };
  const currentPreset: PaperPreset =
    settings.visualStyle === 'tryhard'
      ? 'tryhard'
      : settings.theme === 'dark'
        ? 'night'
        : settings.paperPreset ?? 'lined';

  useEffect(() => {
    onRecordingShortcutChange?.(recordingId !== null);
    return () => {
      onRecordingShortcutChange?.(false);
    };
  }, [recordingId, onRecordingShortcutChange]);

  useEffect(() => {
    if (!recordingId) return;

    const handleCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setRecordingId(null);
        setShortcutConflictMsg(null);
        return;
      }

      const combo = eventToCombo(e);
      if (!combo) return;

      const conflict = findShortcutConflict(recordingId, combo, activeShortcuts);
      if (conflict) {
        const msg = `Conflit détecté : « ${formatShortcutLabel(combo)} » est déjà attribué à « ${conflict.label} ».`;
        setShortcutConflictMsg(msg);
        onNotify('error', msg);
        return;
      }

      const def = SHORTCUT_DEFINITIONS.find((d) => d.id === recordingId);
      const nextMap = { ...activeShortcuts, [recordingId]: combo };
      setRecordingId(null);
      setShortcutConflictMsg(null);
      void onUpdateSettings({ shortcuts: nextMap }).then(() => {
        onNotify(
          'success',
          `Raccourci « ${def?.label ?? recordingId} » défini sur ${formatShortcutLabel(combo)}.`
        );
      });
    };

    window.addEventListener('keydown', handleCapture, true);
    return () => window.removeEventListener('keydown', handleCapture, true);
  }, [recordingId, activeShortcuts, onUpdateSettings, onNotify]);

  const loadStats = async () => {
    const s = await libraryService.getStorageStats();
    setStats(s);
  };

  useEffect(() => {
    void loadStats();
  }, []);

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportJson = async () => {
    const payload = await backupService.exportJsonPayload();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `holyread-sauvegarde-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    onNotify('success', 'Sauvegarde JSON complète (y compris personnalisation) exportée.');
  };

  const handleExportMarkdown = async () => {
    const md = await backupService.exportNotesMarkdown();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `holyread-notes-${dateStamp}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
    onNotify('success', 'Notes exportées au format Markdown.');
  };

  const handleImportFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setPendingImportJson(text);
      setImportMode('merge');
    } catch {
      onNotify('error', 'Impossible de lire le fichier sélectionné.');
    }
  };

  const executeImport = async () => {
    if (!pendingImportJson) return;
    try {
      const report = await backupService.importBackupJson(pendingImportJson, importMode);
      setLastImportReport(report);
      setPendingImportJson(null);
      await onDataChanged();
      await loadStats();
      onNotify(
        'success',
        `Import terminé : ${report.notesAdded} notes, ${report.bookmarksAdded} signets et ${report.flashcardsAdded} fiches ajoutés.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Échec de validation du fichier JSON.'
      );
    }
  };

  const handleClearBlobCache = async () => {
    const removed = await libraryService.clearCachedPdfBlobs();
    await onDataChanged();
    await loadStats();
    onNotify('info', `${removed} copie(s) PDF supprimée(s) du cache local IndexedDB.`);
  };

  const handleResetSingleShortcut = async (id: ShortcutActionId) => {
    const def = SHORTCUT_DEFINITIONS.find((d) => d.id === id);
    if (!def) return;
    const conflict = findShortcutConflict(id, def.defaultCombo, activeShortcuts);
    if (conflict) {
      const msg = `Impossible de restaurer ${formatShortcutLabel(def.defaultCombo)} : utilisé par « ${conflict.label} ».`;
      setShortcutConflictMsg(msg);
      onNotify('error', msg);
      return;
    }
    setShortcutConflictMsg(null);
    const nextMap = { ...activeShortcuts, [id]: def.defaultCombo };
    await onUpdateSettings({ shortcuts: nextMap });
    onNotify('info', `Raccourci « ${def.label} » réinitialisé.`);
  };

  const handleResetAllShortcuts = async () => {
    setRecordingId(null);
    setShortcutConflictMsg(null);
    await onUpdateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } });
    onNotify('success', 'Tous les raccourcis clavier ont été restaurés par défaut.');
  };

  const handleResetAppearanceClick = async () => {
    if (onResetAppearance) {
      await onResetAppearance();
    } else {
      await onUpdateSettings({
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
      });
    }
    onNotify('success', 'L’apparence Cahier Ligné par défaut a été restaurée.');
  };

  const globalShortcutDefs = SHORTCUT_DEFINITIONS.filter((d) => d.scope === 'global');
  const readerShortcutDefs = SHORTCUT_DEFINITIONS.filter((d) => d.scope === 'reader');

  const renderShortcutRow = (def: (typeof SHORTCUT_DEFINITIONS)[number]) => {
    const isRecording = recordingId === def.id;
    const currentCombo = activeShortcuts[def.id] || def.defaultCombo;
    const isCustomized = currentCombo !== def.defaultCombo;
    const parts = getShortcutParts(currentCombo);

    return (
      <div
        key={def.id}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
          isRecording
            ? 'border-[var(--hr-accent)] bg-[var(--hr-accent-soft)]'
            : 'border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/65'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[var(--hr-text)]">{def.label}</span>
            {isCustomized && (
              <span className="hr-stamp bg-[var(--hr-note-yellow)] text-[var(--hr-text)]">
                Personnalisé
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--hr-text-muted)]">{def.description}</p>
        </div>

        <div className="flex items-center gap-2">
          {isRecording ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hr-border)] bg-[var(--hr-surface)] px-2.5 py-1 text-xs font-bold text-[var(--hr-accent)] animate-pulse">
              Appuyez sur une touche… (Échap pour annuler)
            </span>
          ) : (
            <div className="flex items-center gap-1">
              {parts.map((part, idx) => (
                <React.Fragment key={`${def.id}-${idx}`}>
                  {idx > 0 && <span className="text-[11px] font-bold text-[var(--hr-text-muted)]">+</span>}
                  <kbd className="hr-kbd">{part}</kbd>
                </React.Fragment>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShortcutConflictMsg(null);
              setRecordingId((prev) => (prev === def.id ? null : def.id));
            }}
            className={`rounded-lg border border-[var(--hr-border)] px-2.5 py-1 text-xs font-bold transition-colors ${
              isRecording
                ? 'bg-[var(--hr-text)] text-[var(--hr-surface)]'
                : 'bg-[var(--hr-surface)] text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]'
            }`}
          >
            {isRecording ? 'Annuler' : 'Modifier'}
          </button>

          {isCustomized && !isRecording && (
            <button
              type="button"
              onClick={() => handleResetSingleShortcut(def.id)}
              title={`Rétablir ${formatShortcutLabel(def.defaultCombo)}`}
              aria-label={`Rétablir le raccourci par défaut pour ${def.label}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--hr-border)] bg-[var(--hr-surface)] text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <BinderTabs
        ariaLabel="Onglets du studio Personnaliser"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'paper', label: 'Papier & Couleurs', icon: <Palette className="h-3.5 w-3.5" /> },
          {
            id: 'layout',
            label: 'Disposition & Boutons',
            icon: <LayoutTemplate className="h-3.5 w-3.5" />,
          },
          { id: 'shortcuts', label: 'Raccourcis', icon: <Keyboard className="h-3.5 w-3.5" /> },
          {
            id: 'folders',
            label: 'Dossiers & Sauvegardes',
            icon: <FolderOpen className="h-3.5 w-3.5" />,
          },
        ]}
      />

      <div className="mx-auto max-w-5xl space-y-6 p-5 sm:p-8 hr-page-enter">
        {/* Bandeau haut commun avec bouton Réinitialiser l'apparence */}
        <div className="hr-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--hr-text)]">
              Studio Personnaliser HolyRead
            </h2>
            <p className="text-xs text-[var(--hr-text-muted)]">
              Chaque changement s’applique instantanément sur votre cahier, votre lecteur PDF et vos notes.
            </p>
          </div>
          <SecondaryButton
            onClick={() => void handleResetAppearanceClick()}
            icon={<RotateCcw className="h-3.5 w-3.5" />}
            className="text-xs"
          >
            Réinitialiser l’apparence par défaut
          </SecondaryButton>
        </div>

        {/* ONGLET 1 : PAPIER & COULEURS */}
        {activeTab === 'paper' && (
          <div className="space-y-6">
            {/* Presets de papier */}
            <section className="hr-card p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Style de papier & Ambiance
                </h3>
                <p className="text-xs text-[var(--hr-text-muted)]">
                  Choisissez l’aspect du cahier sur lequel reposent vos fiches et PDF.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PAPER_PRESETS.map((preset) => {
                  const active = currentPreset === preset.id;
                  const bgImage =
                    preset.id === 'lined' || preset.id === 'night'
                      ? `repeating-linear-gradient(to bottom, transparent 0px, transparent 14px, ${preset.previewLine} 14px, ${preset.previewLine} 15px)`
                      : preset.id === 'grid'
                        ? `linear-gradient(to right, ${preset.previewLine} 1px, transparent 1px), linear-gradient(to bottom, ${preset.previewLine} 1px, transparent 1px)`
                        : preset.id === 'dotted'
                          ? `radial-gradient(${preset.previewLine} 1px, transparent 1px)`
                          : preset.id === 'tryhard'
                            ? 'repeating-linear-gradient(-45deg, transparent 0px, transparent 7px, rgba(11,11,13,0.07) 7px, rgba(11,11,13,0.07) 8px)'
                            : undefined;

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => void onUpdateSettings(preset.patch)}
                      className={`group flex flex-col gap-3 rounded-xl border p-3.5 text-left transition-all ${
                        active
                          ? 'border-[var(--hr-accent)] bg-[var(--hr-accent-soft)]/55 shadow-sm'
                          : 'border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 hover:border-[var(--hr-border)]'
                      }`}
                    >
                      <div
                        className="relative h-20 w-full overflow-hidden rounded-lg border p-2.5"
                        style={{
                          backgroundColor: preset.previewBg,
                          borderColor: preset.id === 'tryhard' ? '#0B0B0D' : '#D9D0C1',
                          backgroundImage: bgImage,
                          backgroundSize:
                            preset.id === 'grid'
                              ? '14px 14px'
                              : preset.id === 'dotted'
                                ? '10px 10px'
                                : undefined,
                        }}
                      >
                        {preset.id === 'lined' && (
                          <span
                            aria-hidden="true"
                            className="absolute top-0 bottom-0 left-6 w-[1px]"
                            style={{ backgroundColor: 'rgba(214, 110, 110, 0.35)' }}
                          />
                        )}
                        <div
                          className="ml-3 h-full rounded-md border p-2 flex flex-col justify-between"
                          style={{
                            backgroundColor: preset.previewCard,
                            borderColor: preset.id === 'tryhard' ? '#0B0B0D' : '#D9D0C1',
                            boxShadow:
                              preset.id === 'tryhard'
                                ? '2px 2px 0px #0B0B0D'
                                : '0 1px 4px rgba(31,35,46,0.08)',
                          }}
                        >
                          <span
                            className="h-2 w-16 rounded-full"
                            style={{ backgroundColor: preset.previewInk }}
                          />
                          <span
                            className="h-1.5 w-24 rounded-full opacity-35"
                            style={{ backgroundColor: preset.previewInk }}
                          />
                        </div>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-[var(--hr-text)]">
                            {preset.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--hr-text-muted)]">
                            {preset.subtitle}
                          </p>
                        </div>
                        {active && <span className="hr-stamp shrink-0">Actif</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Texture papier chiffonné, lignes, marge & teinte PDF */}
            <section className="hr-card p-6 space-y-5">
              <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                Texture du cahier & Teinte des PDF
              </h3>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[var(--hr-text)]">Intensité du papier chiffonné</span>
                    <span className="font-mono tabular-nums text-[var(--hr-text-muted)]">
                      {settings.paperCrumpleIntensity ?? 35} %
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="Intensité du papier chiffonné"
                    value={settings.paperCrumpleIntensity ?? 35}
                    onChange={(e) =>
                      void onUpdateSettings({ paperCrumpleIntensity: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[var(--hr-accent)]"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-[var(--hr-text-muted)]">
                    <span>Lisse (0 %)</span>
                    <span>Subtil (35 %)</span>
                    <span>Marqué (100 %)</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="block font-bold text-[var(--hr-text)]">
                        Marge rose de cahier
                      </span>
                      <span className="text-[var(--hr-text-muted)]">
                        Ligne verticale discrète sur l’espace de travail
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showNotebookMargin ?? true}
                      onChange={(e) =>
                        void onUpdateSettings({ showNotebookMargin: e.target.checked })
                      }
                      className="h-4 w-4 accent-[var(--hr-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="block font-bold text-[var(--hr-text)]">
                        Lignes / quadrillage / points
                      </span>
                      <span className="text-[var(--hr-text-muted)]">
                        Affiche la trame papier choisie ci-dessus
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showNotebookLines ?? true}
                      onChange={(e) =>
                        void onUpdateSettings({ showNotebookLines: e.target.checked })
                      }
                      className="h-4 w-4 accent-[var(--hr-accent)]"
                    />
                  </label>
                </div>
              </div>

              <div className="border-t border-dashed border-[var(--hr-border)] pt-4">
                <span className="block text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  Teinte des pages PDF (lecture douce non-destructive)
                </span>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(
                    [
                      { id: 'original', label: 'Original', desc: 'Blanc net', bg: '#FFFFFF', fg: '#1F232E' },
                      { id: 'cream', label: 'Crème doux', desc: 'Confort jour', bg: '#FBF5E6', fg: '#2C271E' },
                      { id: 'sepia', label: 'Sépia chaud', desc: 'Roman papier', bg: '#F2E5CB', fg: '#3A2E1F' },
                      { id: 'soft-invert', label: 'Nuit douce', desc: 'Lecture tardive', bg: '#1D212E', fg: '#EAE5DA' },
                    ] as Array<{ id: PdfPageTint; label: string; desc: string; bg: string; fg: string }>
                  ).map((t) => {
                    const active = (settings.pdfPageTint ?? 'original') === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void onUpdateSettings({ pdfPageTint: t.id })}
                        className={`rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-[var(--hr-accent)] ring-2 ring-[var(--hr-accent-soft)]'
                            : 'border-[var(--hr-border-soft)] hover:border-[var(--hr-border)]'
                        }`}
                      >
                        <div
                          className="mb-2 flex h-9 items-center justify-center rounded-md border border-[var(--hr-border-soft)] font-display text-xs font-bold"
                          style={{ backgroundColor: t.bg, color: t.fg }}
                        >
                          Aa
                        </div>
                        <p className="text-xs font-bold text-[var(--hr-text)]">{t.label}</p>
                        <p className="text-[11px] text-[var(--hr-text-muted)]">{t.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Couleur d'encre & Animations */}
            <section className="hr-card p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Couleur d’encre & Animations papier
                </h3>
                <p className="text-xs text-[var(--hr-text-muted)]">
                  Personnalisez l’encre principale et le dynamisme des animations de feuilles et fiches.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {(Object.values(ACCENT_PALETTES) as Array<(typeof ACCENT_PALETTES)[AccentPalette]>).map(
                  (palette) => {
                    const active = settings.accentColor === palette.id;
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        onClick={() => void onUpdateSettings({ accentColor: palette.id })}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all ${
                          active
                            ? 'border-[var(--hr-accent)] hr-accent-soft text-[var(--hr-text)]'
                            : 'border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/60 text-[var(--hr-text-muted)] hover:border-[var(--hr-border)] hover:text-[var(--hr-text)]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--hr-border)]"
                          style={{
                            backgroundColor:
                              settings.theme === 'dark' ? palette.darkHex : palette.hex,
                          }}
                        />
                        <span className="truncate">{palette.label}</span>
                      </button>
                    );
                  }
                )}
              </div>

              <div className="border-t border-dashed border-[var(--hr-border)] pt-4">
                <span className="block text-xs font-bold text-[var(--hr-text)]">
                  Intensité des animations papier (déplissage, froissage, tourné de page)
                </span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      { id: 'none', label: 'Désactivées', desc: 'Instant immédiat, sans mouvement' },
                      { id: 'subtle', label: 'Subtiles', desc: 'Transitions courtes et discrètes' },
                      { id: 'expressive', label: 'Expressives', desc: 'Déplissage & froissage papier' },
                    ] as Array<{ id: AnimationIntensity; label: string; desc: string }>
                  ).map((anim) => {
                    const active =
                      settings.reduceAnimations
                        ? anim.id === 'none'
                        : (settings.animationIntensity ?? 'expressive') === anim.id;
                    return (
                      <button
                        key={anim.id}
                        type="button"
                        onClick={() =>
                          void onUpdateSettings({
                            animationIntensity: anim.id,
                            reduceAnimations: anim.id === 'none',
                          })
                        }
                        className={`rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[var(--hr-accent)] hr-accent-soft text-[var(--hr-text)]'
                            : 'border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 text-[var(--hr-text-muted)] hover:border-[var(--hr-border)]'
                        }`}
                      >
                        <p className="text-xs font-bold text-[var(--hr-text)]">{anim.label}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--hr-text-muted)]">{anim.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ONGLET 2 : DISPOSITION & BOUTONS */}
        {activeTab === 'layout' && (
          <div className="space-y-6">
            {/* Barre du lecteur & Mode latéral */}
            <section className="hr-card p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Disposition de l’espace de lecture
                </h3>
                <p className="text-xs text-[var(--hr-text-muted)]">
                  Choisissez l’emplacement de la capsule du lecteur, l’état du menu gauche et le mode par défaut.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Position barre du lecteur
                  <select
                    aria-label="Position barre du lecteur"
                    value={settings.readerToolbarPosition ?? 'top'}
                    onChange={(e) =>
                      void onUpdateSettings({
                        readerToolbarPosition: e.target.value as ReaderToolbarPosition,
                      })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="top">Flottante en haut</option>
                    <option value="bottom">Flottante en bas</option>
                    <option value="auto-hide">Auto-masquée au repos</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Barre latérale gauche
                  <select
                    aria-label="Barre latérale gauche"
                    value={settings.sidebarMode ?? 'expanded'}
                    onChange={(e) =>
                      void onUpdateSettings({ sidebarMode: e.target.value as SidebarMode })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="expanded">Développée</option>
                    <option value="compact">Compacte (icônes)</option>
                    <option value="hidden">Masquée (plein espace)</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Mode de lecture par défaut
                  <select
                    aria-label="Mode de lecture par défaut"
                    value={settings.defaultReadingMode ?? 'course'}
                    onChange={(e) =>
                      void onUpdateSettings({
                        defaultReadingMode: e.target.value as ReadingExperienceMode,
                      })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="course">Mode Cours PDF (complet)</option>
                    <option value="novel">Mode Roman (épuré)</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Taille & Densité
                  <select
                    aria-label="Taille de l’interface"
                    value={settings.uiScale}
                    onChange={(e) =>
                      void onUpdateSettings({ uiScale: e.target.value as UiScale })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="compact">Compacte</option>
                    <option value="standard">Standard</option>
                    <option value="comfortable">Confortable</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Densité d’aération
                  <select
                    aria-label="Densité visuelle"
                    value={settings.density}
                    onChange={(e) =>
                      void onUpdateSettings({ density: e.target.value as UiDensity })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="compact">Compacte</option>
                    <option value="balanced">Équilibrée</option>
                    <option value="airy">Aérée</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Thème clair / nocturne
                  <select
                    aria-label="Thème du carnet"
                    value={settings.theme}
                    onChange={(e) =>
                      void onUpdateSettings({ theme: e.target.value as 'light' | 'dark' })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="light">Clair papier chaud</option>
                    <option value="dark">Sombre carnet nocturne</option>
                  </select>
                </label>
              </div>
            </section>

            {/* Boutons visibles dans la barre du lecteur */}
            <section className="hr-card p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Boutons visibles dans le lecteur PDF
                </h3>
                <p className="text-xs text-[var(--hr-text-muted)]">
                  Affichez uniquement les boutons dont vous avez réellement besoin dans la capsule flottante.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {TOOLBAR_BUTTON_OPTIONS.map((item) => {
                  const checked = toolbarVis[item.key];
                  return (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="block font-bold text-[var(--hr-text)]">{item.label}</span>
                        <span className="text-[11px] text-[var(--hr-text-muted)]">{item.hint}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          void onUpdateSettings({
                            toolbarVisibility: {
                              ...toolbarVis,
                              [item.key]: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 shrink-0 accent-[var(--hr-accent)]"
                      />
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Modules visibles sur Accueil / Bibliothèque */}
            <section className="hr-card p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Modules visibles sur l’accueil & la bibliothèque
                </h3>
                <p className="text-xs text-[var(--hr-text-muted)]">
                  Allégez l’interface en masquant les outils d’étude que vous n’utilisez pas (ex. lecture de romans).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {MODULE_VISIBILITY_OPTIONS.map((item) => {
                  const checked = modulesVis[item.key];
                  return (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="block font-bold text-[var(--hr-text)]">{item.label}</span>
                        <span className="text-[11px] text-[var(--hr-text-muted)]">{item.hint}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          void onUpdateSettings({
                            modulesVisibility: {
                              ...modulesVis,
                              [item.key]: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 shrink-0 accent-[var(--hr-accent)]"
                      />
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Paramètres de lecture PDF & Objectifs */}
            <section className="hr-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                    Comportement de lecture & Objectifs
                  </h3>
                  <p className="text-xs text-[var(--hr-text-muted)]">
                    Paramètres appliqués à l’ouverture d’un nouveau document ({collectionsCount} collection(s), {tagsCount} tag(s)).
                  </p>
                </div>
                <SecondaryButton
                  onClick={() => onNavigate('organization')}
                  icon={<Network className="h-3.5 w-3.5" />}
                  className="text-xs"
                >
                  Ouvrir les Collections
                </SecondaryButton>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Zoom par défaut
                  <select
                    value={
                      settings.defaultZoomMode === 'custom'
                        ? String(settings.defaultZoom)
                        : settings.defaultZoomMode
                    }
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'fit-width' || v === 'fit-page') {
                        void onUpdateSettings({ defaultZoomMode: v as ZoomMode });
                      } else {
                        void onUpdateSettings({
                          defaultZoomMode: 'custom',
                          defaultZoom: parseFloat(v),
                        });
                      }
                    }}
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="fit-width">Ajuster à la largeur</option>
                    <option value="fit-page">Page entière</option>
                    <option value="1">100 %</option>
                    <option value="1.25">125 %</option>
                    <option value="1.5">150 %</option>
                    <option value="2">200 %</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Mode de défilement
                  <select
                    value={settings.defaultDisplayMode}
                    onChange={(e) =>
                      void onUpdateSettings({ defaultDisplayMode: e.target.value as DisplayMode })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="continuous">Défilement vertical continu</option>
                    <option value="single">Page par page</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Comportement à l’ouverture
                  <select
                    value={settings.openBehavior}
                    onChange={(e) =>
                      void onUpdateSettings({ openBehavior: e.target.value as OpenBehavior })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 text-sm text-[var(--hr-text)]"
                  >
                    <option value="ask">Demander « Reprendre votre lecture ? »</option>
                    <option value="auto-resume">Reprendre automatiquement</option>
                    <option value="restart">Toujours ouvrir à la page 1</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Pages / jour
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={settings.dailyGoalPages}
                    onChange={(e) =>
                      void onUpdateSettings({
                        dailyGoalPages: Math.max(1, parseInt(e.target.value, 10) || 20),
                      })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 font-mono text-sm font-bold tabular-nums"
                  />
                </label>
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Minutes / jour
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={settings.dailyGoalMinutes}
                    onChange={(e) =>
                      void onUpdateSettings({
                        dailyGoalMinutes: Math.max(5, parseInt(e.target.value, 10) || 30),
                      })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 font-mono text-sm font-bold tabular-nums"
                  />
                </label>
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Notes / semaine
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={settings.weeklyGoalNotes}
                    onChange={(e) =>
                      void onUpdateSettings({
                        weeklyGoalNotes: Math.max(1, parseInt(e.target.value, 10) || 5),
                      })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 font-mono text-sm font-bold tabular-nums"
                  />
                </label>
                <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                  Fiches / jour
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={settings.dailyGoalFlashcards}
                    onChange={(e) =>
                      void onUpdateSettings({
                        dailyGoalFlashcards: Math.max(1, parseInt(e.target.value, 10) || 10),
                      })
                    }
                    className="hr-drawn-input mt-1.5 w-full px-3 py-2 font-mono text-sm font-bold tabular-nums"
                  />
                </label>
              </div>

              <div className="space-y-3 border-t border-dashed border-[var(--hr-border)] pt-4 text-sm">
                <label className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold">Sauvegarde automatique de progression</span>
                    <p className="text-xs text-[var(--hr-text-muted)]">
                      Enregistre page, zoom, rotation et mode d’affichage dans IndexedDB.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoResume}
                    onChange={(e) => void onUpdateSettings({ autoResume: e.target.checked })}
                    className="h-4 w-4 accent-[var(--hr-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold">Couche de texte sélectionnable (TextLayer)</span>
                    <p className="text-xs text-[var(--hr-text-muted)]">
                      Permet la sélection, le surlignage local, la copie et la recherche plein texte.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showTextLayer}
                    onChange={(e) => void onUpdateSettings({ showTextLayer: e.target.checked })}
                    className="h-4 w-4 accent-[var(--hr-accent)]"
                  />
                </label>
                <label className="flex items-center justify-between gap-4">
                  <div>
                    <span className="font-bold">Conserver une copie locale des PDF importés</span>
                    <p className="text-xs text-[var(--hr-text-muted)]">
                      Stocke le PDF dans IndexedDB pour le rouvrir instantanément hors ligne.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.storeLocalPdfCopy}
                    onChange={(e) =>
                      void onUpdateSettings({ storeLocalPdfCopy: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--hr-accent)]"
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {/* ONGLET 3 : RACCOURCIS */}
        {activeTab === 'shortcuts' && (
          <section id="settings-shortcuts-section" className="hr-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Raccourcis clavier personnalisables
                </h3>
                <p className="mt-0.5 text-xs text-[var(--hr-text-muted)]">
                  Cliquez sur « Modifier » puis appuyez sur la combinaison souhaitée. Les conflits sont détectés automatiquement.
                </p>
              </div>
              <SecondaryButton
                onClick={handleResetAllShortcuts}
                icon={<RotateCcw className="h-4 w-4" />}
                className="text-xs"
              >
                Réinitialiser tous les raccourcis
              </SecondaryButton>
            </div>

            {shortcutConflictMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-600 bg-[var(--hr-note-coral)] px-3.5 py-2.5 text-xs font-bold text-red-900 dark:text-red-200"
              >
                {shortcutConflictMsg}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  Raccourcis globaux
                </h4>
                <div className="space-y-2">{globalShortcutDefs.map(renderShortcutRow)}</div>
              </div>

              <div className="border-t border-dashed border-[var(--hr-border)] pt-4">
                <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  Lecteur PDF & Annotations
                </h4>
                <div className="space-y-2">{readerShortcutDefs.map(renderShortcutRow)}</div>
              </div>
            </div>
          </section>
        )}

        {/* ONGLET 4 : DOSSIERS & SAUVEGARDES */}
        {activeTab === 'folders' && (
          <div className="space-y-6">
            {/* Dossiers locaux connectés */}
            <section className="hr-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                    Dossiers du PC connectés
                  </h3>
                  <p className="text-xs text-[var(--hr-text-muted)]">
                    Parcourez vos arborescences locales sans copier ni dupliquer vos fichiers PDF.
                  </p>
                </div>
                {onAddFolderClick && (
                  <PrimaryButton
                    onClick={onAddFolderClick}
                    icon={<FolderPlus className="h-4 w-4" />}
                    className="text-xs"
                  >
                    + Ajouter un dossier
                  </PrimaryButton>
                )}
              </div>

              {linkedFolders.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]/50 p-4 text-xs text-[var(--hr-text-muted)]">
                  Aucun dossier local lié pour le moment. Connectez un dossier depuis la Bibliothèque ou le bouton ci-dessus.
                </p>
              ) : (
                <div className="space-y-2">
                  {linkedFolders.map((folder) => (
                    <div
                      key={folder.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/55 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-[var(--hr-text)]">{folder.name}</p>
                        <p className="truncate font-mono text-[11px] text-[var(--hr-text-muted)]">
                          {folder.rootPath} · {folder.cachedTree?.totalPdfCount ?? 0} PDF
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {onRefreshFolder && (
                          <SecondaryButton
                            onClick={() => onRefreshFolder(folder)}
                            className="py-1 px-2.5 text-xs"
                          >
                            Actualiser
                          </SecondaryButton>
                        )}
                        {onRemoveLinkedFolder && (
                          <SecondaryButton
                            onClick={() => onRemoveLinkedFolder(folder.id)}
                            className="py-1 px-2.5 text-xs text-red-700 dark:text-red-400"
                          >
                            Retirer
                          </SecondaryButton>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Données & Sauvegarde */}
            <section className="hr-card p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  Données personnelles & Sauvegarde
                </h3>
                <p className="mt-0.5 text-xs text-[var(--hr-text-muted)]">
                  Exportez vos notes, signets, annotations, fiches, collections, tags, réglages de personnalisation et progressions.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]/65 p-4 sm:grid-cols-5 text-xs">
                <div>
                  <span className="font-bold text-[var(--hr-text-muted)]">Documents</span>
                  <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-[var(--hr-text)]">
                    {stats.documentCount}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-[var(--hr-text-muted)]">Notes & signets</span>
                  <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-[var(--hr-text)]">
                    {stats.noteCount} / {stats.bookmarkCount}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-[var(--hr-text-muted)]">Annotations</span>
                  <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-[var(--hr-text)]">
                    {stats.annotationCount}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-[var(--hr-text-muted)]">Fiches</span>
                  <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-[var(--hr-text)]">
                    {stats.flashcardCount}
                  </p>
                </div>
                <div>
                  <span className="font-bold text-[var(--hr-text-muted)]">Cache PDF local</span>
                  <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-[var(--hr-text)]">
                    {formatBytes(stats.cachedBytes)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <PrimaryButton onClick={handleExportJson} icon={<Download className="h-4 w-4" />}>
                  Exporter tout (JSON)
                </PrimaryButton>
                <SecondaryButton onClick={handleExportMarkdown} icon={<FileText className="h-4 w-4" />}>
                  Exporter les notes (Markdown)
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => importInputRef.current?.click()}
                  icon={<Upload className="h-4 w-4" />}
                >
                  Importer une sauvegarde JSON
                </SecondaryButton>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFileSelected}
                  className="hidden"
                />
              </div>

              {lastImportReport && (
                <p className="rounded-xl border border-[var(--hr-border)] bg-[var(--hr-note-mint)] px-3.5 py-2.5 text-xs font-bold text-[var(--hr-text)]">
                  Dernier import : {lastImportReport.notesAdded} notes ajoutées ({lastImportReport.notesSkipped} doublons ignorés), {lastImportReport.bookmarksAdded} signets ajoutés, {lastImportReport.flashcardsAdded} fiches ajoutées, {lastImportReport.annotationsAdded} annotations restaurées.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-[var(--hr-border)] pt-4">
                <SecondaryButton
                  onClick={() => setConfirmClearCache(true)}
                  icon={<Trash2 className="h-4 w-4" />}
                >
                  Vider le cache PDF ({stats.cachedBlobCount})
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => setConfirmResetSettings(true)}
                  icon={<RefreshCw className="h-4 w-4" />}
                >
                  Réinitialiser toutes les préférences
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => setConfirmFullReset(true)}
                  icon={<AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />}
                  className="text-red-700 dark:text-red-400"
                >
                  Réinitialisation complète
                </SecondaryButton>
              </div>
            </section>

            {/* À propos */}
            <section className="hr-card p-6 space-y-2 text-xs text-[var(--hr-text-muted)]">
              <div className="flex items-center gap-2">
                <BookOpen className="hr-accent-text h-4 w-4" />
                <h3 className="font-display text-base font-extrabold text-[var(--hr-text)]">
                  À propos de HolyRead
                </h3>
                <Sparkles className="h-3.5 w-3.5 text-[#E6B655]" />
              </div>
              <p className="font-medium text-[var(--hr-text)]">
                HolyRead — Lire · Noter · Apprendre. Carnet d’étude et de lecture 100 % hors ligne, local-first.
              </p>
              <p>
                Technologies : React 19, TypeScript, Tailwind CSS v4, Motion, PDF.js, Dexie (IndexedDB), pdf-lib et Tauri v2 (Rust).
              </p>
            </section>
          </div>
        )}
      </div>

      {/* Import Options Modal */}
      <Modal
        open={Boolean(pendingImportJson)}
        onClose={() => setPendingImportJson(null)}
        title="Importer une sauvegarde HolyRead"
        description="Choisissez comment intégrer les données sans perte accidentelle."
        footer={
          <>
            <SecondaryButton onClick={() => setPendingImportJson(null)}>Annuler</SecondaryButton>
            <PrimaryButton onClick={executeImport}>
              {importMode === 'replace' ? 'Remplacer et importer' : 'Fusionner sans doublons'}
            </PrimaryButton>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3">
            <input
              type="radio"
              name="importMode"
              checked={importMode === 'merge'}
              onChange={() => setImportMode('merge')}
              className="mt-1 accent-[var(--hr-accent)]"
            />
            <div>
              <p className="font-bold text-[var(--hr-text)]">Fusionner (recommandé)</p>
              <p className="text-xs text-[var(--hr-text-muted)]">
                Conserve vos données actuelles et ajoute uniquement les éléments manquants en ignorant les doublons.
              </p>
            </div>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-red-600 bg-[var(--hr-note-coral)] p-3">
            <input
              type="radio"
              name="importMode"
              checked={importMode === 'replace'}
              onChange={() => setImportMode('replace')}
              className="mt-1 accent-red-600"
            />
            <div>
              <p className="font-bold text-red-800 dark:text-red-300">
                Remplacer les données existantes
              </p>
              <p className="text-xs text-[var(--hr-text-muted)]">
                Opération destructive : remplace vos notes, signets, fiches, collections, tags et annotations par le contenu du fichier importé.
              </p>
            </div>
          </label>
        </div>
      </Modal>

      <ConfirmModal
        open={confirmClearCache}
        onClose={() => setConfirmClearCache(false)}
        onConfirm={handleClearBlobCache}
        title="Vider le cache local des fichiers PDF ?"
        message="Les copies binaires des PDF dans IndexedDB seront supprimées pour libérer de l’espace disque. Vos notes, annotations, signets, fiches et progressions seront intégralement conservés."
        confirmLabel="Vider le cache"
        danger
      />

      <ConfirmModal
        open={confirmResetSettings}
        onClose={() => setConfirmResetSettings(false)}
        onConfirm={onResetSettings}
        title="Réinitialiser toutes les préférences ?"
        message="L’apparence, les boutons de barre d’outils, les raccourcis et les options de lecture reviendront aux réglages par défaut."
        confirmLabel="Réinitialiser"
      />

      <ConfirmModal
        open={confirmFullReset}
        onClose={() => setConfirmFullReset(false)}
        onConfirm={async () => {
          await onFullReset();
          await loadStats();
        }}
        title="Réinitialiser tout l’espace local HolyRead ?"
        message="Toutes vos données locales (documents, notes, annotations, signets, fiches, collections, tags, séances et historique) seront définitivement effacées."
        confirmLabel="Tout effacer"
        danger
      />
    </div>
  );
};
