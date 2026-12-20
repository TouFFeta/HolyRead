import * as pdfjsLib from 'pdfjs-dist';
import type {
  PDFDocumentProxy,
  PDFPageProxy,
  RenderTask,
  PageViewport,
} from 'pdfjs-dist';
import type { PdfOutlineItem, PdfSearchMatch } from '../../types/holyread';
import { calculateCrispPdfResolution } from './pdfResolutionCalculator';
import type { ZoomMode } from '../../types/holyread';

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

let workerConfigured = false;
const loadingTasks = new WeakMap<PDFDocumentProxy, ReturnType<typeof pdfjsLib.getDocument>>();

const MAX_TEXT_CACHE_ENTRIES = 500;
let nextDocCacheSeq = 1;
const docCacheIds = new WeakMap<PDFDocumentProxy, string>();
const pageTextLruCache = new Map<string, string>();

function getDocCacheId(pdfDoc: PDFDocumentProxy): string {
  let id = docCacheIds.get(pdfDoc);
  if (!id) {
    id = `pdf_${nextDocCacheSeq++}`;
    docCacheIds.set(pdfDoc, id);
  }
  return id;
}

function getCachedPageText(cacheKey: string): string | undefined {
  const cached = pageTextLruCache.get(cacheKey);
  if (cached === undefined) return undefined;
  // Refresh LRU order (move to most recently used)
  pageTextLruCache.delete(cacheKey);
  pageTextLruCache.set(cacheKey, cached);
  return cached;
}

function setCachedPageText(cacheKey: string, text: string): void {
  if (pageTextLruCache.has(cacheKey)) {
    pageTextLruCache.delete(cacheKey);
  } else if (pageTextLruCache.size >= MAX_TEXT_CACHE_ENTRIES) {
    const oldestKey = pageTextLruCache.keys().next().value;
    if (oldestKey !== undefined) {
      pageTextLruCache.delete(oldestKey);
    }
  }
  pageTextLruCache.set(cacheKey, text);
}

export function clearPdfTextCache(): void {
  pageTextLruCache.clear();
}

export function getPdfTextCacheSize(): number {
  return pageTextLruCache.size;
}

export function configurePdfWorker(): void {
  if (workerConfigured) return;
  if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
  }
  workerConfigured = true;
}

export async function loadPdfDocument(buffer: ArrayBuffer): Promise<PDFDocumentProxy> {
  configurePdfWorker();
  // Always clone ArrayBuffer before handing to PDF.js worker to prevent detached-buffer issues
  const copy = buffer.slice(0);
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(copy),
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;
  loadingTasks.set(doc, loadingTask);
  return doc;
}

export async function destroyPdfDocument(pdfDoc: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!pdfDoc) return;
  const docCacheId = docCacheIds.get(pdfDoc);
  if (docCacheId) {
    const prefix = `${docCacheId}:`;
    for (const key of pageTextLruCache.keys()) {
      if (key.startsWith(prefix)) {
        pageTextLruCache.delete(key);
      }
    }
    docCacheIds.delete(pdfDoc);
  }
  try {
    await pdfDoc.cleanup();
  } catch {
    // ignore
  }
  const task = loadingTasks.get(pdfDoc);
  if (task) {
    try {
      await task.destroy();
    } catch {
      // ignore
    }
    loadingTasks.delete(pdfDoc);
  }
}

export async function extractPdfMetadata(pdfDoc: PDFDocumentProxy): Promise<{
  title: string | null;
  pageCount: number;
}> {
  let title: string | null = null;
  try {
    const meta = await pdfDoc.getMetadata();
    const info = meta?.info as Record<string, unknown> | undefined;
    if (info && typeof info.Title === 'string' && info.Title.trim().length > 0) {
      title = info.Title.trim();
    }
  } catch {
    // Some PDFs lack valid metadata dictionaries
  }
  return {
    title,
    pageCount: pdfDoc.numPages,
  };
}

