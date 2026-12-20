import { db, withStorageGuard } from '../../database/db';
import { NoteCategory, type NoteRecord } from '../../types/holyread';
import { activityService } from './activityService';

export interface CreateNoteInput {
  title: string;
  content: string;
  category: NoteCategory;
  documentId?: string | null;
  documentName?: string | null;
  pageNumber?: number | null;
  pinnedToRemember?: boolean;
  isFavorite?: boolean;
  tags?: string[];
  collectionIds?: string[];
}

export const notesService = {
  async listNotes(): Promise<NoteRecord[]> {
    const items = await db.notes.orderBy('updatedAt').reverse().toArray();
    return items.map((n) => ({
      ...n,
      tags: Array.isArray(n.tags) ? n.tags : [],
      collectionIds: Array.isArray(n.collectionIds) ? n.collectionIds : [],
      isFavorite: Boolean(n.isFavorite),
    }));
  },

  async listNotesForDocument(documentId: string): Promise<NoteRecord[]> {
    const items = await db.notes.where('documentId').equals(documentId).toArray();
    return items
      .map((n) => ({
        ...n,
        tags: Array.isArray(n.tags) ? n.tags : [],
        collectionIds: Array.isArray(n.collectionIds) ? n.collectionIds : [],
        isFavorite: Boolean(n.isFavorite),
      }))
      .sort((a, b) => (a.pageNumber ?? 0) - (b.pageNumber ?? 0) || b.updatedAt - a.updatedAt);
  },

  async createNote(input: CreateNoteInput): Promise<NoteRecord> {
    const now = Date.now();
    const note: NoteRecord = {
      id: `note_${now}_${Math.random().toString(36).slice(2, 8)}`,
      title: input.title.trim() || 'Note sans titre',
      content: input.content,
      category: input.category || NoteCategory.Other,
      documentId: input.documentId ?? null,
      documentName: input.documentName ?? null,
      pageNumber: input.pageNumber ?? null,
      pinnedToRemember:
        input.pinnedToRemember ??
        (input.category === NoteCategory.ImportantInfo ||
          input.category === NoteCategory.Definition ||
          input.category === NoteCategory.Formula ||
          input.category === NoteCategory.ImportantDate ||
          input.category === NoteCategory.Quote),
      isFavorite: input.isFavorite ?? false,
      tags: Array.isArray(input.tags) ? input.tags : [],
      collectionIds: Array.isArray(input.collectionIds) ? input.collectionIds : [],
      createdAt: now,
      updatedAt: now,
    };
    await withStorageGuard(() => db.notes.put(note));
    await activityService.logEvent('note_created', `Note créée : ${note.title}`, {
      detail: note.documentName ? `${note.documentName}${note.pageNumber ? ` · p. ${note.pageNumber}` : ''}` : undefined,
      documentId: note.documentId || undefined,
    });
    return note;
  },

  async updateNote(
    id: string,
    patch: Partial<
      Pick<
        NoteRecord,
        | 'title'
        | 'content'
        | 'category'
        | 'pageNumber'
        | 'documentId'
        | 'documentName'
        | 'pinnedToRemember'
        | 'isFavorite'
        | 'tags'
        | 'collectionIds'
      >
    >
  ): Promise<NoteRecord> {
    const existing = await db.notes.get(id);
    if (!existing) {
      throw new Error('Note introuvable.');
    }
    const updated: NoteRecord = {
      ...existing,
      ...patch,
      title: patch.title !== undefined ? patch.title : existing.title,
      tags: patch.tags ?? existing.tags ?? [],
      collectionIds: patch.collectionIds ?? existing.collectionIds ?? [],
      isFavorite: patch.isFavorite ?? existing.isFavorite ?? false,
      updatedAt: Date.now(),
    };
    await withStorageGuard(() => db.notes.put(updated));
    return updated;
  },

  async deleteNote(id: string): Promise<void> {
    await db.notes.delete(id);
  },
};
