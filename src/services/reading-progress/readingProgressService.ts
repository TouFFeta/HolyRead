import { db, withStorageGuard } from '../../database/db';
import type { ReadingProgressRecord } from '../../types/holyread';

export const readingProgressService = {
  async getProgress(documentId: string): Promise<ReadingProgressRecord | undefined> {
    return db.readingProgress.get(documentId);
  },

  async getAllProgress(): Promise<Record<string, ReadingProgressRecord>> {
    const list = await db.readingProgress.toArray();
    const map: Record<string, ReadingProgressRecord> = {};
    for (const item of list) {
      map[item.documentId] = item;
    }
    return map;
  },

  async saveProgress(progress: ReadingProgressRecord): Promise<void> {
    await withStorageGuard(() =>
      db.readingProgress.put({
        ...progress,
        updatedAt: Date.now(),
      })
    );
  },

  async resetProgress(documentId: string): Promise<void> {
    await db.readingProgress.delete(documentId);
  },
};
