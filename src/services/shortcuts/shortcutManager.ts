export type ShortcutScope = 'global' | 'reader';

export type ShortcutActionId =
  | 'openPdf'
  | 'globalSearch'
  | 'focusMode'
  | 'fullscreen'
  | 'helpShortcuts'
  | 'prevPage'
  | 'nextPage'
  | 'scrollOrTurnPrev'
  | 'scrollOrTurnNext'
  | 'firstPage'
  | 'lastPage'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomReset'
  | 'fitWidth'
  | 'fitPage'
  | 'rotate'
  | 'findInPdf'
  | 'toggleBookmark'
  | 'quickNote'
  | 'closeTab'
  | 'escape';

export interface ShortcutDefinition {
  id: ShortcutActionId;
  scope: ShortcutScope;
  label: string;
  description: string;
  defaultCombo: string;
  secondaryCombos?: string[];
  allowInInput?: boolean;
}

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  // Global shortcuts
  {
    id: 'openPdf',
    scope: 'global',
    label: 'Ouvrir / Importer un PDF',
    description: 'Ouvre le sélecteur de fichiers PDF',
    defaultCombo: 'Ctrl+O',
    allowInInput: true,
  },
  {
    id: 'globalSearch',
    scope: 'global',
    label: 'Recherche globale',
    description: 'Chercher dans les PDF, notes, fiches et signets',
    defaultCombo: 'Ctrl+K',
    allowInInput: true,
  },
  {
    id: 'focusMode',
    scope: 'global',
    label: 'Mode Focus',
    description: 'Masque la barre latérale pour lire sans distraction',
    defaultCombo: 'F10',
    allowInInput: true,
  },
  {
    id: 'fullscreen',
    scope: 'global',
    label: 'Plein écran',
    description: 'Passe le lecteur en plein écran',
    defaultCombo: 'F11',
    allowInInput: true,
  },
  {
    id: 'helpShortcuts',
    scope: 'global',
    label: 'Aide raccourcis',
    description: 'Affiche cette fiche bristol des raccourcis',
    defaultCombo: '?',
    secondaryCombos: ['Ctrl+/'],
  },

  // Reader shortcuts
  {
    id: 'prevPage',
    scope: 'reader',
    label: 'Page précédente',
    description: 'Recule d’une page (aussi PageUp)',
    defaultCombo: 'ArrowLeft',
    secondaryCombos: ['PageUp'],
  },
  {
    id: 'nextPage',
    scope: 'reader',
    label: 'Page suivante',
    description: 'Avance d’une page (aussi PageDown)',
    defaultCombo: 'ArrowRight',
    secondaryCombos: ['PageDown'],
  },
  {
    id: 'scrollOrTurnPrev',
    scope: 'reader',
    label: 'Défiler vers le haut / Page préc.',
    description: 'Défile vers le haut et change de page en haut de page',
    defaultCombo: 'ArrowUp',
  },
  {
    id: 'scrollOrTurnNext',
    scope: 'reader',
    label: 'Défiler vers le bas / Page suiv.',
    description: 'Défile vers le bas et change de page en fin de page',
    defaultCombo: 'ArrowDown',
  },
  {
    id: 'firstPage',
    scope: 'reader',
    label: 'Première page',
    description: 'Aller au début du document',
    defaultCombo: 'Home',
  },
  {
    id: 'lastPage',
    scope: 'reader',
    label: 'Dernière page',
    description: 'Aller à la fin du document',
    defaultCombo: 'End',
  },
  {
    id: 'zoomIn',
    scope: 'reader',
    label: 'Zoomer',
    description: 'Augmente le niveau de zoom du PDF',
    defaultCombo: 'Ctrl++',
    secondaryCombos: ['Ctrl+='],
    allowInInput: true,
  },
  {
    id: 'zoomOut',
    scope: 'reader',
    label: 'Dézoomer',
    description: 'Réduit le niveau de zoom du PDF',
    defaultCombo: 'Ctrl+-',
    allowInInput: true,
  },
  {
    id: 'zoomReset',
    scope: 'reader',
    label: 'Zoom 100 %',
    description: 'Réinitialise le zoom à taille réelle (100 %)',
    defaultCombo: 'Ctrl+0',
    allowInInput: true,
  },
  {
    id: 'fitWidth',
    scope: 'reader',
    label: 'Ajuster à la largeur',
    description: 'Adapte la page à la largeur de la fenêtre',
    defaultCombo: 'Ctrl+1',
    allowInInput: true,
  },
  {
    id: 'fitPage',
    scope: 'reader',
    label: 'Ajuster à la page entière',
    description: 'Affiche la page complète dans l’espace visible',
    defaultCombo: 'Ctrl+2',
    allowInInput: true,
  },
  {
    id: 'rotate',
    scope: 'reader',
    label: 'Pivoter de 90°',
    description: 'Tourne les pages de 90 degrés dans le sens horaire',
    defaultCombo: 'R',
  },
  {
    id: 'findInPdf',
    scope: 'reader',
    label: 'Rechercher dans le PDF',
    description: 'Ouvre la barre de recherche interne (Entrée / Maj+Entrée)',
    defaultCombo: 'Ctrl+F',
    allowInInput: true,
  },
  {
    id: 'toggleBookmark',
    scope: 'reader',
    label: 'Ajouter / retirer un signet',
    description: 'Bascule le signet sur la page courante',
    defaultCombo: 'Ctrl+B',
    allowInInput: true,
  },
  {
    id: 'quickNote',
    scope: 'reader',
    label: 'Nouvelle note liée à la page',
    description: 'Ouvre le panneau Notes et place le curseur dans le titre',
    defaultCombo: 'Ctrl+N',
    allowInInput: true,
  },
  {
    id: 'closeTab',
    scope: 'reader',
    label: 'Fermer l’onglet PDF actif',
    description: 'Ferme le document ouvert dans l’onglet courant',
    defaultCombo: 'Ctrl+W',
    allowInInput: true,
  },
  {
    id: 'escape',
    scope: 'reader',
    label: 'Quitter / Fermer',
    description: 'Quitte le plein écran, le mode focus ou ferme un panneau',
    defaultCombo: 'Escape',
    allowInInput: true,
  },
];

