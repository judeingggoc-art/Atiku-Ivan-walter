import React from 'react';
import type { PowerUpType } from '../game/types';

export function RailRunnerLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 560 156"
      className={className}
      role="img"
      aria-label="Rail Runner"
      fill="none"
    >
      <defs>
        <linearGradient id="rr-gold" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff275" />
          <stop offset="52%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
        <linearGradient id="rr-sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#dbeafe" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
        <filter id="rr-shadow" x="-8%" y="-8%" width="120%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="0" floodColor="#0f172a" floodOpacity="0.92" />
        </filter>
      </defs>

      {/* Speed stripe emblem behind lockup */}
      <g transform="skewX(-12)">
        <rect x="78" y="24" width="430" height="16" rx="3" fill="#ff5a1f" opacity="0.95" />
        <rect x="110" y="122" width="380" height="10" rx="3" fill="#0ea5e9" opacity="0.92" />
      </g>

      {/* Bold top wordmark */}
      <g filter="url(#rr-shadow)">
        <text
          x="280"
          y="74"
          textAnchor="middle"
          fontFamily="'Barlow Condensed', Impact, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="74"
          letterSpacing="3"
          fill="url(#rr-gold)"
          stroke="#0f172a"
          strokeWidth="12"
          paintOrder="stroke fill"
        >
          RAIL
        </text>
        <text
          x="280"
          y="134"
          textAnchor="middle"
          fontFamily="'Barlow Condensed', Impact, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="72"
          letterSpacing="5"
          fill="url(#rr-sky)"
          stroke="#0f172a"
          strokeWidth="12"
          paintOrder="stroke fill"
        >
          RUNNER
        </text>
      </g>

      {/* Accent lightning bolt flanking left/right */}
      <path
        d="M116 40 L94 76 L112 76 L102 108 L138 66 L118 66 Z"
        fill="#facc15"
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M446 40 L424 76 L442 76 L432 108 L468 66 L448 66 Z"
        fill="#facc15"
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#fbbf24" stroke="#92400e" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="6.8" fill="#fde047" stroke="#d97706" strokeWidth="1.2" />
      <path
        d="M12 7.2l1.35 2.75 3.05.45-2.2 2.15.52 3.05L12 14.15 9.28 15.6l.52-3.05-2.2-2.15 3.05-.45z"
        fill="#d97706"
      />
    </svg>
  );
}

export function HoverboardIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect
        x="2"
        y="9"
        width="20"
        height="6"
        rx="3"
        transform="rotate(-18 12 12)"
        fill="#facc15"
        stroke="#0f172a"
        strokeWidth="2"
      />
      <path d="M5 17l4-1.3M15 11.7l4-1.3" stroke="#ff5a1f" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function PowerUpIcon({
  type,
  className = 'w-4 h-4',
}: {
  type: Exclude<PowerUpType, 'hoverboard'>;
  className?: string;
}) {
  if (type === 'magnet') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <path
          d="M6 4v7a6 6 0 0 0 12 0V4"
          stroke="#fb7185"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <rect x="4" y="3" width="4" height="4" fill="#f8fafc" />
        <rect x="16" y="3" width="4" height="4" fill="#f8fafc" />
      </svg>
    );
  }
  if (type === 'jetpack') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <rect x="5" y="4" width="6" height="12" rx="2" fill="#f97316" />
        <rect x="13" y="4" width="6" height="12" rx="2" fill="#f97316" />
        <path d="M6.5 16l1.5 5 1.5-5M14.5 16l1.5 5 1.5-5" fill="#fde047" />
      </svg>
    );
  }
  if (type === 'sneakers') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <path d="M4 15V9h5l3 4h6a3 3 0 0 1 3 3v1H4v-2z" fill="#4ade80" stroke="#0f172a" strokeWidth="1.8" />
        <path d="M4 17h17v2H4z" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="3" width="20" height="18" rx="4" fill="#0ea5e9" />
      <text
        x="12"
        y="16"
        textAnchor="middle"
        fontSize="12"
        fontWeight="900"
        fontFamily="'Barlow Condensed', sans-serif"
        fill="#ffffff"
      >
        2X
      </text>
    </svg>
  );
}
