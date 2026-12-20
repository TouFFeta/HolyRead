import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Flag,
  Layers,
  NotebookPen,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  NOTE_CATEGORIES,
  NoteCategory,
  type FlashcardRecord,
  type NoteRecord,
  type PdfDocumentRecord,
  type ReviewDifficulty,
  type TagRecord,
} from '../../types/holyread';
import {
  computeSm2Schedule,
  formatIntervalLabel,
} from '../../services/flashcards/spacedRepetitionService';
import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from '../../components/buttons/Buttons';
import { ConfirmModal, Modal } from '../../components/modals/Modal';

interface FlashcardsViewProps {
  flashcards: FlashcardRecord[];
  documents: PdfDocumentRecord[];
  notes: NoteRecord[];
  tags: TagRecord[];
  onCreate: (input: {
    question: string;
    answer: string;
    category: NoteCategory;
    documentId: string | null;
    documentName: string | null;
    tags?: string[];
  }) => Promise<void>;
  onCreateFromNote: (note: NoteRecord) => Promise<void>;
  onUpdate: (
    id: string,
    patch: Partial<
      Pick<
        FlashcardRecord,
        'question' | 'answer' | 'category' | 'documentId' | 'documentName' | 'tags' | 'needsReview'
      >
    >
  ) => Promise<void>;
  onReview: (id: string, difficulty: ReviewDifficulty) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

type QueueMode = 'due' | 'all';

const DIFFICULTY_OPTIONS: Array<{
  id: ReviewDifficulty;
  label: string;
  tone: string;
}> = [
  {
    id: 'again',
    label: 'À revoir',
    tone: 'bg-[var(--hr-note-coral)] text-[var(--hr-text)]',
  },
  {
    id: 'hard',
    label: 'Difficile',
    tone: 'bg-[var(--hr-note-yellow)] text-[var(--hr-text)]',
  },
  {
    id: 'good',
    label: 'Bien',
    tone: 'bg-[var(--hr-note-sky)] text-[var(--hr-text)]',
  },
  {
    id: 'easy',
    label: 'Facile',
    tone: 'bg-[var(--hr-note-mint)] text-[var(--hr-text)]',
  },
];

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  flashcards,
  documents,
  notes,
  tags,
  onCreate,
  onCreateFromNote,
  onUpdate,
  onReview,
  onDelete,
}) => {
  const [queueMode, setQueueMode] = useState<QueueMode>('due');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [fromNoteOpen, setFromNoteOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<FlashcardRecord | null>(null);
  const [cardToDelete, setCardToDelete] = useState<FlashcardRecord | null>(null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState<NoteCategory>(NoteCategory.Definition);
  const [documentId, setDocumentId] = useState('');
  const [cardTags, setCardTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  const now = Date.now();

  const dueCount = useMemo(
    () => flashcards.filter((f) => f.nextReviewAt <= now || f.needsReview).length,
    [flashcards, now]
  );
  const masteredCount = useMemo(
    () => flashcards.filter((f) => f.intervalDays >= 6 && !f.needsReview).length,
    [flashcards]
  );
  const totalReviews = useMemo(
    () => flashcards.reduce((sum, f) => sum + (f.reviewCount || 0), 0),
    [flashcards]
  );

  const filtered = useMemo(() => {
    const base = flashcards.filter((f) => {
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (tagFilter !== 'all' && !f.tags.includes(tagFilter)) return false;
      if (queueMode === 'due') {
        return f.nextReviewAt <= Date.now() || f.needsReview;
      }
      return true;
    });
    return [...base].sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  }, [flashcards, categoryFilter, tagFilter, queueMode]);

  const safeIndex = filtered.length > 0 ? Math.min(studyIndex, filtered.length - 1) : 0;
  const activeCard = filtered[safeIndex] || null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen || fromNoteOpen || cardToDelete) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (!activeCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped) {
        const keyMap: Record<string, ReviewDifficulty> = {
          '1': 'again',
          '2': 'hard',
          '3': 'good',
          '4': 'easy',
        };
        const diff = keyMap[e.key];
        if (diff) {
          e.preventDefault();
          void handleRateCard(activeCard.id, diff);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleRateCard = async (id: string, difficulty: ReviewDifficulty) => {
    setFlipped(false);
    await onReview(id, difficulty);
    if (queueMode === 'all' && filtered.length > 1) {
      setStudyIndex((i) => (i + 1) % filtered.length);
    } else {
      setStudyIndex(0);
    }
  };

  const openCreateModal = () => {
    setEditingCard(null);
    setQuestion('');
    setAnswer('');
    setCategory(NoteCategory.Definition);
    setDocumentId('');
    setCardTags([]);
    setTagInput('');
    setModalOpen(true);
  };

  const openEditModal = (card: FlashcardRecord) => {
    setEditingCard(card);
    setQuestion(card.question);
    setAnswer(card.answer);
    setCategory(card.category);
    setDocumentId(card.documentId || '');
    setCardTags(card.tags || []);
    setTagInput('');
    setModalOpen(true);
  };

  const handleAddTag = () => {
    const t = tagInput.trim();
    if (!t) return;
    if (!cardTags.includes(t)) setCardTags((prev) => [...prev, t]);
    setTagInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    const doc = documents.find((d) => d.id === documentId) || null;
    if (editingCard) {
      await onUpdate(editingCard.id, {
        question: question.trim(),
        answer: answer.trim(),
        category,
        documentId: doc ? doc.id : null,
        documentName: doc ? doc.title : null,
        tags: cardTags,
      });
    } else {
      await onCreate({
        question: question.trim(),
        answer: answer.trim(),
        category,
        documentId: doc ? doc.id : null,
        documentName: doc ? doc.title : null,
        tags: cardTags,
      });
    }
    setModalOpen(false);
  };

  const availableNotes = useMemo(() => {
    const linkedIds = new Set(flashcards.map((f) => f.sourceNoteId).filter(Boolean));
    return notes.map((n) => ({ note: n, alreadyConverted: linkedIds.has(n.id) }));
  }, [notes, flashcards]);

  return (
    <div className="mx-auto max-w-5xl space-y-7 p-5 sm:p-8 hr-page-enter">
      {/* KPI Summary */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="hr-card p-4">
          <p className="text-xs font-semibold text-[var(--hr-text-muted)]">Fiches totales</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {flashcards.length}
          </p>
        </div>
        <div className="hr-card bg-[var(--hr-note-sky)] p-4">
          <p className="text-xs font-semibold text-[var(--hr-text-muted)]">À réviser</p>
          <p className="hr-accent-text mt-1 font-mono text-2xl font-bold tabular-nums">
            {dueCount}
          </p>
        </div>
        <div className="hr-card bg-[var(--hr-note-mint)] p-4">
          <p className="text-xs font-semibold text-[var(--hr-text-muted)]">Consolidées (≥ 6 j)</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {masteredCount}
          </p>
        </div>
        <div className="hr-card p-4">
          <p className="text-xs font-semibold text-[var(--hr-text-muted)]">Révisions effectuées</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[var(--hr-text)]">
            {totalReviews}
          </p>
        </div>
      </section>

      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="hr-drawn-box inline-flex rounded-xl p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setQueueMode('due');
                setStudyIndex(0);
                setFlipped(false);
              }}
              className={`rounded-lg px-3 py-1.5 font-bold transition-colors ${
                queueMode === 'due'
                  ? 'hr-accent-soft hr-accent-text'
                  : 'text-[var(--hr-text-muted)]'
              }`}
            >
              À réviser ({dueCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setQueueMode('all');
                setStudyIndex(0);
                setFlipped(false);
              }}
              className={`rounded-lg px-3 py-1.5 font-bold transition-colors ${
                queueMode === 'all'
                  ? 'hr-accent-soft hr-accent-text'
                  : 'text-[var(--hr-text-muted)]'
              }`}
            >
              Toutes ({flashcards.length})
            </button>
          </div>

          <select
            aria-label="Filtrer les fiches par catégorie"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setStudyIndex(0);
              setFlipped(false);
            }}
            className="hr-drawn-input px-3 py-2 text-xs font-semibold"
          >
            <option value="all">Toutes catégories</option>
            {Object.values(NOTE_CATEGORIES).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          {tags.length > 0 && (
            <select
              aria-label="Filtrer par tag"
              value={tagFilter}
              onChange={(e) => {
                setTagFilter(e.target.value);
                setStudyIndex(0);
                setFlipped(false);
              }}
              className="hr-drawn-input px-3 py-2 text-xs font-semibold"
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
          {notes.length > 0 && (
            <SecondaryButton
              onClick={() => setFromNoteOpen(true)}
              icon={<NotebookPen className="h-4 w-4" />}
              className="text-xs"
            >
              Créer depuis une note
            </SecondaryButton>
          )}
          <PrimaryButton onClick={openCreateModal} icon={<Plus className="h-4 w-4" />} className="text-xs">
            Nouvelle fiche
          </PrimaryButton>
        </div>
      </div>

      {flashcards.length === 0 ? (
        <div className="hr-card border-dashed p-12 text-center">
          <Layers className="mx-auto h-10 w-10 text-[var(--hr-text-muted)]" />
          <h3 className="font-display mt-4 text-base font-bold text-[var(--hr-text)]">
            Aucune mini-fiche de révision
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--hr-text-muted)]">
            Créez des fiches bristol question / réponse ou convertissez vos notes existantes pour réviser avec l’algorithme de répétition espacée SM-2.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <PrimaryButton onClick={openCreateModal} icon={<Plus className="h-4 w-4" />}>
              Créer une première fiche
            </PrimaryButton>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="hr-card p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h3 className="font-display mt-3 text-base font-bold text-[var(--hr-text)]">
            {queueMode === 'due'
              ? 'Toutes vos fiches sont à jour'
              : 'Aucune fiche pour ces filtres'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--hr-text-muted)]">
            {queueMode === 'due'
              ? 'Votre file de révision SM-2 est vide pour le moment. Vous pouvez consulter toutes vos fiches ou réinitialiser les filtres.'
              : 'Essayez une autre catégorie ou un autre tag.'}
          </p>
          {queueMode === 'due' && (
            <div className="mt-4 flex justify-center">
              <SecondaryButton onClick={() => setQueueMode('all')}>
                Parcourir toutes les fiches ({flashcards.length})
              </SecondaryButton>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Ruled Bristol Card Study Deck */}
          {activeCard && (
            <section className="mx-auto max-w-2xl space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--hr-text-muted)] tabular-nums">
                <span>
                  Fiche {safeIndex + 1} sur {filtered.length} ·{' '}
                  <span style={{ color: NOTE_CATEGORIES[activeCard.category].dotColor }}>
                    {NOTE_CATEGORIES[activeCard.category].label}
                  </span>
                </span>
                <span className="hr-stamp inline-flex items-center gap-1.5 text-[11px]">
                  <Clock className="h-3.5 w-3.5" />
                  {activeCard.reviewCount > 0
                    ? `Intervalle : ${formatIntervalLabel(activeCard.intervalDays)}`
                    : 'Nouvelle fiche'}
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.button
                  key={`${activeCard.id}_${flipped ? 'back' : 'front'}`}
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => setFlipped((f) => !f)}
                  className="hr-card-lg hr-bristol-ruled flex min-h-[260px] w-full flex-col items-center justify-center p-8 text-center transition-transform hover:-translate-x-[1px] hover:-translate-y-[1px]"
                >
                  <span className="hr-stamp hr-accent-text text-[11px] uppercase tracking-wider">
                    {flipped ? 'Verso · Réponse' : 'Recto · Question'}
                  </span>
                  <p className="font-display mt-4 max-w-xl whitespace-pre-wrap text-xl font-bold leading-relaxed text-[var(--hr-text)]">
                    {flipped ? activeCard.answer : activeCard.question}
                  </p>
                  {activeCard.documentName && (
                    <p className="mt-4 text-xs font-medium text-[var(--hr-text-muted)]">
                      Source : {activeCard.documentName}
                    </p>
                  )}
                  <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hr-text-muted)]">
                    <RotateCw className="h-3.5 w-3.5" />
                    Cliquez ou appuyez sur <kbd className="hr-kbd">Espace</kbd> pour{' '}
                    {flipped ? 'voir la question' : 'révéler la réponse'}
                  </span>
                </motion.button>
              </AnimatePresence>

              {flipped ? (
                <div className="space-y-2">
                  <p className="text-center text-[11px] font-semibold text-[var(--hr-text-muted)]">
                    Évaluez votre mémorisation pour planifier la prochaine révision (touches 1–4) :
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {DIFFICULTY_OPTIONS.map((opt, idx) => {
                      const preview = computeSm2Schedule(activeCard, opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleRateCard(activeCard.id, opt.id)}
                          className={`hr-btn-shadow flex flex-col items-center justify-center rounded-xl px-3 py-2.5 text-xs font-bold ${opt.tone}`}
                        >
                          <span>
                            {idx + 1}. {opt.label}
                          </span>
                          <span className="mt-0.5 font-mono text-[11px] font-semibold opacity-80 tabular-nums">
                            {formatIntervalLabel(preview.intervalDays)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <SecondaryButton
                    disabled={filtered.length <= 1}
                    onClick={() => {
                      setFlipped(false);
                      setStudyIndex((i) => (i - 1 + filtered.length) % filtered.length);
                    }}
                    icon={<ChevronLeft className="h-4 w-4" />}
                  >
                    Précédente
                  </SecondaryButton>
                  <PrimaryButton onClick={() => setFlipped(true)}>
                    Révéler la réponse
                  </PrimaryButton>
                  <SecondaryButton
                    disabled={filtered.length <= 1}
                    onClick={() => {
                      setFlipped(false);
                      setStudyIndex((i) => (i + 1) % filtered.length);
                    }}
                    icon={<ChevronRight className="h-4 w-4" />}
                  >
                    Suivante
                  </SecondaryButton>
                </div>
              )}
            </section>
          )}

          {/* All Cards Grid */}
          <section className="space-y-3 border-t-2 border-dashed border-[var(--hr-border-soft)] pt-6">
            <h3 className="font-display text-base font-bold text-[var(--hr-text)]">
              Fiches de la file ({filtered.length})
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((card, idx) => {
                const cat = NOTE_CATEGORIES[card.category];
                const isDue = card.nextReviewAt <= Date.now() || card.needsReview;
                return (
                  <article key={card.id} className="hr-card hr-card-interactive flex flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold" style={{ color: cat.dotColor }}>
                          {cat.label}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <IconButton
                            label={card.needsReview ? 'Retirer de À revoir' : 'Marquer à revoir'}
                            active={card.needsReview}
                            onClick={() =>
                              onUpdate(card.id, { needsReview: !card.needsReview })
                            }
                            className="h-7 w-7"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label="Modifier la fiche"
                            onClick={() => openEditModal(card)}
                            className="h-7 w-7"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label="Supprimer la fiche"
                            onClick={() => setCardToDelete(card)}
                            className="h-7 w-7 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </IconButton>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStudyIndex(idx);
                          setFlipped(false);
                        }}
                        className="mt-2 block w-full text-left"
                      >
                        <p className="font-display text-sm font-bold text-[var(--hr-text)] hover:text-[var(--hr-accent)]">
                          {card.question}
                        </p>
                        <p className="mt-1.5 line-clamp-2 text-xs text-[var(--hr-text-muted)]">
                          {card.answer}
                        </p>
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t-2 border-dashed border-[var(--hr-border-soft)] pt-2.5 text-[11px] font-semibold text-[var(--hr-text-muted)] tabular-nums">
                      <span>
                        {isDue
                          ? 'À réviser'
                          : `Dans ${formatIntervalLabel(card.intervalDays)}`}
                      </span>
                      <span className="hr-stamp text-[10px]">{card.reviewCount} rév.</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Create / Edit Flashcard Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCard ? 'Modifier la fiche' : 'Nouvelle fiche de révision'}
        footer={
          <>
            <SecondaryButton onClick={() => setModalOpen(false)}>Annuler</SecondaryButton>
            <PrimaryButton type="submit" form="flashcard-form">
              {editingCard ? 'Enregistrer' : 'Créer la fiche'}
            </PrimaryButton>
          </>
        }
      >
        <form id="flashcard-form" onSubmit={handleSubmit} className="space-y-3.5">
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Question (Recto)
            <textarea
              required
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ex. Quelle est la complexité d’une recherche dichotomique ?"
              className="hr-drawn-input mt-1 w-full p-2.5 text-sm"
            />
          </label>
          <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
            Réponse (Verso)
            <textarea
              required
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Ex. O(log n) dans le pire des cas."
              className="hr-drawn-input mt-1 w-full p-2.5 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-bold text-[var(--hr-text-muted)]">
              Catégorie
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NoteCategory)}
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
              Document source (facultatif)
              <select
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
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
          <div className="space-y-2 rounded-xl border-2 border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/60 p-3 text-xs">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Ajouter un tag (Entrée)…"
                className="flex-1 bg-transparent text-[var(--hr-text)] focus:outline-none"
              />
              <SecondaryButton onClick={handleAddTag} className="py-1 px-2 text-xs">
                Ajouter
              </SecondaryButton>
            </div>
            {cardTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {cardTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCardTags((prev) => prev.filter((x) => x !== t))}
                    className="hr-stamp"
                  >
                    #{t} ×
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Create From Note Modal */}
      <Modal
        open={fromNoteOpen}
        onClose={() => setFromNoteOpen(false)}
        title="Convertir une note en fiche de révision"
        description="Le titre de la note devient la question (recto) et son contenu devient la réponse (verso)."
        maxWidthClass="max-w-xl"
        footer={<SecondaryButton onClick={() => setFromNoteOpen(false)}>Fermer</SecondaryButton>}
      >
        <div className="max-h-[380px] space-y-2.5 overflow-y-auto">
          {availableNotes.map(({ note, alreadyConverted }) => {
            const cat = NOTE_CATEGORIES[note.category];
            return (
              <div
                key={note.id}
                className="hr-drawn-box flex items-center justify-between gap-3 rounded-xl p-3"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-bold" style={{ color: cat.dotColor }}>
                    {cat.label}
                  </span>
                  <p className="truncate text-sm font-bold text-[var(--hr-text)]">
                    {note.title}
                  </p>
                  <p className="line-clamp-1 text-xs text-[var(--hr-text-muted)]">
                    {note.content}
                  </p>
                </div>
                <SecondaryButton
                  disabled={alreadyConverted}
                  onClick={async () => {
                    await onCreateFromNote(note);
                    setFromNoteOpen(false);
                  }}
                  className="py-1.5 px-3 text-xs"
                >
                  {alreadyConverted ? 'Déjà convertie' : 'Convertir'}
                </SecondaryButton>
              </div>
            );
          })}
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(cardToDelete)}
        onClose={() => setCardToDelete(null)}
        onConfirm={() => {
          if (cardToDelete) void onDelete(cardToDelete.id);
        }}
        title="Supprimer cette fiche ?"
        message={`La fiche « ${cardToDelete?.question} » sera supprimée.`}
        confirmLabel="Supprimer"
        danger
      />
    </div>
  );
};