export async function extractPdfOutline(pdfDoc: PDFDocumentProxy): Promise<PdfOutlineItem[]> {
  try {
    const outline = await pdfDoc.getOutline();
    if (!outline || outline.length === 0) return [];

    const resolveDestToPage = async (dest: unknown): Promise<number | null> => {
      try {
        let explicitDest: unknown[] | null = null;
        if (typeof dest === 'string') {
          explicitDest = (await pdfDoc.getDestination(dest)) as unknown[] | null;
        } else if (Array.isArray(dest)) {
          explicitDest = dest;
        }
        if (!explicitDest || explicitDest.length === 0) return null;
        const ref = explicitDest[0];
        if (typeof ref === 'number') {
          return ref + 1;
        }
        if (ref && typeof ref === 'object') {
          const pageIdx = await pdfDoc.getPageIndex(ref as never);
          return pageIdx + 1;
        }
      } catch {
        return null;
      }
      return null;
    };

    const mapItems = async (
      rawItems: Awaited<ReturnType<PDFDocumentProxy['getOutline']>>
    ): Promise<PdfOutlineItem[]> => {
      if (!rawItems) return [];
      const result: PdfOutlineItem[] = [];
      for (const item of rawItems) {
        const pageNumber = await resolveDestToPage(item.dest);
        const children = item.items ? await mapItems(item.items) : [];
        result.push({
          title: item.title?.trim() || 'Section sans titre',
          pageNumber,
          items: children,
        });
      }
      return result;
    };

    return await mapItems(outline);
  } catch {
    return [];
  }
}

export async function generatePageThumbnail(
  pdfDoc: PDFDocumentProxy,
  pageNumber = 1,
  targetWidth = 280
): Promise<string | undefined> {
  try {
    const page = await pdfDoc.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, targetWidth / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return undefined;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  } catch {
    return undefined;
  }
}

export interface RenderedPageHandle {
  cancel: () => void;
  promise: Promise<{ viewport: PageViewport; cssWidth: number; cssHeight: number }>;
}

export function renderPdfPageToCanvasAndTextLayer(params: {
  page: PDFPageProxy;
  canvas: HTMLCanvasElement;
  textLayerEl: HTMLDivElement | null;
  rotationDeg: number;
  viewportWidthCss: number;
  viewportHeightCss: number;
  zoom: number;
  zoomMode: ZoomMode;
  devicePixelRatio: number;
  showTextLayer: boolean;
  searchHighlightQuery?: string;
}): RenderedPageHandle {
  const {
    page,
    canvas,
    textLayerEl,
    rotationDeg,
    viewportWidthCss,
    viewportHeightCss,
    zoom,
    zoomMode,
    devicePixelRatio,
    showTextLayer,
    searchHighlightQuery,
  } = params;

  const baseViewport = page.getViewport({ scale: 1, rotation: 0 });
  const resolution = calculateCrispPdfResolution({
    pageWidthPt: baseViewport.width,
    pageHeightPt: baseViewport.height,
    rotationDeg,
    viewportWidthCss,
    viewportHeightCss,
    zoom,
    zoomMode,
    devicePixelRatio,
  });

  const combinedRotation = (page.rotate + rotationDeg) % 360;
  const displayViewport = page.getViewport({
    scale: resolution.effectiveScale,
    rotation: combinedRotation,
  });
  const renderViewport = page.getViewport({
    scale: resolution.renderScale,
    rotation: combinedRotation,
  });

  let renderTask: RenderTask | null = null;
  let textLayerInstance: pdfjsLib.TextLayer | null = null;
  let cancelled = false;

  const promise = (async () => {
    if (cancelled) {
      throw new pdfjsLib.RenderingCancelledException('Render cancelled');
    }

    canvas.width = resolution.pixelWidth;
    canvas.height = resolution.pixelHeight;
    canvas.style.width = `${resolution.cssWidth}px`;
    canvas.style.height = `${resolution.cssHeight}px`;
    canvas.style.transform = 'none';
    canvas.style.imageRendering = 'auto';

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Impossible d’initialiser le contexte 2D Canvas.');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    renderTask = page.render({
      canvas,
      canvasContext: ctx,
      viewport: renderViewport,
    });

    await renderTask.promise;

    if (cancelled) {
      throw new pdfjsLib.RenderingCancelledException('Render cancelled');
    }

    if (textLayerEl) {
      textLayerEl.innerHTML = '';
      if (showTextLayer) {
        pdfjsLib.setLayerDimensions(textLayerEl, displayViewport);
        textLayerEl.style.setProperty('--total-scale-factor', String(displayViewport.scale));
        const textContent = await page.getTextContent();
        if (cancelled) {
          throw new pdfjsLib.RenderingCancelledException('Render cancelled');
        }
        textLayerInstance = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textLayerEl,
          viewport: displayViewport,
        });
        await textLayerInstance.render();

        if (searchHighlightQuery && searchHighlightQuery.trim().length > 0) {
          applySearchHighlightsToTextLayer(textLayerEl, searchHighlightQuery.trim());
        }
      }
    }

    return {
      viewport: displayViewport,
      cssWidth: resolution.cssWidth,
      cssHeight: resolution.cssHeight,
    };
  })();

  return {
    cancel: () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore cancellation race
      }
      try {
        textLayerInstance?.cancel();
      } catch {
        // Ignore
      }
    },
    promise,
  };
}

