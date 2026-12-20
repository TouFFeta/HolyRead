import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getDesktopFullscreenState,
  getLaunchPdfPayloads,
  isTauriDesktop,
  setDesktopFullscreen,
  toggleDesktopFullscreen,
} from '../services/desktop/tauriBridge';

const setGlobalTauriFlag = (value: boolean | undefined) => {
  const g = globalThis as unknown as { isTauri?: boolean };
  if (value === undefined) {
    delete g.isTauri;
  } else {
    g.isTauri = value;
  }
};

describe('Passerelle Bureau Tauri v2 (tauriBridge)', () => {
  afterEach(() => {
    setGlobalTauriFlag(undefined);
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('retourne false sur le web / jsdom et liste aucun PDF de lancement hors Tauri', async () => {
    setGlobalTauriFlag(undefined);
    expect(isTauriDesktop()).toBe(false);
    await expect(getLaunchPdfPayloads()).resolves.toEqual([]);
    await expect(getDesktopFullscreenState()).resolves.toBe(false);
  });

  it('bascule le plein écran via fallback DOM lorsque non exécuté dans Tauri', async () => {
    setGlobalTauriFlag(undefined);
    const el = document.createElement('div');
    let fsEl: Element | null = null;

    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fsEl,
    });

    el.requestFullscreen = vi.fn().mockImplementation(async () => {
      fsEl = el;
    });
    document.exitFullscreen = vi.fn().mockImplementation(async () => {
      fsEl = null;
    });

    expect(await toggleDesktopFullscreen(el)).toBe(true);
    expect(el.requestFullscreen).toHaveBeenCalledTimes(1);

    expect(await setDesktopFullscreen(false, el)).toBe(false);
    expect(document.exitFullscreen).toHaveBeenCalledTimes(1);
  });
});
