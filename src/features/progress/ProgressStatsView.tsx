import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Clock,
  Flame,
  Layers,
  NotebookPen,
  Target,
  Timer,
} from 'lucide-react';
import type {
  AppSettings,
  FlashcardRecord,
  NoteRecord,
  PdfDocumentRecord,
  StudySessionRecord,
} from '../../types/holyread';
import type {
  RealActivityAnalytics,
  TimeSeriesBucket,
} from '../../services/storage/activityService';
import { PrimaryButton, SecondaryButton } from '../../components/buttons/Buttons';
import { Modal } from '../../components/modals/Modal';

interface ProgressStatsViewProps {
  analytics: RealActivityAnalytics;
  studySessions: StudySessionRecord[];
  documents: PdfDocumentRecord[];
  notes: NoteRecord[];
  flashcards: FlashcardRecord[];
  settings: AppSettings;
  onUpdateGoals: (goals: {
    dailyGoalPages: number;
    dailyGoalMinutes: number;
    weeklyGoalNotes: number;
    dailyGoalFlashcards: number;
  }) => Promise<void>;
}

type PeriodKey = 'daily' | 'weekly' | 'monthly';
type MetricKey = 'pagesViewed' | 'minutesStudied' | 'notesCreated' | 'flashcardsReviewed';

const METRIC_LABELS: Record<MetricKey, { label: string; unit: string }> = {
  pagesViewed: { label: 'Pages parcourues', unit: 'p.' },
  minutesStudied: { label: 'Temps d’étude', unit: 'min' },
  notesCreated: { label: 'Notes créées', unit: 'notes' },
  flashcardsReviewed: { label: 'Fiches révisées', unit: 'fiches' },
};

