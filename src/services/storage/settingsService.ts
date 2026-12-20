import {
  db,
  DEFAULT_MODULES_VISIBILITY,
  DEFAULT_SETTINGS,
  DEFAULT_TOOLBAR_VISIBILITY,
  ensureDefaultSettings,
  withStorageGuard,
} from '../../database/db';
import type { AppSettings } from '../../types/holyread';
import { DEFAULT_SHORTCUTS } from '../shortcuts/shortcutManager';

export const settingsService = {
  async getSettings(): Promise<AppSettings> {
    return ensureDefaultSettings();
  },

  async updateSettings(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
    const current = await ensureDefaultSettings();
    const next: AppSettings = {
      ...current,
      ...patch,
      toolbarVisibility: {
        ...DEFAULT_TOOLBAR_VISIBILITY,
        ...(current.toolbarVisibility ?? {}),
        ...(patch.toolbarVisibility ?? {}),
      },
      modulesVisibility: {
        ...DEFAULT_MODULES_VISIBILITY,
        ...(current.modulesVisibility ?? {}),
        ...(patch.modulesVisibility ?? {}),
      },
      shortcuts: {
        ...DEFAULT_SHORTCUTS,
        ...(current.shortcuts ?? {}),
        ...(patch.shortcuts ?? {}),
      },
      id: 'user-settings',
    };
    await withStorageGuard(() => db.settings.put(next));
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('holyread-theme', next.theme);
      } catch {
        // ignore
      }
    }
    return next;
  },

  async resetAppearanceSettings(): Promise<AppSettings> {
    return this.updateSettings({
      theme: DEFAULT_SETTINGS.theme,
      visualStyle: DEFAULT_SETTINGS.visualStyle,
      paperPreset: DEFAULT_SETTINGS.paperPreset,
      paperCrumpleIntensity: DEFAULT_SETTINGS.paperCrumpleIntensity,
      showNotebookMargin: DEFAULT_SETTINGS.showNotebookMargin,
      showNotebookLines: DEFAULT_SETTINGS.showNotebookLines,
      pdfPageTint: DEFAULT_SETTINGS.pdfPageTint,
      animationIntensity: DEFAULT_SETTINGS.animationIntensity,
      readerToolbarPosition: DEFAULT_SETTINGS.readerToolbarPosition,
      sidebarMode: DEFAULT_SETTINGS.sidebarMode,
      defaultReadingMode: DEFAULT_SETTINGS.defaultReadingMode,
      toolbarVisibility: { ...DEFAULT_TOOLBAR_VISIBILITY },
      modulesVisibility: { ...DEFAULT_MODULES_VISIBILITY },
      accentColor: DEFAULT_SETTINGS.accentColor,
      density: DEFAULT_SETTINGS.density,
      reduceAnimations: DEFAULT_SETTINGS.reduceAnimations,
      uiScale: DEFAULT_SETTINGS.uiScale,
    });
  },

  async resetSettings(): Promise<AppSettings> {
    await withStorageGuard(() => db.settings.put(DEFAULT_SETTINGS));
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('holyread-theme', DEFAULT_SETTINGS.theme);
      } catch {
        // ignore
      }
    }
    return DEFAULT_SETTINGS;
  },
};
