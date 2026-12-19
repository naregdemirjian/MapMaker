// (D627) The key of a story line: its lines (each group) and the types of events, laid out in columns of at most
// `rows` each, so that adding lines widens it a column at a time instead of growing it without end.
export interface KeyEntry { kind: 'line' | 'type'; label: string; color: string; icon?: string }
export interface KeyData { lines: KeyEntry[]; types: KeyEntry[] }
export interface KeyItemLook { heading: string; lines: boolean; types: boolean; size: number; rows: number }
export interface KeyLaid { w: number; h: number; headingH: number; rowH: number; swatch: number; pad: number; heading: string; cols: Array<{ x: number; entries: KeyEntry[] }>; colW: number }

/** What the key lists: lines (only when there is more than one), then types that mean something (a colour in use, or an icon). */
export function keyEntries(data: KeyData, it: Pick<KeyItemLook, 'lines' | 'types'>): KeyEntry[] {
  return [...(it.lines && data.lines.length > 1 ? data.lines : []), ...(it.types ? data.types : [])];
}

export function layoutKey(data: KeyData, it: KeyItemLook, measure: (text: string, size: number) => number): KeyLaid {
  const size = Math.max(6, it.size), pad = Math.round(size * 0.9), rowH = Math.round(size * 1.7), swatch = Math.round(size * 1.6);
  const entries = keyEntries(data, it);
  const rows = Math.max(1, Math.floor(it.rows));
  const heading = it.heading.trim();
  const headingH = heading ? Math.round(size * 1.9) : 0;
  const nCols = Math.max(1, Math.ceil(entries.length / rows));
  const per = Math.ceil(entries.length / nCols) || 1;
  const cols: KeyLaid['cols'] = [];
  const colW = Math.max(40, ...entries.map((e) => swatch + 8 + measure(e.label, size)));
  for (let c = 0; c < nCols; c++) cols.push({ x: pad + c * (colW + pad), entries: entries.slice(c * per, (c + 1) * per) });
  const inner = cols.length ? nCols * colW + (nCols - 1) * pad : 0;
  const w = Math.max(pad * 2 + inner, heading ? pad * 2 + measure(heading, size * 1.1) : 0, 60);
  const h = pad + headingH + (entries.length ? per * rowH : rowH * 0.6) + pad * 0.6;
  return { w: Math.ceil(w), h: Math.ceil(h), headingH, rowH, swatch, pad, heading, cols, colW };
}
