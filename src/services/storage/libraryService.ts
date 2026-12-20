import { db, withStorageGuard } from '../../database/db';
import type {
  LocalPdfFileEntry,
  PdfDocumentRecord,
  ReadingExperienceMode,
  ReadingSessionRecord,
} from '../../types/holyread';
import { computeDocumentIdentity, validatePdfFile } from '../pdf/documentIdentityService';
import { destroyPdfDocument, extractPdfMetadata, generatePageThumbnail, loadPdfDocument } from '../pdf/pdfEngine';
import { activityService } from './activityService';

export interface ImportPdfResult {
  document: PdfDocumentRecord;
  buffer: ArrayBuffer;
  alreadyExists: boolean;
}

export const libraryService = {
  async listDocuments(): Promise<PdfDocumentRecord[]> {
    const docs = await db.documents.orderBy('addedAt').reverse().toArray();
    return docs.map((d) => ({
      ...d,
      collectionIds: Array.isArray(d.collectionIds) ? d.collectionIds : [],
      tags: Array.isArray(d.tags) ? d.tags : [],
    }));
  },

  async getDocument(id: string): Promise<PdfDocumentRecord | undefined> {
    return db.documents.get(id);
  },

  async getDocumentBlob(id: string): Promise<ArrayBuffer | undefined> {
    const record = await db.pdfBlobs.get(id);
    return record?.data;
  },

  async importPdfFile(
    file: File,
    options: { storeLocalCopy: boolean; subject?: string; generateThumbnail?: boolean; collectionIds?: string[] }
  ): Promise<ImportPdfResult> {
    const rawBuffer = await file.arrayBuffer();
    const validation = validatePdfFile(
      { name: file.name, type: file.type, size: file.size },
      rawBuffer
    );
    if (!validation.valid) {
      throw new Error(validation.reason || 'Fichier PDF invalide.');
    }

    const docId = await computeDocumentIdentity(rawBuffer);
    const existing = await db.documents.get(docId);

    if (existing) {
      if (options.storeLocalCopy && !(await db.pdfBlobs.get(docId))) {
        await withStorageGuard(() =>
          db.pdfBlobs.put({
            id: docId,
            data: rawBuffer.slice(0),
            mimeType: 'application/pdf',
            storedAt: Date.now(),
          })
        );
        await db.documents.update(docId, { hasLocalCopy: true });
      }
      const updated = (await db.documents.get(docId)) || existing;
      return { document: updated, buffer: rawBuffer, alreadyExists: true };
    }

    let pageCount = 1;
    let extractedTitle: string | null = null;
    let thumbnailDataUrl: string | undefined;

    try {
      const pdfDoc = await loadPdfDocument(rawBuffer);
      const meta = await extractPdfMetadata(pdfDoc);
      pageCount = meta.pageCount;
      extractedTitle = meta.title;
      if (options.generateThumbnail !== false && typeof document !== 'undefined') {
        thumbnailDataUrl = await generatePageThumbnail(pdfDoc, 1, 320);
      }
      await destroyPdfDocument(pdfDoc);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF illisible ou protégé.';
      throw new Error(`Impossible d'ouvrir ce PDF : ${message}`);
    }

    const baseNameTitle = file.name.replace(/\.pdf$/i, '');
    const record: PdfDocumentRecord = {
      id: docId,
      title: extractedTitle && extractedTitle.length <= 120 ? extractedTitle : baseNameTitle,
      fileName: file.name,
      fileSize: file.size,
      pageCount,
      subject: options.subject?.trim() || 'Général',
      collectionIds: options.collectionIds || [],
      tags: [],
      addedAt: Date.now(),
      lastOpenedAt: null,
      isFavorite: false,
      hasLocalCopy: options.storeLocalCopy,
      thumbnailDataUrl,
    };

    await withStorageGuard(async () => {
      await db.documents.put(record);
      if (options.storeLocalCopy) {
        await db.pdfBlobs.put({
          id: docId,
          data: rawBuffer.slice(0),
          mimeType: 'application/pdf',
          storedAt: Date.now(),
        });
      }
    });

    await activityService.logEvent('doc_imported', `Document importé : ${record.title}`, {
      detail: `${record.pageCount} pages`,
      documentId: record.id,
    });

    return { document: record, buffer: rawBuffer, alreadyExists: false };
  },

  async importPdfBuffer(
    fileName: string,
    rawBuffer: ArrayBuffer,
    options: { storeLocalCopy: boolean; subject?: string; generateThumbnail?: boolean }
  ): Promise<ImportPdfResult> {
    const file = new File([rawBuffer], fileName, { type: 'application/pdf' });
    return this.importPdfFile(file, options);
  },

  async openOrRegisterDiskPdf(
    entry: LocalPdfFileEntry,
    rawBuffer: ArrayBuffer,
    options: { linkedFolderId?: string; generateThumbnail?: boolean }
  ): Promise<ImportPdfResult> {
    const validation = validatePdfFile(
      { name: entry.name, type: 'application/pdf', size: rawBuffer.byteLength },
      rawBuffer
    );
    if (!validation.valid) {
      throw new Error(validation.reason || 'Fichier PDF invalide.');
    }

    const docId = await computeDocumentIdentity(rawBuffer);
    const existing = await db.documents.get(docId);

    if (existing) {
      await db.documents.update(docId, {
        sourcePath: entry.path,
        linkedFolderId: options.linkedFolderId ?? existing.linkedFolderId,
        fileLastModifiedMs: entry.lastModifiedMs,
        fileName: entry.name,
      });
      const updated = (await db.documents.get(docId)) || {
        ...existing,
        sourcePath: entry.path,
        linkedFolderId: options.linkedFolderId ?? existing.linkedFolderId,
        fileLastModifiedMs: entry.lastModifiedMs,
        fileName: entry.name,
      };
      return { document: updated, buffer: rawBuffer, alreadyExists: true };
    }

    let pageCount = 1;
    let extractedTitle: string | null = null;
    let thumbnailDataUrl: string | undefined;

    try {
      const pdfDoc = await loadPdfDocument(rawBuffer);
      const meta = await extractPdfMetadata(pdfDoc);
      pageCount = meta.pageCount;
      extractedTitle = meta.title;
      if (options.generateThumbnail !== false && typeof document !== 'undefined') {
        thumbnailDataUrl = await generatePageThumbnail(pdfDoc, 1, 320);
      }
      await destroyPdfDocument(pdfDoc);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF illisible ou protégé.';
      throw new Error(`Impossible d'ouvrir ce PDF : ${message}`);
    }

    const baseNameTitle = entry.name.replace(/\.pdf$/i, '');
    const record: PdfDocumentRecord = {
      id: docId,
      title: extractedTitle && extractedTitle.length <= 120 ? extractedTitle : baseNameTitle,
      fileName: entry.name,
      fileSize: rawBuffer.byteLength,
      pageCount,
      subject: 'Dossier local',
      collectionIds: [],
      tags: [],
      addedAt: Date.now(),
      lastOpenedAt: null,
      isFavorite: false,
      hasLocalCopy: false,
      thumbnailDataUrl,
      sourcePath: entry.path,
      linkedFolderId: options.linkedFolderId,
      fileLastModifiedMs: entry.lastModifiedMs,
    };

    await withStorageGuard(async () => {
      await db.documents.put(record);
    });

    await activityService.logEvent('doc_opened', `Ouverture depuis dossier : ${record.title}`, {
      detail: `${record.pageCount} pages`,
      documentId: record.id,
    });

    return { document: record, buffer: rawBuffer, alreadyExists: false };
  },

  async toggleFavorite(id: string): Promise<boolean> {
    const doc = await db.documents.get(id);
    if (!doc) return false;
    const next = !doc.isFavorite;
    await db.documents.update(id, { isFavorite: next });
    return next;
  },

  async updateSubject(id: string, subject: string): Promise<void> {
    await db.documents.update(id, { subject: subject.trim() || 'Général' });
  },

  async updateDocumentCollections(id: string, collectionIds: string[]): Promise<void> {
    await db.documents.update(id, { collectionIds: Array.from(new Set(collectionIds)) });
  },

  async updateDocumentTags(id: string, tags: string[]): Promise<void> {
    await db.documents.update(id, { tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))) });
  },

  async updateReadingMode(id: string, readingMode: ReadingExperienceMode): Promise<void> {
    await db.documents.update(id, { readingMode });
  },

  async markOpened(id: string): Promise<void> {
    const doc = await db.documents.get(id);
    if (!doc) return;
    const now = Date.now();
    await db.documents.update(id, { lastOpenedAt: now });
    const session: ReadingSessionRecord = {
      id: `sess_${now}_${Math.random().toString(36).slice(2, 7)}`,
      documentId: id,
      documentName: doc.title,
      openedAt: now,
      pagesViewed: 1,
      durationSeconds: 0,
    };
    await db.readingHistory.put(session);
    await activityService.logEvent('doc_opened', `Ouverture : ${doc.title}`, {
      detail: `${doc.pageCount} pages`,
      documentId: id,
    });
  },

  async removeFromLibrary(id: string, removeNotesAndBookmarks = false): Promise<void> {
    await db.transaction(
      'rw',
      [db.documents, db.pdfBlobs, db.readingProgress, db.notes, db.bookmarks, db.annotations, db.readingHistory],
      async () => {
        await db.documents.delete(id);
        await db.pdfBlobs.delete(id);
        await db.readingProgress.delete(id);
        await db.readingHistory.where('documentId').equals(id).delete();
        if (removeNotesAndBookmarks) {
          await db.notes.where('documentId').equals(id).delete();
          await db.bookmarks.where('documentId').equals(id).delete();
          await db.annotations.where('documentId').equals(id).delete();
        }
      }
    );
  },

  async clearCachedPdfBlobs(): Promise<number> {
    const count = await db.pdfBlobs.count();
    await db.transaction('rw', [db.pdfBlobs, db.documents], async () => {
      await db.pdfBlobs.clear();
      await db.documents.toCollection().modify({ hasLocalCopy: false });
    });
    return count;
  },

  async listHistory(): Promise<ReadingSessionRecord[]> {
    return db.readingHistory.orderBy('openedAt').reverse().limit(100).toArray();
  },

  async clearHistory(): Promise<void> {
    await db.readingHistory.clear();
  },

  async getStorageStats(): Promise<{
    documentCount: number;
    cachedBlobCount: number;
    cachedBytes: number;
    noteCount: number;
    bookmarkCount: number;
    flashcardCount: number;
    annotationCount: number;
  }> {
    const [documentCount, blobs, noteCount, bookmarkCount, flashcardCount, annotationCount] =
      await Promise.all([
        db.documents.count(),
        db.pdfBlobs.toArray(),
        db.notes.count(),
        db.bookmarks.count(),
        db.flashcards.count(),
        db.annotations.count(),
      ]);
    const cachedBytes = blobs.reduce((acc, b) => acc + (b.data?.byteLength || 0), 0);
    return {
      documentCount,
      cachedBlobCount: blobs.length,
      cachedBytes,
      noteCount,
      bookmarkCount,
      flashcardCount,
      annotationCount,
    };
  },
};
