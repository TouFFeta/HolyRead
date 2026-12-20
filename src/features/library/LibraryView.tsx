import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  Info,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  CollectionRecord,
  LinkedFolderRecord,
  LocalPdfFileEntry,
  NoteRecord,
  PdfDocumentRecord,
  ReadingProgressRecord,
  TagRecord,
} from '../../types/holyread';
import {
  ContextualButton,
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/buttons/Buttons';
import { ConfirmModal, Modal } from '../../components/modals/Modal';
import { LocalFoldersExplorer } from './LocalFoldersExplorer';

interface LibraryViewProps {
  documents: PdfDocumentRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  notes?: NoteRecord[];
  collections: CollectionRecord[];
  tags: TagRecord[];
  linkedFolders?: LinkedFolderRecord[];
  scanningFolderId?: string | null;
  favoritesOnly?: boolean;
  recentOnly?: boolean;
  onImportClick: () => void;
  onAddFolderClick?: () => void;
  onRefreshFolder?: (folder: LinkedFolderRecord) => void;
  onRefreshAllFolders?: () => void;
  onRemoveLinkedFolder?: (folderId: string) => void;
  onOpenLocalPdf?: (folder: LinkedFolderRecord, entry: LocalPdfFileEntry) => void;
  onCreateSamplePdf: () => void;
  loadingSample: boolean;
  onOpenDocument: (doc: PdfDocumentRecord) => void;
  onToggleFavorite: (id: string) => void;
  onUpdateDocumentCollections: (id: string, collectionIds: string[]) => Promise<void>;
  onUpdateDocumentTags: (id: string, tags: string[]) => Promise<void>;
  onCreateCollection: (name: string, color: string) => Promise<void>;
  onCreateTag: (name: string) => Promise<void>;
  onRemoveDocument: (id: string, removeNotes: boolean) => void;
}

type SortKey = 'recent' | 'added' | 'title' | 'progress' | 'pages';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

interface LibraryCardHandlers {
  onOpen: (doc: PdfDocumentRecord) => void;
  onToggleFavorite: (id: string) => void;
  onEditCollections: (doc: PdfDocumentRecord) => void;
  onShowDetails: (doc: PdfDocumentRecord) => void;
  onRequestDelete: (doc: PdfDocumentRecord) => void;
}

interface LibraryItemProps {
  doc: PdfDocumentRecord;
  currentPage: number;
  pct: number;
  metaTagsLine: string;
  lastDate: string;
  handlers: LibraryCardHandlers;
}

const LibraryDocumentCard = React.memo<LibraryItemProps>(
  ({ doc, currentPage, pct, metaTagsLine, lastDate, handlers }) => (
    <article className="hr-card hr-card-interactive group relative flex flex-col overflow-hidden">
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]">
        <button
          type="button"
          onClick={() => handlers.onOpen(doc)}
          className="h-full w-full text-left"
        >
          {doc.thumbnailDataUrl ? (
            <img
              src={doc.thumbnailDataUrl}
              alt={`Couverture de ${doc.title}`}
              loading="lazy"
              className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
              <BookOpen className="h-8 w-8 text-[var(--hr-text-muted)]" />
              <span className="mt-2 line-clamp-2 text-xs font-semibold text-[var(--hr-text-muted)]">
                {doc.fileName}
              </span>
            </div>
          )}
        </button>

        {/* Hover Quick Actions Overlay */}
        <div className="hr-drawn-box pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 rounded-xl p-1 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
          <ContextualButton onClick={() => handlers.onOpen(doc)} className="px-2 py-1">
            Ouvrir
          </ContextualButton>
          <div className="flex items-center gap-0.5">
            <IconButton
              label={doc.isFavorite ? 'Retirer des favoris' : 'Favori'}
              active={doc.isFavorite}
              onClick={() => handlers.onToggleFavorite(doc.id)}
              className="h-7 w-7"
            >
              <Star className={`h-3.5 w-3.5 ${doc.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
            </IconButton>
            <IconButton
              label="Déplacer vers une collection"
              onClick={() => handlers.onEditCollections(doc)}
              className="h-7 w-7"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Voir les détails"
              onClick={() => handlers.onShowDetails(doc)}
              className="h-7 w-7"
            >
              <Info className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Retirer de la bibliothèque"
              onClick={() => handlers.onRequestDelete(doc)}
              className="h-7 w-7 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => handlers.onOpen(doc)}
              className="min-w-0 flex-1 text-left"
            >
              <h3 className="font-display line-clamp-2 text-sm font-bold leading-snug text-[var(--hr-text)]">
                {doc.title}
              </h3>
            </button>
            {doc.readingMode === 'novel' && (
              <span className="hr-stamp shrink-0 text-[10px]">Roman</span>
            )}
            {doc.isFavorite && (
              <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
            )}
          </div>

          <p className="mt-1.5 text-xs text-[var(--hr-text-muted)] tabular-nums">
            {doc.pageCount} pages · {formatBytes(doc.fileSize)} · {lastDate}
          </p>
          {metaTagsLine && (
            <p className="mt-1 truncate text-[11px] font-medium text-[var(--hr-text-muted)]">
              {metaTagsLine}
            </p>
          )}
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--hr-text-muted)] tabular-nums">
            <span>
              Page {currentPage}/{doc.pageCount}
            </span>
            <span className="hr-stamp text-[10px]">{pct} %</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]">
            <div
              className="hr-accent-bg h-full transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </article>
  )
);
LibraryDocumentCard.displayName = 'LibraryDocumentCard';

const LibraryDocumentRow = React.memo<Omit<LibraryItemProps, 'currentPage' | 'metaTagsLine' | 'lastDate'>>(
  ({ doc, pct, handlers }) => (
    <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 hover:bg-[var(--hr-surface-subtle)]/70">
      <button
        type="button"
        onClick={() => handlers.onOpen(doc)}
        className="min-w-0 flex-1 text-left"
      >
        <p className="font-display truncate text-sm font-bold text-[var(--hr-text)]">
          {doc.title}
        </p>
        <p className="mt-0.5 text-xs text-[var(--hr-text-muted)] tabular-nums">
          {doc.fileName} · {doc.pageCount} pages · {formatBytes(doc.fileSize)} · {pct} % lu
        </p>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        <IconButton
          label="Favori"
          active={doc.isFavorite}
          onClick={() => handlers.onToggleFavorite(doc.id)}
        >
          <Star className={`h-4 w-4 ${doc.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
        </IconButton>
        <IconButton label="Collections" onClick={() => handlers.onEditCollections(doc)}>
          <FolderPlus className="h-4 w-4" />
        </IconButton>
        <IconButton label="Détails" onClick={() => handlers.onShowDetails(doc)}>
          <Info className="h-4 w-4" />
        </IconButton>
        <SecondaryButton onClick={() => handlers.onOpen(doc)} className="py-1.5 text-xs">
          Ouvrir
        </SecondaryButton>
        <IconButton label="Retirer" onClick={() => handlers.onRequestDelete(doc)}>
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
    </div>
  )
);
LibraryDocumentRow.displayName = 'LibraryDocumentRow';

export const LibraryView: React.FC<LibraryViewProps> = ({
  documents,
  progressMap,
  notes = [],
  collections,
  tags,
  linkedFolders = [],
  scanningFolderId = null,
  favoritesOnly = false,
  recentOnly = false,
  onImportClick,
  onAddFolderClick,
  onRefreshFolder,
  onRefreshAllFolders,
  onRemoveLinkedFolder,
  onOpenLocalPdf,
  onCreateSamplePdf,
  loadingSample,
  onOpenDocument,
  onToggleFavorite,
  onUpdateDocumentCollections,
  onUpdateDocumentTags,
  onCreateCollection,
  onCreateTag,
  onRemoveDocument,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [docToDelete, setDocToDelete] = useState<PdfDocumentRecord | null>(null);
  const [detailDoc, setDetailDoc] = useState<PdfDocumentRecord | null>(null);
  const [collectionModalDoc, setCollectionModalDoc] = useState<PdfDocumentRecord | null>(null);
  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColColor, setNewColColor] = useState('#1D5EFF');
  const [newTagInput, setNewTagInput] = useState('');

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (favoritesOnly && !doc.isFavorite) return false;
      if (recentOnly && !doc.lastOpenedAt) return false;
      if (collectionFilter !== 'all' && !doc.collectionIds.includes(collectionFilter)) {
        return false;
      }
      if (tagFilter !== 'all' && !doc.tags.includes(tagFilter)) {
        return false;
      }
      if (q) {
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.fileName.toLowerCase().includes(q) ||
          doc.subject.toLowerCase().includes(q) ||
          doc.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'fr');
      if (sortBy === 'added') return b.addedAt - a.addedAt;
      if (sortBy === 'pages') return b.pageCount - a.pageCount;
      if (sortBy === 'progress') {
        const pa = (progressMap[a.id]?.page || 0) / Math.max(1, a.pageCount);
        const pb = (progressMap[b.id]?.page || 0) / Math.max(1, b.pageCount);
        return pb - pa;
      }
      const ta = a.lastOpenedAt || a.addedAt;
      const tb = b.lastOpenedAt || b.addedAt;
      return tb - ta;
    });
  }, [documents, favoritesOnly, recentOnly, collectionFilter, tagFilter, search, sortBy, progressMap]);

  const externalHandlersRef = useRef({ onOpenDocument, onToggleFavorite });
  externalHandlersRef.current = { onOpenDocument, onToggleFavorite };

  const cardHandlers = useMemo<LibraryCardHandlers>(
    () => ({
      onOpen: (doc) => externalHandlersRef.current.onOpenDocument(doc),
      onToggleFavorite: (id) => externalHandlersRef.current.onToggleFavorite(id),
      onEditCollections: (doc) => setCollectionModalDoc(doc),
      onShowDetails: (doc) => setDetailDoc(doc),
      onRequestDelete: (doc) => setDocToDelete(doc),
    }),
    []
  );

  const collectionNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of collections) map.set(c.id, c.name);
    return map;
  }, [collections]);

  const activeDetailDoc = detailDoc
    ? documents.find((d) => d.id === detailDoc.id) || detailDoc
    : null;
  const activeColDoc = collectionModalDoc
    ? documents.find((d) => d.id === collectionModalDoc.id) || collectionModalDoc
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8 hr-page-enter">
      {/* Search, Sort & Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--hr-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par titre, fichier, tag…"
            className="hr-drawn-input w-full py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAddFolderClick && (
            <SecondaryButton
              onClick={onAddFolderClick}
              icon={<FolderPlus className="h-3.5 w-3.5" />}
              className="py-1.5 px-3 text-xs"
            >
              + Ajouter un dossier
            </SecondaryButton>
          )}
          <SecondaryButton
            onClick={() => setNewCollectionOpen(true)}
            icon={<FolderPlus className="h-3.5 w-3.5" />}
            className="py-1.5 px-3 text-xs"
          >
            Collection
          </SecondaryButton>

          {tags.length > 0 && (
            <select
              aria-label="Filtrer par tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="hr-drawn-input px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Tous les tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.name}>
                  #{t.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Trier les documents"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="hr-drawn-input px-3 py-2 text-xs font-semibold"
          >
            <option value="recent">Dernière lecture</option>
            <option value="added">Date d’ajout</option>
            <option value="title">Nom (A–Z)</option>
            <option value="progress">Progression</option>
            <option value="pages">Nombre de pages</option>
          </select>

          <div className="hr-drawn-box flex items-center rounded-xl p-0.5">
            <IconButton
              label="Affichage en grille"
              active={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className="h-7 w-7"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Affichage en liste"
              active={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className="h-7 w-7"
            >
              <List className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>
      </div>

      {/* Sticker-style Collections Filter Strip */}
      <div className="hr-drawn-box flex w-fit max-w-full flex-wrap items-center gap-1.5 overflow-x-auto rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => setCollectionFilter('all')}
          className={`whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
            collectionFilter === 'all'
              ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)]'
              : 'border-transparent text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface-subtle)]'
          }`}
        >
          Tous ({documents.length})
        </button>
        {collections.map((col) => {
          const count = documents.filter((d) => d.collectionIds.includes(col.id)).length;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setCollectionFilter(col.id)}
              className={`whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                collectionFilter === col.id
                  ? 'border-[var(--hr-border)] hr-accent-soft text-[var(--hr-text)]'
                  : 'border-transparent text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface-subtle)]'
              }`}
            >
              {col.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Local PC Folders Tree Explorer ("Mes dossiers du PC") */}
      {!favoritesOnly && !recentOnly && onAddFolderClick && onOpenLocalPdf && (
        <LocalFoldersExplorer
          linkedFolders={linkedFolders}
          documents={documents}
          progressMap={progressMap}
          notes={notes}
          scanningFolderId={scanningFolderId}
          onAddFolder={onAddFolderClick}
          onRefreshFolder={onRefreshFolder ?? (() => {})}
          onRefreshAllFolders={onRefreshAllFolders ?? (() => {})}
          onRemoveFolder={onRemoveLinkedFolder ?? (() => {})}
          onOpenLocalPdf={onOpenLocalPdf}
        />
      )}

      {/* Empty States */}
      {filteredDocs.length === 0 ? (
        <div className="hr-card border-dashed p-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-[var(--hr-text-muted)]" />
          <h3 className="font-display mt-4 text-base font-bold text-[var(--hr-text)]">
            {favoritesOnly
              ? 'Aucun document favori'
              : recentOnly
                ? 'Aucune lecture récente'
                : documents.length === 0
                  ? 'Votre bibliothèque est prête'
                  : 'Aucun document dans cette sélection'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--hr-text-muted)]">
            {favoritesOnly
              ? 'Marquez un document avec une étoile pour le retrouver instantanément ici.'
              : recentOnly
                ? 'Ouvrez un document PDF pour qu’il apparaisse dans vos lectures récentes.'
                : documents.length === 0
                  ? 'Importez un ou plusieurs PDF par glisser-déposer ou générez un support de démonstration.'
                  : 'Modifiez votre recherche ou vos filtres de collection / tag.'}
          </p>
          {!favoritesOnly && !recentOnly && documents.length === 0 && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <PrimaryButton onClick={onImportClick} icon={<FilePlus2 className="h-4 w-4" />}>
                Importer des PDF
              </PrimaryButton>
              <SecondaryButton
                loading={loadingSample}
                onClick={onCreateSamplePdf}
                icon={<Sparkles className="h-4 w-4" />}
              >
                Générer un PDF d’exemple
              </SecondaryButton>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredDocs.map((doc) => {
            const prog = progressMap[doc.id];
            const currentPage = prog?.page || 1;
            const pct = prog
              ? Math.min(100, Math.round((currentPage / Math.max(1, doc.pageCount)) * 100))
              : 0;
            const docCols = doc.collectionIds
              .map((cid) => collectionNameById.get(cid))
              .filter((name): name is string => Boolean(name));
            const metaTagsLine = [...docCols, ...doc.tags.map((t) => `#${t}`)].join(' · ');
            const lastDate = doc.lastOpenedAt
              ? new Date(doc.lastOpenedAt).toLocaleDateString('fr-FR')
              : 'Jamais ouvert';

            return (
              <LibraryDocumentCard
                key={doc.id}
                doc={doc}
                currentPage={currentPage}
                pct={pct}
                metaTagsLine={metaTagsLine}
                lastDate={lastDate}
                handlers={cardHandlers}
              />
            );
          })}
        </div>
      ) : (
        <div className="hr-card divide-y divide-[var(--hr-border-soft)] overflow-hidden">
          {filteredDocs.map((doc) => {
            const prog = progressMap[doc.id];
            const currentPage = prog?.page || 1;
            const pct = prog
              ? Math.min(100, Math.round((currentPage / Math.max(1, doc.pageCount)) * 100))
              : 0;
            return (
              <LibraryDocumentRow
                key={doc.id}
                doc={doc}
                pct={pct}
                handlers={cardHandlers}
              />
            );
          })}
        </div>
      )}

      {/* Create Collection Modal */}
      <Modal
        open={newCollectionOpen}
        onClose={() => setNewCollectionOpen(false)}
        title="Nouvelle collection"
        description="Regroupez vos PDF sans jamais dupliquer les fichiers."
        maxWidthClass="max-w-sm"
        footer={
          <>
            <SecondaryButton onClick={() => setNewCollectionOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton
              onClick={async () => {
                if (!newColName.trim()) return;
                await onCreateCollection(newColName, newColColor);
                setNewColName('');
                setNewCollectionOpen(false);
              }}
            >
              Créer
            </PrimaryButton>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Nom de la collection
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="Ex. Mathématiques, Physique-Chimie, Romans…"
              className="hr-drawn-input mt-1 w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Couleur d’identification
            <input
              type="color"
              value={newColColor}
              onChange={(e) => setNewColColor(e.target.value)}
              className="mt-1 h-9 w-20 cursor-pointer rounded-lg border-2 border-[var(--hr-border)]"
            />
          </label>
        </div>
      </Modal>

      {/* Assign Document to Collections Modal */}
      <Modal
        open={Boolean(activeColDoc)}
        onClose={() => setCollectionModalDoc(null)}
        title="Collections du document"
        description={activeColDoc?.title}
        maxWidthClass="max-w-md"
        footer={<PrimaryButton onClick={() => setCollectionModalDoc(null)}>Terminer</PrimaryButton>}
      >
        {activeColDoc && (
          <div className="space-y-3">
            {collections.length === 0 ? (
              <p className="text-xs text-[var(--hr-text-muted)]">
                Aucune collection créée. Créez-en une ci-dessous pour organiser ce document.
              </p>
            ) : (
              <div className="space-y-2">
                {collections.map((col) => {
                  const checked = activeColDoc.collectionIds.includes(col.id);
                  return (
                    <label
                      key={col.id}
                      className="hr-drawn-input flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="font-semibold">{col.name}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? activeColDoc.collectionIds.filter((id) => id !== col.id)
                            : [...activeColDoc.collectionIds, col.id];
                          void onUpdateDocumentCollections(activeColDoc.id, next);
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            )}
            <SecondaryButton
              onClick={() => setNewCollectionOpen(true)}
              icon={<FolderPlus className="h-3.5 w-3.5" />}
              className="w-full text-xs"
            >
              Créer une nouvelle collection
            </SecondaryButton>
          </div>
        )}
      </Modal>

      {/* Document Details & Tags Modal */}
      <Modal
        open={Boolean(activeDetailDoc)}
        onClose={() => setDetailDoc(null)}
        title="Détails du document"
        description={activeDetailDoc?.fileName}
        maxWidthClass="max-w-md"
        footer={<PrimaryButton onClick={() => setDetailDoc(null)}>Fermer</PrimaryButton>}
      >
        {activeDetailDoc && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border-2 border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] p-3.5">
              <div>
                <span className="text-[var(--hr-text-muted)]">Pages</span>
                <p className="mt-0.5 font-mono font-bold tabular-nums">{activeDetailDoc.pageCount}</p>
              </div>
              <div>
                <span className="text-[var(--hr-text-muted)]">Taille</span>
                <p className="mt-0.5 font-mono font-bold tabular-nums">{formatBytes(activeDetailDoc.fileSize)}</p>
              </div>
              <div>
                <span className="text-[var(--hr-text-muted)]">Ajouté le</span>
                <p className="mt-0.5 font-mono font-bold">{new Date(activeDetailDoc.addedAt).toLocaleDateString('fr-FR')}</p>
              </div>
              <div>
                <span className="text-[var(--hr-text-muted)]">Copie hors ligne</span>
                <p className="mt-0.5 font-bold">{activeDetailDoc.hasLocalCopy ? 'IndexedDB' : 'Non stockée'}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-[var(--hr-text)]">Tags du document</p>
              <div className="flex flex-wrap gap-1.5">
                {activeDetailDoc.tags.map((tagName) => (
                  <button
                    key={tagName}
                    type="button"
                    onClick={() =>
                      void onUpdateDocumentTags(
                        activeDetailDoc.id,
                        activeDetailDoc.tags.filter((t) => t !== tagName)
                      )
                    }
                    className="hr-stamp hover:border-red-500"
                    title="Cliquer pour retirer ce tag"
                  >
                    #{tagName} ×
                  </button>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const clean = newTagInput.trim();
                  if (!clean) return;
                  await onCreateTag(clean);
                  await onUpdateDocumentTags(activeDetailDoc.id, [...activeDetailDoc.tags, clean]);
                  setNewTagInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  placeholder="Ajouter un tag (ex. Examen, Important)…"
                  className="hr-drawn-input flex-1 px-3 py-1.5 text-xs"
                />
                <SecondaryButton type="submit" className="py-1.5 px-3 text-xs">
                  Ajouter
                </SecondaryButton>
              </form>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(docToDelete)}
        onClose={() => setDocToDelete(null)}
        onConfirm={() => {
          if (docToDelete) onRemoveDocument(docToDelete.id, false);
        }}
        title="Retirer le document de la bibliothèque ?"
        message={`« ${docToDelete?.title} » sera retiré de HolyRead (votre fichier original sur disque n’est jamais supprimé).`}
        confirmLabel="Retirer"
        danger
      />
    </div>
  );
};
