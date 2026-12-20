import { db, withStorageGuard } from '../../database/db';
import type {
  ActivityEventRecord,
  ActivityEventType,
  StudySessionRecord,
} from '../../types/holyread';

export interface TimeSeriesBucket {
  label: string;
  pagesViewed: number;
  minutesStudied: number;
  notesCreated: number;
  flashcardsReviewed: number;
}

export interface RealActivityAnalytics {
  totalMinutesStudied: number;
  todayMinutesStudied: number;
  totalPagesViewed: number;
  todayPagesViewed: number;
  weeklyNotesCreated: number;
  todayFlashcardsReviewed: number;
  totalFlashcardsReviewed: number;
  activeStreakDays: number;
  dailySeries: TimeSeriesBucket[];
  weeklySeries: TimeSeriesBucket[];
  monthlySeries: TimeSeriesBucket[];
}

function toDayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const activityService = {
  async logEvent(
    type: ActivityEventType,
    title: string,
    options?: { detail?: string; documentId?: string }
  ): Promise<ActivityEventRecord> {
    const event: ActivityEventRecord = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      detail: options?.detail,
      documentId: options?.documentId,
      createdAt: Date.now(),
    };
    await withStorageGuard(() => db.activityEvents.put(event));
    return event;
  },

  async listRecentEvents(limit = 30): Promise<ActivityEventRecord[]> {
    return db.activityEvents.orderBy('createdAt').reverse().limit(limit).toArray();
  },

  async saveStudySession(session: Omit<StudySessionRecord, 'id'>): Promise<StudySessionRecord> {
    const record: StudySessionRecord = {
      ...session,
      id: `study_${session.startedAt}_${Math.random().toString(36).slice(2, 6)}`,
    };
    await withStorageGuard(() => db.studySessions.put(record));
    await this.logEvent(
      'session_completed',
      `Séance terminée : ${session.documentName}`,
      {
        detail: `${Math.max(1, Math.round(session.durationSeconds / 60))} min · ${session.pagesViewed} pages parcourues`,
        documentId: session.documentId,
      }
    );
    return record;
  },

  async listStudySessions(): Promise<StudySessionRecord[]> {
    return db.studySessions.orderBy('startedAt').reverse().toArray();
  },

  async computeAnalytics(nowMs = Date.now()): Promise<RealActivityAnalytics> {
    const [events, sessions, notes] = await Promise.all([
      db.activityEvents.toArray(),
      db.studySessions.toArray(),
      db.notes.toArray(),
    ]);

    const todayKey = toDayKey(nowMs);
    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);

    const sevenDaysAgo = startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000;

    let totalSeconds = 0;
    let todaySeconds = 0;
    for (const s of sessions) {
      totalSeconds += Math.max(0, s.durationSeconds);
      if (toDayKey(s.startedAt) === todayKey) {
        todaySeconds += Math.max(0, s.durationSeconds);
      }
    }

    const pageEvents = events.filter((e) => e.type === 'page_viewed');
    const reviewEvents = events.filter((e) => e.type === 'flashcard_reviewed');

    const todayPagesViewed = pageEvents.filter((e) => toDayKey(e.createdAt) === todayKey).length;
    const todayFlashcardsReviewed = reviewEvents.filter((e) => toDayKey(e.createdAt) === todayKey).length;
    const weeklyNotesCreated = notes.filter((n) => n.createdAt >= sevenDaysAgo).length;

    // Active day streak (consecutive days ending today or yesterday with at least 1 recorded event or session)
    const activeDayKeys = new Set<string>();
    events.forEach((e) => activeDayKeys.add(toDayKey(e.createdAt)));
    sessions.forEach((s) => activeDayKeys.add(toDayKey(s.startedAt)));
    notes.forEach((n) => activeDayKeys.add(toDayKey(n.createdAt)));

    let streak = 0;
    let cursor = new Date(startOfToday);
    if (!activeDayKeys.has(toDayKey(cursor.getTime()))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDayKeys.has(toDayKey(cursor.getTime()))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    // Daily series (last 7 days)
    const dailySeries: TimeSeriesBucket[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      const key = toDayKey(d.getTime());
      const label = d.toLocaleDateString('fr-FR', { weekday: 'short' });
      const mins = Math.round(
        sessions
          .filter((s) => toDayKey(s.startedAt) === key)
          .reduce((sum, s) => sum + s.durationSeconds, 0) / 60
      );
      dailySeries.push({
        label,
        pagesViewed: pageEvents.filter((e) => toDayKey(e.createdAt) === key).length,
        minutesStudied: mins,
        notesCreated: notes.filter((n) => toDayKey(n.createdAt) === key).length,
        flashcardsReviewed: reviewEvents.filter((e) => toDayKey(e.createdAt) === key).length,
      });
    }

    // Weekly series (last 4 weeks)
    const weeklySeries: TimeSeriesBucket[] = [];
    for (let w = 3; w >= 0; w--) {
      const weekEnd = startOfToday.getTime() + 24 * 60 * 60 * 1000 - w * 7 * 24 * 60 * 60 * 1000;
      const weekStart = weekEnd - 7 * 24 * 60 * 60 * 1000;
      const label = w === 0 ? 'Cette sem.' : `S-${w}`;
      const mins = Math.round(
        sessions
          .filter((s) => s.startedAt >= weekStart && s.startedAt < weekEnd)
          .reduce((sum, s) => sum + s.durationSeconds, 0) / 60
      );
      weeklySeries.push({
        label,
        pagesViewed: pageEvents.filter((e) => e.createdAt >= weekStart && e.createdAt < weekEnd).length,
        minutesStudied: mins,
        notesCreated: notes.filter((n) => n.createdAt >= weekStart && n.createdAt < weekEnd).length,
        flashcardsReviewed: reviewEvents.filter((e) => e.createdAt >= weekStart && e.createdAt < weekEnd).length,
      });
    }

    // Monthly series (last 6 months)
    const monthlySeries: TimeSeriesBucket[] = [];
    for (let m = 5; m >= 0; m--) {
      const d = new Date(startOfToday.getFullYear(), startOfToday.getMonth() - m, 1);
      const nextMonth = new Date(startOfToday.getFullYear(), startOfToday.getMonth() - m + 1, 1);
      const startMs = d.getTime();
      const endMs = nextMonth.getTime();
      const label = d.toLocaleDateString('fr-FR', { month: 'short' });
      const mins = Math.round(
        sessions
          .filter((s) => s.startedAt >= startMs && s.startedAt < endMs)
          .reduce((sum, s) => sum + s.durationSeconds, 0) / 60
      );
      monthlySeries.push({
        label,
        pagesViewed: pageEvents.filter((e) => e.createdAt >= startMs && e.createdAt < endMs).length,
        minutesStudied: mins,
        notesCreated: notes.filter((n) => n.createdAt >= startMs && n.createdAt < endMs).length,
        flashcardsReviewed: reviewEvents.filter((e) => e.createdAt >= startMs && e.createdAt < endMs).length,
      });
    }

    return {
      totalMinutesStudied: Math.round(totalSeconds / 60),
      todayMinutesStudied: Math.round(todaySeconds / 60),
      totalPagesViewed: pageEvents.length,
      todayPagesViewed,
      weeklyNotesCreated,
      todayFlashcardsReviewed,
      totalFlashcardsReviewed: reviewEvents.length,
      activeStreakDays: streak,
      dailySeries,
      weeklySeries,
      monthlySeries,
    };
  },
};
