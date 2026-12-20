import React from 'react';
import { BarChart3, Clock, FolderKanban, History, Home, Network, Star } from 'lucide-react';
import { BinderTabs } from '../../components/navigation/BinderTabs';
import { HomeDashboardView } from '../home/HomeDashboardView';
import { LibraryView } from '../library/LibraryView';
import { OrganizationCenterView } from '../organization/OrganizationCenterView';
import { ProgressStatsView } from '../progress/ProgressStatsView';
import { HistoryView } from '../history/HistoryView';
import type {
  ActivityEventRecord,
  AppRoute,
  AppSettings,
  CollectionRecord,
  LinkedFolderRecord,
  LocalPdfFileEntry,
  PdfDocumentRecord,
  NoteRecord,
  ReadingProgressRecord,
  ReadingSessionRecord,
  StudySessionRecord,
  TagRecord,
  FlashcardRecord,
} from '../../types/holyread';
import type { RealActivityAnalytics } from '../../services/storage/activityService';

export type LibraryHubTab =
  | 'overview'
  | 'all'
  | 'favorites'
  | 'recent'
  | 'collections'
  | 'progress'
  | 'history';

interface LibraryHomeHubViewProps {
  activeTab: LibraryHubTab;
  onChangeTab: (tab: LibraryHubTab) => void;
  documents: PdfDocumentRecord[];
  progressMap: Record<string, ReadingProgressRecord>;
  notes: NoteRecord[];
  flashcards: FlashcardRecord[];
  flashcardsDueCount: number;
  collections: CollectionRecord[];
  tags: TagRecord[];
  linkedFolders: LinkedFolderRecord[];
  scanningFolderId: string | null;
  analytics: RealActivityAnalytics;
  recentEvents: ActivityEventRecord[];
  studySessions?: StudySessionRecord[];
  history?: ReadingSessionRecord[];
  settings: AppSettings;
  loadingSample: boolean;
  onImportClick: () => void;
  onAddFolderClick: () => void;
  onRefreshFolder: (folder: LinkedFolderRecord) => void;
  onRefreshAllFolders: () => void;
  onRemoveLinkedFolder: (folderId: string) => void;
  onOpenLocalPdf: (folder: LinkedFolderRecord, entry: LocalPdfFileEntry) => void;
  onCreateSamplePdf: () => void;
  onOpenDocument: (doc: PdfDocumentRecord) => void;
  onOpenNoteSource: (note: NoteRecord) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenGlobalSearch: () => void;
  onStartStudySession: (doc: PdfDocumentRecord) => void;
  onUpdateGoals: (goals: {
    dailyGoalPages: number;
    dailyGoalMinutes: number;
    weeklyGoalNotes: number;
    dailyGoalFlashcards: number;
  }) => Promise<void>;
  onClearHistory?: () => Promise<void>;
  onToggleFavorite: (id: string) => void;
  onUpdateDocumentCollections: (id: string, collectionIds: string[]) => Promise<void>;
  onUpdateDocumentTags: (id: string, tags: string[]) => Promise<void>;
  onCreateCollectionQuick: (name: string, color: string) => Promise<void>;
  onCreateCollectionFull: (input: { name: string; description?: string; color?: string }) => Promise<void>;
  onUpdateCollection: (id: string, patch: { name?: string; description?: string; color?: string }) => Promise<void>;
  onDeleteCollection: (id: string) => Promise<void>;
  onCreateTag: (name: string) => Promise<void>;
  onDeleteTag: (id: string) => Promise<void>;
  onRemoveDocument: (id: string, removeNotes: boolean) => void;
}

