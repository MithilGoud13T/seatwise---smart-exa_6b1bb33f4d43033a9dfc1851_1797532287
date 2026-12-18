import React from 'react'
// Isometric desks drawn from a common floor grid.
export default function HallArt() {
  const items = Array.from({ length: 12 }, (_, i) => [i % 4, Math.floor(i / 4)]).sort(
    ([a, b], [c, d]) => a + b - c - d
  )
  return (
    <svg className="art" viewBox="0 0 590 480" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="floor" x1="0%" y1="0%" x2="100%" y2="85%">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#d4e4ff" />
        </linearGradient>
        <linearGradient id="pin" x2=".8" y2=".9">
          <stop stopColor="#638bff" />
          <stop offset="1" stopColor="#2043ed" />
        </linearGradient>
        <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#94bafe" opacity=".48" />
        </pattern>
        <g id="desk">
          <path d="M-51 0 0-25 51 0 0 26Z" fill="#7998d7" opacity=".15" />
          <path
            d="M-29 -33v29M29-33v29M0-18V9M0-48v29"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M-38-39v8L0-11l38-20v-8" fill="currentColor" />
          <path d="M0-12v-8l38-19v8" fill="#1b44a8" opacity=".37" />
          <path
            d="M-38-39 0-58 38-39 0-19Z"
            fill="var(--top)"
            stroke="white"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M-14-45 5-35 19-42 0-52Z" fill="#fff" />
          <path
            d="M-5-45 5-40M0-46 9-42"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M-31-13v17M-11-5v17M-45-5v17M-27 3v17"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path d="M-49-10v6l22 11 20-10v-6" fill="currentColor" />
          <path d="M-49-10-28-20-7-9-27 1Z" fill="var(--top)" />
          <path
            d="M-49-9v-18q0-5 5-3l15 8q4 2 4 7V3Z"
            fill="currentColor"
            stroke="var(--top)"
            strokeWidth="2"
          />
        </g>
      </defs>
      <circle cx="303" cy="244" r="207" fill="#e9f0ff" />
      <circle cx="303" cy="244" r="234" stroke="#d4e3ff" strokeDasharray="5 8" />
      <path d="M24 100h155v120H24zM419 285h145v123H419z" fill="url(#dots)" />
      <path
        d="M15 250 265 126 577 280 326 412Z"
        fill="#8ca6dd"
        opacity=".16"
        transform="translate(0 20)"
      />
      <path d="M16 236v15l309 157 250-129v-17" fill="#afc7f8" />
      <path d="M325 389v19l250-129v-17" fill="#88a9ef" />
      <path
        d="M16 236 266 112 575 262 325 391Z"
        fill="url(#floor)"
        stroke="#fff"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {items.map(([x, y]) => (
        <use
          key={x + '-' + y}
          href="#desk"
          x={262 + 76 * x - 78 * y}
          y={157 + 38 * x + 39 * y}
          style={
            x === 2 && y === 1
              ? { color: '#2447dd', '--top': '#5985ff' }
              : { color: '#92afe2', '--top': '#d8e7fe' }
          }
        />
      ))}
      <g transform="translate(336 135)">
        <ellipse cy="65" rx="18" ry="7" fill="#1336cb" opacity=".25" />
        <path
          d="M0 63 C-14 44-41 22-41-4 A41 41 0 0 1 41-4 C41 22 14 44 0 63Z"
          fill="url(#pin)"
          stroke="#fff"
          strokeWidth="4"
        />
        <circle cy="-5" r="17" fill="white" />
        <path
          d="m-7-5 5 5 10-11"
          stroke="#365af2"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}
