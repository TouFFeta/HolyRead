import React from 'react';

/**
 * Repères '+' discrets aux angles des cartes et onglets actifs en mode Tryhard Ink.
 */
export const TryhardCorners: React.FC<{ insetClass?: string }> = ({
  insetClass = 'inset-1',
}) => (
  <span
    aria-hidden="true"
    className={`hr-tryhard-only pointer-events-none absolute ${insetClass} select-none`}
  >
    <span className="absolute top-0 left-0 font-mono text-[10px] font-bold leading-none text-current opacity-70">
      +
    </span>
    <span className="absolute top-0 right-0 font-mono text-[10px] font-bold leading-none text-current opacity-70">
      +
    </span>
    <span className="absolute bottom-0 left-0 font-mono text-[10px] font-bold leading-none text-current opacity-70">
      +
    </span>
    <span className="absolute bottom-0 right-0 font-mono text-[10px] font-bold leading-none text-current opacity-70">
      +
    </span>
  </span>
);

/**
 * Soulignement / rature SVG irrégulière sous les titres principaux en mode Tryhard Ink.
 */
export const TryhardScratchUnderline: React.FC<{ className?: string }> = ({
  className = 'w-28',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 120 10"
    fill="none"
    preserveAspectRatio="none"
    className={`hr-tryhard-only mt-1 h-2 text-current ${className}`}
  >
    <path
      d="M2 6.5 C24 3.2, 52 8.4, 84 4.1 C99 2.6, 111 5.2, 118 4.4"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M8 8.3 C36 6.2, 68 9.2, 106 6.8"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      opacity="0.65"
    />
  </svg>
);