export type ShortcutMap = Record<ShortcutActionId, string>;

export const DEFAULT_SHORTCUTS: ShortcutMap = SHORTCUT_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def.defaultCombo;
    return acc;
  },
  {} as ShortcutMap
);

const KEY_ALIASES: Record<string, string> = {
  esc: 'Escape',
  escape: 'Escape',
  ' ': 'Space',
  spacebar: 'Space',
  left: 'ArrowLeft',
  arrowleft: 'ArrowLeft',
  right: 'ArrowRight',
  arrowright: 'ArrowRight',
  up: 'ArrowUp',
  arrowup: 'ArrowUp',
  down: 'ArrowDown',
  arrowdown: 'ArrowDown',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  home: 'Home',
  end: 'End',
  plus: '+',
  add: '+',
  equal: '=',
  minus: '-',
  subtract: '-',
  slash: '/',
  question: '?',
};

function normalizeKeyToken(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower];
  if (trimmed.length === 1) {
    return trimmed.toUpperCase();
  }
  if (/^f\d{1,2}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Normalizes a shortcut string such as "ctrl+shift+k" or "Ctrl++" into a canonical form.
 */
export function normalizeCombo(combo: string): string {
  const raw = combo.trim();
  if (!raw) return '';

  // Special case where trailing '+' is the key itself (e.g. "Ctrl++" or "+")
  let hasTrailingPlus = false;
  let working = raw;
  if (working === '+') {
    return '+';
  }
  if (working.endsWith('++')) {
    hasTrailingPlus = true;
    working = working.slice(0, -1); // leave trailing '+' stripped into empty token below
  }

  const parts = working
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);

  if (hasTrailingPlus) {
    parts.push('+');
  }

  let ctrl = false;
  let alt = false;
  let shift = false;
  let mainKey = '';

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === 'ctrl' || lower === 'control' || lower === 'meta' || lower === 'cmd') {
      ctrl = true;
    } else if (lower === 'alt' || lower === 'option') {
      alt = true;
    } else if (lower === 'shift' || lower === 'maj') {
      shift = true;
    } else {
      mainKey = normalizeKeyToken(part);
    }
  }

  if (!mainKey) return '';

  const tokens: string[] = [];
  if (ctrl) tokens.push('Ctrl');
  if (alt) tokens.push('Alt');
  if (shift && mainKey !== '?' && mainKey !== '+') tokens.push('Shift');
  tokens.push(mainKey);
  return tokens.join('+');
}

export interface KeyEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  target?: EventTarget | null;
}

const MODIFIER_ONLY_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'NumLock']);

/**
 * Converts a keyboard event into a normalized shortcut combo string.
 * Returns null if the user only pressed a modifier key.
 */