export const LibraryHomeHubView: React.FC<LibraryHomeHubViewProps> = ({
  activeTab,
  onChangeTab,
  documents,
  progressMap,
  notes,
  flashcards,
  flashcardsDueCount,
  collections,
  tags,
  linkedFolders,
  scanningFolderId,
  analytics,
  recentEvents,
  studySessions = [],
  history = [],
  settings,
  loadingSample,
  onImportClick,
  onAddFolderClick,
  onRefreshFolder,
  onRefreshAllFolders,
  onRemoveLinkedFolder,
  onOpenLocalPdf,
  onCreateSamplePdf,
  onOpenDocument,
  onOpenNoteSource,
  onNavigate,
  onOpenGlobalSearch,
  onStartStudySession,
  onUpdateGoals,
  onClearHistory,
  onToggleFavorite,
  onUpdateDocumentCollections,
  onUpdateDocumentTags,
  onCreateCollectionQuick,
  onCreateCollectionFull,
  onUpdateCollection,
  onDeleteCollection,
  onCreateTag,
  onDeleteTag,
  onRemoveDocument,
}) => {
  const favCount = documents.filter((d) => d.isFavorite).length;
  const recentCount = documents.filter((d) => d.lastOpenedAt !== null).length;

  const showCollections = settings.modulesVisibility?.collections !== false;
  const showProgress = settings.modulesVisibility?.statsAndGoals !== false;
  const showHistory = settings.modulesVisibility?.history !== false;

  const tabs: Array<{
    id: LibraryHubTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'overview', label: 'Vue d’ensemble', icon: <Home className="h-3.5 w-3.5" /> },
    {
      id: 'all',
      label: 'Tous',
      icon: <FolderKanban className="h-3.5 w-3.5" />,
      count: documents.length,
    },
    {
      id: 'favorites',
      label: 'Favoris',
      icon: <Star className="h-3.5 w-3.5" />,
      count: favCount,
    },
    {
      id: 'recent',
      label: 'Récents',
      icon: <Clock className="h-3.5 w-3.5" />,
      count: recentCount,
    },
  ];

  if (showCollections) {
    tabs.push({
      id: 'collections',
      label: 'Collections',
      icon: <Network className="h-3.5 w-3.5" />,
      count: collections.length,
    });
  }
  if (showProgress) {
    tabs.push({
      id: 'progress',
      label: 'Progression',
      icon: <BarChart3 className="h-3.5 w-3.5" />,
    });
  }
  if (showHistory) {
    tabs.push({
      id: 'history',
      label: 'Historique',
      icon: <History className="h-3.5 w-3.5" />,
      count: history.length,
    });
  }

  const effectiveTab: LibraryHubTab =
    tabs.some((t) => t.id === activeTab) ? activeTab : 'overview';

  return (
    <div>
      <BinderTabs
        ariaLabel="Onglets Bibliothèque"
        activeTab={effectiveTab}
        onChange={onChangeTab}
        tabs={tabs}
      />

      {effectiveTab === 'overview' && (
        <HomeDashboardView
          documents={documents}
          progressMap={progressMap}
          notes={notes}
          flashcardsDueCount={flashcardsDueCount}
          analytics={analytics}
          recentEvents={recentEvents}
          settings={settings}
          onImportClick={onImportClick}
          onAddFolderClick={onAddFolderClick}
          onCreateSamplePdf={onCreateSamplePdf}
          onOpenDocument={onOpenDocument}
          onOpenNoteSource={onOpenNoteSource}
          onNavigate={onNavigate}
          onOpenGlobalSearch={onOpenGlobalSearch}
          onStartStudySession={onStartStudySession}
          onUpdateGoals={onUpdateGoals}
          loadingSample={loadingSample}
        />
      )}

      {(effectiveTab === 'all' || effectiveTab === 'favorites' || effectiveTab === 'recent') && (
        <LibraryView
          documents={documents}
          progressMap={progressMap}
          notes={notes}
          collections={collections}
          tags={tags}
          linkedFolders={linkedFolders}
          scanningFolderId={scanningFolderId}
          favoritesOnly={effectiveTab === 'favorites'}
          recentOnly={effectiveTab === 'recent'}
          onImportClick={onImportClick}
          onAddFolderClick={onAddFolderClick}
          onRefreshFolder={onRefreshFolder}
          onRefreshAllFolders={onRefreshAllFolders}
          onRemoveLinkedFolder={onRemoveLinkedFolder}
          onOpenLocalPdf={onOpenLocalPdf}
          onCreateSamplePdf={onCreateSamplePdf}
          loadingSample={loadingSample}
          onOpenDocument={onOpenDocument}
          onToggleFavorite={onToggleFavorite}
          onUpdateDocumentCollections={onUpdateDocumentCollections}
          onUpdateDocumentTags={onUpdateDocumentTags}
          onCreateCollection={onCreateCollectionQuick}
          onCreateTag={onCreateTag}
          onRemoveDocument={onRemoveDocument}
        />
      )}

      {effectiveTab === 'collections' && (
        <OrganizationCenterView
          collections={collections}
          tags={tags}
          documents={documents}
          notes={notes}
          flashcards={flashcards}
          onCreateCollection={onCreateCollectionFull}
          onUpdateCollection={onUpdateCollection}
          onDeleteCollection={onDeleteCollection}
          onCreateTag={onCreateTag}
          onDeleteTag={onDeleteTag}
          onOpenDocument={onOpenDocument}
          onOpenNoteSource={onOpenNoteSource}
          onNavigate={onNavigate}
        />
      )}

      {effectiveTab === 'progress' && (
        <ProgressStatsView
          analytics={analytics}
          studySessions={studySessions}
          documents={documents}
          notes={notes}
          flashcards={flashcards}
          settings={settings}
          onUpdateGoals={onUpdateGoals}
        />
      )}

      {effectiveTab === 'history' && (
        <HistoryView
          history={history}
          documents={documents}
          onOpenDocument={onOpenDocument}
          onClearHistory={onClearHistory ?? (async () => {})}
        />
      )}
    </div>
  );
};