export const ProgressStatsView: React.FC<ProgressStatsViewProps> = ({
  analytics,
  studySessions,
  documents,
  notes,
  flashcards,
  settings,
  onUpdateGoals,
}) => {
  const [period, setPeriod] = useState<PeriodKey>('daily');
  const [metric, setMetric] = useState<MetricKey>('pagesViewed');
  const [goalsOpen, setGoalsOpen] = useState(false);

  const [goalPages, setGoalPages] = useState(settings.dailyGoalPages);
  const [goalMinutes, setGoalMinutes] = useState(settings.dailyGoalMinutes);
  const [goalNotes, setGoalNotes] = useState(settings.weeklyGoalNotes);
  const [goalCards, setGoalCards] = useState(settings.dailyGoalFlashcards);

  const series: TimeSeriesBucket[] = useMemo(() => {
    if (period === 'weekly') return analytics.weeklySeries;
    if (period === 'monthly') return analytics.monthlySeries;
    return analytics.dailySeries;
  }, [analytics, period]);

  const maxMetricVal = useMemo(() => {
    const vals = series.map((b) => b[metric]);
    return Math.max(1, ...vals);
  }, [series, metric]);

  const goalItems = [
    {
      label: 'Pages lues aujourd’hui',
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
      label: 'Notes cette semaine',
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

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateGoals({
      dailyGoalPages: Math.max(1, goalPages || 20),
      dailyGoalMinutes: Math.max(5, goalMinutes || 30),
      weeklyGoalNotes: Math.max(1, goalNotes || 5),
      dailyGoalFlashcards: Math.max(1, goalCards || 10),
    });
    setGoalsOpen(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-5 sm:p-8 hr-page-enter">
      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="hr-card bg-[var(--hr-note-yellow)] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text-muted)]">
            <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
            <span>Série active</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {analytics.activeStreakDays} j
          </p>
        </div>

        <div className="hr-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text-muted)]">
            <Timer className="hr-accent-text h-3.5 w-3.5" />
            <span>Temps cumulé</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {analytics.totalMinutesStudied} min
          </p>
        </div>

        <div className="hr-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text-muted)]">
            <BookOpen className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
            <span>Pages parcourues</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {analytics.totalPagesViewed}
          </p>
        </div>

        <div className="hr-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text-muted)]">
            <BarChart3 className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
            <span>Documents</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {documents.length}
          </p>
        </div>

        <div className="hr-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text-muted)]">
            <NotebookPen className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
            <span>Notes</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {notes.length}
          </p>
        </div>

        <div className="hr-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text-muted)]">
            <Layers className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
            <span>Révisions SM-2</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {analytics.totalFlashcardsReviewed}
            <span className="ml-1 text-xs font-normal text-[var(--hr-text-muted)]">
              / {flashcards.length} f.
            </span>
          </p>
        </div>
      </section>

      {/* Personal Goals */}
      <section className="hr-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--hr-text)]">
              Objectifs personnels
            </h2>
            <p className="mt-0.5 text-xs text-[var(--hr-text-muted)]">
              Suivi calculé uniquement à partir de votre activité réelle locale.
            </p>
          </div>
          <SecondaryButton
            onClick={() => {
              setGoalPages(settings.dailyGoalPages);
              setGoalMinutes(settings.dailyGoalMinutes);
              setGoalNotes(settings.weeklyGoalNotes);
              setGoalCards(settings.dailyGoalFlashcards);
              setGoalsOpen(true);
            }}
            icon={<Target className="h-4 w-4" />}
            className="text-xs"
          >
            Modifier les objectifs
          </SecondaryButton>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {goalItems.map((g) => {
            const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
            return (
              <div
                key={g.label}
                className="rounded-xl border-2 border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-4"
              >
                <p className="text-xs font-bold text-[var(--hr-text-muted)]">{g.label}</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-mono text-lg font-bold tabular-nums text-[var(--hr-text)]">
                    {g.current}{' '}
                    <span className="text-xs font-normal text-[var(--hr-text-muted)]">
                      / {g.target} {g.unit}
                    </span>
                  </span>
                  <span className="hr-stamp text-[11px]">{pct}%</span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--hr-border)] bg-[var(--hr-surface)]">
                  <div
                    className="hr-accent-bg h-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Activity Chart */}
      <section className="hr-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--hr-text)]">
              Évolution de l’activité
            </h2>
            <p className="mt-0.5 text-xs text-[var(--hr-text-muted)]">
              {METRIC_LABELS[metric].label} selon la période choisie
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Choisir l'indicateur"
              value={metric}
              onChange={(e) => setMetric(e.target.value as MetricKey)}
              className="hr-drawn-input px-3 py-1.5 text-xs font-semibold"
            >
              {Object.entries(METRIC_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>

            <div className="hr-drawn-box inline-flex rounded-xl p-0.5 text-xs">
              {(
                [
                  { id: 'daily', label: '7 jours' },
                  { id: 'weekly', label: '4 semaines' },
                  { id: 'monthly', label: '6 mois' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition-colors ${
                    period === p.id
                      ? 'hr-accent-soft text-[var(--hr-text)]'
                      : 'text-[var(--hr-text-muted)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2">
          <svg
            viewBox={`0 0 ${Math.max(series.length * 80, 320)} 210`}
            className="h-52 w-full"
            role="img"
            aria-label={`Graphique ${METRIC_LABELS[metric].label}`}
          >
            {series.map((bucket, idx) => {
              const val = bucket[metric];
              const colWidth = 80;
              const barWidth = 34;
              const x = idx * colWidth + (colWidth - barWidth) / 2;
              const chartTop = 26;
              const chartHeight = 140;
              const barHeight = val > 0 ? Math.max(6, Math.round((val / maxMetricVal) * chartHeight)) : 4;
              const y = chartTop + chartHeight - barHeight;
              return (
                <g key={bucket.label}>
                  <text
                    x={x + barWidth / 2}
                    y={y - 7}
                    textAnchor="middle"
                    className="fill-[var(--hr-text)] text-[11px] font-mono font-bold"
                  >
                    {val}
                  </text>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={6}
                    stroke="var(--hr-border)"
                    strokeWidth={2}
                    style={{
                      fill: val > 0 ? 'var(--hr-accent)' : 'var(--hr-surface-subtle)',
                    }}
                  />
                  <text
                    x={x + barWidth / 2}
                    y={chartTop + chartHeight + 22}
                    textAnchor="middle"
                    className="fill-[var(--hr-text-muted)] text-[11px] font-semibold"
                  >
                    {bucket.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Study Sessions History */}
      <section className="hr-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--hr-text)]">
              Séances d’étude chronométrées
            </h2>
            <p className="mt-0.5 text-xs text-[var(--hr-text-muted)]">
              Enregistrées depuis le lecteur PDF ou l’accueil
            </p>
          </div>
          <span className="hr-stamp">{studySessions.length} séance(s)</span>
        </div>

        {studySessions.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-[var(--hr-border-soft)] p-8 text-center">
            <Clock className="mx-auto h-7 w-7 text-[var(--hr-text-muted)]" />
            <p className="mt-2 text-xs text-[var(--hr-text-muted)]">
              Aucune séance chronométrée enregistrée. Lancez une session depuis le lecteur PDF pour suivre votre temps de concentration.
            </p>
          </div>
        ) : (
          <div className="divide-y-2 divide-[var(--hr-border-soft)]">
            {studySessions.slice(0, 15).map((s) => {
              const mins = Math.max(1, Math.round(s.durationSeconds / 60));
              return (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[var(--hr-text)]">{s.documentName}</p>
                    <p className="mt-0.5 text-[var(--hr-text-muted)] tabular-nums">
                      {new Date(s.startedAt).toLocaleString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums text-[var(--hr-text)]">
                    <span className="hr-stamp">{mins} min</span>
                    <span className="text-[var(--hr-text-muted)]">{s.pagesViewed} p.</span>
                    <span className="text-[var(--hr-text-muted)]">{s.notesCreated} notes</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={goalsOpen}
        onClose={() => setGoalsOpen(false)}
        title="Modifier vos objectifs"
        footer={
          <>
            <SecondaryButton onClick={() => setGoalsOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton type="submit" form="progress-goals-form">
              Enregistrer
            </PrimaryButton>
          </>
        }
      >
        <form id="progress-goals-form" onSubmit={handleSaveGoals} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Pages par jour
            <input
              type="number"
              min={1}
              max={500}
              value={goalPages}
              onChange={(e) => setGoalPages(Number(e.target.value))}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Minutes d’étude par jour
            <input
              type="number"
              min={5}
              max={600}
              value={goalMinutes}
              onChange={(e) => setGoalMinutes(Number(e.target.value))}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Notes par semaine
            <input
              type="number"
              min={1}
              max={200}
              value={goalNotes}
              onChange={(e) => setGoalNotes(Number(e.target.value))}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Fiches révisées par jour
            <input
              type="number"
              min={1}
              max={300}
              value={goalCards}
              onChange={(e) => setGoalCards(Number(e.target.value))}
              className="hr-drawn-input mt-1 w-full px-3 py-2 font-mono text-sm"
            />
          </label>
        </form>
      </Modal>
    </div>
  );
};
