import { invoke, isTauri } from '@tauri-apps/api/core';
import type { LocalFolderNode } from '../../types/holyread';

export interface LaunchPdfEntry {
  id: number;
  fileName: string;
}

export interface LaunchPdfPayload {
  fileName: string;
  buffer: ArrayBuffer;
}

export function isTauriDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  return isTauri();
}

export async function getLaunchPdfPayloads(): Promise<LaunchPdfPayload[]> {
  if (!isTauriDesktop()) return [];
  const entries = await invoke<LaunchPdfEntry[]>('get_launch_pdfs');
  const payloads: LaunchPdfPayload[] = [];
  for (const entry of entries) {
    const buffer = await invoke<ArrayBuffer>('read_launch_pdf', { id: entry.id });
    payloads.push({
      fileName: entry.fileName,
      buffer,
    });
  }
  return payloads;
}

export async function pickLocalFolderDialog(): Promise<string | null> {
  if (!isTauriDesktop()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({
    directory: true,
    multiple: false,
    title: 'Sélectionner un dossier de PDF sur votre PC',
  });
  if (typeof selected === 'string' && selected.trim()) {
    return selected;
  }
  return null;
}

export async function scanLocalFolder(
  rootPath: string,
  includeEmptyFolders = false
): Promise<LocalFolderNode> {
  if (!isTauriDesktop()) {
    throw new Error('Le scan natif de dossier nécessite l’application bureau HolyRead.');
  }
  return await invoke<LocalFolderNode>('scan_local_folder', {
    rootPath,
    includeEmptyFolders,
  });
}

export async function readLocalPdfBytes(filePath: string): Promise<ArrayBuffer> {
  if (!isTauriDesktop()) {
    throw new Error('La lecture directe sur disque nécessite l’application bureau HolyRead.');
  }
  return await invoke<ArrayBuffer>('read_local_pdf_bytes', { filePath });
}

export async function getDesktopFullscreenState(): Promise<boolean> {
  if (isTauriDesktop()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    return await getCurrentWindow().isFullscreen();
  }
  return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
}

export async function setDesktopFullscreen(
  fullscreen: boolean,
  fallbackElement?: HTMLElement | null
): Promise<boolean> {
  if (isTauriDesktop()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    await win.setFullscreen(fullscreen);
    return await win.isFullscreen();
  }

  if (typeof document === 'undefined') return false;
  if (fullscreen) {
    if (!document.fullscreenElement) {
      await (fallbackElement ?? document.documentElement)?.requestFullscreen?.();
    }
    return Boolean(document.fullscreenElement);
  }

  if (document.fullscreenElement) {
    await document.exitFullscreen?.();
  }
  return Boolean(document.fullscreenElement);
}

export async function toggleDesktopFullscreen(
  fallbackElement?: HTMLElement | null
): Promise<boolean> {
  const current = await getDesktopFullscreenState();
  return await setDesktopFullscreen(!current, fallbackElement);
}

export async function minimizeDesktopWindow(): Promise<void> {
  if (!isTauriDesktop()) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeDesktopWindow(): Promise<void> {
  if (isTauriDesktop()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().toggleMaximize();
    return;
  }
  await toggleDesktopFullscreen(document.documentElement).catch(() => {});
}

export async function closeDesktopWindow(): Promise<void> {
  if (!isTauriDesktop()) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().close();
}

