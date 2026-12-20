import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  FolderPlus,
  Layers,
  Network,
  NotebookPen,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  NOTE_CATEGORIES,
  type AppRoute,
  type CollectionRecord,
  type FlashcardRecord,
  type NoteRecord,
  type PdfDocumentRecord,
  type TagRecord,
} from '../../types/holyread';
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/buttons/Buttons';
import { ConfirmModal, Modal } from '../../components/modals/Modal';

interface OrganizationCenterViewProps {
  collections: CollectionRecord[];
  tags: TagRecord[];
  documents: PdfDocumentRecord[];
  notes: NoteRecord[];
  flashcards: FlashcardRecord[];
  onCreateCollection: (input: { name: string; description?: string; color?: string }) => Promise<void>;
  onUpdateCollection: (id: string, patch: { name?: string; description?: string; color?: string }) => Promise<void>;
  onDeleteCollection: (id: string) => Promise<void>;
  onCreateTag: (name: string) => Promise<void>;
  onDeleteTag: (id: string) => Promise<void>;
  onOpenDocument: (doc: PdfDocumentRecord) => void;
  onOpenNoteSource: (note: NoteRecord) => void;
  onNavigate: (route: AppRoute) => void;
}

const COLLECTION_COLORS = ['#1D5EFF', '#4338CA', '#0F766E', '#B45309', '#BE185D', '#475569'];

