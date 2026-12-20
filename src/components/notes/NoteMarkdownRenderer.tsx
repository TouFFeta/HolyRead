import React from 'react';
import {
  Bold,
  Code,
  Heading2,
  Italic,
  Link2,
  List,
  Quote,
} from 'lucide-react';

interface NoteFormattingToolbarProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (next: string) => void;
}

export const NoteFormattingToolbar: React.FC<NoteFormattingToolbarProps> = ({
  textareaRef,
  value,
  onChange,
}) => {
  const applyWrap = (before: string, after: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const applyLinePrefix = (prefix: string) => {
    const el = textareaRef.current;
    const pos = el?.selectionStart ?? value.length;
    const lineStart = value.lastIndexOf('\n', pos - 1) + 1;
    const next = `${value.slice(0, lineStart)}${prefix}${value.slice(lineStart)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      el?.focus();
    });
  };

  const buttons = [
    { label: 'Titre', icon: <Heading2 className="h-3.5 w-3.5" />, action: () => applyLinePrefix('## ') },
    { label: 'Gras', icon: <Bold className="h-3.5 w-3.5" />, action: () => applyWrap('**', '**', 'texte') },
    { label: 'Italique', icon: <Italic className="h-3.5 w-3.5" />, action: () => applyWrap('*', '*', 'texte') },
    { label: 'Liste', icon: <List className="h-3.5 w-3.5" />, action: () => applyLinePrefix('- ') },
    { label: 'Citation', icon: <Quote className="h-3.5 w-3.5" />, action: () => applyLinePrefix('> ') },
    { label: 'Formule / Code', icon: <Code className="h-3.5 w-3.5" />, action: () => applyWrap('`', '`', 'f(x)') },
    { label: 'Lien', icon: <Link2 className="h-3.5 w-3.5" />, action: () => applyWrap('[', '](https://)', 'source') },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 rounded-t-xl border-2 border-b-0 border-[var(--hr-border)] bg-[var(--hr-surface-subtle)] px-2 py-1">
      {buttons.map((b) => (
        <button
          key={b.label}
          type="button"
          title={b.label}
          aria-label={b.label}
          onClick={b.action}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-[var(--hr-text-muted)] hover:border-[var(--hr-border)] hover:bg-[var(--hr-surface)] hover:text-[var(--hr-text)]"
        >
          {b.icon}
        </button>
      ))}
    </div>
  );
};

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Safe pure React inline parser: **bold**, *italic*, `code`, [label](https://...)
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={keyIdx++} className="font-bold text-[var(--hr-text)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={keyIdx++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={keyIdx++}
          className="rounded border border-[var(--hr-border-soft)] bg-[var(--hr-surface-subtle)] px-1.5 py-0.5 font-mono text-[0.88em] text-[var(--hr-text)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const m = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (m) {
        tokens.push(
          <a
            key={keyIdx++}
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="hr-accent-text font-semibold underline underline-offset-2"
          >
            {m[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export const NoteMarkdownRenderer: React.FC<{ content: string; compact?: boolean }> = ({
  content,
  compact = false,
}) => {
  if (!content.trim()) {
    return <p className="text-xs italic text-[var(--hr-text-muted)]">Aucun contenu</p>;
  }

  const lines = content.split('\n');
  return (
    <div className={`space-y-1.5 ${compact ? 'text-xs' : 'text-sm'} leading-relaxed text-[var(--hr-text-muted)]`}>
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className="font-bold text-[var(--hr-text)]">
              {renderInlineFormatting(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          const text = trimmed.startsWith('## ') ? trimmed.slice(3) : trimmed.slice(2);
          return (
            <h3 key={i} className="text-[1.05em] font-bold text-[var(--hr-text)]">
              {renderInlineFormatting(text)}
            </h3>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={i}
              className="rounded-lg border-l-4 border-[var(--hr-accent)] bg-[var(--hr-surface-subtle)] px-3 py-1.5 italic text-[var(--hr-text)]"
            >
              {renderInlineFormatting(trimmed.slice(2))}
            </blockquote>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--hr-text)]" />
              <span>{renderInlineFormatting(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
};
