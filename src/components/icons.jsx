import React from 'react'

const P = {
  overview: 'M4 4h7v7H4zM13 4h7v5h-7zM13 13h7v7h-7zM4 13h7v7H4z',
  flow: 'M5 6h5M5 6a2 2 0 100 4 2 2 0 000-4zM5 18h5M5 18a2 2 0 100 4 2 2 0 000-4zM14 4h5v5h-5zM14 15h5v5h-5zM10 8h4v8h-4',
  activity: 'M3 12h4l3 8 4-16 3 8h4',
  spark: 'M12 3l1.9 5.6L19 10l-5.1 1.4L12 17l-1.9-5.6L5 10l5.1-1.4z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-2.9 1.2V21a2 2 0 11-4 0v-.1A1.7 1.7 0 006.9 19l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.7 1.7 0 003 15H3a2 2 0 110-4h.1A1.7 1.7 0 005 9.1l-.1-.1a2 2 0 112.8-2.8l.1.1A1.7 1.7 0 0011 5V3a2 2 0 114 0v.1A1.7 1.7 0 0017.1 5l.1-.1a2 2 0 112.8 2.8l-.1.1A1.7 1.7 0 0021 11h.1a2 2 0 110 4H21a1.7 1.7 0 00-1.6 0z',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3',
  bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  refresh: 'M21 12a9 9 0 11-3-6.7M21 3v6h-6',
  plus: 'M12 5v14M5 12h14',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5h3v14H8zM14 5h3v14h-3z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  copy: 'M9 9h11v11H9zM4 15V4h11',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  check: 'M4 12l5 5L20 6',
  x: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 6l6 6-6 6',
  alert: 'M12 3l9 17H3zM12 9v5M12 17h.01',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  chat: 'M21 12a8 8 0 01-8 8H7l-4 3v-5a8 8 0 018-11 8 8 0 0110 5z',
  mail: 'M3 7l9 6 9-6M4 5h16v14H4z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  hash: 'M9 4L7 20M17 4l-2 16M4 9h16M3 15h16',
  send: 'M22 3L2 11l7 3 3 7 10-18z',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9c-2.5-2.4-4-5.6-4-9s1.5-6.6 4-9z',
  branch: 'M6 4v7a4 4 0 004 4h8M18 11l4 4-4 4',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  box: 'M4 7l8-4 8 4v10l-8 4-8-4z',
  webhook: 'M4 12h4l2-6 3 12 2-6h5',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM7 8h.01M7 16h.01',
  logout: 'M15 4h4v16h-4M11 8l-4 4 4 4M7 12h9',
  lock: 'M6 11h12v10H6zM9 11V7a3 3 0 016 0v4',
  back: 'M15 6l-6 6 6 6',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  filter: 'M4 6h16M7 12h10M10 18h4',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
  stop: 'M6 6h12v12H6z',
  link: 'M10 13a5 5 0 007 0l2-2a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7 0l-2 2a5 5 0 007 7l1-1',
  wifi: 'M5 12a10 10 0 0114 0M8 16a6 6 0 018 0M12 20h.01',
  book: 'M4 5a2 2 0 012-2h12v18H6a2 2 0 01-2-2zM8 3v18'
}

export function Icon ({ name, size = 16, style, className }) {
  const d = P[name] || P.box
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size}
      fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round"
      style={style} className={className} aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

export function LogoMark ({ size = 34 }) {
  return (
    <div className="brand-mark" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 17c3.5 0 3.5-10 7-10s3.5 10 7 10" />
        <circle cx="4" cy="17" r="1.6" fill="#fff" stroke="none" />
        <circle cx="20" cy="17" r="1.6" fill="#fff" stroke="none" />
      </svg>
    </div>
  )
}
