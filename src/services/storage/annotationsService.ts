import { db, withStorageGuard } from '../../database/db';
import type { AnnotationType, NormalizedRect, PdfAnnotationRecord } from '../../types/holyread';

export interface CreateAnnotationInput {
  documentId: string;
  pageNumber: number;
  type: AnnotationType;
  text: string;
  comment?: string;
  color?: string;
  rects: NormalizedRect[];
}

export const annotationsService = {
  async listAll(): Promise<PdfAnnotationRecord[]> {
    return db.annotations.orderBy('createdAt').reverse().toArray();
  },

  async listForDocument(documentId: string): Promise<PdfAnnotationRecord[]> {
    const items = await db.annotations.where('documentId').equals(documentId).toArray();
    return items.sort((a, b) => a.pageNumber - b.pageNumber || a.createdAt - b.createdAt);
  },

  async create(input: CreateAnnotationInput): Promise<PdfAnnotationRecord> {
    const now = Date.now();
    const record: PdfAnnotationRecord = {
      id: `ann_${now}_${Math.random().toString(36).slice(2, 7)}`,
      documentId: input.documentId,
      pageNumber: input.pageNumber,
      type: input.type,
      text: input.text.trim(),
      comment: input.comment?.trim() || '',
      color:
        input.color ||
        (input.type === 'highlight'
          ? '#FACC15'
          : input.type === 'underline'
            ? '#1D4ED8'
            : '#0F766E'),
      rects: input.rects,
      createdAt: now,
      updatedAt: now,
    };
    await withStorageGuard(() => db.annotations.put(record));
    return record;
  },

  async updateComment(id: string, comment: string): Promise<void> {
    await withStorageGuard(() =>
      db.annotations.update(id, { comment: comment.trim(), updatedAt: Date.now() })
    );
  },

  async remove(id: string): Promise<void> {
    await db.annotations.delete(id);
  },
};
