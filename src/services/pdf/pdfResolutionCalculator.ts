import type { ZoomMode } from '../../types/holyread';

export interface ResolutionInput {
  pageWidthPt: number;
  pageHeightPt: number;
  rotationDeg: number;
  viewportWidthCss: number;
  viewportHeightCss: number;
  zoom: number;
  zoomMode: ZoomMode;
  devicePixelRatio: number;
  horizontalPaddingCss?: number;
  verticalPaddingCss?: number;
}

export interface ResolutionOutput {
  effectiveScale: number;
  cssWidth: number;
  cssHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  renderScale: number;
}

const MIN_SCALE = 0.4;
const MAX_SCALE = 4.0;
const MAX_CANVAS_EDGE_PX = 4096;
const MAX_CANVAS_AREA_PX = 16_777_216; // 4096 x 4096 safe browser canvas ceiling

export function computeEffectiveZoomScale(input: {
  pageWidthPt: number;
  pageHeightPt: number;
  rotationDeg: number;
  viewportWidthCss: number;
  viewportHeightCss: number;
  zoom: number;
  zoomMode: ZoomMode;
  horizontalPaddingCss?: number;
  verticalPaddingCss?: number;
}): number {
  const normalizedRot = ((input.rotationDeg % 360) + 360) % 360;
  const isSwapped = normalizedRot === 90 || normalizedRot === 270;
  const orientedWidth = Math.max(1, isSwapped ? input.pageHeightPt : input.pageWidthPt);
  const orientedHeight = Math.max(1, isSwapped ? input.pageWidthPt : input.pageHeightPt);

  const hPad = input.horizontalPaddingCss ?? 48;
  const vPad = input.verticalPaddingCss ?? 48;
  const availWidth = Math.max(200, input.viewportWidthCss - hPad);
  const availHeight = Math.max(200, input.viewportHeightCss - vPad);

  let scale = input.zoom;
  if (input.zoomMode === 'fit-width') {
    scale = availWidth / orientedWidth;
  } else if (input.zoomMode === 'fit-page') {
    scale = Math.min(availWidth / orientedWidth, availHeight / orientedHeight);
  }

  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function calculateCrispPdfResolution(input: ResolutionInput): ResolutionOutput {
  const effectiveScale = computeEffectiveZoomScale(input);
  const normalizedRot = ((input.rotationDeg % 360) + 360) % 360;
  const isSwapped = normalizedRot === 90 || normalizedRot === 270;
  const orientedWidth = Math.max(1, isSwapped ? input.pageHeightPt : input.pageWidthPt);
  const orientedHeight = Math.max(1, isSwapped ? input.pageWidthPt : input.pageHeightPt);

  const cssWidth = Math.max(1, Math.round(orientedWidth * effectiveScale));
  const cssHeight = Math.max(1, Math.round(orientedHeight * effectiveScale));

  const dpr = Math.min(3, Math.max(1, input.devicePixelRatio || 1));
  const supersample = Math.max(2.25, dpr * 1.75);
  let renderScale = effectiveScale * supersample;

  let pixelWidth = Math.max(1, Math.round(orientedWidth * renderScale));
  let pixelHeight = Math.max(1, Math.round(orientedHeight * renderScale));

  // Clamp canvas dimensions to prevent GPU/RAM exhaustion on ultra-high zoom
  const maxEdge = Math.max(pixelWidth, pixelHeight);
  if (maxEdge > MAX_CANVAS_EDGE_PX) {
    const ratio = MAX_CANVAS_EDGE_PX / maxEdge;
    renderScale *= ratio;
    pixelWidth = Math.max(1, Math.round(orientedWidth * renderScale));
    pixelHeight = Math.max(1, Math.round(orientedHeight * renderScale));
  }

  const area = pixelWidth * pixelHeight;
  if (area > MAX_CANVAS_AREA_PX) {
    const ratio = Math.sqrt(MAX_CANVAS_AREA_PX / area);
    renderScale *= ratio;
    pixelWidth = Math.max(1, Math.round(orientedWidth * renderScale));
    pixelHeight = Math.max(1, Math.round(orientedHeight * renderScale));
  }

  return {
    effectiveScale,
    cssWidth,
    cssHeight,
    pixelWidth,
    pixelHeight,
    renderScale,
  };
}