export const OrganizationCenterView: React.FC<OrganizationCenterViewProps> = ({
  collections,
  tags,
  documents,
  notes,
  flashcards,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onCreateTag,
  onDeleteTag,
  onOpenDocument,
  onOpenNoteSource,
  onNavigate,
}) => {
  const [selected, setSelected] = useState<
    { kind: 'collection'; id: string } | { kind: 'tag'; name: string } | null
  >(null);

  const [colModalOpen, setColModalOpen] = useState(false);
  const [editingCol, setEditingCol] = useState<CollectionRecord | null>(null);
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colColor, setColColor] = useState('#1D5EFF');

  const [newTagName, setNewTagName] = useState('');
  const [confirmDeleteCol, setConfirmDeleteCol] = useState<CollectionRecord | null>(null);
  const [confirmDeleteTag, setConfirmDeleteTag] = useState<TagRecord | null>(null);

  const activeSelection = useMemo(() => {
    if (!selected) {
      if (collections.length > 0) {
        return { kind: 'collection' as const, id: collections[0].id };
      }
      if (tags.length > 0) {
        return { kind: 'tag' as const, name: tags[0].name };
      }
      return null;
    }
    return selected;
  }, [selected, collections, tags]);

  const activeCollection =
    activeSelection?.kind === 'collection'
      ? collections.find((c) => c.id === activeSelection.id) || null
      : null;

  const activeTag =
    activeSelection?.kind === 'tag'
      ? tags.find((t) => t.name === activeSelection.name) || null
      : null;

  const linkedDocs = useMemo(() => {
    if (activeCollection) {
      return documents.filter((d) => d.collectionIds.includes(activeCollection.id));
    }
    if (activeTag) {
      return documents.filter((d) => d.tags.includes(activeTag.name));
    }
    return [];
  }, [documents, activeCollection, activeTag]);

  const linkedNotes = useMemo(() => {
    if (activeCollection) {
      return notes.filter((n) => n.collectionIds.includes(activeCollection.id));
    }
    if (activeTag) {
      return notes.filter((n) => n.tags.includes(activeTag.name));
    }
    return [];
  }, [notes, activeCollection, activeTag]);

  const linkedCards = useMemo(() => {
    if (activeTag) {
      return flashcards.filter((f) => f.tags.includes(activeTag.name));
    }
    if (activeCollection) {
      const docIds = new Set(linkedDocs.map((d) => d.id));
      return flashcards.filter((f) => f.documentId && docIds.has(f.documentId));
    }
    return [];
  }, [flashcards, activeTag, activeCollection, linkedDocs]);

  const openCreateCollection = () => {
    setEditingCol(null);
    setColName('');
    setColDesc('');
    setColColor('#1D5EFF');
    setColModalOpen(true);
  };

  const openEditCollection = (col: CollectionRecord) => {
    setEditingCol(col);
    setColName(col.name);
    setColDesc(col.description);
    setColColor(col.color);
    setColModalOpen(true);
  };

  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colName.trim()) return;
    if (editingCol) {
      await onUpdateCollection(editingCol.id, {
        name: colName.trim(),
        description: colDesc.trim(),
        color: colColor,
      });
    } else {
      await onCreateCollection({
        name: colName.trim(),
        description: colDesc.trim(),
        color: colColor,
      });
    }
    setColModalOpen(false);
  };

  const handleCreateTagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    await onCreateTag(newTagName.trim());
    setSelected({ kind: 'tag', name: newTagName.trim() });
    setNewTagName('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8 hr-page-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--hr-text)]">
            Collections & Relations
          </h2>
          <p className="mt-0.5 text-xs text-[var(--hr-text-muted)]">
            Regroupez vos PDF dans plusieurs classeurs sans duplication et explorez les liens entre PDF, notes et fiches.
          </p>
        </div>
        <PrimaryButton onClick={openCreateCollection} icon={<FolderPlus className="h-4 w-4" />} className="text-xs">
          Nouvelle collection
        </PrimaryButton>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <section className="hr-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                Collections ({collections.length})
              </h3>
              <IconButton label="Créer une collection" onClick={openCreateCollection} className="h-7 w-7">
                <Plus className="h-3.5 w-3.5" />
              </IconButton>
            </div>

            {collections.length === 0 ? (
              <p className="text-xs text-[var(--hr-text-muted)]">
                Aucune collection. Créez-en une pour structurer vos matières ou projets.
              </p>
            ) : (
              <div className="space-y-1.5">
                {collections.map((col) => {
                  const isActive = activeCollection?.id === col.id;
                  const docCount = documents.filter((d) => d.collectionIds.includes(col.id)).length;
                  const noteCount = notes.filter((n) => n.collectionIds.includes(col.id)).length;
                  return (
                    <div
                      key={col.id}
                      className={`group flex items-center justify-between rounded-xl border-2 px-2.5 py-2 text-xs transition-colors ${
                        isActive
                          ? 'border-[var(--hr-border)] hr-accent-soft font-bold text-[var(--hr-text)] shadow-[2px_2px_0px_var(--hr-shadow-color)]'
                          : 'border-transparent text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected({ kind: 'collection', id: col.id })}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-[var(--hr-border)]"
                          style={{ backgroundColor: col.color }}
                        />
                        <span className="truncate">{col.name}</span>
                        <span className="hr-stamp text-[10px]">
                          {docCount}d · {noteCount}n
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5 opacity-85">
                        <IconButton
                          label="Modifier"
                          onClick={() => openEditCollection(col)}
                          className="h-6 w-6"
                        >
                          <Edit3 className="h-3 w-3" />
                        </IconButton>
                        <IconButton
                          label="Supprimer"
                          onClick={() => setConfirmDeleteCol(col)}
                          className="h-6 w-6 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </IconButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="hr-card p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
              Tags ({tags.length})
            </h3>
            <form onSubmit={handleCreateTagSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Nouveau tag…"
                className="hr-drawn-input min-w-0 flex-1 px-2.5 py-1.5 text-xs"
              />
              <SecondaryButton type="submit" className="py-1.5 px-2.5 text-xs">
                Créer
              </SecondaryButton>
            </form>

            {tags.length === 0 ? (
              <p className="text-xs text-[var(--hr-text-muted)]">Aucun tag enregistré.</p>
            ) : (
              <div className="space-y-1.5">
                {tags.map((t) => {
                  const isActive = activeTag?.id === t.id;
                  const count =
                    documents.filter((d) => d.tags.includes(t.name)).length +
                    notes.filter((n) => n.tags.includes(t.name)).length +
                    flashcards.filter((f) => f.tags.includes(t.name)).length;
                  return (
                    <div
                      key={t.id}
                      className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-xs transition-colors ${
                        isActive
                          ? 'border-[var(--hr-border)] hr-accent-soft font-bold text-[var(--hr-text)] shadow-[2px_2px_0px_var(--hr-shadow-color)]'
                          : 'border-transparent text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected({ kind: 'tag', name: t.name })}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <Tag className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        <span className="truncate">#{t.name}</span>
                        <span className="hr-stamp text-[10px]">{count}</span>
                      </button>
                      <IconButton
                        label={`Supprimer le tag ${t.name}`}
                        onClick={() => setConfirmDeleteTag(t)}
                        className="h-6 w-6 hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </IconButton>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-8 space-y-6">
          {!activeCollection && !activeTag ? (
            <div className="hr-card border-dashed p-12 text-center">
              <Network className="mx-auto h-10 w-10 text-[var(--hr-text-muted)]" />
              <h3 className="font-display mt-4 text-base font-bold text-[var(--hr-text)]">
                Explorez les liens entre vos connaissances
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--hr-text-muted)]">
                Créez une collection ou un tag pour visualiser en un coup d’œil tous les PDF, notes et fiches de révision associés.
              </p>
            </div>
          ) : (
            <div className="hr-card p-6 space-y-6">
              <div className="border-b-2 border-dashed border-[var(--hr-border-soft)] pb-4">
                <div className="flex items-center gap-2.5">
                  {activeCollection && (
                    <span
                      className="h-3.5 w-3.5 rounded-full border-2 border-[var(--hr-border)]"
                      style={{ backgroundColor: activeCollection.color }}
                    />
                  )}
                  <h3 className="font-display text-xl font-bold text-[var(--hr-text)]">
                    {activeCollection ? activeCollection.name : `#${activeTag?.name}`}
                  </h3>
                </div>
                {activeCollection?.description && (
                  <p className="mt-1 text-xs text-[var(--hr-text-muted)]">
                    {activeCollection.description}
                  </p>
                )}
                <p className="mt-2 text-xs font-semibold text-[var(--hr-text-muted)] tabular-nums">
                  {linkedDocs.length} document(s) · {linkedNotes.length} note(s) · {linkedCards.length} fiche(s)
                </p>
              </div>

              <div className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  <BookOpen className="h-3.5 w-3.5" />
                  Documents associés ({linkedDocs.length})
                </h4>
                {linkedDocs.length === 0 ? (
                  <p className="text-xs text-[var(--hr-text-muted)]">
                    Aucun document associé. Attribuez cette collection ou ce tag depuis la Bibliothèque.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {linkedDocs.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="hr-drawn-box flex items-center justify-between gap-3 rounded-xl p-3 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[var(--hr-text)]">
                            {doc.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--hr-text-muted)] tabular-nums">
                            {doc.pageCount} pages
                          </p>
                        </div>
                        <span className="hr-accent-text shrink-0 text-xs font-bold">Ouvrir</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  <NotebookPen className="h-3.5 w-3.5" />
                  Notes associées ({linkedNotes.length})
                </h4>
                {linkedNotes.length === 0 ? (
                  <p className="text-xs text-[var(--hr-text-muted)]">
                    Aucune note associée pour le moment.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {linkedNotes.map((note) => {
                      const cat = NOTE_CATEGORIES[note.category];
                      return (
                        <button
                          key={note.id}
                          type="button"
                          onClick={() =>
                            note.documentId ? onOpenNoteSource(note) : onNavigate('notes')
                          }
                          className="hr-drawn-box rounded-xl p-3 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px]"
                        >
                          <span className="text-[11px] font-bold" style={{ color: cat.dotColor }}>
                            {cat.label}
                          </span>
                          <p className="mt-0.5 truncate text-sm font-bold text-[var(--hr-text)]">
                            {note.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--hr-text-muted)]">
                            {note.content}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)]">
                  <Layers className="h-3.5 w-3.5" />
                  Fiches liées ({linkedCards.length})
                </h4>
                {linkedCards.length === 0 ? (
                  <p className="text-xs text-[var(--hr-text-muted)]">Aucune fiche associée.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {linkedCards.map((fc) => (
                      <button
                        key={fc.id}
                        type="button"
                        onClick={() => onNavigate('flashcards')}
                        className="hr-drawn-box rounded-xl p-3 text-left transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px]"
                      >
                        <p className="truncate text-sm font-bold text-[var(--hr-text)]">
                          {fc.question}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--hr-text-muted)]">
                          {fc.answer}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Collection Create/Edit Modal */}
      <Modal
        open={colModalOpen}
        onClose={() => setColModalOpen(false)}
        title={editingCol ? 'Modifier la collection' : 'Nouvelle collection'}
        footer={
          <>
            <SecondaryButton onClick={() => setColModalOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton type="submit" form="org-col-form">
              Enregistrer
            </PrimaryButton>
          </>
        }
      >
        <form id="org-col-form" onSubmit={handleSaveCollection} className="space-y-3.5">
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Nom
            <input
              type="text"
              required
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Ex. Licence Informatique, Mémoire, Droit…"
              className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Description (facultative)
            <input
              type="text"
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
              placeholder="Cours du semestre, références…"
              className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
            />
          </label>
          <div>
            <span className="block text-xs font-bold text-[var(--hr-text-muted)]">Couleur</span>
            <div className="mt-1.5 flex items-center gap-2">
              {COLLECTION_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColColor(c)}
                  aria-label={`Couleur ${c}`}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    colColor === c ? 'scale-110 border-[var(--hr-border)]' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDeleteCol)}
        onClose={() => setConfirmDeleteCol(null)}
        onConfirm={() => {
          if (confirmDeleteCol) {
            void onDeleteCollection(confirmDeleteCol.id);
            if (activeCollection?.id === confirmDeleteCol.id) setSelected(null);
          }
        }}
        title="Supprimer cette collection ?"
        message={`La collection « ${confirmDeleteCol?.name} » sera supprimée. Vos PDF et notes resteront intacts.`}
        confirmLabel="Supprimer"
        danger
      />

      <ConfirmModal
        open={Boolean(confirmDeleteTag)}
        onClose={() => setConfirmDeleteTag(null)}
        onConfirm={() => {
          if (confirmDeleteTag) {
            void onDeleteTag(confirmDeleteTag.id);
            if (activeTag?.id === confirmDeleteTag.id) setSelected(null);
          }
        }}
        title="Supprimer ce tag ?"
        message={`Le tag #${confirmDeleteTag?.name} sera retiré de tous vos documents, notes et fiches.`}
        confirmLabel="Supprimer"
        danger
      />
    </div>
  );
};
