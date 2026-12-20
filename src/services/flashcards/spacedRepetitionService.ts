import type { FlashcardRecord, ReviewDifficulty } from '../../types/holyread';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/**
 * SuperMemo-2 (SM-2) Spaced Repetition Scheduler
 *
 * Quality mapping:
 * - 'again' -> quality 1 (resets repetitions to 0, schedules re-review in 10 minutes, flags needsReview = true)
 * - 'hard'  -> quality 3 (smaller interval step, slightly reduces easeFactor)
 * - 'good'  -> quality 4 (standard SM-2 progression: 1 day -> 6 days -> round(prev * EF))
 * - 'easy'  -> quality 5 (boosts easeFactor +0.10, 1.3x interval bonus on mature cards)
 *
 * Ease factor EF' = max(1.3, EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
 */
export function computeSm2Schedule(
  card: Pick<FlashcardRecord, 'easeFactor' | 'intervalDays' | 'repetitions'>,
  difficulty: ReviewDifficulty,
  nowMs = Date.now()
): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  needsReview: boolean;
} {
  const qualityMap: Record<ReviewDifficulty, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[difficulty];

  const prevEase = Math.max(1.3, card.easeFactor || 2.5);
  const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  const nextEase = Number(Math.max(1.3, prevEase + delta).toFixed(2));

  if (q < 3) {
    return {
      easeFactor: nextEase,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: nowMs + 10 * MINUTE_MS,
      needsReview: true,
    };
  }

  let nextReps = (card.repetitions || 0) + 1;
  let nextIntervalDays: number;

  if (nextReps === 1) {
    nextIntervalDays = difficulty === 'easy' ? 3 : 1;
  } else if (nextReps === 2) {
    nextIntervalDays = difficulty === 'hard' ? 4 : difficulty === 'easy' ? 8 : 6;
  } else {
    const base = Math.max(1, card.intervalDays || 6);
    const factor =
      difficulty === 'hard'
        ? Math.max(1.2, nextEase * 0.8)
        : difficulty === 'easy'
          ? nextEase * 1.3
          : nextEase;
    nextIntervalDays = Math.max(1, Math.round(base * factor));
  }

  return {
    easeFactor: nextEase,
    intervalDays: nextIntervalDays,
    repetitions: nextReps,
    nextReviewAt: nowMs + nextIntervalDays * DAY_MS,
    needsReview: difficulty === 'hard',
  };
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return '10 min';
  if (intervalDays === 1) return '1 jour';
  if (intervalDays < 30) return `${intervalDays} jours`;
  const months = Math.round(intervalDays / 30);
  return `${months} mois`;
}
