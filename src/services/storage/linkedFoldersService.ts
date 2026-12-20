import { db } from '../../database/db';
import type { LinkedFolderRecord, LocalFolderNode } from '../../types/holyread';

function normalizePathKey(path: string): string {
  return path.trim().replace(/[\\/]+$/, '').toLowerCase();
}

export const linkedFoldersService = {
  async listFolders(): Promise<LinkedFolderRecord[]> {
    return db.linkedFolders.orderBy('addedAt').toArray();
  },

  async addOrUpdateFolder(input: {
    name: string;
    rootPath: string;
    tree: LocalFolderNode;
    autoSync?: boolean;
  }): Promise<LinkedFolderRecord> {
    const all = await db.linkedFolders.toArray();
    const targetKey = normalizePathKey(input.rootPath);
    const existing = all.find((f) => normalizePathKey(f.rootPath) === targetKey);
    const now = Date.now();

    if (existing) {
      const updated: LinkedFolderRecord = {
        ...existing,
        name: input.name || existing.name,
        lastScannedAt: now,
        autoSync: input.autoSync ?? existing.autoSync,
        cachedTree: input.tree,
      };
      await db.linkedFolders.put(updated);
      return updated;
    }

    const record: LinkedFolderRecord = {
      id: `folder_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: input.name || input.tree.name || 'Dossier local',
      rootPath: input.rootPath,
      addedAt: now,
      lastScannedAt: now,
      autoSync: input.autoSync ?? true,
      cachedTree: input.tree,
    };

    await db.linkedFolders.put(record);
    return record;
  },

  async updateFolderScan(id: string, tree: LocalFolderNode): Promise<LinkedFolderRecord | undefined> {
    const existing = await db.linkedFolders.get(id);
    if (!existing) return undefined;
    const updated: LinkedFolderRecord = {
      ...existing,
      name: tree.name || existing.name,
      lastScannedAt: Date.now(),
      cachedTree: tree,
    };
    await db.linkedFolders.put(updated);
    return updated;
  },

  async removeFolder(id: string): Promise<void> {
    await db.linkedFolders.delete(id);
  },
};