export function eventToCombo(e: KeyEventLike): string | null {
  if (!e.key || MODIFIER_ONLY_KEYS.has(e.key)) return null;

  const ctrl = Boolean(e.ctrlKey || e.metaKey);
  const alt = Boolean(e.altKey);
  let shift = Boolean(e.shiftKey);
  let key = e.key;

  // Handle AZERTY / keyboard layout quirks for +, =, -, 0, 1, 2, / when Ctrl is pressed
  if (ctrl && e.code) {
    if (e.code === 'Digit0' || e.code === 'Numpad0') key = '0';
    else if (e.code === 'Digit1' || e.code === 'Numpad1') key = '1';
    else if (e.code === 'Digit2' || e.code === 'Numpad2') key = '2';
    else if (e.code === 'NumpadAdd' || e.code === 'Equal') key = e.key === '+' ? '+' : '=';
    else if (e.code === 'NumpadSubtract' || e.code === 'Minus') key = '-';
    else if (e.code === 'Slash' || e.code === 'NumpadDivide') key = '/';
  }

  // '?' is often produced via Shift+',' on AZERTY or Shift+'/' on QWERTY
  if (key === '?') {
    shift = false;
  }
  if (key === '+' && ctrl) {
    shift = false;
  }

  const normalizedKey = normalizeKeyToken(key);
  if (!normalizedKey) return null;

  const tokens: string[] = [];
  if (ctrl) tokens.push('Ctrl');
  if (alt) tokens.push('Alt');
  if (shift && normalizedKey !== '?' && normalizedKey !== '+') tokens.push('Shift');
  tokens.push(normalizedKey);
  return tokens.join('+');
}

/**
 * Checks whether a keyboard event matches the target shortcut combo (including optional secondary combos).
 */
export function matchesShortcut(
  e: KeyEventLike,
  configuredCombo: string,
  secondaryCombos: string[] = []
): boolean {
  const actual = eventToCombo(e);
  if (!actual) return false;

  const candidates = [configuredCombo, ...secondaryCombos]
    .map(normalizeCombo)
    .filter(Boolean);

  // Special tolerance for Ctrl+= / Ctrl++ (AZERTY & QWERTY zoom-in)
  if (candidates.includes('Ctrl++') && !candidates.includes('Ctrl+=')) {
    candidates.push('Ctrl+=');
  }
  // Also allow Shift+? or Ctrl+Shift+/ for help
  if (candidates.includes('?') && actual === 'Shift+?') {
    return true;
  }

  return candidates.includes(actual);
}

/**
 * Returns true if the event target is a text input / editable area where typing should not trigger single-key shortcuts.
 */
export function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const el = target as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable || el.getAttribute?.('contenteditable') === 'true') return true;
  return false;
}

/**
 * Returns true when a shortcut should run even if focus is inside an editable element.
 */
export function isAllowedWhileEditing(e: KeyEventLike, definition?: ShortcutDefinition): boolean {
  if (e.key === 'Escape') return true;
  if (e.ctrlKey || e.metaKey || e.altKey) {
    // Do not hijack standard text-editing combos unless explicitly bound by HolyRead
    return Boolean(definition?.allowInInput);
  }
  if (/^F\d{1,2}$/i.test(e.key)) return true;
  return false;
}

const DISPLAY_TOKEN_FR: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Escape: 'Échap',
  PageUp: 'Page ↑',
  PageDown: 'Page ↓',
  Home: 'Début',
  End: 'Fin',
  Space: 'Espace',
  Shift: 'Maj',
};

export function formatShortcutLabel(combo: string): string {
  const normalized = normalizeCombo(combo);
  if (!normalized) return combo;
  if (normalized === 'Ctrl++') return 'Ctrl + +';

  const parts = normalized.split('+');
  return parts.map((p) => DISPLAY_TOKEN_FR[p] ?? p).join(' + ');
}

export function getShortcutParts(combo: string): string[] {
  const normalized = normalizeCombo(combo);
  if (!normalized) return [];
  if (normalized === 'Ctrl++') return ['Ctrl', '+'];
  return normalized.split('+').map((p) => DISPLAY_TOKEN_FR[p] ?? p);
}

/**
 * Detects whether a proposed combo conflicts with another shortcut in the same or global scope.
 */
export function findShortcutConflict(
  actionId: ShortcutActionId,
  proposedCombo: string,
  currentMap: ShortcutMap
): ShortcutDefinition | null {
  const normalizedProposed = normalizeCombo(proposedCombo);
  if (!normalizedProposed) return null;

  const targetDef = SHORTCUT_DEFINITIONS.find((d) => d.id === actionId);
  if (!targetDef) return null;

  for (const def of SHORTCUT_DEFINITIONS) {
    if (def.id === actionId) continue;
    // Global conflicts with everything; reader only conflicts with global or reader
    const scopesOverlap =
      targetDef.scope === 'global' || def.scope === 'global' || targetDef.scope === def.scope;
    if (!scopesOverlap) continue;

    const existingNorm = normalizeCombo(currentMap[def.id] ?? def.defaultCombo);
    if (existingNorm === normalizedProposed) {
      return def;
    }
  }
  return null;
}

export function mergeShortcuts(partial?: Partial<Record<ShortcutActionId, string>>): ShortcutMap {
  return {
    ...DEFAULT_SHORTCUTS,
    ...(partial ?? {}),
  };
}
