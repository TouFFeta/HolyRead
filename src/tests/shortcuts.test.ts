import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  eventToCombo,
  findShortcutConflict,
  formatShortcutLabel,
  getShortcutParts,
  isAllowedWhileEditing,
  isEditableTarget,
  matchesShortcut,
  normalizeCombo,
  SHORTCUT_DEFINITIONS,
} from '../services/shortcuts/shortcutManager';
import { settingsService } from '../services/storage/settingsService';

describe('ShortcutManager — Normalisation, Matching, Gardes & Conflits', () => {
  it('normalise les combinaisons clavier (ctrl, cmd, maj, flèches, +)', () => {
    expect(normalizeCombo('ctrl+o')).toBe('Ctrl+O');
    expect(normalizeCombo('cmd+shift+k')).toBe('Ctrl+Shift+K');
    expect(normalizeCombo('Ctrl++')).toBe('Ctrl++');
    expect(normalizeCombo('esc')).toBe('Escape');
    expect(normalizeCombo('left')).toBe('ArrowLeft');
    expect(normalizeCombo('?')).toBe('?');
  });

  it('convertit un KeyboardEvent en combo normalisé et ignore les modificateurs seuls', () => {
    expect(eventToCombo({ key: 'Control', ctrlKey: true })).toBeNull();
    expect(eventToCombo({ key: 'Shift', shiftKey: true })).toBeNull();
    expect(eventToCombo({ key: 'o', ctrlKey: true })).toBe('Ctrl+O');
    expect(eventToCombo({ key: '=', code: 'Equal', ctrlKey: true })).toBe('Ctrl+=');
    expect(eventToCombo({ key: '+', code: 'NumpadAdd', ctrlKey: true })).toBe('Ctrl++');
    expect(eventToCombo({ key: '?', shiftKey: true })).toBe('?');
    expect(eventToCombo({ key: 'ArrowLeft' })).toBe('ArrowLeft');
  });

  it('fait correspondre Ctrl++ avec Ctrl+= et ? avec Maj+?', () => {
    expect(matchesShortcut({ key: '=', code: 'Equal', ctrlKey: true }, 'Ctrl++')).toBe(true);
    expect(matchesShortcut({ key: '+', code: 'NumpadAdd', ctrlKey: true }, 'Ctrl++')).toBe(true);
    expect(matchesShortcut({ key: '?', shiftKey: true }, '?')).toBe(true);
    expect(matchesShortcut({ key: '/', ctrlKey: true }, '?', ['Ctrl+/'])).toBe(true);
    expect(matchesShortcut({ key: 'PageDown' }, 'ArrowRight', ['PageDown'])).toBe(true);
  });

  it('bloque les raccourcis simples dans les champs éditables tout en autorisant Échap, F10 et Ctrl+O', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const div = document.createElement('div');
    const editableDiv = document.createElement('div');
    editableDiv.setAttribute('contenteditable', 'true');

    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(textarea)).toBe(true);
    expect(isEditableTarget(editableDiv)).toBe(true);
    expect(isEditableTarget(div)).toBe(false);

    const rotateDef = SHORTCUT_DEFINITIONS.find((d) => d.id === 'rotate');
    const openPdfDef = SHORTCUT_DEFINITIONS.find((d) => d.id === 'openPdf');
    const focusDef = SHORTCUT_DEFINITIONS.find((d) => d.id === 'focusMode');

    expect(isAllowedWhileEditing({ key: 'r' }, rotateDef)).toBe(false);
    expect(isAllowedWhileEditing({ key: 'Escape' }, rotateDef)).toBe(true);
    expect(isAllowedWhileEditing({ key: 'F10' }, focusDef)).toBe(true);
    expect(isAllowedWhileEditing({ key: 'o', ctrlKey: true }, openPdfDef)).toBe(true);
  });

  it('détecte les conflits dans la même portée ou avec les raccourcis globaux', () => {
    const conflict = findShortcutConflict('nextPage', 'Ctrl+O', DEFAULT_SHORTCUTS);
    expect(conflict?.id).toBe('openPdf');

    const readerConflict = findShortcutConflict('nextPage', 'ArrowLeft', DEFAULT_SHORTCUTS);
    expect(readerConflict?.id).toBe('prevPage');

    const noConflict = findShortcutConflict('rotate', 'Alt+R', DEFAULT_SHORTCUTS);
    expect(noConflict).toBeNull();
  });

  it('formate les libellés et touches en français', () => {
    expect(formatShortcutLabel('ArrowLeft')).toBe('←');
    expect(formatShortcutLabel('Escape')).toBe('Échap');
    expect(formatShortcutLabel('Ctrl++')).toBe('Ctrl + +');
    expect(getShortcutParts('Ctrl+Shift+N')).toEqual(['Ctrl', 'Maj', 'N']);
  });
});

describe('Persistance des raccourcis clavier dans IndexedDB', () => {
  it('sauvegarde et restaure les raccourcis personnalisés via settingsService', async () => {
    const initial = await settingsService.getSettings();
    expect(initial.shortcuts?.openPdf).toBe('Ctrl+O');
    expect(initial.shortcuts?.toggleBookmark).toBe('Ctrl+B');

    const updated = await settingsService.updateSettings({
      shortcuts: {
        ...DEFAULT_SHORTCUTS,
        rotate: 'Alt+R',
        toggleBookmark: 'Ctrl+D',
      },
    });
    expect(updated.shortcuts?.rotate).toBe('Alt+R');
    expect(updated.shortcuts?.toggleBookmark).toBe('Ctrl+D');
    expect(updated.shortcuts?.openPdf).toBe('Ctrl+O');

    const reloaded = await settingsService.getSettings();
    expect(reloaded.shortcuts?.rotate).toBe('Alt+R');
    expect(reloaded.shortcuts?.toggleBookmark).toBe('Ctrl+D');

    const reset = await settingsService.resetSettings();
    expect(reset.shortcuts?.rotate).toBe('R');
    expect(reset.shortcuts?.toggleBookmark).toBe('Ctrl+B');
  });

  it('couvre tous les raccourcis par défaut de SHORTCUT_DEFINITIONS et leur garde en champ texte', () => {
    const sampleEventForCombo = (combo: string): { key: string; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean } => {
      if (combo === 'Ctrl++') {
        return { key: '+', ctrlKey: true };
      }
      const parts = combo.split('+');
      const key = parts[parts.length - 1];
      return {
        key: key.length === 1 && /[A-Z]/.test(key) ? key.toLowerCase() : key,
        ctrlKey: parts.includes('Ctrl'),
        shiftKey: parts.includes('Shift'),
        altKey: parts.includes('Alt'),
      };
    };

    expect(SHORTCUT_DEFINITIONS.length).toBe(22);

    for (const def of SHORTCUT_DEFINITIONS) {
      const defaultCombo = DEFAULT_SHORTCUTS[def.id];
      expect(defaultCombo).toBe(def.defaultCombo);
      const ev = sampleEventForCombo(defaultCombo);
      expect(matchesShortcut(ev, defaultCombo, def.secondaryCombos)).toBe(true);

      if (def.allowInInput || def.id === 'escape') {
        expect(isAllowedWhileEditing(ev, def)).toBe(true);
      } else {
        expect(isAllowedWhileEditing(ev, def)).toBe(false);
      }
    }
  });
});
