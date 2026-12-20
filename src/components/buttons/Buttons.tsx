import React, { useState } from 'react';

interface BaseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

function useClickFeedback(onClick?: React.MouseEventHandler<HTMLButtonElement>) {
  const [pulsing, setPulsing] = useState(false);

  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (e) => {
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 160);
    onClick?.(e);
  };

  return { pulsing, handleClick };
}

export const PrimaryButton: React.FC<BaseButtonProps> = ({
  loading,
  icon,
  children,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { pulsing, handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
      className={`hr-accent-bg hr-btn-shadow inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
        pulsing ? 'ring-2 ring-[var(--hr-accent-soft)]' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current"
          aria-hidden="true"
        />
      ) : (
        icon && <span aria-hidden="true">{icon}</span>
      )}
      {children}
    </button>
  );
};

export const SecondaryButton: React.FC<BaseButtonProps> = ({
  loading,
  icon,
  children,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { pulsing, handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
      className={`hr-btn-shadow inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-[var(--hr-surface)] px-4 py-2 text-sm font-semibold text-[var(--hr-text)] hover:bg-[var(--hr-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
        pulsing ? 'ring-2 ring-[var(--hr-accent-soft)]' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--hr-accent)]/30 border-t-[var(--hr-accent)]"
          aria-hidden="true"
        />
      ) : (
        icon && <span aria-hidden="true">{icon}</span>
      )}
      {children}
    </button>
  );
};

export const GhostButton: React.FC<BaseButtonProps> = ({
  loading,
  icon,
  children,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { pulsing, handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-transparent px-3 py-2 text-sm font-semibold text-[var(--hr-text-muted)] transition-all duration-150 hover:border-[var(--hr-border-soft)] hover:bg-[var(--hr-surface-subtle)] hover:text-[var(--hr-text)] active:translate-y-[0.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
        pulsing ? 'hr-accent-soft' : ''
      } ${className}`}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
};

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  children: React.ReactNode;
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  active,
  children,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { pulsing, handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      aria-label={label}
      title={rest.title || label}
      disabled={disabled}
      onClick={handleClick}
      className={`inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl border transition-all duration-130 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? 'border-[var(--hr-border)] hr-accent-soft hr-accent-text shadow-[0_1px_2px_rgba(31,35,46,0.08)]'
          : 'border-transparent text-[var(--hr-text-muted)] hover:border-[var(--hr-border-soft)] hover:bg-[var(--hr-surface-subtle)] hover:text-[var(--hr-text)] active:translate-y-[0.5px]'
      } ${pulsing ? 'ring-2 ring-[var(--hr-accent-soft)]' : ''} ${className}`}
      {...rest}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
};

export const FloatingActionButton: React.FC<BaseButtonProps> = ({
  icon,
  children,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { pulsing, handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`hr-accent-bg hr-btn-shadow inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-2xl px-4 py-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
        pulsing ? 'ring-4 ring-[var(--hr-accent-soft)]' : ''
      } ${className}`}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
};

interface SidebarButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  collapsed?: boolean;
  count?: number;
  hint?: string;
}

export const SidebarButton: React.FC<SidebarButtonProps> = ({
  icon,
  label,
  active,
  collapsed,
  count,
  hint,
  className = '',
  onClick,
  type = 'button',
  ...rest
}) => {
  const { handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      onClick={handleClick}
      title={collapsed ? label : hint}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-[13.5px] font-medium transition-all duration-140 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] ${
        active
          ? 'hr-nav-active font-semibold'
          : 'border-transparent text-[var(--hr-text-muted)] hover:bg-[var(--hr-nav-active-bg)]/55 hover:text-[var(--hr-text)]'
      } ${collapsed ? 'justify-center px-2' : ''} ${className}`}
      {...rest}
    >
      {active && !collapsed && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full bg-[var(--hr-accent)]"
        />
      )}
      <span
        className={`shrink-0 transition-colors ${active ? 'hr-nav-active-icon text-[var(--hr-accent)]' : ''}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left whitespace-nowrap">{label}</span>
          {typeof count === 'number' && count > 0 && (
            <span className="hr-stamp text-[11px]">{count}</span>
          )}
          {hint && !count && (
            <span className="hr-kbd text-[10px] opacity-80">{hint}</span>
          )}
        </>
      )}
    </button>
  );
};

interface ToolbarButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label?: string;
  active?: boolean;
}

export const ToolbarButton: React.FC<ToolbarButtonProps> = ({
  icon,
  label,
  active,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { pulsing, handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      title={rest.title || label}
      className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 text-xs font-semibold transition-all duration-130 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--hr-accent)] disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'border-[var(--hr-border)] hr-accent-soft hr-accent-text shadow-[0_1px_2px_rgba(31,35,46,0.06)]'
          : 'border-transparent text-[var(--hr-text)] hover:border-[var(--hr-border-soft)] hover:bg-[var(--hr-surface-subtle)] active:translate-y-[0.5px]'
      } ${pulsing ? 'ring-1 ring-[var(--hr-accent)]/40' : ''} ${className}`}
      {...rest}
    >
      <span aria-hidden="true">{icon}</span>
      {label && <span>{label}</span>}
    </button>
  );
};

export const ContextualButton: React.FC<BaseButtonProps> = ({
  icon,
  children,
  className = '',
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const { handleClick } = useClickFeedback(onClick);
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-semibold text-[var(--hr-text)] transition-all duration-130 hover:border-[var(--hr-border-soft)] hover:bg-[var(--hr-surface-subtle)] active:translate-y-[0.5px] focus-visible:outline-2 focus-visible:outline-[var(--hr-accent)] disabled:opacity-45 ${className}`}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
};
