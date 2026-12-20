import React from 'react';
import { Layers, NotebookPen, Pin } from 'lucide-react';
import { BinderTabs } from '../../components/navigation/BinderTabs';
import { NotesWorkspaceView } from '../notes/NotesWorkspaceView';
import { FlashcardsView } from '../flashcards/FlashcardsView';
import type {
  AppSettings,
  CollectionRecord,
  FlashcardRecord,
  NoteCategory,
  NoteRecord,
  PdfDocumentRecord,
  ReviewDifficulty,
  TagRecord,
} from '../../types/holyread';

export type NotesHubTab = 'notes' | 'flashcards' | 'remember';

interface NotesRevisionHubViewProps {
  activeTab: NotesHubTab;
  onChangeTab: (tab: NotesHubTab) => void;
  settings?: AppSettings;
  notes: NoteRecord[];
  flashcards: FlashcardRecord[];
  flashcardsDueCount: number;
  documents: PdfDocumentRecord[];
  collections: CollectionRecord[];
  tags: TagRecord[];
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
  onCreateFlashcard: (input: {
    question: string;
    answer: string;
    category: NoteCategory;
    documentId: string | null;
    documentName: string | null;
    tags?: string[];
  }) => Promise<void>;
  onUpdateFlashcard: (
    id: string,
    patch: Partial<
      Pick<
        FlashcardRecord,
        'question' | 'answer' | 'category' | 'documentId' | 'documentName' | 'tags' | 'needsReview'
      >
    >
  ) => Promise<void>;
  onReviewFlashcard: (id: string, difficulty: ReviewDifficulty) => Promise<void>;
  onDeleteFlashcard: (id: string) => Promise<void>;
}

export const NotesRevisionHubView: React.FC<NotesRevisionHubViewProps> = ({
  activeTab,
  onChangeTab,
  settings,
  notes,
  flashcards,
  flashcardsDueCount,
  documents,
  collections,
  tags,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateTag,
  onCreateFlashcardFromNote,
  onOpenNoteSource,
  onCreateFlashcard,
  onUpdateFlashcard,
  onReviewFlashcard,
  onDeleteFlashcard,
}) => {
  const rememberCount = notes.filter((n) => n.pinnedToRemember).length;
  const showFlashcards = settings?.modulesVisibility?.flashcards !== false;

  const tabs: Array<{
    id: NotesHubTab;
    label: string;
    icon: React.ReactNode;
    count: number;
  }> = [
    {
      id: 'notes',
      label: 'Carnet de notes',
      icon: <NotebookPen className="h-3.5 w-3.5" />,
      count: notes.length,
    },
  ];

  if (showFlashcards) {
    tabs.push({
      id: 'flashcards',
      label: 'Mini-fiches / Révision',
      icon: <Layers className="h-3.5 w-3.5" />,
      count: flashcardsDueCount,
    });
  }

  tabs.push({
    id: 'remember',
    label: 'À retenir',
    icon: <Pin className="h-3.5 w-3.5" />,
    count: rememberCount,
  });

  const effectiveTab: NotesHubTab =
    tabs.some((t) => t.id === activeTab) ? activeTab : 'notes';

  return (
    <div>
      <BinderTabs
        ariaLabel="Onglets Notes et Révision"
        activeTab={effectiveTab}
        onChange={onChangeTab}
        tabs={tabs}
      />

      {effectiveTab === 'notes' && (
        <NotesWorkspaceView
          key="notes-all"
          notes={notes}
          documents={documents}
          collections={collections}
          tags={tags}
          onCreateNote={onCreateNote}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onCreateTag={onCreateTag}
          onCreateFlashcardFromNote={onCreateFlashcardFromNote}
          onOpenNoteSource={onOpenNoteSource}
        />
      )}

      {effectiveTab === 'remember' && (
        <NotesWorkspaceView
          key="notes-remember"
          notes={notes}
          documents={documents}
          collections={collections}
          tags={tags}
          rememberMode
          onCreateNote={onCreateNote}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onCreateTag={onCreateTag}
          onCreateFlashcardFromNote={onCreateFlashcardFromNote}
          onOpenNoteSource={onOpenNoteSource}
        />
      )}

      {effectiveTab === 'flashcards' && showFlashcards && (
        <FlashcardsView
          flashcards={flashcards}
          documents={documents}
          notes={notes}
          tags={tags}
          onCreate={onCreateFlashcard}
          onCreateFromNote={onCreateFlashcardFromNote}
          onUpdate={onUpdateFlashcard}
          onReview={onReviewFlashcard}
          onDelete={onDeleteFlashcard}
        />
      )}
    </div>
  );
};
