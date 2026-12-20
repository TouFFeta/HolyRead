import React from 'react';
import { BookOpen, Globe, Keyboard, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_SHORTCUTS,
  getShortcutParts,
  SHORTCUT_DEFINITIONS,
  type ShortcutActionId,
} from '../../services/shortcuts/shortcutManager';
import { Modal } from './Modal';
import { SecondaryButton } from '../buttons/Buttons';

interface ShortcutsHelpModalProps {
  open: boolean;
  onClose: () => void;
  shortcuts?: Record<string, string>;
  onOpenSettingsShortcuts?: () => void;
}

export const ShortcutsHelpModal: React.FC<ShortcutsHelpModalProps> = ({
  open,
  onClose,
  shortcuts,
  onOpenSettingsShortcuts,
}) => {
  const globalItems = SHORTCUT_DEFINITIONS.filter((d) => d.scope === 'global');
  const readerItems = SHORTCUT_DEFINITIONS.filter((d) => d.scope === 'reader');

  const renderKeycaps = (actionId: ShortcutActionId, fallback: string) => {
    const combo = shortcuts?.[actionId] || DEFAULT_SHORTCUTS[actionId] || fallback;
    const parts = getShortcutParts(combo);
    return (
      <div className="flex shrink-0 items-center gap-1">
        {parts.map((part, idx) => (
          <React.Fragment key={`${actionId}-${idx}`}>
            {idx > 0 && <span className="text-[11px] font-bold text-[var(--hr-text-muted)]">+</span>}
            <kbd className="hr-kbd">{part}</kbd>
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Fiche mémo — Raccourcis clavier"
      description="Tous les raccourcis disponibles dans HolyRead (personnalisables dans Paramètres)."
      maxWidthClass="max-w-3xl"
      bristolPaper
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <p className="text-xs text-[var(--hr-text-muted)]">
            Les raccourcis simples sont automatiquement ignorés lorsque vous écrivez dans un champ texte.
          </p>
          <div className="flex items-center gap-2">
            {onOpenSettingsShortcuts && (
              <SecondaryButton
                onClick={() => {
                  onClose();
                  onOpenSettingsShortcuts();
                }}
                icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                className="text-xs px-3 py-1.5"
              >
                Personnaliser
              </SecondaryButton>
            )}
            <SecondaryButton onClick={onClose} className="text-xs px-3 py-1.5">
              Fermer
            </SecondaryButton>
          </div>
        </div>
      }
    >
      <div className="grid gap-5 md:grid-cols-2 max-h-[65vh] overflow-y-auto pr-1">
        {/* Global section */}
        <section className="rounded-xl border-2 border-[var(--hr-border)] bg-[var(--hr-surface)]/95 p-4 shadow-[2px_2px_0px_var(--hr-shadow-color)]">
          <div className="mb-3 flex items-center gap-2 border-b-2 border-dashed border-[var(--hr-border-soft)] pb-2">
            <Globe className="hr-accent-text h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-[var(--hr-text)]">
              Raccourcis globaux
            </h3>
          </div>
          <ul className="space-y-2.5">
            {globalItems.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 border-b border-dashed border-[var(--hr-border-soft)]/70 pb-2 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--hr-text)]">{item.label}</p>
                  <p className="text-[11px] text-[var(--hr-text-muted)]">{item.description}</p>
                </div>
                {renderKeycaps(item.id, item.defaultCombo)}
              </li>
            ))}
          </ul>

          <div className="mt-4 rounded-lg border-2 border-[var(--hr-border)] bg-[var(--hr-note-yellow)] p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--hr-text)]">
              <Keyboard className="h-3.5 w-3.5" />
              <span>Astuce recherche interne</span>
            </div>
            <p className="mt-1 text-[11px] text-[var(--hr-text-muted)]">
              Dans la barre de recherche du PDF (<kbd className="hr-kbd">Ctrl</kbd> + <kbd className="hr-kbd">F</kbd>), utilisez{' '}
              <kbd className="hr-kbd">Entrée</kbd> pour l’occurrence suivante et{' '}
              <kbd className="hr-kbd">Maj</kbd> + <kbd className="hr-kbd">Entrée</kbd> pour la précédente.
            </p>
          </div>
        </section>

        {/* Reader section */}
        <section className="rounded-xl border-2 border-[var(--hr-border)] bg-[var(--hr-surface)]/95 p-4 shadow-[2px_2px_0px_var(--hr-shadow-color)]">
          <div className="mb-3 flex items-center gap-2 border-b-2 border-dashed border-[var(--hr-border-soft)] pb-2">
            <BookOpen className="hr-accent-text h-4 w-4" />
            <h3 className="font-display text-sm font-bold text-[var(--hr-text)]">
              Lecteur PDF & Annotations
            </h3>
          </div>
          <ul className="space-y-2">
            {readerItems.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 border-b border-dashed border-[var(--hr-border-soft)]/70 pb-1.5 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--hr-text)]">{item.label}</p>
                  <p className="text-[11px] text-[var(--hr-text-muted)]">{item.description}</p>
                </div>
                {renderKeycaps(item.id, item.defaultCombo)}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
};
