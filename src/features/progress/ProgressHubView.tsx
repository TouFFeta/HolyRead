import React from 'react';
import { BarChart3, Clock } from 'lucide-react';
import { BinderTabs } from '../../components/navigation/BinderTabs';
import { ProgressStatsView } from './ProgressStatsView';
import { HistoryView } from '../history/HistoryView';
import type {
  AppSettings,
  FlashcardRecord,
  NoteRecord,
  PdfDocumentRecord,
  ReadingSessionRecord,
  StudySessionRecord,
} from '../../types/holyread';
import type { RealActivityAnalytics } from '../../services/storage/activityService';

export type ProgressHubTab = 'stats' | 'history';

interface ProgressHubViewProps {
  activeTab: ProgressHubTab;
  onChangeTab: (tab: ProgressHubTab) => void;
  analytics: RealActivityAnalytics;
  studySessions: StudySessionRecord[];
  history: ReadingSessionRecord[];
  documents: PdfDocumentRecord[];
  notes: NoteRecord[];
  flashcards: FlashcardRecord[];
  settings: AppSettings;
  onUpdateGoals: (goals: {
    dailyGoalPages: number;
    dailyGoalMinutes: number;
    weeklyGoalNotes: number;
    dailyGoalFlashcards: number;
  }) => Promise<void>;
  onOpenDocument: (doc: PdfDocumentRecord) => void;
  onClearHistory: () => Promise<void>;
}

export const ProgressHubView: React.FC<ProgressHubViewProps> = ({
  activeTab,
  onChangeTab,
  analytics,
  studySessions,
  history,
  documents,
  notes,
  flashcards,
  settings,
  onUpdateGoals,
  onOpenDocument,
  onClearHistory,
}) => {
  return (
    <div>
      <BinderTabs
        ariaLabel="Onglets Progression"
        activeTab={activeTab}
        onChange={onChangeTab}
        tabs={[
          {
            id: 'stats',
            label: 'Objectifs & Statistiques',
            icon: <BarChart3 className="h-3.5 w-3.5" />,
          },
          {
            id: 'history',
            label: 'Historique de lecture',
            icon: <Clock className="h-3.5 w-3.5" />,
            count: history.length,
          },
        ]}
      />

      {activeTab === 'stats' ? (
        <ProgressStatsView
          analytics={analytics}
          studySessions={studySessions}
          documents={documents}
          notes={notes}
          flashcards={flashcards}
          settings={settings}
          onUpdateGoals={onUpdateGoals}
        />
      ) : (
        <HistoryView
          history={history}
          documents={documents}
          onOpenDocument={onOpenDocument}
          onClearHistory={onClearHistory}
        />
      )}
    </div>
  );
};
