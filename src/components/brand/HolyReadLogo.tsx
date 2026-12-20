import React from 'react';

interface HolyReadLogoProps {
  size?: number;
  className?: string;
}

/**
 * Logo minimaliste livre ouvert à trait fin fidèle à la maquette HolyRead.
 */
export const HolyReadLogo: React.FC<HolyReadLogoProps> = ({ size = 24, className = '' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 28 24"
      width={size}
      height={Math.round((size * 24) / 28)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 select-none text-[var(--hr-text)] ${className}`}
    >
      {/* Page gauche */}
      <path d="M2.5 4.5h7.5a3.5 3.5 0 0 1 3.5 3.5v12.5a2.8 2.8 0 0 0-2.8-2.3H2.5z" />
      {/* Page droite */}
      <path d="M25.5 4.5H18a3.5 3.5 0 0 0-3.5 3.5v12.5a2.8 2.8 0 0 1 2.8-2.3h8.2z" />
      {/* Lignes fines discrètes de pages */}
      <path d="M5.5 9.5h4.5M5.5 13h4.5M18 9.5h4.5M18 13h4.5" strokeWidth="1.2" opacity="0.65" />
    </svg>
  );
};
