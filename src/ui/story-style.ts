// The look of a story line (D379): every part of it adjustable, in a fixed order of sections, each a list of
// fields (so the panel that changes them is drawn from this list, and every field has its place). Themes are whole
// looks; a story line's own changes are kept over its theme. Also how a line's bends are drawn.

export type Bend = 'smooth' | 'metro' | 'step' | 'straight';
export type StopShape = 'circle' | 'diamond' | 'square' | 'bar' | 'none';
export type FontId = 'sans' | 'serif' | 'oldstyle' | 'mono' | 'narrow' | 'rounded';

export interface StoryStyle {
  canvas: { background: string; picture: string; pictureOpacity: number; pictureFit: 'cover' | 'tile' | 'stretch'; playhead: boolean; gaps: boolean };
  /**
   * (D642) `form`: the shape of the look. Lines: names above and below the stops (as before). Columns: text beside each
   * line, all on one side (down the page: at the right), cards as bare text. Bars: a lasting event as a bar with its
   * name inside (outside, after its end, where the bar is too short). Missing in kept story lines: lines. (D691) Rows:
   * the other kind of chart, a timeline (never kept here: `styleOf`, by the chart's kind).
   */
  layout: { form: 'lines' | 'columns' | 'bars' | 'rows'; place: 'alternate' | 'above' | 'below'; laneGap: number; lineGap: number; bendLength: number; lineNames: boolean };
  lines: { width: number; strandWidth: number; bend: Bend; curve: number; corner: number; cap: 'round' | 'butt' | 'square'; dash: 'solid' | 'dashed' | 'dotted'; opacity: number; colorBy: 'group' | 'one'; color: string; glow: number; ends: 'none' | 'arrow' | 'dot' };
  stops: { shape: StopShape; size: number; outline: number; fill: 'background' | 'solid' | 'own'; colorBy: 'type' | 'line' | 'one'; color: string; fillColor: string };
  names: { font: FontId; size: number; weight: 'normal' | 'bold'; color: string; upper: boolean; maxWidth: number; stem: number; stemShow: boolean; stemColor: string; dates: boolean; dateSize: number; dateColor: string; dateFirst: boolean; italic: boolean };
  cards: { show: 'off' | 'pictures' | 'all'; width: number; fill: string; border: string; radius: number; text: string; textSize: number; lines: number };
  grounds: { show: boolean; fill: string; opacity: number; border: string; borderWidth: number; radius: number; titleSize: number; titleColor: string; pad: number };
  collapse: { on: boolean; room: number; fill: string; text: string };
  /** (D623) Sections: a band behind all the lines (every other one paler), their edges, a heading over each. */
  sections: { bands: boolean; fill: string; opacity: number; edges: boolean; edgeColor: string; titleSize: number; titleColor: string; upper: boolean };
}

/** What the look starts as: the app's dark colours. */
export const DEFAULT_STYLE: StoryStyle = {
  canvas: { background: '#10161d', picture: '', pictureOpacity: 0.35, pictureFit: 'cover', playhead: true, gaps: true },
  layout: { form: 'lines', place: 'alternate', laneGap: 14, lineGap: 34, bendLength: 40, lineNames: true },
  lines: { width: 4.5, strandWidth: 4, bend: 'smooth', curve: 0.5, corner: 14, cap: 'round', dash: 'solid', opacity: 1, colorBy: 'group', color: '#6b9bd1', glow: 0, ends: 'none' },
  stops: { shape: 'circle', size: 13, outline: 3, fill: 'background', colorBy: 'type', color: '#6b9bd1', fillColor: '#10161d' },
  names: { font: 'sans', size: 13, weight: 'bold', color: '#e8eef4', upper: false, maxWidth: 190, stem: 14, stemShow: true, stemColor: '#ffffff47', dates: true, dateSize: 11, dateColor: '#8a97a6', dateFirst: false, italic: false },
  cards: { show: 'off', width: 190, fill: '#18212b', border: '#2c3a4a', radius: 8, text: '#c3ced9', textSize: 11.5, lines: 4 },
  grounds: { show: true, fill: '#ffffff', opacity: 0.04, border: '#ffffff26', borderWidth: 1, radius: 14, titleSize: 13, titleColor: '#e8eef4', pad: 16 },
  collapse: { on: true, room: 120, fill: '#22303f', text: '#e8eef4' },
  sections: { bands: true, fill: '#ffffff', opacity: 0.05, edges: true, edgeColor: '#ffffff40', titleSize: 14, titleColor: '#e8eef4', upper: true },
};

