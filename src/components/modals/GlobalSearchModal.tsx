import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Command,
  FilePlus2,
  FolderKanban,
  Keyboard,
  Layers,
  Moon,
  NotebookPen,
  Search,
  Sun,
} from 'lucide-react';
import type {
  AppRoute,
  BookmarkRecord,
  CollectionRecord,
  FlashcardRecord,
  NoteRecord,
  PdfDocumentRecord,
  ThemeMode,
} from '../../types/holyread';
import { Modal } from './Modal';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  documents: PdfDocumentRecord[];
  notes: NoteRecord[];
  flashcards: FlashcardRecord[];
  bookmarks: BookmarkRecord[];
  collections: CollectionRecord[];
  theme: ThemeMode;
  onOpenDocument: (doc: PdfDocumentRecord, targetPage?: number) => void;
  onOpenNoteSource: (note: NoteRecord) => void;
  onNavigate: (route: AppRoute) => void;
  onImportClick: () => void;
  onToggleTheme: () => void;
  onOpenShortcutsHelp?: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  documents,
  notes,
  flashcards,
  bookmarks,
  collections,
  theme,
  onOpenDocument,
  onOpenNoteSource,
  onNavigate,
  onImportClick,
  onToggleTheme,
  onOpenShortcutsHelp,
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const docMap = new Map(documents.map((d) => [d.id, d]));

    const commands = [
      {
        id: 'cmd_import',
        label: 'Ouvrir / Importer un document PDF',
        icon: <FilePlus2 className="h-4 w-4" />,
        run: () => {
          onClose();
          onImportClick();
        },
      },
      {
        id: 'cmd_notes',
        label: 'Ouvrir Notes & Révision',
        icon: <NotebookPen className="h-4 w-4" />,
        run: () => {
          onNavigate('notes');
          onClose();
        },
      },
      {
        id: 'cmd_flashcards',
        label: 'Ouvrir les Mini-fiches (Révision)',
        icon: <Layers className="h-4 w-4" />,
        run: () => {
          onNavigate('flashcards');
          onClose();
        },
      },
      ...(onOpenShortcutsHelp
        ? [
            {
              id: 'cmd_shortcuts',
              label: 'Afficher la fiche des raccourcis clavier',
              icon: <Keyboard className="h-4 w-4" />,
              run: () => {
                onClose();
                onOpenShortcutsHelp();
              },
            },
          ]
        : []),
      {
        id: 'cmd_theme',
        label: theme === 'dark' ? 'Passer au thème Papier clair' : 'Passer au thème Carnet nocturne',
        icon: theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
    ].filter((c) => !q || c.label.toLowerCase().includes(q));

    if (!q) {
      return {
        commands,
        docs: documents.slice(0, 4),
        notes: notes.slice(0, 4),
        cards: flashcards.slice(0, 3),
        bookmarks: bookmarks.slice(0, 3).map((b) => ({ bm: b, doc: docMap.get(b.documentId) })),
        collections: collections.slice(0, 3),
      };
    }

    return {
      commands,
      docs: documents
        .filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.fileName.toLowerCase().includes(q) ||
            d.subject.toLowerCase().includes(q) ||
            d.tags.some((t) => t.toLowerCase().includes(q))
        )
        .slice(0, 6),
      notes: notes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            n.tags.some((t) => t.toLowerCase().includes(q))
        )
        .slice(0, 6),
      cards: flashcards
        .filter(
          (c) =>
            c.question.toLowerCase().includes(q) ||
            c.answer.toLowerCase().includes(q) ||
            c.tags.some((t) => t.toLowerCase().includes(q))
        )
        .slice(0, 5),
      bookmarks: bookmarks
        .filter((b) => b.title.toLowerCase().includes(q))
        .slice(0, 4)
        .map((b) => ({ bm: b, doc: docMap.get(b.documentId) })),
      collections: collections
        .filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [
    query,
    documents,
    notes,
    flashcards,
    bookmarks,
    collections,
    theme,
    onClose,
    onImportClick,
    onNavigate,
    onToggleTheme,
    onOpenShortcutsHelp,
  ]);

  const hasAny =
    results.commands.length > 0 ||
    results.docs.length > 0 ||
    results.notes.length > 0 ||
    results.cards.length > 0 ||
    results.bookmarks.length > 0 ||
    results.collections.length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Recherche universelle & Commandes"
      description="Recherchez dans vos documents, notes, définitions, fiches, signets et collections (Ctrl+K)."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hr-text-muted)]" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un document, une définition, un signet, un tag ou une action…"
            className="hr-drawn-input w-full py-2.5 pl-9 pr-3 text-sm"
          />
        </div>

        <div className="max-h-96 space-y-4 overflow-y-auto pr-1">
          {results.commands.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--hr-text-muted)]">
                Actions rapides
              </p>
              {results.commands.map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={cmd.run}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-transparent px-3 py-2 text-left text-sm hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface-subtle)]"
                >
                  <span className="hr-accent-text">{cmd.icon}</span>
                  <span className="flex-1 font-medium">{cmd.label}</span>
                  <Command className="h-3.5 w-3.5 text-[var(--hr-text-muted)]" />
                </button>
              ))}
            </div>
          )}

          {results.docs.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--hr-text-muted)]">
                Documents PDF
              </p>
              {results.docs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    onOpenDocument(doc);
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-transparent px-3 py-2 text-left text-sm hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface-subtle)]"
                >
                  <BookOpen className="hr-accent-text h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{doc.title}</p>
                    <p className="truncate text-xs text-[var(--hr-text-muted)]">{doc.fileName}</p>
                  </div>
                  <span className="hr-stamp">{doc.pageCount} p.</span>
                </button>
              ))}
            </div>
          )}

          {results.notes.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--hr-text-muted)]">
                Notes & Définitions
              </p>
              {results.notes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    onOpenNoteSource(note);
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-transparent px-3 py-2 text-left text-sm hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface-subtle)]"
                >
                  <NotebookPen className="hr-accent-text h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{note.title}</p>
                    <p className="truncate text-xs text-[var(--hr-text-muted)]">{note.content}</p>
                  </div>
                  {note.pageNumber && <span className="hr-stamp">p. {note.pageNumber}</span>}
                </button>
              ))}
            </div>
          )}

          {results.bookmarks.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--hr-text-muted)]">
                Signets
              </p>
              {results.bookmarks.map(({ bm, doc }) => (
                <button
                  key={bm.id}
                  type="button"
                  disabled={!doc}
                  onClick={() => {
                    if (doc) {
                      onOpenDocument(doc, bm.pageNumber);
                      onClose();
                    }
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-transparent px-3 py-2 text-left text-sm hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface-subtle)] disabled:opacity-50"
                >
                  <Bookmark className="hr-accent-text h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate font-semibold">{bm.title}</span>
                  <span className="hr-stamp">
                    {doc?.title ? `${doc.title} · ` : ''}p. {bm.pageNumber}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.cards.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--hr-text-muted)]">
                Mini-fiches de révision
              </p>
              {results.cards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onNavigate('flashcards');
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-transparent px-3 py-2 text-left text-sm hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface-subtle)]"
                >
                  <Layers className="hr-accent-text h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate font-semibold">{card.question}</span>
                </button>
              ))}
            </div>
          )}

          {results.collections.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--hr-text-muted)]">
                Collections
              </p>
              {results.collections.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    onNavigate('organization');
                    onClose();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-transparent px-3 py-2 text-left text-sm hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface-subtle)]"
                >
                  <FolderKanban className="hr-accent-text h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate font-semibold">{col.name}</span>
                </button>
              ))}
            </div>
          )}

          {!hasAny && (
            <p className="py-8 text-center text-xs text-[var(--hr-text-muted)]">
              Aucun résultat trouvé pour « {query} ».
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};
