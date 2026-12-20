import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { db } from '../database/db';

if (typeof (Promise as unknown as { try?: unknown }).try !== 'function') {
  (Promise as unknown as { try: <T>(fn: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) => Promise<T> }).try = function (fn, ...args) {
    return new Promise((resolve) => {
      resolve(fn(...args));
    });
  };
}

if (typeof (Uint8Array.prototype as unknown as { toHex?: unknown }).toHex !== 'function') {
  Object.defineProperty(Uint8Array.prototype, 'toHex', {
    value: function (this: Uint8Array): string {
      let out = '';
      for (let i = 0; i < this.length; i++) {
        out += this[i].toString(16).padStart(2, '0');
      }
      return out;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

if (typeof window !== 'undefined' && typeof window.ResizeObserver !== 'function') {
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

beforeEach(async () => {
  await db.documents.clear();
  await db.pdfBlobs.clear();
  await db.readingProgress.clear();
  await db.notes.clear();
  await db.bookmarks.clear();
  await db.flashcards.clear();
  await db.readingHistory.clear();
  await db.settings.clear();
  await db.collections.clear();
  await db.tags.clear();
  await db.annotations.clear();
  await db.activityEvents.clear();
  await db.studySessions.clear();
});
