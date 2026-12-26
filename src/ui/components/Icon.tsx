// (D664, the tidy-up) The interface's one set of icons: plain line drawings on a grid of 16, coloured as the words
// beside them, in place of the symbols typed before (▾ ≡ ✎ ↗ …), which every computer drew in another font, size and
// height. An icon alone on a button needs its words in `title` and `aria-label`. The tools' own icons: shell/ToolIcon.
import type { CSSProperties, ReactNode } from 'react';

const FILL = 'fill="currentColor" stroke="none"';
const DRAWN = {
  // Folding, steps, menus
  down: '<path d="M4 6l4 4 4-4"/>', up: '<path d="M4 10l4-4 4 4"/>', right: '<path d="M6 4l4 4-4 4"/>', left: '<path d="M10 4L6 8l4 4"/>',
  'far-left': '<path d="M8.5 4l-4 4 4 4M12.5 4l-4 4 4 4"/>', 'far-right': '<path d="M7.5 4l4 4-4 4M3.5 4l4 4-4 4"/>',
  menu: '<path d="M3 4.5h10M3 8h10M3 11.5h10"/>',
  more: `<g ${FILL}><circle cx="3.5" cy="8" r="1.2"/><circle cx="8" cy="8" r="1.2"/><circle cx="12.5" cy="8" r="1.2"/></g>`,
  grip: `<g ${FILL}><circle cx="6" cy="4" r="1"/><circle cx="10" cy="4" r="1"/><circle cx="6" cy="8" r="1"/><circle cx="10" cy="8" r="1"/><circle cx="6" cy="12" r="1"/><circle cx="10" cy="12" r="1"/></g>`,
  'arrow-left': '<path d="M13 8H3.5M7 4.5L3.5 8 7 11.5"/>', 'arrow-right': '<path d="M3 8h9.5M9 4.5L12.5 8 9 11.5"/>',
  'arrow-up': '<path d="M8 13V3.5M4.5 7L8 3.5 11.5 7"/>', 'arrow-down': '<path d="M8 3v9.5M4.5 9L8 12.5 11.5 9"/>',
  // Doing
  close: '<path d="M4 4l8 8M12 4l-8 8"/>', plus: '<path d="M8 3.5v9M3.5 8h9"/>', minus: '<path d="M3.5 8h9"/>', check: '<path d="M3.5 8.5l3 3 6-7"/>',
  edit: '<path d="M3 13l.8-3L11 2.8l2.2 2.2L6 12.2z"/><path d="M9.6 4.2l2.2 2.2"/>',
  open: '<path d="M6 4h6v6M12 4l-7.5 7.5"/>',
  undo: '<path d="M3.5 6h6a3.6 3.6 0 010 7.2H6.5"/><path d="M6.3 3L3.4 6l2.9 3"/>', redo: '<path d="M12.5 6h-6a3.6 3.6 0 000 7.2h3"/><path d="M9.7 3l2.9 3-2.9 3"/>',
  reset: '<path d="M3 8a5 5 0 101.6-3.7"/><path d="M3 2.5v3h3"/>', turn: '<path d="M13 8a5 5 0 11-1.6-3.7"/><path d="M13 2.5v3h-3"/>',
  again: '<path d="M13 7a5.2 5.2 0 00-9.6-1.8M3 9a5.2 5.2 0 009.6 1.8"/><path d="M3.2 2.4v3h3M12.8 13.6v-3h-3"/>',
  copy: '<path d="M6 6h7v7H6z"/><path d="M10 6V3H3v7h3"/>', trash: '<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/>',
  swap: '<path d="M3 5.5h9M9.5 3L12 5.5 9.5 8M13 10.5H4M6.5 8L4 10.5 6.5 13"/>', search: '<circle cx="7" cy="7" r="4"/><path d="M10 10l3.5 3.5"/>',
  link: '<path d="M6.8 9.2l2.4-2.4"/><path d="M7.5 5.2l1.6-1.6a2.4 2.4 0 013.4 3.4l-1.6 1.6M8.5 10.8l-1.6 1.6a2.4 2.4 0 01-3.4-3.4l1.6-1.6"/>',
  // States
  lock: '<path d="M4 7.5h8v5.7H4z"/><path d="M5.6 7.5V5.3a2.4 2.4 0 014.8 0v2.2"/>', unlock: '<path d="M4 7.5h8v5.7H4z"/><path d="M5.6 7.5V5a2.4 2.4 0 014.6-.9"/>',
  pin: '<path d="M8 10v4M4.8 10h6.4l-1-3.4V3H5.8v3.6z"/>',
  eye: '<path d="M1.8 8S4 4 8 4s6.2 4 6.2 4-2.2 4-6.2 4-6.2-4-6.2-4z"/><circle cx="8" cy="8" r="1.8"/>', 'eye-off': '<path d="M1.8 8S4 4 8 4s6.2 4 6.2 4-2.2 4-6.2 4-6.2-4-6.2-4z" opacity="0.5"/><path d="M3 13L13 3"/>',
  key: `<path d="M8 3l5 5-5 5-5-5z" ${FILL}/>`, 'key-empty': '<path d="M8 3.4L12.6 8 8 12.6 3.4 8z"/>', star: '<path d="M8 2.6l1.7 3.5 3.8.5-2.8 2.7.7 3.8L8 11.3l-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z"/>',
  record: `<circle cx="8" cy="8" r="3.4" ${FILL}/>`, warning: `<path d="M8 2.6l5.8 10.2H2.2z"/><path d="M8 6.5v2.9"/><circle cx="8" cy="11.2" r="0.8" ${FILL}/>`,
  info: `<circle cx="8" cy="8" r="5.6"/><path d="M8 7.4v3.4"/><circle cx="8" cy="5.2" r="0.8" ${FILL}/>`, clock: '<circle cx="8" cy="8" r="5.6"/><path d="M8 4.8V8l2.2 1.4"/>',
  // Playing
  play: `<path d="M5 3.2l7.4 4.8L5 12.8z" ${FILL}/>`, pause: `<path d="M4.5 3.5h2.2v9H4.5zM9.3 3.5h2.2v9H9.3z" ${FILL}/>`, stop: `<path d="M4 4h8v8H4z" ${FILL}/>`,
  back: `<path d="M11 3.2L3.6 8l7.4 4.8z" ${FILL}/>`, 'to-start': `<path d="M12.5 3.2L5.6 8l6.9 4.8z" ${FILL}/><path d="M3.6 3.4v9.2"/>`, 'to-end': `<path d="M3.5 3.2L10.4 8l-6.9 4.8z" ${FILL}/><path d="M12.4 3.4v9.2"/>`,
  // The window
  panels: '<path d="M2.5 3.5h11v9h-11zM6 3.5v9M6 8.5h7.5"/>', split: '<path d="M2.5 3.5h11v9h-11zM8 3.5v9"/>', across: '<path d="M8 3v10M5 5.5L2.5 8 5 10.5M11 5.5L13.5 8 11 10.5"/>',
  full: '<path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"/>', window: '<path d="M6 6V3h7v7h-3"/><path d="M3 6h7v7H3z"/>', branch: '<path d="M4.5 5.4v5.2M4.5 10c0-3.4 7-1.4 7-4.6"/><circle cx="4.5" cy="4" r="1.4"/><circle cx="4.5" cy="12" r="1.4"/><circle cx="11.5" cy="4" r="1.4"/>',
  sound: '<path d="M6 12V4l6.5-1.3v7.8"/><circle cx="4.4" cy="12" r="1.6"/><circle cx="10.9" cy="10.6" r="1.6"/>',
  // Maps and the ways to see them
  home: '<path d="M2.5 8L8 3l5.5 5"/><path d="M4.2 6.8V13h7.6V6.8"/>', map: '<path d="M2.5 4.4L6 3l4 1.4L13.5 3v8.6L10 13l-4-1.4L2.5 13z"/><path d="M6 3v8.6M10 4.4V13"/>',
  terrain: '<path d="M1.8 12.8L6.2 5l2.6 4.4 1.5-1.8 3.9 5.2z"/>', globe: '<circle cx="8" cy="8" r="5.6"/><path d="M2.4 8h11.2M8 2.4c2.6 2.6 2.6 8.6 0 11.2M8 2.4c-2.6 2.6-2.6 8.6 0 11.2"/>',
  orbits: `<circle cx="8" cy="8" r="1.7" ${FILL}/><ellipse cx="8" cy="8" rx="6.2" ry="3.6"/><circle cx="13.2" cy="6" r="1" ${FILL}/>`,
  // The Galaxy Studio's topics (D3027)
  begin: `<circle cx="8" cy="8" r="5.6"/><path d="M6.6 5.5l4 2.5-4 2.5z" ${FILL}/>`, four: '<path d="M2.8 2.8h4v4h-4zM9.2 2.8h4v4h-4zM2.8 9.2h4v4h-4zM9.2 9.2h4v4h-4z"/>', oval: '<ellipse cx="8" cy="8" rx="6.2" ry="3.8"/>',
  arms: '<path d="M12.2 4.6C10.4 2.4 5 2.8 5 5.6 5 8 11 8 11 10.4c0 2.8-5.4 3.2-7.2 1"/>', edge: '<path d="M1.6 8h12.8"/><ellipse cx="8" cy="8" rx="3" ry="2.1" fill="currentColor"/>',
  around: '<circle cx="8" cy="8" r="2.4"/><circle cx="8" cy="8" r="6" stroke-dasharray="1.2 2.57"/>', rings: '<ellipse cx="8" cy="8" rx="6.2" ry="4.2"/><ellipse cx="8" cy="8" rx="3" ry="1.7"/>', paint: '<path d="M13.4 2.6L7 9M7 9c-1.6-.4-2.8.6-3 2-.1.9-.6 1.6-1.4 2 2.4.6 5.2 0 5.4-2.2.1-.8-.3-1.5-1-1.8z"/>',
  row: '<circle cx="3.6" cy="8" r="2.2"/><circle cx="8.6" cy="8" r="1.4"/><circle cx="12.8" cy="8" r="1.6"/>', '3d': '<path d="M8 2.4l5 2.8v5.6l-5 2.8-5-2.8V5.2z"/><path d="M3 5.2L8 8l5-2.8M8 8v5.6"/>',
  chart: `<path d="M3 3v10h10"/><g ${FILL}><circle cx="6" cy="9.5" r="1.1"/><circle cx="8.6" cy="5.6" r="1.1"/><circle cx="11.4" cy="8.4" r="1.1"/></g>`,
  picture: '<path d="M2.5 3.5h11v9h-11z"/><path d="M3 11.5l3.2-3.4 2.4 2.4 1.8-1.7 2.8 2.7"/><circle cx="10.6" cy="6" r="1"/>',
  sun: '<circle cx="8" cy="8" r="2.6"/><path d="M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8M3.6 3.6l1.3 1.3M11.1 11.1l1.3 1.3M12.4 3.6l-1.3 1.3M4.9 11.1l-1.3 1.3"/>',
  stars: '<path d="M8 2.2l1.4 4.4L13.8 8l-4.4 1.4L8 13.8 6.6 9.4 2.2 8l4.4-1.4z"/>', sheet: '<path d="M2.5 3.5h11v9h-11z"/><path d="M2.5 9l4-1.5 3 2 4-2.5"/>',
  grid: '<circle cx="8" cy="8" r="5.6"/><circle cx="8" cy="8" r="2.6"/><path d="M8 1.6v12.8M1.6 8h12.8"/>', list: '<path d="M2.5 3.5h11v9h-11zM5 6.4h6M5 9.6h4"/>', depth: '<path d="M5 13V3.5M2.6 6L5 3.5 7.4 6M11 3v9.5M8.6 10L11 12.5 13.4 10"/>',
  // Things on a star map
  square: `<path d="M4.5 4.5h7v7h-7z" ${FILL}/>`, triangle: `<path d="M8 3.6l5 8.8H3z" ${FILL}/>`, ring: '<circle cx="8" cy="8" r="4.8"/>', burst: '<path d="M8 2.5v11M2.5 8h11M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/>',
  cloud: '<path d="M4.6 12.4a2.7 2.7 0 01-.3-5.4 3.8 3.8 0 017.4-.6 3 3 0 01-.4 6z"/>', half: `<circle cx="8" cy="8" r="5"/><path d="M8 3a5 5 0 010 10z" ${FILL}/>`, frame: '<path d="M2.5 4.5h11v7h-11z"/>',
  text: '<path d="M3.5 4h9M8 4v8.5"/>', at: '<circle cx="8" cy="8" r="2.4"/><path d="M10.4 5.6v3.2a1.6 1.6 0 003.1-.8A5.5 5.5 0 108 13.5a5.4 5.4 0 003-.9"/>', line: '<path d="M3 13L13 3"/>', curve: '<path d="M2.5 11.5c1.5-8 9.5-8 11 0"/>', handle: `<circle cx="8" cy="8" r="5.2"/><circle cx="8" cy="8" r="1.4" ${FILL}/>`,
  // How far a thing is (a half: to be checked; the plain ring: nothing said)
  draft: '<circle cx="8" cy="8" r="5" stroke-dasharray="2.1 1.8"/>', done: '<circle cx="8" cy="8" r="5.6"/><path d="M5.4 8.3l1.8 1.8 3.4-3.9"/>', none: '<circle cx="8" cy="8" r="5"/><path d="M5.6 8h4.8"/>',
  dashed: '<path d="M2 8h3M6.8 8h2.6M11.2 8H14"/>', shift: '<path d="M2.5 8h7M7 5l3 3-3 3M13 4v8"/>', hidden: '<circle cx="8" cy="8" r="4.8" stroke-dasharray="2 2"/>',
} as const;

