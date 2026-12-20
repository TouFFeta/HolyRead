import { db, withStorageGuard } from '../../database/db';
import type { CollectionRecord, TagRecord } from '../../types/holyread';

export const collectionsAndTagsService = {
  async listCollections(): Promise<CollectionRecord[]> {
    return db.collections.orderBy('createdAt').toArray();
  },

  async createCollection(input: {
    name: string;
    description?: string;
    color?: string;
  }): Promise<CollectionRecord> {
    const trimmed = input.name.trim();
    if (!trimmed) throw new Error('Le nom de la collection est requis.');

    const existing = await db.collections
      .filter((c) => c.name.toLowerCase() === trimmed.toLowerCase())
      .first();
    if (existing) return existing;

    const record: CollectionRecord = {
      id: `col_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      description: input.description?.trim() || '',
      color: input.color || '#1D4ED8',
      createdAt: Date.now(),
    };
    await withStorageGuard(() => db.collections.put(record));
    return record;
  },

  async updateCollection(
    id: string,
    patch: Partial<Pick<CollectionRecord, 'name' | 'description' | 'color'>>
  ): Promise<void> {
    await withStorageGuard(() => db.collections.update(id, patch));
  },

  async deleteCollection(id: string): Promise<void> {
    await db.transaction('rw', [db.collections, db.documents, db.notes], async () => {
      await db.collections.delete(id);
      await db.documents.toCollection().modify((doc) => {
        if (Array.isArray(doc.collectionIds)) {
          doc.collectionIds = doc.collectionIds.filter((cid) => cid !== id);
        }
      });
      await db.notes.toCollection().modify((note) => {
        if (Array.isArray(note.collectionIds)) {
          note.collectionIds = note.collectionIds.filter((cid) => cid !== id);
        }
      });
    });
  },

  async listTags(): Promise<TagRecord[]> {
    return db.tags.orderBy('name').toArray();
  },

  async createTag(name: string, color = '#0F766E'): Promise<TagRecord> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Le nom du tag est requis.');

    const existing = await db.tags
      .filter((t) => t.name.toLowerCase() === trimmed.toLowerCase())
      .first();
    if (existing) return existing;

    const record: TagRecord = {
      id: `tag_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      color,
      createdAt: Date.now(),
    };
    await withStorageGuard(() => db.tags.put(record));
    return record;
  },

  async deleteTag(id: string): Promise<void> {
    const tag = await db.tags.get(id);
    if (!tag) return;
    await db.transaction('rw', [db.tags, db.documents, db.notes, db.flashcards], async () => {
      await db.tags.delete(id);
      await db.documents.toCollection().modify((doc) => {
        if (Array.isArray(doc.tags)) {
          doc.tags = doc.tags.filter((t) => t !== tag.name && t !== id);
        }
      });
      await db.notes.toCollection().modify((note) => {
        if (Array.isArray(note.tags)) {
          note.tags = note.tags.filter((t) => t !== tag.name && t !== id);
        }
      });
      await db.flashcards.toCollection().modify((fc) => {
        if (Array.isArray(fc.tags)) {
          fc.tags = fc.tags.filter((t) => t !== tag.name && t !== id);
        }
      });
    });
  },
};
