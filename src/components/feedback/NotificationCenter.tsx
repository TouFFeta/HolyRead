import React, { useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import type { NotificationItem } from '../../types/holyread';
import { IconButton } from '../buttons/Buttons';

interface NotificationCenterProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications,
  onMarkAllRead,
  onClearAll,
}) => {
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <div className="relative">
        <IconButton
          label={`Centre de notifications (${unreadCount} non lues)`}
          active={open}
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next && unreadCount > 0) {
              onMarkAllRead();
            }
          }}
        >
          <Bell className="h-4 w-4" />
        </IconButton>
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="hr-accent-bg pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--hr-border)] px-1 font-mono text-[10px] font-bold tabular-nums"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="region"
            aria-label="Notifications"
            className="hr-card-lg absolute right-0 z-50 mt-2 w-80 sm:w-96 overflow-hidden hr-page-enter"
          >
            <div className="flex items-center justify-between border-b-2 border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] px-4 py-3">
              <span className="font-display text-xs font-bold text-[var(--hr-text)]">
                Notifications ({notifications.length})
              </span>
              <div className="flex items-center gap-1">
                {notifications.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      title="Tout marquer comme lu"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)] hover:text-[var(--hr-text)]"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Lu</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClearAll}
                      title="Effacer les notifications"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)] hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y-2 divide-[var(--hr-border-soft)]">
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--hr-text-muted)]">
                  Aucune notification récente.
                </p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--hr-text)]">{n.title}</span>
                      <span className="hr-stamp text-[10px]">
                        {new Date(n.createdAt).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--hr-text-muted)]">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
