import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Eye,
  FolderKanban,
  Layers,
  LayoutGrid,
  List,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Star,
  Tag,
  Tags,
  Trash2,
} from 'lucide-react';
import {
  NOTE_CATEGORIES,
  NoteCategory,
  type CollectionRecord,
  type NoteRecord,
  type PdfDocumentRecord,
  type SaveIndicatorState,
  type TagRecord,
} from '../../types/holyread';
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/buttons/Buttons';
import {
  NoteFormattingToolbar,
  NoteMarkdownRenderer,
} from '../../components/notes/NoteMarkdownRenderer';
import { ConfirmModal, Modal } from '../../components/modals/Modal';

interface NotesWorkspaceViewProps {
  notes: NoteRecord[];
  documents: PdfDocumentRecord[];
  collections: CollectionRecord[];
  tags: TagRecord[];
  rememberMode?: boolean;
  onCreateNote: (input: {
    title: string;
    content: string;
    category: NoteCategory;
    documentId: string | null;
    documentName: string | null;
    pageNumber: number | null;
    pinnedToRemember: boolean;
    isFavorite?: boolean;
    tags?: string[];
    collectionIds?: string[];
  }) => Promise<NoteRecord>;
  onUpdateNote: (id: string, patch: Partial<NoteRecord>) => Promise<NoteRecord>;
  onDeleteNote: (id: string) => Promise<void>;
  onCreateTag: (name: string) => Promise<TagRecord>;
  onCreateFlashcardFromNote: (note: NoteRecord) => Promise<void>;
  onOpenNoteSource: (note: NoteRecord) => void;
}

type ViewMode = 'cards' | 'list' | 'by-category' | 'by-document' | 'timeline';
type SortOrder = 'updated-desc' | 'created-desc' | 'title-asc';

function getNoteHighlightSurface(category: NoteCategory): string {
  switch (category) {
    case NoteCategory.Definition:
    case NoteCategory.Concept:
      return 'bg-[var(--hr-note-sky)]';
    case NoteCategory.ImportantDate:
    case NoteCategory.ImportantInfo:
      return 'bg-[var(--hr-note-yellow)]';
    case NoteCategory.Formula:
      return 'bg-[var(--hr-note-lavender)]';
    case NoteCategory.Quote:
    case NoteCategory.QuestionToReview:
      return 'bg-[var(--hr-note-coral)]';
    case NoteCategory.Idea:
      return 'bg-[var(--hr-note-mint)]';
    default:
      return 'bg-[var(--hr-surface)]';
  }
}

interface NoteCardHandlers {
  onToggleFavorite: (note: NoteRecord) => void;
  onTogglePinned: (note: NoteRecord) => void;
  onCreateFlashcard: (note: NoteRecord) => void;
  onRequestDelete: (note: NoteRecord) => void;
  onEdit: (note: NoteRecord) => void;
  onToggleTagFilter: (tagName: string) => void;
  onOpenSource: (note: NoteRecord) => void;
}