export function applySearchHighlightsToTextLayer(textLayerEl: HTMLElement, query: string): void {
  const normalizedQuery = query.toLowerCase();
  if (!normalizedQuery) return;
  const spans = textLayerEl.querySelectorAll('span');
  spans.forEach((span) => {
    const text = span.textContent || '';
    const lower = text.toLowerCase();
    if (!lower.includes(normalizedQuery)) return;
    const frag = document.createDocumentFragment();
    let cursor = 0;
    let idx = lower.indexOf(normalizedQuery, cursor);
    while (idx !== -1) {
      if (idx > cursor) {
        frag.appendChild(document.createTextNode(text.slice(cursor, idx)));
      }
      const mark = document.createElement('mark');
      mark.className = 'holyread-pdf-highlight';
      mark.textContent = text.slice(idx, idx + query.length);
      frag.appendChild(mark);
      cursor = idx + query.length;
      idx = lower.indexOf(normalizedQuery, cursor);
    }
    if (cursor < text.length) {
      frag.appendChild(document.createTextNode(text.slice(cursor)));
    }
    span.textContent = '';
    span.appendChild(frag);
  });
}

export async function searchPdfFullText(
  pdfDoc: PDFDocumentProxy,
  query: string,
  onProgress?: (scannedPages: number, totalPages: number) => void,
  signal?: AbortSignal
): Promise<PdfSearchMatch[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const lowerQuery = trimmed.toLowerCase();
  const matches: PdfSearchMatch[] = [];
  const docCacheId = getDocCacheId(pdfDoc);

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    if (signal?.aborted) break;
    const cacheKey = `${docCacheId}:${p}`;
    let pageText = getCachedPageText(cacheKey);

    if (pageText === undefined) {
      const page = await pdfDoc.getPage(p);
      if (signal?.aborted) {
        page.cleanup();
        break;
      }
      const content = await page.getTextContent();
      pageText = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      setCachedPageText(cacheKey, pageText);
      page.cleanup();
    }

    const lowerPage = pageText.toLowerCase();
    let idx = lowerPage.indexOf(lowerQuery, 0);
    let matchIdxInPage = 0;
    while (idx !== -1) {
      const snippetStart = Math.max(0, idx - 36);
      const snippetEnd = Math.min(pageText.length, idx + trimmed.length + 48);
      const prefix = snippetStart > 0 ? '…' : '';
      const suffix = snippetEnd < pageText.length ? '…' : '';
      matches.push({
        pageNumber: p,
        matchIndexInPage: matchIdxInPage,
        snippet: `${prefix}${pageText.slice(snippetStart, snippetEnd)}${suffix}`,
        query: trimmed,
      });
      matchIdxInPage += 1;
      idx = lowerPage.indexOf(lowerQuery, idx + Math.max(1, trimmed.length));
    }

    onProgress?.(p, pdfDoc.numPages);
  }

  return matches;
}
