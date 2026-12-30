const s = (d, z = 18, w = 1.8) => `<svg width="${z}" height="${z}" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  play: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.2v11.6L13.6 8z" fill="currentColor"/></svg>',
  pause: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h3.2v11H3.5zM9.3 2.5h3.2v11H9.3z" fill="currentColor"/></svg>',
  replay: s('<path d="M3 9a6 6 0 1 0 1.9-4.4"/><path d="M2.8 2.4v3h3"/>', 16),
  left: s('<path d="M11 3.5 5.5 9l5.5 5.5"/>'),
  right: s('<path d="M7 3.5 12.5 9 7 14.5"/>'),
  view: s('<path d="M9 2 15 5.5v7L9 16l-6-3.5v-7z"/><path d="M3 5.5 9 9l6-3.5M9 9v7"/>'),
  sun: s('<circle cx="9" cy="9" r="3.2"/><path d="M9 1.6v1.6M9 14.8v1.6M1.6 9h1.6M14.8 9h1.6M3.8 3.8l1.1 1.1M13.1 13.1l1.1 1.1M14.2 3.8l-1.1 1.1M4.9 13.1l-1.1 1.1"/>'),
  moon: s('<path d="M15 10.8A6.6 6.6 0 0 1 7.2 3a6.6 6.6 0 1 0 7.8 7.8z"/>'),
  sound: s('<path d="M2.5 7v4h2.8L9 14.2V3.8L5.3 7z"/><path d="M12 6.4a3.6 3.6 0 0 1 0 5.2M14 4.4a6.5 6.5 0 0 1 0 9.2"/>'),
  mute: s('<path d="M2.5 7v4h2.8L9 14.2V3.8L5.3 7z"/><path d="m12 7 4 4M16 7l-4 4"/>'),
  camera: s('<path d="M2 6.2a1.4 1.4 0 0 1 1.4-1.4h1.7L6.4 3h5.2l1.3 1.8h1.7A1.4 1.4 0 0 1 16 6.2v6.9a1.4 1.4 0 0 1-1.4 1.4H3.4A1.4 1.4 0 0 1 2 13.1z"/><circle cx="9" cy="9.4" r="2.7"/>'),
  scissors: s('<circle cx="4.5" cy="4.5" r="2"/><circle cx="4.5" cy="13.5" r="2"/><path d="M6.2 5.7 15.5 13M6.2 12.3 15.5 5"/>'),
  check: s('<path d="m4 9.5 3.4 3.4L14 5.6"/>', 16, 2.2),
  down: s('<path d="M9 3v11.5M4.5 10 9 14.5l4.5-4.5"/>'),
};
