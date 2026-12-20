// (D627) Icons for types of events on the story line's stops and in its key: simple strokes on a 24 x 24 grid.
export const TYPE_ICONS: Array<{ id: string; name: string; d: string }> = [
  { id: 'star', name: 'Star', d: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z' },
  { id: 'crown', name: 'Crown', d: 'M3 19h18M4 19L3 7l5 4 4-6 4 6 5-4-1 12' },
  { id: 'battle', name: 'Battle', d: 'M5 5l14 14M19 5L5 19M5 5h4M5 5v4M19 5h-4M19 5v4' },
  { id: 'dagger', name: 'Death', d: 'M12 3v18M7 8h10' },
  { id: 'flag', name: 'Flag', d: 'M6 21V4M6 4h11l-2 4 2 4H6' },
  { id: 'castle', name: 'Castle', d: 'M4 20V8h3v2h2V8h6v2h2V8h3v12zM10 20v-5h4v5' },
  { id: 'ship', name: 'Ship', d: 'M3 15h18l-3 5H6zM12 15V3l6 9h-6M12 7l-5 6' },
  { id: 'flame', name: 'Fire', d: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4 0-6 1-10z' },
  { id: 'book', name: 'Book', d: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13' },
  { id: 'heart', name: 'Heart', d: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z' },
  { id: 'bolt', name: 'Bolt', d: 'M13 3L5 14h6l-1 7 8-11h-6z' },
  { id: 'person', name: 'Person', d: 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 21c0-4 3-7 7-7s7 3 7 7' },
  { id: 'scroll', name: 'Treaty', d: 'M7 4h11v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h3zM7 4v13M10 8h5M10 12h5' },
  { id: 'wave', name: 'Water', d: 'M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0' },
  { id: 'mountain', name: 'Mountain', d: 'M2 20L9 7l4 7 3-4 6 10z' },
  { id: 'dot', name: 'Dot', d: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
];
export const iconPath = (id: string | undefined): string | null => (id ? TYPE_ICONS.find((i) => i.id === id)?.d ?? null : null);
/** An icon drawn this size (in points) centred on a point, as an SVG transform on a 24 x 24 path. */
export const iconTransform = (cx: number, cy: number, size: number) => `translate(${cx - size / 2},${cy - size / 2}) scale(${size / 24})`;
