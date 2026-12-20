import React from 'react';

interface PaperCrumpleOverlayProps {
  intensity: number;
  disabled?: boolean;
}

/**
 * Texture papier chiffonné légère générée 100 % hors ligne (SVG fractalNoise + facettes CSS).
 */
export const PaperCrumpleOverlay: React.FC<PaperCrumpleOverlayProps> = ({
  intensity,
  disabled = false,
}) => {
  const clamped = Math.max(0, Math.min(100, intensity));
  if (disabled || clamped <= 0) return null;

  const noiseOpacity = (clamped / 100) * 0.14;
  const creaseOpacity = (clamped / 100) * 0.19;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Facettes légères de pli papier */}
      <div
        className="absolute inset-0"
        style={{
          opacity: creaseOpacity,
          backgroundImage: [
            'linear-gradient(128deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 24%, rgba(128,112,88,0.055) 25%, rgba(255,255,255,0) 48%)',
            'linear-gradient(232deg, rgba(255,255,255,0.35) 12%, rgba(128,112,88,0.045) 36%, rgba(255,255,255,0) 64%)',
            'linear-gradient(19deg, rgba(128,112,88,0.035) 8%, rgba(255,255,255,0.28) 38%, rgba(255,255,255,0) 72%)',
          ].join(', '),
        }}
      />

      {/* Grain fibreux & micro-plis SVG hors ligne */}
      <svg
        className="absolute inset-0 h-full w-full"
        style={{ opacity: noiseOpacity, mixBlendMode: 'multiply' }}
        preserveAspectRatio="none"
      >
        <defs>
          <filter id="hr-crumple-paper-filter" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.018 0.022"
              numOctaves="4"
              seed="11"
              result="paperNoise"
            />
            <feDiffuseLighting
              in="paperNoise"
              lightingColor="#FFFFFF"
              surfaceScale="1.45"
              result="litPaper"
            >
              <feDistantLight azimuth="46" elevation="62" />
            </feDiffuseLighting>
          </filter>
        </defs>
        <rect width="100%" height="100%" filter="url(#hr-crumple-paper-filter)" />
      </svg>
    </div>
  );
};

/**
 * Trombone métallique réaliste (SVG hors ligne) épinglé sur le carnet flottant de droite.
 */
export const PaperClipSvg: React.FC<{ className?: string }> = ({
  className = 'h-12 w-7',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 32 56"
    fill="none"
    className={className}
    style={{ filter: 'drop-shadow(0 2px 3px rgba(31, 35, 46, 0.22))' }}
  >
    <defs>
      <linearGradient id="hr-paperclip-metal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#D7DCE4" />
        <stop offset="35%" stopColor="#7C8391" />
        <stop offset="65%" stopColor="#B8BFC9" />
        <stop offset="100%" stopColor="#5D6472" />
      </linearGradient>
    </defs>
    {/* Fil principal */}
    <path
      d="M11 19V42C11 46.5 14.5 50 19 50C23.5 50 27 46.5 27 42V14C27 7.8 22.2 3 16 3C9.8 3 5 7.8 5 14V40C5 41.8 6.4 43.2 8.2 43.2"
      stroke="url(#hr-paperclip-metal)"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Boucle intérieure */}
    <path
      d="M16.5 14V37C16.5 39.2 18.2 41 20.4 41C22.6 41 24.2 39.2 24.2 37V15.5"
      stroke="url(#hr-paperclip-metal)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Reflet clair métallique */}
    <path
      d="M10.5 13.5C10.5 9.6 13 6.2 16.5 6.2"
      stroke="rgba(255,255,255,0.72)"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Morceau de ruban masking-tape beige translucide hors ligne.
 */
export const WashiTapeStrip: React.FC<{ className?: string }> = ({
  className = 'w-16 h-4',
}) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none inline-block -rotate-1 rounded-[1.5px] border border-[#D4C5A3]/75 bg-[#EFE0B9]/82 shadow-[0_1px_2px_rgba(31,35,46,0.08)] dark:border-[#8C7A4B]/55 dark:bg-[#B7984E]/38 ${className}`}
  />
);

/**
 * Coin de page discrètement corné en bas à droite des feuilles PDF (fidèle à la maquette).
 */
export const PageFoldCorner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute right-0 bottom-0 z-10 h-7 w-7 overflow-hidden select-none ${className}`}
  >
    <svg viewBox="0 0 28 28" className="h-full w-full">
      <defs>
        <linearGradient id="hr-fold-face" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F5F1E8" />
          <stop offset="100%" stopColor="#E4DCCB" />
        </linearGradient>
        <linearGradient id="hr-fold-under" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(31,35,46,0.12)" />
          <stop offset="100%" stopColor="rgba(31,35,46,0.02)" />
        </linearGradient>
      </defs>
      {/* Arrière-plan découvert sous le pli (fond cahier) */}
      <polygon points="28,0 28,28 0,28" fill="var(--hr-bg)" />
      {/* Ombre douce projetée sous la corne */}
      <polygon points="0,28 28,0 6,3" fill="url(#hr-fold-under)" />
      {/* Triangle replié */}
      <path
        d="M0,28 Q4,20 2,4 L28,0 Q16,14 0,28 Z"
        fill="url(#hr-fold-face)"
        stroke="rgba(185, 174, 154, 0.55)"
        strokeWidth="0.65"
      />
    </svg>
  </span>
);