const NoteCard = React.memo<{
  note: NoteRecord;
  deleting?: boolean;
  handlers: NoteCardHandlers;
}>(({ note, deleting = false, handlers }) => {
  const cat = NOTE_CATEGORIES[note.category];
  const tint = getNoteHighlightSurface(note.category);
  return (
    <article
      className={`hr-card hr-card-interactive hr-note-enter ${
        deleting ? 'hr-note-crumple-exit' : ''
      } ${note.pinnedToRemember ? 'hr-washi-tape' : ''} flex flex-col justify-between p-4`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border border-[var(--hr-border)] ${tint} px-2 py-0.5 text-[11px] font-bold text-[var(--hr-text)]`}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.dotColor }} />
            {cat.label}
          </span>
          <div className="flex items-center gap-0.5">
            <IconButton
              label={note.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              active={note.isFavorite}
              onClick={() => handlers.onToggleFavorite(note)}
              className="h-7 w-7"
            >
              <Star className={`h-3.5 w-3.5 ${note.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
            </IconButton>
            <IconButton
              label={note.pinnedToRemember ? 'Retirer de À retenir' : 'Épingler dans À retenir'}
              active={note.pinnedToRemember}
              onClick={() => handlers.onTogglePinned(note)}
              className="h-7 w-7"
            >
              <Pin className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Transformer en fiche de révision"
              onClick={() => handlers.onCreateFlashcard(note)}
              className="h-7 w-7"
            >
              <Layers className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Supprimer la note"
              onClick={() => handlers.onRequestDelete(note)}
              className="h-7 w-7 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handlers.onEdit(note)}
          className="mt-2.5 block w-full text-left"
        >
          <h3 className="font-display text-base font-bold text-[var(--hr-text)] hover:text-[var(--hr-accent)] transition-colors">
            {note.title}
          </h3>
          <div className="mt-1.5 line-clamp-4">
            <NoteMarkdownRenderer content={note.content} compact />
          </div>
        </button>

        {note.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-[var(--hr-text-muted)]">
            {note.tags.map((tagName) => (
              <button
                key={tagName}
                type="button"
                onClick={() => handlers.onToggleTagFilter(tagName)}
                className="hover:text-[var(--hr-accent)] transition-colors"
              >
                #{tagName}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-[var(--hr-border-soft)] pt-3 text-[11px] text-[var(--hr-text-muted)]">
        <span className="tabular-nums font-medium">
          {new Date(note.updatedAt).toLocaleDateString('fr-FR')}
        </span>
        {note.documentId ? (
          <button
            type="button"
            onClick={() => handlers.onOpenSource(note)}
            className="hr-accent-text inline-flex max-w-[190px] items-center gap-1 truncate font-bold hover:underline"
          >
            <BookOpen className="h-3 w-3 shrink-0" />
            <span className="truncate">{note.documentName}</span>
            {note.pageNumber && <span className="hr-stamp shrink-0 text-[10px]">p.{note.pageNumber}</span>}
          </button>
        ) : (
          <span className="font-medium">Note libre</span>
        )}
      </div>
    </article>
  );
});
NoteCard.displayName = 'NoteCard';

export const NotesWorkspaceView: React.FC<NotesWorkspaceViewProps> = ({
  notes,
  documents,
  collections,
  tags,
  rememberMode = false,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateTag,
  onCreateFlashcardFromNote,
  onOpenNoteSource,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [docFilter, setDocFilter] = useState<string>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [onlyRemember, setOnlyRemember] = useState(rememberMode);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('updated-desc');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [editPreview, setEditPreview] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<NoteRecord | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState<NoteCategory>(NoteCategory.Definition);
  const [draftDocId, setDraftDocId] = useState<string>('');
  const [draftPage, setDraftPage] = useState<string>('');
  const [draftPinned, setDraftPinned] = useState(true);
  const [draftFavorite, setDraftFavorite] = useState(false);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftCollectionIds, setDraftCollectionIds] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [editTagInput, setEditTagInput] = useState('');

  const [saveState, setSaveState] = useState<SaveIndicatorState>('idle');
  const saveTimerRef = useRef<number | null>(null);
  const createTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((note) => {
        if ((rememberMode || onlyRemember) && !note.pinnedToRemember) return false;
        if (onlyFavorites && !note.isFavorite) return false;
        if (categoryFilter !== 'all' && note.category !== categoryFilter) return false;
        if (collectionFilter !== 'all' && !note.collectionIds.includes(collectionFilter)) {
          return false;
        }
        if (tagFilter !== 'all' && !note.tags.includes(tagFilter)) {
          return false;
        }
        if (docFilter !== 'all') {
          if (docFilter === 'unlinked' && note.documentId !== null) return false;
          if (docFilter !== 'unlinked' && note.documentId !== docFilter) return false;
        }
        if (q) {
          return (
            note.title.toLowerCase().includes(q) ||
            note.content.toLowerCase().includes(q) ||
            (note.documentName || '').toLowerCase().includes(q) ||
            note.tags.some((t) => t.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortOrder === 'title-asc') return a.title.localeCompare(b.title, 'fr');
        if (sortOrder === 'created-desc') return b.createdAt - a.createdAt;
        return b.updatedAt - a.updatedAt;
      });
  }, [
    notes,
    rememberMode,
    onlyRemember,
    onlyFavorites,
    categoryFilter,
    collectionFilter,
    tagFilter,
    docFilter,
    search,
    sortOrder,
  ]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<NoteCategory, NoteRecord[]>();
    for (const note of filteredNotes) {
      const list = map.get(note.category) || [];
      list.push(note);
      map.set(note.category, list);
    }
    return Array.from(map.entries());
  }, [filteredNotes]);

  const groupedByDocument = useMemo(() => {
    const map = new Map<string, NoteRecord[]>();
    for (const note of filteredNotes) {
      const key = note.documentName || 'Notes indépendantes';
      const list = map.get(key) || [];
      list.push(note);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filteredNotes]);

  const timelineGroups = useMemo(() => {
    const map = new Map<string, NoteRecord[]>();
    const sorted = [...filteredNotes].sort((a, b) => b.updatedAt - a.updatedAt);
    for (const note of sorted) {
      const dayLabel = new Date(note.updatedAt).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const list = map.get(dayLabel) || [];
      list.push(note);
      map.set(dayLabel, list);
    }
    return Array.from(map.entries());
  }, [filteredNotes]);

  const handleAddDraftTag = async () => {
    const trimmed = newTagInput.trim();
    if (!trimmed) return;
    await onCreateTag(trimmed);
    if (!draftTags.includes(trimmed)) {
      setDraftTags((prev) => [...prev, trimmed]);
    }
    setNewTagInput('');
  };

  const handleAddEditTag = async () => {
    if (!editingNote) return;
    const trimmed = editTagInput.trim();
    if (!trimmed) return;
    await onCreateTag(trimmed);
    if (!editingNote.tags.includes(trimmed)) {
      const nextTags = [...editingNote.tags, trimmed];
      handleAutoSaveEdit(editingNote.id, { tags: nextTags });
    }
    setEditTagInput('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() && !draftContent.trim()) return;
    const selectedDoc = documents.find((d) => d.id === draftDocId) || null;
    const parsedPage = draftPage.trim() ? Math.max(1, parseInt(draftPage, 10) || 1) : null;

    setSaveState('saving');
    try {
      await onCreateNote({
        title: draftTitle.trim() || 'Note sans titre',
        content: draftContent.trim(),
        category: draftCategory,
        documentId: selectedDoc ? selectedDoc.id : null,
        documentName: selectedDoc ? selectedDoc.title : null,
        pageNumber: selectedDoc ? parsedPage : null,
        pinnedToRemember: draftPinned,
        isFavorite: draftFavorite,
        tags: draftTags,
        collectionIds: draftCollectionIds,
      });
      setSaveState('saved');
      setCreateModalOpen(false);
      setDraftTitle('');
      setDraftContent('');
      setDraftPage('');
      setDraftTags([]);
      setDraftCollectionIds([]);
      setDraftFavorite(false);
    } catch {
      setSaveState('error');
    }
  };

  const handleAutoSaveEdit = (id: string, patch: Partial<NoteRecord>) => {
    if (editingNote && editingNote.id === id) {
      setEditingNote({ ...editingNote, ...patch });
    }
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaveState('saving');
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await onUpdateNote(id, patch);
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 280);
  };

  const externalHandlersRef = useRef({
    onUpdateNote,
    onCreateFlashcardFromNote,
    onOpenNoteSource,
  });
  externalHandlersRef.current = {
    onUpdateNote,
    onCreateFlashcardFromNote,
    onOpenNoteSource,
  };

  const noteCardHandlers = useMemo<NoteCardHandlers>(
    () => ({
      onToggleFavorite: (note) =>
        void externalHandlersRef.current.onUpdateNote(note.id, { isFavorite: !note.isFavorite }),
      onTogglePinned: (note) =>
        void externalHandlersRef.current.onUpdateNote(note.id, {
          pinnedToRemember: !note.pinnedToRemember,
        }),
      onCreateFlashcard: (note) => void externalHandlersRef.current.onCreateFlashcardFromNote(note),
      onRequestDelete: (note) => setNoteToDelete(note),
      onEdit: (note) => {
        setSaveState('idle');
        setEditPreview(false);
        setEditingNote(note);
      },
      onToggleTagFilter: (tagName) =>
        setTagFilter((prev) => (prev === tagName ? 'all' : tagName)),
      onOpenSource: (note) => externalHandlersRef.current.onOpenNoteSource(note),
    }),
    []
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8 hr-page-enter">
      {/* Top Action & Filter Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hr-text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher par mot-clé, tag ou document…"
                className="hr-drawn-input w-full py-2 pl-9 pr-3 text-sm"
              />
            </div>

            <select
              aria-label="Filtrer par catégorie"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="hr-drawn-input px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Toutes catégories</option>
              {Object.values(NOTE_CATEGORIES).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par document"
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value)}
              className="hr-drawn-input max-w-[190px] px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Tous les documents</option>
              <option value="unlinked">Notes libres</option>
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title}
                </option>
              ))}
            </select>

            {collections.length > 0 && (
              <select
                aria-label="Filtrer par collection"
                value={collectionFilter}
                onChange={(e) => setCollectionFilter(e.target.value)}
                className="hr-drawn-input max-w-[170px] px-3 py-2 text-xs font-semibold"
              >
                <option value="all">Toutes collections</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {tags.length > 0 && (
              <select
                aria-label="Filtrer par tag"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="hr-drawn-input max-w-[150px] px-3 py-2 text-xs font-semibold"
              >
                <option value="all">Tous tags</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.name}>
                    #{t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!rememberMode && (
              <button
                type="button"
                onClick={() => setOnlyRemember((r) => !r)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  onlyRemember
                    ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)] shadow-[var(--hr-shadow-sm)]'
                    : 'border-[var(--hr-border-soft)] bg-[var(--hr-surface)] text-[var(--hr-text-muted)]'
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
                <span>À retenir</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setOnlyFavorites((f) => !f)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                onlyFavorites
                  ? 'border-[var(--hr-border)] bg-[var(--hr-note-yellow)] text-[var(--hr-text)] shadow-[var(--hr-shadow-sm)]'
                  : 'border-[var(--hr-border-soft)] bg-[var(--hr-surface)] text-[var(--hr-text-muted)]'
              }`}
            >
              <Star className="h-3.5 w-3.5" />
              <span>Favoris</span>
            </button>

            <select
              aria-label="Trier les notes"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="hr-drawn-input px-3 py-2 text-xs font-semibold"
            >
              <option value="updated-desc">Modification récente</option>
              <option value="created-desc">Création récente</option>
              <option value="title-asc">Titre (A–Z)</option>
            </select>

            <div className="hr-drawn-box flex items-center rounded-xl p-0.5">
              <IconButton
                label="Mode cartes"
                active={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className="h-7 w-7"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                label="Mode liste"
                active={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className="h-7 w-7"
              >
                <List className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                label="Regrouper par catégorie"
                active={viewMode === 'by-category'}
                onClick={() => setViewMode('by-category')}
                className="h-7 w-7"
              >
                <Tags className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                label="Regrouper par document"
                active={viewMode === 'by-document'}
                onClick={() => setViewMode('by-document')}
                className="h-7 w-7"
              >
                <FolderKanban className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                label="Chronologie"
                active={viewMode === 'timeline'}
                onClick={() => setViewMode('timeline')}
                className="h-7 w-7"
              >
                <CalendarClock className="h-3.5 w-3.5" />
              </IconButton>
            </div>

            <PrimaryButton
              onClick={() => {
                setSaveState('idle');
                setDraftPinned(rememberMode || true);
                setCreateModalOpen(true);
              }}
              icon={<Plus className="h-4 w-4" />}
              className="py-2 text-xs"
            >
              Nouvelle note
            </PrimaryButton>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredNotes.length === 0 ? (
        <div className="hr-card border-dashed p-12 text-center">
          <NotebookPen className="mx-auto h-10 w-10 text-[var(--hr-text-muted)]" />
          <h3 className="font-display mt-4 text-base font-bold text-[var(--hr-text)]">
            {rememberMode
              ? 'Aucune note épinglée « À retenir »'
              : notes.length === 0
                ? 'Votre carnet de notes est vide'
                : 'Aucune note trouvée'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--hr-text-muted)]">
            Capturez des définitions, formules, concepts, citations et dates clés avec mise en forme Markdown, tags et liens vers vos PDF.
          </p>
          <div className="mt-5 flex justify-center">
            <PrimaryButton onClick={() => setCreateModalOpen(true)} icon={<Plus className="h-4 w-4" />}>
              Créer une note
            </PrimaryButton>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 pt-1">
          {filteredNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              deleting={deletingNoteId === note.id}
              handlers={noteCardHandlers}
            />
          ))}
        </div>
      ) : viewMode === 'list' ? (
        <div className="hr-card divide-y divide-[var(--hr-border-soft)] overflow-hidden">
          {filteredNotes.map((note) => {
            const cat = NOTE_CATEGORIES[note.category];
            return (
              <div
                key={note.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 hover:bg-[var(--hr-surface-subtle)]/70"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSaveState('idle');
                    setEditPreview(false);
                    setEditingNote(note);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold" style={{ color: cat.dotColor }}>
                      {cat.label}
                    </span>
                    <span className="text-[var(--hr-text-muted)]">·</span>
                    <span className="tabular-nums text-[var(--hr-text-muted)]">
                      {new Date(note.updatedAt).toLocaleDateString('fr-FR')}
                    </span>
                    {note.tags.length > 0 && (
                      <>
                        <span className="text-[var(--hr-text-muted)]">·</span>
                        <span className="text-[var(--hr-text-muted)]">
                          {note.tags.map((t) => `#${t}`).join(' ')}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="font-display mt-0.5 truncate text-sm font-bold text-[var(--hr-text)]">
                    {note.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[var(--hr-text-muted)]">
                    {note.content}
                  </p>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <IconButton
                    label="Transformer en fiche"
                    onClick={() => onCreateFlashcardFromNote(note)}
                  >
                    <Layers className="h-4 w-4" />
                  </IconButton>
                  {note.documentId && (
                    <SecondaryButton
                      onClick={() => onOpenNoteSource(note)}
                      className="py-1 px-2.5 text-xs"
                    >
                      {note.pageNumber ? `Ouvrir p. ${note.pageNumber}` : 'Ouvrir PDF'}
                    </SecondaryButton>
                  )}
                  <IconButton label="Supprimer" onClick={() => setNoteToDelete(note)}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'by-category' ? (
        <div className="space-y-8">
          {groupedByCategory.map(([catId, group]) => {
            const cat = NOTE_CATEGORIES[catId];
            return (
              <section key={catId} className="space-y-3">
                <h3 className="font-display text-base font-bold text-[var(--hr-text)]">
                  <span style={{ color: cat.dotColor }}>{cat.label}</span>
                  <span className="hr-stamp ml-2 text-xs">{group.length}</span>
                </h3>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      deleting={deletingNoteId === note.id}
                      handlers={noteCardHandlers}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : viewMode === 'by-document' ? (
        <div className="space-y-8">
          {groupedByDocument.map(([docTitle, group]) => (
            <section key={docTitle} className="space-y-3">
              <h3 className="font-display text-base font-bold text-[var(--hr-text)]">
                {docTitle}
                <span className="hr-stamp ml-2 text-xs">{group.length}</span>
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {group.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    deleting={deletingNoteId === note.id}
                    handlers={noteCardHandlers}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {timelineGroups.map(([dayLabel, group]) => (
            <section key={dayLabel} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--hr-text-muted)] capitalize">
                {dayLabel} · {group.length}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {group.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    deleting={deletingNoteId === note.id}
                    handlers={noteCardHandlers}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Create Note Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Nouvelle note"
        maxWidthClass="max-w-xl"
        footer={
          <>
            <SecondaryButton onClick={() => setCreateModalOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton type="submit" form="create-note-form">
              Enregistrer la note
            </PrimaryButton>
          </>
        }
      >
        <form id="create-note-form" onSubmit={handleCreateSubmit} className="space-y-3.5">
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Titre
            <input
              type="text"
              required
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Ex. Théorème de Thalès, Date clé, Concept…"
              className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
              Catégorie
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as NoteCategory)}
                className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
              >
                {Object.values(NOTE_CATEGORIES).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
              Document associé
              <select
                value={draftDocId}
                onChange={(e) => setDraftDocId(e.target.value)}
                className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
              >
                <option value="">Aucun document</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {draftDocId && (
            <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
              Page associée (facultatif)
              <input
                type="number"
                min={1}
                value={draftPage}
                onChange={(e) => setDraftPage(e.target.value)}
                placeholder="Ex. 12"
                className="hr-drawn-input mt-1 w-32 px-3 py-1.5 text-sm"
              />
            </label>
          )}

          <div>
            <span className="mb-1 block text-xs font-bold text-[var(--hr-text-muted)]">
              Contenu (Markdown léger pris en charge)
            </span>
            <NoteFormattingToolbar
              textareaRef={createTextareaRef}
              value={draftContent}
              onChange={setDraftContent}
            />
            <textarea
              ref={createTextareaRef}
              rows={5}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder="Saisissez le détail de votre note…"
              className="hr-drawn-input w-full rounded-t-none p-3 text-sm"
            />
          </div>

          {/* Tags & Collections */}
          <div className="space-y-2 rounded-xl border-2 border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/60 p-3">
            <div className="flex items-center gap-2">
              <Tag className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddDraftTag();
                  }
                }}
                placeholder="Ajouter un tag (Entrée)…"
                className="flex-1 bg-transparent text-xs text-[var(--hr-text)] focus:outline-none"
              />
              <SecondaryButton onClick={handleAddDraftTag} className="py-1 px-2 text-xs">
                Ajouter
              </SecondaryButton>
            </div>
            {draftTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {draftTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDraftTags((prev) => prev.filter((x) => x !== t))}
                    className="hr-stamp"
                  >
                    #{t} ×
                  </button>
                ))}
              </div>
            )}
            {collections.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="text-[var(--hr-text-muted)]">Collections :</span>
                {collections.map((col) => {
                  const selected = draftCollectionIds.includes(col.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() =>
                        setDraftCollectionIds((prev) =>
                          selected ? prev.filter((c) => c !== col.id) : [...prev, col.id]
                        )
                      }
                      className={`rounded-lg border-2 px-2 py-0.5 text-xs font-bold transition-colors ${
                        selected
                          ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)]'
                          : 'border-[var(--hr-border-soft)] text-[var(--hr-text-muted)]'
                      }`}
                    >
                      {col.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text)]">
              <input
                type="checkbox"
                checked={draftPinned}
                onChange={(e) => setDraftPinned(e.target.checked)}
              />
              Épingler dans « À retenir »
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--hr-text)]">
              <input
                type="checkbox"
                checked={draftFavorite}
                onChange={(e) => setDraftFavorite(e.target.checked)}
              />
              Marquer comme favorite
            </label>
          </div>
        </form>
      </Modal>

      {/* Auto-saving Edit Note Modal */}
      <Modal
        open={Boolean(editingNote)}
        onClose={() => setEditingNote(null)}
        title="Modifier la note"
        maxWidthClass="max-w-xl"
        description={
          saveState === 'saving'
            ? 'Enregistrement en cours…'
            : saveState === 'saved'
              ? 'Enregistré dans IndexedDB'
              : saveState === 'error'
                ? 'Erreur d’enregistrement'
                : 'Sauvegarde automatique active'
        }
        footer={
          <>
            {editingNote && (
              <SecondaryButton
                icon={<Layers className="h-3.5 w-3.5" />}
                onClick={() => {
                  void onCreateFlashcardFromNote(editingNote);
                }}
              >
                Transformer en fiche
              </SecondaryButton>
            )}
            <PrimaryButton onClick={() => setEditingNote(null)}>Fermer</PrimaryButton>
          </>
        }
      >
        {editingNote && (
          <div className="space-y-3.5">
            <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
              Titre
              <input
                type="text"
                value={editingNote.title}
                onChange={(e) =>
                  handleAutoSaveEdit(editingNote.id, { title: e.target.value })
                }
                className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
                Catégorie
                <select
                  value={editingNote.category}
                  onChange={(e) =>
                    handleAutoSaveEdit(editingNote.id, {
                      category: e.target.value as NoteCategory,
                    })
                  }
                  className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
                >
                  {Object.values(NOTE_CATEGORIES).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end gap-3 pb-1">
                <button
                  type="button"
                  onClick={() =>
                    handleAutoSaveEdit(editingNote.id, {
                      pinnedToRemember: !editingNote.pinnedToRemember,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-xs font-bold ${
                    editingNote.pinnedToRemember
                      ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)]'
                      : 'border-[var(--hr-border-soft)] text-[var(--hr-text-muted)]'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  À retenir
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleAutoSaveEdit(editingNote.id, {
                      isFavorite: !editingNote.isFavorite,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-xs font-bold ${
                    editingNote.isFavorite
                      ? 'border-[var(--hr-border)] bg-[var(--hr-note-yellow)] text-[var(--hr-text)]'
                      : 'border-[var(--hr-border-soft)] text-[var(--hr-text-muted)]'
                  }`}
                >
                  <Star className="h-3.5 w-3.5" />
                  Favorite
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-[var(--hr-text-muted)]">
                <span>Contenu</span>
                <button
                  type="button"
                  onClick={() => setEditPreview((p) => !p)}
                  className="hr-accent-text inline-flex items-center gap-1 hover:underline"
                >
                  <Eye className="h-3 w-3" />
                  {editPreview ? 'Éditer' : 'Aperçu'}
                </button>
              </div>
              {editPreview ? (
                <div className="hr-drawn-box min-h-[140px] rounded-xl p-3">
                  <NoteMarkdownRenderer content={editingNote.content} />
                </div>
              ) : (
                <>
                  <NoteFormattingToolbar
                    textareaRef={editTextareaRef}
                    value={editingNote.content}
                    onChange={(next) =>
                      handleAutoSaveEdit(editingNote.id, { content: next })
                    }
                  />
                  <textarea
                    ref={editTextareaRef}
                    rows={6}
                    value={editingNote.content}
                    onChange={(e) =>
                      handleAutoSaveEdit(editingNote.id, { content: e.target.value })
                    }
                    className="hr-drawn-input w-full rounded-t-none p-3 text-sm"
                  />
                </>
              )}
            </div>

            <div className="space-y-2 rounded-xl border-2 border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/60 p-3 text-xs">
              <div className="flex items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
                <input
                  type="text"
                  value={editTagInput}
                  onChange={(e) => setEditTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddEditTag();
                    }
                  }}
                  placeholder="Ajouter un tag…"
                  className="flex-1 bg-transparent text-[var(--hr-text)] focus:outline-none"
                />
                <SecondaryButton onClick={handleAddEditTag} className="py-1 px-2 text-xs">
                  Ajouter
                </SecondaryButton>
              </div>
              {editingNote.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {editingNote.tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        handleAutoSaveEdit(editingNote.id, {
                          tags: editingNote.tags.filter((x) => x !== t),
                        })
                      }
                      className="hr-stamp"
                    >
                      #{t} ×
                    </button>
                  ))}
                </div>
              )}
              {collections.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[var(--hr-text-muted)]">Collections :</span>
                  {collections.map((col) => {
                    const selected = editingNote.collectionIds.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          handleAutoSaveEdit(editingNote.id, {
                            collectionIds: selected
                              ? editingNote.collectionIds.filter((c) => c !== col.id)
                              : [...editingNote.collectionIds, col.id],
                          })
                        }
                        className={`rounded-lg border-2 px-2 py-0.5 text-xs font-bold transition-colors ${
                          selected
                            ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)]'
                            : 'border-[var(--hr-border-soft)] text-[var(--hr-text-muted)]'
                        }`}
                      >
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(noteToDelete)}
        onClose={() => setNoteToDelete(null)}
        onConfirm={() => {
          if (!noteToDelete) return;
          const id = noteToDelete.id;
          setDeletingNoteId(id);
          window.setTimeout(() => {
            setDeletingNoteId(null);
            void onDeleteNote(id);
          }, 260);
        }}
        title="Supprimer cette note ?"
        message={`La note « ${noteToDelete?.title} » sera définitivement supprimée de votre carnet local.`}
        confirmLabel="Supprimer"
        danger
      />
    </div>
  );
};
