import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  Layers,
  NotebookPen,
  Paperclip,
  Pin,
  Search,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import {
  NOTE_CATEGORIES,
  NoteCategory,
  type ActivityEventRecord,
  type AppRoute,
  type AppSettings,
  type NoteRecord,
  type PdfDocumentRecord,
  type ReadingProgressRecord,
} from '../../types/holyread';
import type { RealActivityAnalytics } from '../../services/storage/activityService';
import { formatShortcutLabel } from '../../services/shortcuts/shortcutManager';
import { GhostButton, PrimaryButton, SecondaryButton } from '../../components/buttons/Buttons';
import { TryhardCorners, TryhardScratchUnderline } from '../../components/decor/TryhardDecor';
import { Modal } from '../../components/modals/Modal';

interface HomeDashboardViewProps {
  documents: PdfDocumentRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  notes: NoteRecord[];
  flashcardsDueCount: number;
  analytics: RealActivityAnalytics;
  recentEvents: ActivityEventRecord[];
  settings: AppSettings;
  onImportClick: () => void;
  onAddFolderClick?: () => void;
  onCreateSamplePdf: () => void;
  onOpenDocument: (doc: PdfDocumentRecord) => void;
  onOpenNoteSource: (note: NoteRecord) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenGlobalSearch: () => void;
  onStartStudySession: (doc: PdfDocumentRecord) => void;
  onUpdateGoals: (goals: {
    dailyGoalPages: number;
    dailyGoalMinutes: number;
    weeklyGoalNotes: number;
    dailyGoalFlashcards: number;
  }) => Promise<void>;
  loadingSample: boolean;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

function getCategoryPaperBg(category: NoteCategory): string {
  switch (category) {
    case NoteCategory.Definition:
    case NoteCategory.Concept:
      return 'bg-[var(--hr-note-sky)]';
    case NoteCategory.ImportantDate:
    case NoteCategory.ImportantInfo:
      return 'bg-[var(--hr-note-yellow)]';
    case NoteCategory.Formula:
      return 'bg-[var(--hr-note-lavender)]';
    case NoteCategory.Quote:
    case NoteCategory.QuestionToReview:
      return 'bg-[var(--hr-note-coral)]';
    case NoteCategory.Idea:
      return 'bg-[var(--hr-note-mint)]';
    default:
      return 'bg-[var(--hr-surface-subtle)]';
  }
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  documents,
  progressMap,
  notes,
  flashcardsDueCount,
  analytics,
  recentEvents,
  settings,
  onImportClick,
  onAddFolderClick,
  onCreateSamplePdf,
  onOpenDocument,
  onOpenNoteSource,
  onNavigate,
  onOpenGlobalSearch,
  onStartStudySession,
  onUpdateGoals,
  loadingSample,
}) => {
  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [goalPages, setGoalPages] = useState(settings.dailyGoalPages);
  const [goalMinutes, setGoalMinutes] = useState(settings.dailyGoalMinutes);
  const [goalNotes, setGoalNotes] = useState(settings.weeklyGoalNotes);
  const [goalCards, setGoalCards] = useState(settings.dailyGoalFlashcards);

  const recentDocs = [...documents]
    .sort((a, b) => (b.lastOpenedAt || b.addedAt) - (a.lastOpenedAt || a.addedAt))
    .slice(0, 4);

  const lastOpenedDoc = recentDocs.find((d) => d.lastOpenedAt !== null) || recentDocs[0] || null;

  const rememberNotes = notes
    .filter((n) => n.pinnedToRemember || n.isFavorite)
    .slice(0, 6);

  const todayFormatted = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const maxDailyPages = Math.max(1, ...analytics.dailySeries.map((d) => d.pagesViewed));
  const searchHint = formatShortcutLabel(settings.shortcuts?.globalSearch || 'Ctrl+K');
  const showStatsAndGoals = settings.modulesVisibility?.statsAndGoals !== false;
  const showFlashcards = settings.modulesVisibility?.flashcards !== false;
  const showHistory = settings.modulesVisibility?.history !== false;
  const showStudyTimer = settings.modulesVisibility?.studyTimer !== false;

  const goals = [
    {
      label: 'Pages parcourues aujourd’hui',
      current: analytics.todayPagesViewed,
      target: settings.dailyGoalPages,
      unit: 'p.',
    },
    {
      label: 'Temps d’étude aujourd’hui',
      current: analytics.todayMinutesStudied,
      target: settings.dailyGoalMinutes,
      unit: 'min',
    },
    {
      label: 'Notes créées (7 jours)',
      current: analytics.weeklyNotesCreated,
      target: settings.weeklyGoalNotes,
      unit: 'notes',
    },
    {
      label: 'Fiches révisées aujourd’hui',
      current: analytics.todayFlashcardsReviewed,
      target: settings.dailyGoalFlashcards,
      unit: 'fiches',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-5 sm:p-8 hr-page-enter">
      {/* Drawn Study Desk Hero */}
      <section className="hr-card-lg relative p-6 sm:p-7">
        <TryhardCorners insetClass="inset-1.5" />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="hr-stamp capitalize">{todayFormatted}</span>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--hr-text)]">
                {getTimeGreeting()}, prêt à lire et annoter ?
              </h2>
              <TryhardScratchUnderline className="w-40" />
            </div>
            <p className="text-sm font-medium text-[var(--hr-text-muted)] tabular-nums">
              {documents.length} document{documents.length > 1 ? 's' : ''} · {notes.length} note{notes.length > 1 ? 's' : ''}
              {showFlashcards ? ` · ${flashcardsDueCount} fiche${flashcardsDueCount > 1 ? 's' : ''} à réviser` : ''}
              {showStatsAndGoals ? ` · série de ${analytics.activeStreakDays} jour${analytics.activeStreakDays > 1 ? 's' : ''}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenGlobalSearch}
            className="hr-drawn-input flex w-full lg:w-72 items-center justify-between gap-3 bg-[var(--hr-surface-subtle)] px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--hr-text-muted)] hover:text-[var(--hr-text)]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              <span>Rechercher partout…</span>
            </span>
            <kbd className="hr-kbd">{searchHint}</kbd>
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-dashed border-[var(--hr-border-soft)] pt-5">
          <PrimaryButton onClick={onImportClick} icon={<FilePlus2 className="h-4 w-4" />}>
            Ouvrir un PDF
          </PrimaryButton>
          {onAddFolderClick && (
            <SecondaryButton onClick={onAddFolderClick} icon={<FolderPlus className="h-4 w-4" />}>
              + Ajouter un dossier
            </SecondaryButton>
          )}
          {lastOpenedDoc ? (
            <>
              <SecondaryButton
                onClick={() => onOpenDocument(lastOpenedDoc)}
                icon={<BookOpen className="h-4 w-4" />}
              >
                Reprendre la lecture
              </SecondaryButton>
              {showStudyTimer && (
                <SecondaryButton
                  onClick={() => onStartStudySession(lastOpenedDoc)}
                  icon={<Timer className="h-4 w-4" />}
                >
                  Chrono d’étude
                </SecondaryButton>
              )}
            </>
          ) : (
            <SecondaryButton
              loading={loadingSample}
              onClick={onCreateSamplePdf}
              icon={<Sparkles className="h-4 w-4" />}
            >
              Générer un PDF d’exemple
            </SecondaryButton>
          )}
          <GhostButton onClick={() => onNavigate('notes')} icon={<NotebookPen className="h-4 w-4" />}>
            Carnet de notes
          </GhostButton>
          {showFlashcards && (
            <GhostButton onClick={() => onNavigate('flashcards')} icon={<Layers className="h-4 w-4" />}>
              Réviser ({flashcardsDueCount})
            </GhostButton>
          )}
        </div>
      </section>

      {/* Reprendre la lecture */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[var(--hr-text)]">
            Reprendre la lecture
          </h3>
          <GhostButton onClick={() => onNavigate('library')} className="text-xs">
            Toute la bibliothèque
          </GhostButton>
        </div>

        {recentDocs.length === 0 ? (
          <div className="hr-card border-dashed p-10 text-center">
            <FolderOpen className="mx-auto h-10 w-10 text-[var(--hr-text-muted)]" />
            <p className="font-display mt-3 text-base font-bold text-[var(--hr-text)]">
              Votre bureau d’étude est prêt
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-[var(--hr-text-muted)]">
              Glissez-déposez un fichier PDF n’importe où dans l’application ou générez un support d’exemple pour tester le surlignage et les notes.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <PrimaryButton onClick={onImportClick} className="text-xs">
                Importer un PDF
              </PrimaryButton>
              <SecondaryButton
                loading={loadingSample}
                onClick={onCreateSamplePdf}
                className="text-xs"
              >
                Support de démonstration
              </SecondaryButton>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentDocs.map((doc) => {
              const prog = progressMap[doc.id];
              const page = prog?.page || 1;
              const pct = prog
                ? Math.min(100, Math.round((page / Math.max(1, doc.pageCount)) * 100))
                : 0;
              const lastRead = doc.lastOpenedAt
                ? new Date(doc.lastOpenedAt).toLocaleDateString('fr-FR')
                : 'Ajouté récemment';

              return (
                <article
                  key={doc.id}
                  className="hr-card hr-card-interactive group flex flex-col overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] text-left"
                  >
                    {doc.thumbnailDataUrl ? (
                      <img
                        src={doc.thumbnailDataUrl}
                        alt={`Couverture de ${doc.title}`}
                        className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <BookOpen className="h-7 w-7 text-[var(--hr-text-muted)]" />
                      </div>
                    )}
                    <span className="hr-stamp absolute bottom-2 right-2 text-[10px]">
                      p. {page}/{doc.pageCount}
                    </span>
                  </button>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h4 className="font-display line-clamp-2 text-sm font-bold text-[var(--hr-text)]">
                        {doc.title}
                      </h4>
                      <p className="mt-1 text-xs text-[var(--hr-text-muted)] tabular-nums">
                        {lastRead}
                      </p>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]">
                        <div
                          className="hr-accent-bg h-full transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <SecondaryButton
                        onClick={() => onOpenDocument(doc)}
                        icon={<ArrowRight className="h-3.5 w-3.5" />}
                        className="w-full py-1.5 text-xs"
                      >
                        Reprendre ({pct} %)
                      </SecondaryButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Activité personnelle & À retenir */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {showStatsAndGoals && (
          <section className="hr-card lg:col-span-7 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[var(--hr-text)]">
                  Activité & Objectifs
                </h3>
                <p className="text-xs text-[var(--hr-text-muted)]">
                  Mesures locales de vos lectures, notes et révisions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <SecondaryButton
                  onClick={() => {
                    setGoalPages(settings.dailyGoalPages);
                    setGoalMinutes(settings.dailyGoalMinutes);
                    setGoalNotes(settings.weeklyGoalNotes);
                    setGoalCards(settings.dailyGoalFlashcards);
                    setGoalsModalOpen(true);
                  }}
                  icon={<Target className="h-3.5 w-3.5" />}
                  className="py-1.5 px-3 text-xs"
                >
                  Objectifs
                </SecondaryButton>
                <GhostButton onClick={() => onNavigate('progress')} className="text-xs">
                  Détails
                </GhostButton>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-b border-dashed border-[var(--hr-border-soft)] pb-5">
              <div className="rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3">
                <p className="text-[11px] font-semibold text-[var(--hr-text-muted)]">Temps total</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {analytics.totalMinutesStudied} min
                </p>
              </div>
              <div className="rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3">
                <p className="text-[11px] font-semibold text-[var(--hr-text-muted)]">Pages lues</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {analytics.totalPagesViewed}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3">
                <p className="text-[11px] font-semibold text-[var(--hr-text-muted)]">Notes</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">{notes.length}</p>
              </div>
              <div className="rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3">
                <p className="text-[11px] font-semibold text-[var(--hr-text-muted)]">Fiches rév.</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {analytics.totalFlashcardsReviewed}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
                return (
                  <div key={g.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--hr-text-muted)]">{g.label}</span>
                      <span className="font-mono font-bold tabular-nums text-[var(--hr-text)]">
                        {g.current} / {g.target} {g.unit}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]">
                      <div
                        className="hr-accent-bg h-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 7-day drawn activity bars */}
            <div className="pt-1">
              <p className="mb-2 text-xs font-semibold text-[var(--hr-text-muted)]">
                Pages parcourues sur les 7 derniers jours
              </p>
              <div className="grid h-28 grid-cols-7 items-end gap-2 rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3">
                {analytics.dailySeries.map((day, idx) => {
                  const heightPct = Math.max(8, Math.round((day.pagesViewed / maxDailyPages) * 100));
                  return (
                    <div key={idx} className="flex h-full flex-col items-center justify-end gap-1">
                      <div
                        title={`${day.label} : ${day.pagesViewed} pages`}
                        className="hr-accent-bg w-full max-w-[26px] rounded-t-md border border-[var(--hr-border)] transition-all duration-200"
                        style={{
                          height: `${day.pagesViewed === 0 ? 6 : heightPct}%`,
                          opacity: day.pagesViewed === 0 ? 0.25 : 1,
                        }}
                      />
                      <span className="text-[10px] font-bold capitalize text-[var(--hr-text-muted)]">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Pinned "À retenir" with Washi/Paperclip detail & Activity */}
        <div className={`${showStatsAndGoals ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-6`}>
          <section className="hr-card hr-washi-tape p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[var(--hr-text)]">
                <Paperclip className="hr-accent-text h-4 w-4" />
                À retenir
              </h3>
              <GhostButton onClick={() => onNavigate('notes')} className="text-xs">
                Carnet complet
              </GhostButton>
            </div>

            {rememberNotes.length === 0 ? (
              <p className="py-4 text-xs text-[var(--hr-text-muted)]">
                Épinglez vos définitions, formules, dates ou citations pour les garder sous la main façon pense-bête papier.
              </p>
            ) : (
              <div className="space-y-2.5">
                {rememberNotes.map((note) => {
                  const cat = NOTE_CATEGORIES[note.category];
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => onOpenNoteSource(note)}
                      className={`block w-full rounded-xl border border-[var(--hr-border)] ${getCategoryPaperBg(
                        note.category
                      )} p-3 text-left shadow-[var(--hr-shadow-sm)] transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px]`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--hr-text)]">
                          <Pin className="h-3 w-3" style={{ color: cat.dotColor }} />
                          {cat.label}
                        </span>
                        {note.pageNumber && <span className="hr-stamp text-[10px]">p. {note.pageNumber}</span>}
                      </div>
                      <p className="mt-1 truncate text-sm font-bold text-[var(--hr-text)]">
                        {note.title}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-[var(--hr-text-muted)]">
                        {note.content}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {showHistory && (
            <section className="hr-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[var(--hr-text)]">
                  <Clock className="h-4 w-4 text-[var(--hr-text-muted)]" />
                  Activité récente
                </h3>
                <GhostButton onClick={() => onNavigate('history')} className="text-xs">
                  Historique
                </GhostButton>
              </div>

              {recentEvents.length === 0 ? (
                <p className="py-3 text-xs text-[var(--hr-text-muted)]">
                  Vos actions (ouvertures, notes, signets, révisions) apparaîtront ici automatiquement.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {recentEvents.slice(0, 6).map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-start justify-between gap-3 border-b border-dashed border-[var(--hr-border-soft)] pb-2 text-xs last:border-b-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[var(--hr-text)]">{ev.title}</p>
                        {ev.detail && (
                          <p className="truncate text-[11px] text-[var(--hr-text-muted)]">
                            {ev.detail}
                          </p>
                        )}
                      </div>
                      <span className="hr-stamp shrink-0 text-[10px]">
                        {new Date(ev.createdAt).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Edit Goals Modal */}
      <Modal
        open={goalsModalOpen}
        onClose={() => setGoalsModalOpen(false)}
        title="Modifier mes objectifs personnels"
        maxWidthClass="max-w-md"
        footer={
          <>
            <SecondaryButton onClick={() => setGoalsModalOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton
              onClick={async () => {
                await onUpdateGoals({
                  dailyGoalPages: Math.max(1, goalPages),
                  dailyGoalMinutes: Math.max(1, goalMinutes),
                  weeklyGoalNotes: Math.max(1, goalNotes),
                  dailyGoalFlashcards: Math.max(1, goalCards),
                });
                setGoalsModalOpen(false);
              }}
            >
              Enregistrer
            </PrimaryButton>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Pages par jour
            <input
              type="number"
              min={1}
              value={goalPages}
              onChange={(e) => setGoalPages(parseInt(e.target.value, 10) || 1)}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Minutes par jour
            <input
              type="number"
              min={1}
              value={goalMinutes}
              onChange={(e) => setGoalMinutes(parseInt(e.target.value, 10) || 1)}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Notes par semaine
            <input
              type="number"
              min={1}
              value={goalNotes}
              onChange={(e) => setGoalNotes(parseInt(e.target.value, 10) || 1)}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Fiches par jour
            <input
              type="number"
              min={1}
              value={goalCards}
              onChange={(e) => setGoalCards(parseInt(e.target.value, 10) || 1)}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
        </div>
      </Modal>
    </div>
  );
};
