import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { RenderingCancelledException } from 'pdfjs-dist';
import type { PdfAnnotationRecord, ZoomMode } from '../../types/holyread';
import { renderPdfPageToCanvasAndTextLayer } from '../../services/pdf/pdfEngine';
import { calculateCrispPdfResolution } from '../../services/pdf/pdfResolutionCalculator';
import { PageFoldCorner } from '../../components/decor/PaperEffects';

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  isNearViewport: boolean;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
  viewportWidth: number;
  viewportHeight: number;
  showTextLayer: boolean;
  showFoldCorner?: boolean;
  searchQuery?: string;
  annotations: PdfAnnotationRecord[];
  onBecomeVisible?: (pageNumber: number) => void;
  onSelectAnnotation?: (annotation: PdfAnnotationRecord) => void;
}

const PdfPageCanvasComponent: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  isNearViewport,
  zoom,
  zoomMode,
  rotation,
  viewportWidth,
  viewportHeight,
  showTextLayer,
  showFoldCorner = true,
  searchQuery,
  annotations,
  onBecomeVisible,
  onSelectAnnotation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.min(720, Math.max(300, viewportWidth - 48)),
    height: 920,
  });
  const [rendering, setRendering] = useState(false);

  const [dpr, setDpr] = useState<number>(() =>
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(`(resolution: ${dpr}dppx)`);
    const updateDpr = () => {
      const next = window.devicePixelRatio || 1;
      setDpr((prev) => (prev === next ? prev : next));
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', updateDpr);
      return () => mq.removeEventListener('change', updateDpr);
    }
    mq.addListener?.(updateDpr);
    return () => mq.removeListener?.(updateDpr);
  }, [dpr]);

  useEffect(() => {
    let active = true;
    pdfDoc
      .getPage(pageNumber)
      .then((page) => {
        if (!active) return;
        const base = page.getViewport({ scale: 1, rotation: 0 });
        const res = calculateCrispPdfResolution({
          pageWidthPt: base.width,
          pageHeightPt: base.height,
          rotationDeg: (page.rotate + rotation) % 360,
          viewportWidthCss: viewportWidth,
          viewportHeightCss: viewportHeight,
          zoom,
          zoomMode,
          devicePixelRatio: dpr,
        });
        setDimensions({ width: res.cssWidth, height: res.cssHeight });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pdfDoc, pageNumber, zoom, zoomMode, rotation, viewportWidth, viewportHeight, dpr]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !onBecomeVisible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            onBecomeVisible(pageNumber);
          }
        }
      },
      { threshold: [0.45] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onBecomeVisible]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const textLayer = textLayerRef.current;

    if (!isNearViewport) {
      setRendering(false);
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      if (textLayer) {
        textLayer.innerHTML = '';
      }
      return;
    }

    if (!canvas) return;
    let cancelled = false;
    let cancelRender: (() => void) | null = null;
    setRendering(true);

    pdfDoc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const handle = renderPdfPageToCanvasAndTextLayer({
          page,
          canvas,
          textLayerEl: textLayer,
          rotationDeg: rotation,
          viewportWidthCss: viewportWidth,
          viewportHeightCss: viewportHeight,
          zoom,
          zoomMode,
          devicePixelRatio: dpr,
          showTextLayer,
          searchHighlightQuery: searchQuery,
        });
        cancelRender = handle.cancel;
        return handle.promise.then((res) => {
          if (!cancelled) {
            setDimensions({ width: res.cssWidth, height: res.cssHeight });
          }
        });
      })
      .catch((err) => {
        if (err instanceof RenderingCancelledException) return;
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      cancelRender?.();
    };
  }, [
    pdfDoc,
    pageNumber,
    isNearViewport,
    zoom,
    zoomMode,
    rotation,
    viewportWidth,
    viewportHeight,
    dpr,
    showTextLayer,
    searchQuery,
  ]);

  const pageAnnotations = useMemo(
    () => annotations.filter((a) => a.pageNumber === pageNumber),
    [annotations, pageNumber]
  );

  return (
    <div
      ref={containerRef}
      data-page-number={pageNumber}
      style={{ width: dimensions.width, height: dimensions.height }}
      className="hr-pdf-page hr-page-turn-lift relative mx-auto shrink-0 overflow-hidden rounded-[2px] border border-[var(--hr-border-soft)] bg-white shadow-[0_14px_34px_rgba(31,35,46,0.12),0_3px_8px_rgba(31,35,46,0.06)]"
    >
      <canvas ref={canvasRef} className="hr-pdf-canvas block" />

      {/* Annotations locales persistantes */}
      <div className="pointer-events-none absolute inset-0 z-[1]">
        {pageAnnotations.map((ann) =>
          ann.rects.map((rect, rIdx) => {
            const style: React.CSSProperties = {
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.width * 100}%`,
              height: `${rect.height * 100}%`,
            };

            if (ann.type === 'underline') {
              return (
                <div
                  key={`${ann.id}_${rIdx}`}
                  style={{
                    ...style,
                    borderBottom: `2px solid ${ann.color}`,
                  }}
                  className="pointer-events-auto absolute cursor-pointer"
                  title={ann.comment || ann.text}
                  onClick={() => onSelectAnnotation?.(ann)}
                />
              );
            }

            return (
              <div
                key={`${ann.id}_${rIdx}`}
                style={{
                  ...style,
                  backgroundColor:
                    ann.type === 'comment'
                      ? 'rgba(94, 156, 118, 0.24)'
                      : 'rgba(230, 182, 85, 0.38)',
                  borderBottom: ann.type === 'comment' ? '2px dashed #5E9C76' : undefined,
                }}
                className="pointer-events-auto absolute cursor-pointer rounded-[2px]"
                title={ann.comment || ann.text}
                onClick={() => onSelectAnnotation?.(ann)}
              />
            );
          })
        )}
      </div>

      <div ref={textLayerRef} className="textLayer" />

      {showFoldCorner && <PageFoldCorner />}

      {rendering && (
        <div className="pointer-events-none absolute top-2 right-2 rounded-md border border-[var(--hr-border-soft)] bg-[var(--hr-surface)]/95 px-2 py-0.5 text-[10px] font-bold text-[var(--hr-text-muted)] shadow-xs">
          Rendu HD…
        </div>
      )}
    </div>
  );
};

export const PdfPageCanvas = React.memo(PdfPageCanvasComponent);
PdfPageCanvas.displayName = 'PdfPageCanvas';
