import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { IconButton, PrimaryButton, SecondaryButton } from '../buttons/Buttons';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  bristolPaper?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
  bristolPaper = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F232E]/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hr-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} hr-card-lg overflow-hidden hr-page-enter ${
          bristolPaper ? 'hr-bristol-ruled' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/80 px-5 py-4">
          <div className="min-w-0">
            <h2 id="hr-modal-title" className="font-display text-lg font-bold text-[var(--hr-text)]">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-xs text-[var(--hr-text-muted)]">{description}</p>
            )}
          </div>
          <IconButton label="Fermer la fenêtre" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)]/70 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  danger = false,
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <>
          <SecondaryButton onClick={onClose}>{cancelLabel}</SecondaryButton>
          <PrimaryButton
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={danger ? 'bg-red-600! hover:bg-red-700! dark:bg-red-600! dark:hover:bg-red-700!' : ''}
          >
            {confirmLabel}
          </PrimaryButton>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-[var(--hr-text-muted)]">{message}</p>
    </Modal>
  );
};
