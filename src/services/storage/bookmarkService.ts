import { db, withStorageGuard } from '../../database/db';
import type { BookmarkRecord } from '../../types/holyread';
import { activityService } from './activityService';

export const bookmarkService = {
  async listAll(): Promise<BookmarkRecord[]> {
    return db.bookmarks.orderBy('createdAt').reverse().toArray();
  },

  async listForDocument(documentId: string): Promise<BookmarkRecord[]> {
    const rows = await db.bookmarks.where('documentId').equals(documentId).toArray();
    return rows.sort((a, b) => a.pageNumber - b.pageNumber);
  },

  async addBookmark(documentId: string, pageNumber: number, title?: string): Promise<BookmarkRecord> {
    const existing = await db.bookmarks
      .where('documentId')
      .equals(documentId)
      .and((b) => b.pageNumber === pageNumber)
      .first();

    if (existing) {
      return existing;
    }

    const record: BookmarkRecord = {
      id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      documentId,
      pageNumber,
      title: title?.trim() || `Page ${pageNumber}`,
      createdAt: Date.now(),
    };
    await withStorageGuard(() => db.bookmarks.put(record));
    await activityService.logEvent('bookmark_added', `Signet ajouté : ${record.title}`, {
      detail: `Page ${pageNumber}`,
      documentId,
    });
    return record;
  },

  async renameBookmark(id: string, title: string): Promise<void> {
    await withStorageGuard(() =>
      db.bookmarks.update(id, { title: title.trim() || 'Signet sans titre' })
    );
  },

  async removeBookmark(id: string): Promise<void> {
    await db.bookmarks.delete(id);
  },
};
