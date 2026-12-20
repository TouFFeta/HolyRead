import { db, withStorageGuard } from '../../database/db';
import {
  NoteCategory,
  type FlashcardRecord,
  type NoteRecord,
  type ReviewDifficulty,
} from '../../types/holyread';
import { computeSm2Schedule } from '../flashcards/spacedRepetitionService';
import { activityService } from './activityService';

export interface CreateFlashcardInput {
  question: string;
  answer: string;
  category: NoteCategory;
  documentId?: string | null;
  documentName?: string | null;
  sourceNoteId?: string | null;
  tags?: string[];
}

export const flashcardService = {
  async listAll(): Promise<FlashcardRecord[]> {
    const items = await db.flashcards.orderBy('updatedAt').reverse().toArray();
    return items.map((c) => ({
      ...c,
      tags: Array.isArray(c.tags) ? c.tags : [],
      easeFactor: typeof c.easeFactor === 'number' ? c.easeFactor : 2.5,
      intervalDays: typeof c.intervalDays === 'number' ? c.intervalDays : 0,
      repetitions: typeof c.repetitions === 'number' ? c.repetitions : 0,
      nextReviewAt: typeof c.nextReviewAt === 'number' ? c.nextReviewAt : c.createdAt,
      reviewCount: typeof c.reviewCount === 'number' ? c.reviewCount : 0,
      needsReview: typeof c.needsReview === 'boolean' ? c.needsReview : true,
      lastReviewedAt: c.lastReviewedAt ?? null,
      lastDifficulty: c.lastDifficulty ?? null,
    }));
  },

  async create(input: CreateFlashcardInput): Promise<FlashcardRecord> {
    const now = Date.now();
    const card: FlashcardRecord = {
      id: `fc_${now}_${Math.random().toString(36).slice(2, 7)}`,
      question: input.question.trim(),
      answer: input.answer.trim(),
      category: input.category || NoteCategory.Other,
      documentId: input.documentId ?? null,
      documentName: input.documentName ?? null,
      sourceNoteId: input.sourceNoteId ?? null,
      tags: Array.isArray(input.tags) ? input.tags : [],
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: now,
      lastReviewedAt: null,
      lastDifficulty: null,
      reviewCount: 0,
      needsReview: true,
      createdAt: now,
      updatedAt: now,
    };
    await withStorageGuard(() => db.flashcards.put(card));
    return card;
  },

  async createFromNote(note: NoteRecord): Promise<FlashcardRecord> {
    return this.create({
      question: note.title,
      answer: note.content || note.title,
      category: note.category,
      documentId: note.documentId,
      documentName: note.documentName,
      sourceNoteId: note.id,
      tags: note.tags || [],
    });
  },

  async update(
    id: string,
    patch: Partial<
      Pick<
        FlashcardRecord,
        'question' | 'answer' | 'category' | 'documentId' | 'documentName' | 'tags' | 'needsReview'
      >
    >
  ): Promise<FlashcardRecord> {
    const existing = await db.flashcards.get(id);
    if (!existing) throw new Error('Fiche introuvable.');
    const updated: FlashcardRecord = {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    };
    await withStorageGuard(() => db.flashcards.put(updated));
    return updated;
  },

  async recordReview(id: string, difficulty: ReviewDifficulty): Promise<FlashcardRecord> {
    const existing = await db.flashcards.get(id);
    if (!existing) throw new Error('Fiche introuvable.');
    const now = Date.now();
    const schedule = computeSm2Schedule(existing, difficulty, now);

    const updated: FlashcardRecord = {
      ...existing,
      ...schedule,
      lastReviewedAt: now,
      lastDifficulty: difficulty,
      reviewCount: (existing.reviewCount || 0) + 1,
      updatedAt: now,
    };

    await withStorageGuard(() => db.flashcards.put(updated));
    await activityService.logEvent('flashcard_reviewed', `Fiche révisée : ${existing.question}`, {
      detail: `Difficulté : ${difficulty} · Prochaine révision : ${schedule.intervalDays === 0 ? '10 min' : `${schedule.intervalDays} j`}`,
      documentId: existing.documentId || undefined,
    });
    return updated;
  },

  async remove(id: string): Promise<void> {
    await db.flashcards.delete(id);
  },
};