type Partial2<T> = { [K in keyof T]?: Partial<T[K]> };
const theme = (o: Partial2<StoryStyle>): StoryStyle => mergeStyle(DEFAULT_STYLE, o);

/** Whole looks to start from. */
export const THEMES: Array<{ id: string; name: string; style: StoryStyle }> = [
  { id: 'night', name: 'Night', style: DEFAULT_STYLE },
  { id: 'paper', name: 'Paper', style: theme({
    canvas: { background: '#f6f3ec' }, lines: { color: '#2a6fb5', width: 4, strandWidth: 3.5 },
    stops: { fillColor: '#f6f3ec', fill: 'background' }, names: { color: '#1c2530', dateColor: '#6b7684', stemColor: '#1c253040' },
    cards: { fill: '#ffffff', border: '#d9d3c4', text: '#3a4450' }, grounds: { fill: '#1c2530', opacity: 0.04, border: '#1c253026', titleColor: '#1c2530' },
    collapse: { fill: '#e6e0d2', text: '#1c2530' }, sections: { fill: '#1c2530', opacity: 0.045, edgeColor: '#1c253040', titleColor: '#1c2530' } }) },
  { id: 'parchment', name: 'Parchment', style: theme({
    canvas: { background: '#ead9b5' }, layout: { place: 'alternate' },
    lines: { color: '#6b4a2b', colorBy: 'one', width: 3, strandWidth: 2.5, bend: 'step', corner: 4, cap: 'butt' },
    stops: { shape: 'diamond', size: 12, outline: 0, fill: 'solid', colorBy: 'one', color: '#3b2a1a' },
    names: { font: 'oldstyle', size: 15, color: '#3b2a1a', dateColor: '#8c2f1b', dateSize: 13, dateFirst: true, stem: 34, stemColor: '#3b2a1a', weight: 'bold' },
    cards: { fill: '#f3e6c8', border: '#6b4a2b', text: '#5a4027', radius: 2 },
    grounds: { fill: '#6b4a2b', opacity: 0.06, border: '#6b4a2b80', titleColor: '#3b2a1a', radius: 4 },
    collapse: { fill: '#dcc79c', text: '#3b2a1a' }, sections: { fill: '#6b4a2b', opacity: 0.08, edgeColor: '#6b4a2b99', titleColor: '#8c2f1b', titleSize: 16 } }) },
  { id: 'metro', name: 'Metro', style: theme({
    canvas: { background: '#f4f1ea' }, layout: { laneGap: 26, bendLength: 60 },
    lines: { width: 11, strandWidth: 11, bend: 'metro', corner: 22, color: '#2a6fb5' },
    stops: { shape: 'circle', size: 20, outline: 4, fill: 'own', colorBy: 'one', color: '#1c2530', fillColor: '#ffffff' },
    names: { color: '#1c2530', dateColor: '#56677a', stemShow: false, stem: 18, stemColor: '#00000000' },
    cards: { fill: '#ffffff', border: '#1c2530', text: '#3a4450' }, grounds: { fill: '#1c2530', opacity: 0.04, border: '#1c253033', titleColor: '#1c2530' },
    collapse: { fill: '#ffffff', text: '#1c2530' }, sections: { fill: '#1c2530', opacity: 0.04, edgeColor: '#1c253033', titleColor: '#1c2530' } }) },
  { id: 'blueprint', name: 'Blueprint', style: theme({
    canvas: { background: '#123a63' }, lines: { color: '#d6ecff', colorBy: 'one', width: 2, strandWidth: 2, bend: 'straight', dash: 'solid', glow: 3 },
    stops: { shape: 'square', size: 10, outline: 2, colorBy: 'one', color: '#d6ecff', fillColor: '#123a63' },
    names: { font: 'mono', size: 12, weight: 'normal', color: '#ffffff', upper: true, dateColor: '#9cc6ee', stemColor: '#d6ecff66' },
    cards: { fill: '#0e3152', border: '#d6ecff66', text: '#cfe6ff' }, grounds: { fill: '#d6ecff', opacity: 0.05, border: '#d6ecff55', titleColor: '#ffffff', radius: 0 },
    collapse: { fill: '#0e3152', text: '#ffffff' }, sections: { fill: '#d6ecff', opacity: 0.06, edgeColor: '#d6ecff66', titleColor: '#ffffff' } }) },
];

