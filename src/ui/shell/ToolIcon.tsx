// The tools' icons (D198): plain line drawings, coloured as the text around them.
import type { StarTool, Tool } from '../store.ts';

export const TOOL_ICONS: Record<Tool, string> = {
  // (D482) A star map's Territory tools (D664: its own screen shows these too).
  claim: '<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
  handle: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.6"/>',
  treaty: '<path d="M4 18L20 6" stroke-dasharray="3 2.5"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="6" r="1.6"/>',
  wave: '<path d="M3 14c3-4 6-4 9 0s6 4 9 0"/><path d="M3 9c3-4 6-4 9 0s6 4 9 0"/>',
  front: '<path d="M4 12h13"/><path d="M13 7l5 5-5 5"/>',
  measure: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
  build: '<path d="M3 20h18M5 20V10l7-5 7 5v10"/><path d="M10 20v-5h4v5"/>',
  select: '<path d="M5 3l12 9-6 1-3 6z"/>',
  lasso: '<path d="M4 20c3 0 4-2 4-4l9-11 3 3-11 9c-2 0-3 1-5 3z"/>',
  polygon: '<path d="M5 6l9-2 6 8-7 8-8-4z"/><circle cx="5" cy="6" r="1.4"/><circle cx="14" cy="4" r="1.4"/><circle cx="20" cy="12" r="1.4"/><circle cx="13" cy="20" r="1.4"/><circle cx="5" cy="16" r="1.4"/>',
  // (D578, history-97) The Border pen: a curve with its points and a handle, not a second pencil beside the brush.
  pen: '<path d="M4 18c3-8 13-8 16 0"/><rect x="2.5" y="16.5" width="3" height="3"/><rect x="18.5" y="16.5" width="3" height="3"/><path d="M12 12V5"/><circle cx="12" cy="4" r="1.5"/>',
  vertex: '<path d="M5 18L11 6l8 9"/><circle cx="5" cy="18" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="19" cy="15" r="1.8"/>',
  split: '<path d="M6 4h12v16H6z"/><path d="M3 15L21 8" stroke-dasharray="3 2.5"/>',
  regions: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  reach: '<path d="M7 3v18" stroke-dasharray="2.5 2.5"/><path d="M3 12h15M14 8l4 4-4 4"/>',
  erase: '<path d="M4 16l9-9 6 6-6 6H8zM9 11l5 5M11 20h9"/>',
  feature: '<path d="M4 17c4-10 8 3 15-9"/><path d="M15 7l4 1-1 4"/><circle cx="6" cy="7" r="1.8"/>',
  place: '<path d="M12 21s6-6 6-11a6 6 0 10-12 0c0 5 6 11 6 11z"/><circle cx="12" cy="10" r="2"/>',
  sculpt: '<path d="M3 19l6-10 4 6 3-4 5 8z"/>',
  disaster: '<path d="M13 3L6 13h5l-1 8 8-11h-5z"/>',
  field: '<path d="M12 4c3 4 5 6 5 10a5 5 0 01-10 0c0-2 1-3 2-5 1 2 2 2 2 2 0-3 0-5 1-7z"/>',
  lanes: '<circle cx="5" cy="17" r="2"/><circle cx="19" cy="7" r="2"/><path d="M7 16l10-8"/>',
  systems: '<path d="M12 4l2 5 5 1-4 3 1 6-4-3-4 3 1-6-4-3 5-1z"/>',
  'draw-pen': '<path d="M12 3l5.5 8.5L12 21l-5.5-9.5z"/><circle cx="12" cy="11.5" r="1.6"/><path d="M12 3v7"/>',
  'draw-brush': '<path d="M19 4l1 1-9 9-2-1-1-2z"/><path d="M8 13c-3 0-4 2-4 4 0 1-1 2-2 2 3 1 7 0 7-3z"/>',
  'draw-text': '<path d="M5 5h14M12 5v15M9 20h6"/>',
  shape: '<rect x="3.5" y="4" width="10" height="8" rx="0.5"/><ellipse cx="15" cy="15" rx="5.5" ry="4.5"/>',
};

/** (D664) The tools of a star map's Stars page, drawn alike. */
const STAR_TOOL_ICONS: Record<StarTool, string> = {
  select: TOOL_ICONS.select, place: TOOL_ICONS.place, text: TOOL_ICONS['draw-text'], measure: TOOL_ICONS.measure,
  add: '<path d="M10 4l1.9 5.1L17 11l-5.1 1.9L10 18l-1.9-5.1L3 11l5.1-1.9z"/><path d="M18.5 15.5v5M16 18h5"/>',
  move: '<path d="M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5"/>',
  group: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" stroke-dasharray="3.4 2.6"/><circle cx="9.5" cy="11" r="1.3"/><circle cx="14.5" cy="13.5" r="1.3"/>',
  route: '<path d="M5 18C6 8 18 16 19 6"/><circle cx="5" cy="18.5" r="1.8"/><circle cx="19" cy="5.5" r="1.8"/>',
  region: '<path d="M7 18a4 4 0 01-.5-8 5.6 5.6 0 0110.8-.9A4.5 4.5 0 0117 18z"/>',
};

// (One object per icon, kept: given a new one at every drawing, React would put the icon's drawing in again,
// and a click whose press landed on the old drawing would be lost.)
const HTML = Object.fromEntries(Object.entries({ ...STAR_TOOL_ICONS, ...TOOL_ICONS }).map(([id, html]) => [id, { __html: html }])) as Record<Tool | StarTool, { __html: string }>;

export function ToolIcon({ id, size = 16 }: { id: Tool | StarTool; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" dangerouslySetInnerHTML={HTML[id]} />;
}
