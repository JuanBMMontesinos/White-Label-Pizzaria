'use client';

import React, { useId } from 'react';
import type { CardBrandKey } from '../lib/payment-utils';

export interface CardBrandIconProps {
  brand: CardBrandKey;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  alt?: string;
}

function getSizeConfig(size: 'xs' | 'sm' | 'md' | 'lg') {
  switch (size) {
    case 'xs':
      return { width: 20, height: 14, className: 'w-5 h-3.5' };
    case 'sm':
      return { width: 26, height: 17, className: 'w-[26px] h-[17px]' };
    case 'lg':
      return { width: 48, height: 32, className: 'w-12 h-8' };
    case 'md':
    default:
      return { width: 36, height: 24, className: 'w-9 h-6' };
  }
}

/**
 * Renderizador de Ícone Vetorial / Imagem Oficial das Bandeiras de Cartão de Crédito
 * Fornece exibição nítida, compacta e acessível (Mastercard, Visa, Elo, Amex, Hipercard).
 */
export function CardBrandIcon({ brand, size = 'md', className = '', alt }: CardBrandIconProps) {
  const reactId = useId();
  const cleanId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `mastercard-mask-${cleanId}`;

  const { width, height, className: sizeClass } = getSizeConfig(size);

  const accessibleLabel =
    alt ||
    (brand === 'unknown'
      ? 'Cartão de crédito'
      : `Bandeira ${brand.charAt(0).toUpperCase() + brand.slice(1)}`);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none shadow-xs rounded-[5px] overflow-hidden ${sizeClass} ${className}`}
      role="img"
      aria-label={accessibleLabel}
      title={accessibleLabel}
    >
      {brand === 'mastercard' && (
        <svg
          viewBox="0 0 36 24"
          width={width}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          {/* Card background */}
          <rect width="36" height="24" rx="4" fill="#18181B" stroke="#27272A" strokeWidth="0.8" />
          <defs>
            <mask id={maskId}>
              <rect width="36" height="24" fill="black" />
              <circle cx="14.5" cy="12" r="6" fill="white" />
            </mask>
          </defs>
          {/* Left Red Circle */}
          <circle cx="14.5" cy="12" r="6" fill="#EB001B" />
          {/* Right Yellow/Orange Circle */}
          <circle cx="21.5" cy="12" r="6" fill="#F79E1B" />
          {/* Intersecting Orange Lens */}
          <circle cx="21.5" cy="12" r="6" fill="#FF5F00" mask={`url(#${maskId})`} />
        </svg>
      )}

      {brand === 'visa' && (
        <svg
          viewBox="0 0 36 24"
          width={width}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          {/* White Card Background */}
          <rect width="36" height="24" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.8" />
          {/* Visa Typographic Wordmark */}
          <path
            d="M14.6 7.5L12.5 16.5H10.5L9.2 9.5C9.1 9.1 8.9 8.8 8.5 8.6C7.9 8.2 7 7.9 6.2 7.7L6.3 7.5H9.7C10.2 7.5 10.6 7.8 10.7 8.3L11.5 13.1L13.5 7.5H14.6ZM20.7 13.6C20.7 11.4 17.6 11.2 17.6 10.2C17.6 9.8 18 9.4 18.8 9.3C19.2 9.2 20.3 9.2 21.4 9.7L21.7 8.2C21.2 8 20.5 7.8 19.6 7.8C17.6 7.8 16.1 8.8 16.1 10.3C16.1 11.4 17.1 12.1 17.9 12.5C18.7 12.9 19 13.2 19 13.5C19 14.1 18.3 14.4 17.6 14.4C16.8 14.4 15.9 14.2 15.2 13.8L14.8 15.4C15.6 15.8 16.7 16 17.8 16C19.9 16 21.3 14.9 20.7 13.6ZM25.2 16.5H27L25.4 7.5H23.8C23.4 7.5 23.1 7.7 23 8L20.4 16.5H22.3L22.7 15.3H24.9L25.2 16.5ZM23.2 13.8L24.1 10.1L24.6 13.8H23.2ZM17.4 7.5L15.9 16.5H14.1L15.6 7.5H17.4Z"
            fill="#1434CB"
          />
          {/* Golden V Flick */}
          <path
            d="M8.5 8.6C8.9 8.8 9.1 9.1 9.2 9.5L9.8 12.6L7.8 7.5H6.3L6.2 7.7C7 7.9 7.9 8.2 8.5 8.6Z"
            fill="#F7B600"
          />
        </svg>
      )}

      {brand === 'elo' && (
        <svg
          viewBox="0 0 36 24"
          width={width}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          {/* Black Card Background */}
          <rect width="36" height="24" rx="4" fill="#0A0A0A" stroke="#262626" strokeWidth="0.8" />
          {/* Three Elo Circles */}
          <circle cx="9.5" cy="9.2" r="3.2" fill="#FFD100" />
          <circle cx="14.2" cy="8" r="3.2" fill="#EE1C25" />
          <circle cx="12" cy="14" r="3.2" fill="#00A4E4" />
          {/* Elo brand name */}
          <text
            x="18.8"
            y="14.8"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontSize="8.5"
            fontWeight="900"
            letterSpacing="-0.5"
          >
            elo
          </text>
        </svg>
      )}

      {brand === 'amex' && (
        <svg
          viewBox="0 0 36 24"
          width={width}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          <rect width="36" height="24" rx="4" fill="#006FCF" stroke="#0056A3" strokeWidth="0.8" />
          <rect
            x="2.5"
            y="2.5"
            width="31"
            height="19"
            rx="2.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.7"
            strokeDasharray="2 1"
          />
          <text
            x="18"
            y="14.5"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontSize="7"
            fontWeight="900"
            textAnchor="middle"
            letterSpacing="0.8"
          >
            AMEX
          </text>
        </svg>
      )}

      {brand === 'hipercard' && (
        <svg
          viewBox="0 0 36 24"
          width={width}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          <rect width="36" height="24" rx="4" fill="#991B1B" stroke="#7F1D1D" strokeWidth="0.8" />
          <rect
            x="4"
            y="6"
            width="10"
            height="12"
            rx="2"
            fill="#FFFFFF"
            fillOpacity="0.22"
            transform="skewX(-10)"
          />
          <text
            x="21"
            y="14.2"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontSize="5.5"
            fontWeight="900"
            fontStyle="italic"
            textAnchor="middle"
            letterSpacing="-0.2"
          >
            HIPER
          </text>
        </svg>
      )}

      {brand === 'unknown' && (
        <svg
          viewBox="0 0 36 24"
          width={width}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          <rect
            width="36"
            height="24"
            rx="4"
            fill="#F4F4F5"
            stroke="#D4D4D8"
            strokeWidth="0.8"
            className="dark:fill-zinc-800 dark:stroke-zinc-700"
          />
          {/* Subtle magnetic stripe */}
          <rect x="0" y="5" width="36" height="3" fill="#71717A" fillOpacity="0.3" />
          {/* EMV Microchip */}
          <rect x="5" y="11" width="7" height="5" rx="1" fill="#F59E0B" fillOpacity="0.85" />
          <line x1="8.5" y1="11" x2="8.5" y2="16" stroke="#D97706" strokeWidth="0.5" />
          {/* Card dots */}
          <circle cx="27" cy="14" r="1.5" fill="#A1A1AA" fillOpacity="0.5" />
          <circle cx="31" cy="14" r="1.5" fill="#A1A1AA" fillOpacity="0.5" />
        </svg>
      )}
    </span>
  );
}
