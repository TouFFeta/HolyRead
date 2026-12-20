import React, { useState } from 'react';
import { BookOpen, Clock, Trash2 } from 'lucide-react';
import type { PdfDocumentRecord, ReadingSessionRecord } from '../../types/holyread';
import { SecondaryButton } from '../../components/buttons/Buttons';
import { ConfirmModal } from '../../components/modals/Modal';

interface HistoryViewProps {
  history: ReadingSessionRecord[];
  documents: PdfDocumentRecord[];
  onOpenDocument: (doc: PdfDocumentRecord) => void;
  onClearHistory: () => Promise<void>;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  documents,
  onOpenDocument,
  onClearHistory,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-5 sm:p-8 hr-page-enter">
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-semibold text-[var(--hr-text-muted)]">
          Journal chronologique de vos consultations PDF locales.
        </p>
        {history.length > 0 && (
          <SecondaryButton
            onClick={() => setConfirmClear(true)}
            icon={<Trash2 className="h-3.5 w-3.5" />}
            className="text-xs"
          >
            Effacer l’historique
          </SecondaryButton>
        )}
      </div>

      {history.length === 0 ? (
        <div className="hr-card border-dashed p-12 text-center">
          <Clock className="mx-auto h-10 w-10 text-[var(--hr-text-muted)]" />
          <h3 className="font-display mt-4 text-base font-bold text-[var(--hr-text)]">
            Aucune consultation enregistrée
          </h3>
          <p className="mt-1.5 text-xs text-[var(--hr-text-muted)]">
            Ouvrez un PDF depuis la bibliothèque pour suivre vos sessions de lecture.
          </p>
        </div>
      ) : (
        <div className="hr-card divide-y-2 divide-[var(--hr-border-soft)] overflow-hidden">
          {history.map((session) => {
            const doc = documents.find((d) => d.id === session.documentId);
            return (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--hr-surface-subtle)]/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-sm font-bold text-[var(--hr-text)]">
                    {session.documentName}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--hr-text-muted)] tabular-nums">
                    Ouvert le {new Date(session.openedAt).toLocaleString('fr-FR')}
                  </p>
                </div>
                {doc ? (
                  <SecondaryButton
                    onClick={() => onOpenDocument(doc)}
                    icon={<BookOpen className="h-3.5 w-3.5" />}
                    className="py-1.5 px-3 text-xs"
                  >
                    Rouvrir
                  </SecondaryButton>
                ) : (
                  <span className="hr-stamp text-xs">Retiré de la bibliothèque</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={onClearHistory}
        title="Effacer l’historique de lecture ?"
        message="Les entrées de consultation seront supprimées. Vos documents, notes et progressions de page ne seront pas modifiés."
        confirmLabel="Effacer"
        danger
      />
    </div>
  );
};