export type IconName = keyof typeof DRAWN;

// (One object per icon, kept: given a new one at every drawing, React would put the icon's drawing in again,
// and a click whose press landed on the old drawing would be lost.)
const HTML = Object.fromEntries(Object.entries(DRAWN).map(([id, html]) => [id, { __html: html }])) as Record<IconName, { __html: string }>;

/** An icon of the set; `size` in px (16: drawn on whole pixels; 12 in small rows). Beside words it needs no words of its own. */
export function Icon({ name, size = 16, className, style }: { name: IconName; size?: 12 | 14 | 16 | 20 | 24; className?: string; style?: CSSProperties }) {
  return <svg className={className ? `icon ${className}` : 'icon'} style={style} aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={size <= 12 ? 1.8 : 1.4} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={HTML[name]} />;
}

/** Words that may end in ' ↗' (menus and commands are plain text): the mark for "goes to another page" drawn. */
export const signed = (text: string): ReactNode => (text.endsWith(' ↗') ? <>{text.slice(0, -2)} <Icon name="open" size={12} /></> : text);

/** The fold mark of a section, a row or a list: pointing right when folded, down when open. */
export const Fold = ({ open }: { open: boolean }) => <Icon name={open ? 'down' : 'right'} size={12} className="fold-mark" />;
