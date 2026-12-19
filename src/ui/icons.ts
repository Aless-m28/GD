// Small inline SVG icon set. No icon font, no external request.

const PATHS: Record<string, string> = {
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  map: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  gamepad: '<path d="M7 8h10a4.5 4.5 0 014.4 5.4l-.7 3.4a2.3 2.3 0 01-3.9 1.1L15 15.5H9l-1.8 2.4a2.3 2.3 0 01-3.9-1.1l-.7-3.4A4.5 4.5 0 017 8z"/><path d="M8 11v3M6.5 12.5h3M15.5 11.5h.01M17.5 13.5h.01"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  palette: '<path d="M12 3a9 9 0 100 18c1.4 0 2-1 2-2s-.7-2 0-3 2-1 3.2-1A4.8 4.8 0 0021 10c-.5-4-4.5-7-9-7z"/><circle cx="7.8" cy="11" r="1" fill="currentColor"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor"/><circle cx="15" cy="7.8" r="1" fill="currentColor"/>',
  trophy: '<path d="M7 4h10v4a5 5 0 01-10 0z"/><path d="M7 6H4a3 3 0 003 3M17 6h3a3 3 0 01-3 3M12 13v4M8.5 20h7M9.5 17h5"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6M20 16V6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="7"/>',
  star: '<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" fill="currentColor" stroke="none"/>',
  shard: '<path d="M12 2.5l4.2 9.5L12 21.5 7.8 12z" fill="currentColor" stroke="none"/><path d="M12 2.5v19M7.8 12h8.4" stroke="rgba(0,0,0,.3)" stroke-width="1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 018 0v2.5M12 14.5v2.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.3l3.5 2"/>',
  hourglass: '<path d="M6 3.5h12M6 20.5h12M7 3.5c0 5 5 6 5 8.5 0-2.5 5-3.5 5-8.5M7 20.5c0-5 5-6 5-8.5 0 2.5 5 3.5 5 8.5"/>',
  home: '<path d="M3.5 11L12 4l8.5 7M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>',
  'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  retry: '<path d="M4 12a8 8 0 101.8-5.1M4 4v4.5h4.5"/>',
  next: '<path d="M5 5l8 7-8 7zM16 5v14" />',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  sound: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
  mute: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  download: '<path d="M12 3.5v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15"/>',
  upload: '<path d="M12 15.5v-11M7.5 8.5L12 4l4.5 4.5M4.5 19.5h15"/>',
  trash: '<path d="M4.5 6.5h15M9 6.5V4.5h6v2M6.5 6.5l1 13h9l1-13M10 10v6M14 10v6"/>',
  diamond: '<path d="M12 3l7 6-7 12L5 9z"/><path d="M5 9h14M9 9l3 12M15 9l-3 12"/>',
  infinity: '<path d="M7 8.5c-2.2 0-4 1.5-4 3.5s1.8 3.5 4 3.5c2.7 0 4.4-2.4 5-3.5.6-1.1 2.3-3.5 5-3.5 2.2 0 4 1.5 4 3.5s-1.8 3.5-4 3.5c-2.7 0-4.4-2.4-5-3.5-.6-1.1-2.3-3.5-5-3.5z"/>',
  spark: '<path d="M12 2.5l2 7.5 7.5 2-7.5 2-2 7.5-2-7.5L2.5 12 10 10z" fill="currentColor" stroke="none"/>',
  wing: '<path d="M3 17c5-1 8-4 10-9 1 3 1 6-1 8 3-1 6-1 9-4-1 5-4 8-9 9-3 .6-6 .2-9-4z"/>',
  moon: '<path d="M19.5 14.5A8.5 8.5 0 019.5 4.5a8.5 8.5 0 1010 10z"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  crown: '<path d="M3.5 8l4.5 4 4-7 4 7 4.5-4-1.7 11H5.2z"/><path d="M6 16.5h12"/>',
  flower: '<circle cx="12" cy="12" r="2.6"/><path d="M12 9.4c-1-3.5.2-6.4 0-6.4s1 2.9 0 6.4zM12 14.6c1 3.5-.2 6.4 0 6.4s-1-2.9 0-6.4zM9.4 12c-3.5-1-6.4.2-6.4 0s2.9 1 6.4 0zM14.6 12c3.5 1 6.4-.2 6.4 0s-2.9-1-6.4 0zM10.2 9.8C7.4 7 4.4 7.1 4.4 7.1s1.5 2.7 5.8 2.7zM13.8 14.2c2.8 2.8 5.8 2.7 5.8 2.7s-1.5-2.7-5.8-2.7zM13.8 9.8c2.8-2.8 5.8-2.7 5.8-2.7s-1.5 2.7-5.8 2.7zM10.2 14.2C7.4 17 4.4 16.9 4.4 16.9s1.5-2.7 5.8-2.7z"/>',
  book: '<path d="M4 5.5c2.5-.8 5.2-.5 8 1.2 2.8-1.7 5.5-2 8-1.2v13c-2.5-.7-5.2-.4-8 1.2-2.8-1.6-5.5-1.9-8-1.2z"/><path d="M12 6.7v13"/>',
  feather: '<path d="M19.5 4.5c-6 0-11 3.5-12.5 9L5 19.5M7 17c4-1 7-2.5 9-5M8 12.5c3 .3 5.5-.3 8-2.5"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z" fill="currentColor"/>',
  wave: '<path d="M2.5 12c2-4 4-4 6 0s4 4 6 0 4-4 7 0M2.5 16c2-3 4-3 6 0s4 3 6 0 4-3 7 0"/>',
  medal: '<circle cx="12" cy="14.5" r="5.5"/><path d="M8.5 9.5L6 2.5h5l1.5 5M15.5 9.5L18 2.5h-5l-1 3.5"/><path d="M12 12l.8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z" fill="currentColor" stroke="none"/>',
  flame: '<path d="M12 21c4 0 6.5-2.6 6.5-6.2 0-2.7-1.6-4.4-3-6.1-.7 1.2-1.4 1.9-2.4 2.3.2-3-1-5.5-3.6-7.5.2 3-1 5.2-2.4 7.2-1 1.5-1.6 2.8-1.6 4.4C5.5 18.5 8 21 12 21z"/>',
  volume: '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.7h.01"/>',
  eye: '<path d="M2.5 12s3.6-6.5 9.5-6.5S21.5 12 21.5 12s-3.6 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 13.5h10"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v7M7 10h10"/>',
  touch: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  heart: '<path d="M12 20s-7-4.3-7-9.5A3.9 3.9 0 0112 7.8 3.9 3.9 0 0119 10.5C19 15.7 12 20 12 20z" fill="currentColor" stroke="none"/>',
  bolt: '<path d="M13 2.5L5 13.5h5.5L10 21.5l8-11.5h-5.5z"/>',
  sparkles: '<path d="M9 3l1.2 4 4 1.2-4 1.2L9 13.5 7.8 9.4 3.8 8.2l4-1.2zM17 12l.9 2.8 2.8.9-2.8.9L17 19.5l-.9-2.9-2.8-.9 2.8-.9zM17.5 3.5l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6z" fill="currentColor" stroke="none"/>',
  mask: '<path d="M3.5 6.5C6.5 5 9.2 4.5 12 4.5s5.5.5 8.5 2c0 6-2.6 10.5-8.5 13-5.9-2.5-8.5-7-8.5-13z"/><path d="M7 10c1.3-1.2 2.8-1.2 4 0M13 10c1.2-1.2 2.7-1.2 4 0M9.5 15c1.6 1 3.4 1 5 0"/>',
  quill: '<path d="M20.5 3.5c-5.5 0-10 2.5-12.5 7L5 14.5M5 20.5l2-5M7.5 15.5c4.5-.5 8-3 10.5-7M8.5 11c2.5.5 5-.2 7.5-2.5"/><path d="M3.5 20.5c1.5-1 3-1 4.5-.5"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19c3-4 6-7 10-9"/>',
  'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
  'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
  mirror: '<rect x="4" y="3" width="16" height="18" rx="4"/><path d="M12 3v18"/><path d="M8 8l-1.5 2.5L8 13M16 8l1.5 2.5L16 13M7.5 16h2M14.5 16h2"/>',
};

export function icon(name: string, size = 18, className = ''): string {
  const body = PATHS[name] ?? PATHS.spark;
  return `<svg class="ico ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** A large medallion glyph for achievements and result screens. */
export function medallion(name: string, size = 28): string {
  return `<span class="medallion">${icon(name, size)}</span>`;
}