/** (D642) The look's shape (lines, columns, bars) set over the theme; lines, the theme's own, leaves the setting out. */
export function withForm<S extends { style: Record<string, Record<string, unknown>> }>(s: S, form: StoryStyle['layout']['form']): S {
  const { form: _f, ...layout } = s.style.layout ?? {};
  return { ...s, style: { ...s.style, layout: form === 'lines' ? layout : { ...layout, form } } };
}

/** A look with changes laid over it, section by section; anything missing or of the wrong kind keeps the look's. */
export function mergeStyle(base: StoryStyle, over: unknown): StoryStyle {
  const o = (over && typeof over === 'object' ? over : {}) as Record<string, Record<string, unknown> | undefined>;
  const out = {} as Record<string, Record<string, unknown>>;
  for (const [sec, fields] of Object.entries(base) as Array<[string, Record<string, unknown>]>) {
    out[sec] = { ...fields };
    const given = o[sec];
    if (!given || typeof given !== 'object') continue;
    for (const [k, v] of Object.entries(given)) if (k in fields && typeof v === typeof fields[k]) out[sec][k] = v;
  }
  return out as unknown as StoryStyle;
}

export const FONTS: Record<FontId, { name: string; stack: string }> = {
  sans: { name: 'Sans', stack: '"Segoe UI", Inter, Arial, sans-serif' },
  serif: { name: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
  oldstyle: { name: 'Old style', stack: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif' },
  mono: { name: 'Typewriter', stack: 'Consolas, "Courier New", monospace' },
  narrow: { name: 'Narrow', stack: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif' },
  rounded: { name: 'Rounded', stack: '"Segoe UI Rounded", "Trebuchet MS", Verdana, sans-serif' },
};

/** One adjustable thing of the look, as the panel shows it. */
export type Field =
  | { key: string; label: string; type: 'range'; min: number; max: number; step: number; unit?: string; when?: (s: StoryStyle) => boolean; tip?: string }
  | { key: string; label: string; type: 'color'; when?: (s: StoryStyle) => boolean; tip?: string }
  | { key: string; label: string; type: 'toggle'; when?: (s: StoryStyle) => boolean; tip?: string }
  | { key: string; label: string; type: 'choice'; options: Array<[string, string]>; when?: (s: StoryStyle) => boolean; tip?: string }
  | { key: string; label: string; type: 'picture'; when?: (s: StoryStyle) => boolean; tip?: string };

/**
 * (D691) What means nothing on a timeline: bends and side lines, ticks to names (they stand beside their marks, on one
 * line), boxes round longer events (they are bars), gathering (every event is named).
 */
const NOT_IN_ROWS: Partial<Record<keyof StoryStyle, true | string[]>> = {
  lines: ['strandWidth', 'bend', 'curve', 'corner', 'glow'], names: ['maxWidth', 'dateFirst', 'stem', 'stemShow', 'stemColor'], layout: ['form', 'place', 'bendLength', 'laneGap'], grounds: true, collapse: true,
};
/** Whether a part of the look has a meaning for this look's kind of chart. */
export const fieldCounts = (sec: keyof StoryStyle, key: string, s: StoryStyle): boolean => { const no = s.layout.form === 'rows' ? NOT_IN_ROWS[sec] : undefined; return !no || (no !== true && !no.includes(key)); };

/** The sections of the look, in the order the panel shows them. */
export const STYLE_SECTIONS: Array<{ id: keyof StoryStyle; name: string; hint: string; fields: Field[] }> = [
  { id: 'lines', name: 'Lines', hint: 'thickness, bends, colour', fields: [
    { key: 'width', label: 'Thickness', type: 'range', min: 1, max: 24, step: 0.5, unit: 'px' },
    { key: 'strandWidth', label: 'Thickness of side lines', type: 'range', min: 1, max: 24, step: 0.5, unit: 'px' },
    { key: 'bend', label: 'Bends', type: 'choice', options: [['smooth', 'Smooth curve'], ['metro', 'Metro (45°)'], ['step', 'Step (90°)'], ['straight', 'Straight']] },
    { key: 'curve', label: 'How round', type: 'range', min: 0, max: 1, step: 0.05, when: (s) => s.lines.bend === 'smooth', tip: 'From a straight slant to a full S' },
    { key: 'corner', label: 'Corner roundness', type: 'range', min: 0, max: 60, step: 1, unit: 'px', when: (s) => s.lines.bend === 'metro' || s.lines.bend === 'step' },
    { key: 'cap', label: 'Shape of the tips', type: 'choice', options: [['round', 'Round'], ['butt', 'Flat'], ['square', 'Square']] },
    { key: 'ends', label: 'Mark at the end', type: 'choice', options: [['none', 'None'], ['arrow', 'Arrow'], ['dot', 'Dot']] },
    { key: 'dash', label: 'Pattern', type: 'choice', options: [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']] },
    { key: 'colorBy', label: 'Colour from', type: 'choice', options: [['group', 'Each group'], ['one', 'One colour']] },
    { key: 'color', label: 'Colour', type: 'color' },
    { key: 'opacity', label: 'Opacity', type: 'range', min: 0.1, max: 1, step: 0.05 },
    { key: 'glow', label: 'Glow', type: 'range', min: 0, max: 16, step: 1, unit: 'px' },
  ] },
  { id: 'stops', name: 'Stops', hint: 'the mark for each event', fields: [
    { key: 'shape', label: 'Shape', type: 'choice', options: [['circle', 'Circle'], ['diamond', 'Diamond'], ['square', 'Square'], ['bar', 'Bar'], ['none', 'None']] },
    { key: 'size', label: 'Size', type: 'range', min: 4, max: 40, step: 1, unit: 'px' },
    { key: 'outline', label: 'Outline', type: 'range', min: 0, max: 8, step: 0.5, unit: 'px' },
    { key: 'fill', label: 'Inside', type: 'choice', options: [['background', 'Hollow'], ['solid', 'Filled with its colour'], ['own', 'A colour of its own']] },
    { key: 'fillColor', label: 'Inside colour', type: 'color', when: (s) => s.stops.fill !== 'solid' },
    { key: 'colorBy', label: 'Colour from', type: 'choice', options: [['type', 'Event type'], ['line', 'Its line'], ['one', 'One colour']] },
    { key: 'color', label: 'Colour', type: 'color', when: (s) => s.stops.colorBy === 'one' },
  ] },
  { id: 'names', name: 'Names and dates', hint: 'font, size, where they go', fields: [
    { key: 'font', label: 'Font', type: 'choice', options: Object.entries(FONTS).map(([id, f]) => [id, f.name]) },
    { key: 'size', label: 'Size', type: 'range', min: 8, max: 32, step: 0.5, unit: 'px' },
    { key: 'weight', label: 'Weight', type: 'choice', options: [['bold', 'Bold'], ['normal', 'Regular']] },
    { key: 'italic', label: 'Italic', type: 'toggle' },
    { key: 'upper', label: 'Capitals', type: 'toggle' },
    { key: 'color', label: 'Colour', type: 'color' },
    { key: 'maxWidth', label: 'Widest before wrapping', type: 'range', min: 60, max: 400, step: 5, unit: 'px' },
    { key: 'dates', label: 'Show dates', type: 'toggle' },
    { key: 'dateFirst', label: 'Date above the name', type: 'toggle', when: (s) => s.names.dates },
    { key: 'dateSize', label: 'Date size', type: 'range', min: 7, max: 28, step: 0.5, unit: 'px', when: (s) => s.names.dates },
    { key: 'dateColor', label: 'Date colour', type: 'color', when: (s) => s.names.dates },
    { key: 'stem', label: 'Distance from the line', type: 'range', min: 0, max: 120, step: 1, unit: 'px' },
    { key: 'stemShow', label: 'Tick to the name', type: 'toggle' },
    { key: 'stemColor', label: 'Tick colour', type: 'color', when: (s) => s.names.stemShow },
  ] },
  { id: 'cards', name: 'Cards', hint: 'picture and description', fields: [
    { key: 'show', label: 'Show cards for', type: 'choice', options: [['off', 'No event'], ['pictures', 'Events with pictures'], ['all', 'Pictures or text']], tip: 'Add pictures and descriptions in an event\'s Properties; set one event\'s card under Chosen.' },
    { key: 'width', label: 'Width', type: 'range', min: 100, max: 420, step: 5, unit: 'px' },
    { key: 'lines', label: 'Lines of description', type: 'range', min: 0, max: 12, step: 1 },
    { key: 'textSize', label: 'Text size', type: 'range', min: 8, max: 20, step: 0.5, unit: 'px' },
    { key: 'text', label: 'Text colour', type: 'color' },
    { key: 'fill', label: 'Background', type: 'color' },
    { key: 'border', label: 'Border', type: 'color' },
    { key: 'radius', label: 'Corner roundness', type: 'range', min: 0, max: 24, step: 1, unit: 'px' },
  ] },
  { id: 'grounds', name: 'Longer events', hint: 'the box round each', fields: [
    { key: 'show', label: 'Show the box', type: 'toggle' },
    { key: 'fill', label: 'Fill', type: 'color', when: (s) => s.grounds.show },
    { key: 'opacity', label: 'Fill opacity', type: 'range', min: 0, max: 0.5, step: 0.01, when: (s) => s.grounds.show },
    { key: 'border', label: 'Border', type: 'color', when: (s) => s.grounds.show },
    { key: 'borderWidth', label: 'Border thickness', type: 'range', min: 0, max: 6, step: 0.5, unit: 'px', when: (s) => s.grounds.show },
    { key: 'radius', label: 'Corner roundness', type: 'range', min: 0, max: 40, step: 1, unit: 'px', when: (s) => s.grounds.show },
    { key: 'titleSize', label: 'Title size', type: 'range', min: 8, max: 32, step: 0.5, unit: 'px' },
    { key: 'titleColor', label: 'Title colour', type: 'color' },
    { key: 'pad', label: 'Room inside', type: 'range', min: 4, max: 60, step: 1, unit: 'px' },
  ] },
  { id: 'layout', name: 'Layout', hint: 'shape, where names go, spacing', fields: [
    { key: 'form', label: 'Shape', type: 'choice', options: [['lines', 'Lines: names above and below'], ['columns', 'Columns: text beside each line'], ['bars', 'Bars: lasting events as bars']],
      tip: 'Columns: every name and card on one side of its line (down the page, at the right), cards as plain text. Bars: an event that lasts drawn as a bar with its name inside (a life, a reign)' },
    { key: 'place', label: 'Names', type: 'choice', options: [['alternate', 'Above and below in turn'], ['above', 'All above'], ['below', 'All below']], when: (s) => s.layout.form !== 'columns' },
    { key: 'bendLength', label: 'Length of a bend', type: 'range', min: 8, max: 200, step: 1, unit: 'px' },
    { key: 'laneGap', label: 'Room between side lines', type: 'range', min: 0, max: 120, step: 1, unit: 'px' },
    { key: 'lineGap', label: 'Room between lines', type: 'range', min: 0, max: 200, step: 1, unit: 'px' },
    { key: 'lineNames', label: 'Name each line', type: 'toggle' },
  ] },
  { id: 'collapse', name: 'Gathering', hint: 'many events, zoomed out', fields: [
    { key: 'on', label: 'Gather crowded events', type: 'toggle', tip: 'Zoomed out, events too close to name are gathered into one stop; click it to go closer in' },
    { key: 'room', label: 'Room each name needs', type: 'range', min: 40, max: 400, step: 5, unit: 'px', when: (s) => s.collapse.on },
    { key: 'fill', label: 'Gathered stop colour', type: 'color', when: (s) => s.collapse.on },
    { key: 'text', label: 'Its text colour', type: 'color', when: (s) => s.collapse.on },
  ] },
  { id: 'sections', name: 'How sections look', hint: 'their bands, edges and headings', fields: [
    { key: 'bands', label: 'Show the bands', type: 'toggle', tip: 'A band behind all the lines for each section, every other one paler' },
    { key: 'fill', label: 'Band colour', type: 'color', when: (s) => s.sections.bands, tip: 'A section given a colour of its own keeps it' },
    { key: 'opacity', label: 'Band opacity', type: 'range', min: 0, max: 0.5, step: 0.01, when: (s) => s.sections.bands },
    { key: 'edges', label: 'Lines at the edges', type: 'toggle' },
    { key: 'edgeColor', label: 'Edge colour', type: 'color', when: (s) => s.sections.edges },
    { key: 'titleSize', label: 'Heading size', type: 'range', min: 8, max: 40, step: 0.5, unit: 'px' },
    { key: 'titleColor', label: 'Heading colour', type: 'color' },
    { key: 'upper', label: 'Headings in capitals', type: 'toggle' },
  ] },
  { id: 'canvas', name: 'Background', hint: 'colour, a picture behind everything', fields: [
    { key: 'background', label: 'Colour', type: 'color' },
    { key: 'picture', label: 'Picture behind', type: 'picture' },
    { key: 'pictureFit', label: 'Picture fills', type: 'choice', options: [['cover', 'Covering'], ['tile', 'Tiled'], ['stretch', 'Stretched']], when: (s) => !!s.canvas.picture },
    { key: 'pictureOpacity', label: 'Picture opacity', type: 'range', min: 0, max: 1, step: 0.05, when: (s) => !!s.canvas.picture },
    { key: 'playhead', label: 'Show the date viewed', type: 'toggle' },
    { key: 'gaps', label: 'Mark quiet gaps', type: 'toggle' },
  ] },
];

/** A colour with its strength: '#rrggbb' or '#rrggbbaa' as given; anything else, a fallback. */
export const colour = (c: string, fallback = '#888888') => (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(c) ? c : fallback);

/**
 * A line through points drawn with the look's bends: the points are the line's corners in turn (a strand: off the
 * line, along, back on); between two at different heights, a bend of the kind chosen.
 */
export function linePath(pts: Array<[number, number]>, st: StoryStyle['lines']): string {
  if (pts.length < 2) return '';
  let d = `M${r(pts[0][0])},${r(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (y0 === y1 || st.bend === 'straight') { d += ` L${r(x1)},${r(y1)}`; continue; }
    if (st.bend === 'smooth') {
      const k = Math.max(0, Math.min(1, st.curve)), dx = x1 - x0;
      d += ` C${r(x0 + dx * k)},${r(y0)} ${r(x1 - dx * k)},${r(y1)} ${r(x1)},${r(y1)}`;
      continue;
    }
    // Metro: level, then a slant of 45° (as steep as there is room for), then level; step: level, up, level.
    const dx = x1 - x0, dy = y1 - y0, run = st.bend === 'metro' ? Math.min(Math.abs(dx), Math.abs(dy)) : 0;
    const flat = (Math.abs(dx) - run) / 2 * Math.sign(dx);
    const corners: Array<[number, number]> = [[x0 + flat, y0], [x1 - flat, y1]];
    d += rounded([x0, y0], corners, [x1, y1], st.corner);
  }
  return d;
}
const r = (v: number) => Math.round(v * 10) / 10;
/** From `a` through the corners to `b`, each corner rounded by up to `rad`. */
function rounded(a: [number, number], corners: Array<[number, number]>, b: [number, number], rad: number): string {
  const all = [a, ...corners, b];
  let d = '';
  for (let i = 1; i < all.length - 1; i++) {
    const [px, py] = all[i - 1], [cx, cy] = all[i], [nx, ny] = all[i + 1];
    const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy);
    const k = Math.min(rad, l1 / 2, l2 / 2);
    if (k < 0.5 || l1 < 1e-6 || l2 < 1e-6) { d += ` L${r(cx)},${r(cy)}`; continue; }
    const ax = cx - ((cx - px) / l1) * k, ay = cy - ((cy - py) / l1) * k, bx = cx + ((nx - cx) / l2) * k, by = cy + ((ny - cy) / l2) * k;
    d += ` L${r(ax)},${r(ay)} Q${r(cx)},${r(cy)} ${r(bx)},${r(by)}`;
  }
  return `${d} L${r(b[0])},${r(b[1])}`;
}

/** A drawn line between two places (a link), bent by `curve` (−1 to 1: which way and how far it bows). */
export function linkPath(a: [number, number], b: [number, number], curve: number): string {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const cx = mx - (dy / len) * curve * len * 0.5, cy = my + (dx / len) * curve * len * 0.5;
  return `M${r(a[0])},${r(a[1])} Q${r(cx)},${r(cy)} ${r(b[0])},${r(b[1])}`;
}
