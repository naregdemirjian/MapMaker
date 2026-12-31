// The sheet of a galaxy's 2D map drawn as a printed one (D3044): a frame with letters and numbers to find a place by, the
// map's title, a key to its colours and signs, and a scale. Drawn over everything, at any size.
import type { MapDesign, Rgb } from './galaxy-map-design.ts';
import type { GalaxyFacts } from './galaxy-map-facts.ts';
import type { LayerName } from './galaxy-map-layers.ts';
import type { Look } from './galaxy-map-look.ts';
import type { Network } from './galaxy-map-network.ts';
import type { SectorGrid } from './galaxy-map-sectors.ts';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** (D3054) What a map can have beside grounds held, in the order of a key, and what each is called there. */
export const SIGNS = { occupied: 'Occupied', disputed: 'Disputed', sphere: 'Sphere of influence', war: 'Front', allied: 'Allies', neutral: 'Neutral zone', closed: 'Closed border', open: 'Open border' } as const;
export type SignKind = keyof typeof SIGNS;
/** What a sheet says: its title and the line under it, the powers in its key (the greatest first), whether there are lanes; what the galaxy has of its own (not known yet: undefined; null: the galaxy itself is not drawn), so that the key says nothing that is not there; how the map is turned (radians, clockwise), and where the galaxy's middle is on it (pixels); its date alone, how many systems and lanes it has, where in the galaxy the sheet's middle is and how large that is (light-years), for read-outs; the lines its lanes make; which of `SIGNS` are on it; (D3059) the grid of sectors laid over it; (D3063) how the design is set, and what was measured of the galaxy (none: not there yet); (D3070) the places an index would name: the famous ones, then the stops of the lanes, without the capitals; each power's capital (`seat`, light-years) and how much of the galaxy's circle its ground takes (`share`, of 1); the place that distances are told from (`own`: the system chosen, or the galaxy's own); whose ground a place is on (light-years; null: nobody's); (D3066) the network the lanes make (`lines`: the same lines, for a key alone). */
export interface SheetSaid { look?: Look; facts?: GalaxyFacts | null; net?: Network; places?: ReadonlyArray<{ name: string; x: number; y: number }>; signs?: readonly SignKind[]; title: string; under: string; powers: ReadonlyArray<{ name: string; colour: Rgb; held?: number; seat?: { name: string; x: number; y: number }; share?: number }>; own?: { name: string; x: number; y: number }; whose?(x: number, y: number): Rgb | null; lanes: boolean; has?: readonly LayerName[] | null; turn?: number; middle?: readonly [number, number]; date?: string; counts?: { systems: number; lanes: number }; at?: readonly [number, number]; radius?: number; sectors?: SectorGrid; lines?: ReadonlyArray<{ colour: Rgb; from: string; to: string; stops: number; round: boolean }> }
/** Where it is drawn (pixels): its box; pixels a light-year; how large its letters are (1: as on a screen); what is kept free above its foot for what lies over the map there, on the left and on the right. */
export interface SheetBox { x: number; y: number; w: number; h: number; scale: number; size: number; free?: { left: number; right: number } }
/** How wide the frame is (pixels at size 1), and how far what lies within it keeps from it. */
export const FRAME = 22, WITHIN = 12;

export const css = (c: Rgb, a = 1): string => `rgba(${c.map(Math.round).join(',')},${a})`;
/** The frame's squares: about as wide as they are high. */
export const squares = (w: number, h: number, size = 1): { across: number; down: number } => ({ across: Math.max(3, Math.min(26, Math.round(w / (182 * size)))), down: Math.max(2, Math.min(30, Math.round(h / (172 * size)))) });
/** The longest round distance that a scale of at most so many pixels shows (light-years). */
export const scaleLength = (scale: number, most: number): number => { let best = 0; for (let p = 1; p < 1e7; p *= 10) for (const m of [1, 2, 5]) if (m * p * scale <= most) best = m * p; return best; };

/** A sheet laid out: how far something of the map there (left, top, right, bottom) stands clear of its frame and its boxes (pixels; below 0: it is cut by the one or lies under another); whether that is too near for a name; whether a sign there, so wide, lies under one of its boxes; and its drawing. */
export interface Sheet { clear(l: number, t: number, r: number, b: number): number; cuts(l: number, t: number, r: number, b: number): boolean; hides(x: number, y: number, r: number): boolean; draw(): void }
/** How a design lays out its own. */
export type SheetMaker = (ctx: Ctx, d: MapDesign, said: SheetSaid, box: SheetBox) => Sheet | null;
export const sheetOf = (ctx: Ctx, d: MapDesign, said: SheetSaid, box: SheetBox): Sheet | null => d.sheet?.(ctx, d, said, box) ?? null;

/** What a sheet is laid out with: its measures (`k`: a pixel of the design's; `f`: how wide its frame is), its letters, and the pieces it is made of, drawn later in the order they were given; `put`: one that stands on the map as a box, that no name may lie half under. */
export function laying(ctx: Ctx, box: SheetBox, family: string, frame: number) {
  const { x, y, w, h, size: k } = box, boxes: Array<[number, number, number, number]> = [], parts: Array<() => void> = [], f = frame * k;
  const font = (weight: number, size: number, italic = false, letters = family): string => `${italic ? 'italic ' : ''}${weight} ${(size * k).toFixed(2)}px ${letters}`, spaced = (v: number): void => { ctx.letterSpacing = `${(v * k).toFixed(2)}px`; };
  const clear: Sheet['clear'] = (l, t, r, b) => boxes.reduce((least, q) => Math.min(least, Math.max(q[0] - r, l - q[2], q[1] - b, t - q[3])), Math.min(l - x - f, x + w - f - r, t - y - f, y + h - f - b));
  const wide = (text: string, f_: string, space = 0): number => { ctx.save(); ctx.font = f_; spaced(space); const m = ctx.measureText(text).width; spaced(0); ctx.restore(); return m; };
  return {
    k, f, parts, font, spaced, wide,
    short: (text: string, f_: string, most: number, space = 0): string => { if (wide(text, f_, space) <= most) return text; let t = text; while (t.length > 1 && wide(`${t}…`, f_, space) > most) t = t.slice(0, -1).trimEnd(); return `${t}…`; },
    put: (l: number, t: number, bw: number, bh: number, draw: () => void): void => { boxes.push([l, t, l + bw, t + bh]); parts.push(draw); },
    done: (): Sheet => ({
      clear, cuts: (l, t, r, b) => clear(l, t, r, b) < 2 * k, hides: (x_, y_, r) => boxes.some((q) => x_ + r > q[0] && x_ - r < q[2] && y_ + r > q[1] && y_ - r < q[3]),
      draw: () => { ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.textBaseline = 'middle'; for (const p of parts) p(); ctx.restore(); },
    }),
  };
}

/** The Atlas's: its ink, its paper, its letters; in the key a power's colours, and what the ground's own mean, each in one or more tints (`needs`: said only of a galaxy that has it). */
export interface AtlasLook { ink: Rgb; paper: Rgb; family: string; swatch(own: Rgb): { fill: Rgb; line: Rgb }; tints: ReadonlyArray<{ name: string; of: readonly Rgb[]; needs?: LayerName }> }
export const atlasSheet = (s: AtlasLook): SheetMaker => (ctx, d, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, s.family, FRAME), { parts, f, font, spaced, wide, short } = on, ink = css(s.ink);

  // ---- the frame, its squares lettered along the top and foot, numbered down the sides
  parts.push(() => {
    ctx.fillStyle = css(s.paper); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd');
    ctx.strokeStyle = ink; const o = 5 * k; ctx.lineWidth = 0.9 * k; ctx.strokeRect(x + o, y + o, w - 2 * o, h - 2 * o); ctx.lineWidth = 1.7 * k; ctx.strokeRect(x + f, y + f, w - 2 * f, h - 2 * f);
    // (with a grid of sectors a place is told by its code: letters for squares of the sheet's own beside those would mislead)
    if (said.sectors) return;
    const q = squares(w - 2 * f, h - 2 * f, k), across = (w - 2 * f) / q.across, down = (h - 2 * f) / q.down, mid = (o + f) / 2;
    ctx.lineWidth = 0.9 * k; ctx.beginPath();
    for (let i = 1; i < q.across; i++) { const at = x + f + i * across; ctx.moveTo(at, y + o); ctx.lineTo(at, y + f); ctx.moveTo(at, y + h - o); ctx.lineTo(at, y + h - f); }
    for (let i = 1; i < q.down; i++) { const at = y + f + i * down; ctx.moveTo(x + o, at); ctx.lineTo(x + f, at); ctx.moveTo(x + w - o, at); ctx.lineTo(x + w - f, at); }
    ctx.stroke(); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(600, 9);
    for (let i = 0; i < q.across; i++) { const at = x + f + (i + 0.5) * across, c = String.fromCharCode(65 + i); ctx.fillText(c, at, y + mid + 0.4 * k); ctx.fillText(c, at, y + h - mid + 0.4 * k); }
    for (let i = 0; i < q.down; i++) { const at = y + f + (i + 0.5) * down; ctx.fillText(String(i + 1), x + mid, at); ctx.fillText(String(i + 1), x + w - mid, at); }
  });

  const paper = (l: number, t: number, bw: number, bh: number): void => { ctx.fillStyle = css(s.paper, 0.95); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = ink; ctx.lineWidth = 0.9 * k; ctx.strokeRect(l, t, bw, bh); ctx.textAlign = 'left'; };
  const room = f + WITHIN * k, pad = 13 * k, put = (l: number, t: number, bw: number, bh: number, within: () => void): void => on.put(l, t, bw, bh, () => { paper(l, t, bw, bh); within(); });

  // ---- the title, in the right upper corner
  if (said.title && w >= 520 * k) {
    const big = font(700, 15), small = font(400, 10.5), most = 0.38 * w - 2 * pad, title = short(said.title.toUpperCase(), big, most, 2.1), under = said.under ? short(said.under, small, most) : '';
    const bw = Math.max(wide(title, big, 2.1) - 2.1 * k, under ? wide(under, small) : 0) + 2 * pad, bh = (under ? 52 : 34) * k, l = x + w - room - bw, t = y + room;
    put(l, t, bw, bh, () => { ctx.fillStyle = ink; ctx.font = big; spaced(2.1); ctx.fillText(title, l + pad, t + (under ? 19 : 17.5) * k); spaced(0); if (under) { ctx.font = small; ctx.fillStyle = css(s.ink, 0.82); ctx.fillText(under, l + pad, t + 37 * k); } });
  }

  // ---- the key, in the left lower corner: the powers, the signs, what the ground's colours mean
  const foot = y + h - room;
  if (w >= 700 * k && h >= 420 * k) {
    const tints = s.tints.filter((t) => said.has !== null && (!t.needs || !said.has || said.has.includes(t.needs))), line = 17 * k, plain = font(400, 10.5), swatch = 24 * k, signs = d.between.sign ? said.signs ?? [] : [], rest = (said.powers.length ? 1 : 0) + signs.length + (said.lanes ? 1 : 0) + tints.length, fit = Math.max(3, Math.floor((0.56 * h) / line) - rest), shown = said.powers.length > fit ? fit - 1 : said.powers.length;
    const rows: Array<{ text: string; italic?: boolean; draw: (l: number, m: number) => void }> = said.powers.slice(0, shown).map((p) => ({ text: p.name, draw: (l, m) => { const c = s.swatch(p.colour); ctx.fillStyle = css(c.fill); ctx.fillRect(l, m - 5 * k, swatch, 10 * k); ctx.strokeStyle = css(c.line); ctx.lineWidth = 1.2 * k; ctx.strokeRect(l, m - 5 * k, swatch, 10 * k); } }));
    if (shown < said.powers.length) rows.push({ text: `and ${said.powers.length - shown} more`, italic: true, draw: () => undefined });
    if (said.powers.length) rows.push({ text: 'Capital', draw: (l, m) => { const c = d.capital, r = 4.6 * k; ctx.fillStyle = css(c.fill ?? s.paper); ctx.beginPath(); if (c.form === 'ring') ctx.arc(l + swatch / 2, m, r, 0, 2 * Math.PI); else ctx.rect(l + swatch / 2 - r, m - r, 2 * r, 2 * r); ctx.fill(); ctx.strokeStyle = css(c.colour); ctx.lineWidth = 1.2 * k; ctx.stroke(); ctx.fillStyle = css(c.colour); ctx.beginPath(); ctx.arc(l + swatch / 2, m, 1.9 * k, 0, 2 * Math.PI); ctx.fill(); } });
    for (const q of signs) rows.push({ text: SIGNS[q], draw: (l, m) => { ctx.save(); ctx.translate(l, m - 5 * k); d.between.sign!(ctx, q, swatch, 10 * k, k); ctx.restore(); } });
    if (said.lanes) rows.push({ text: 'Lane', draw: (l, m) => { ctx.strokeStyle = css(d.lanes.colour(null)); ctx.lineWidth = 1.7 * k; ctx.beginPath(); ctx.moveTo(l, m); ctx.lineTo(l + swatch, m); ctx.stroke(); } });
    for (const { name, of } of tints) rows.push({ text: name, draw: (l, m) => of.forEach((c, i) => { ctx.fillStyle = css(c); ctx.fillRect(l + (i * swatch) / of.length, m - 5 * k, swatch / of.length + 0.5, 10 * k); }) });
    const most = 0.24 * w - 2 * pad - swatch - 9 * k, texts = rows.map((r) => short(r.text, font(400, 10.5, r.italic), most)), bw = Math.max(...rows.map((r, i) => wide(texts[i], font(400, 10.5, r.italic)))) + swatch + 9 * k + 2 * pad, bh = rows.length * line + 2 * pad - 6 * k, l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    put(l, t, bw, bh, () => rows.forEach((r, i) => { const m = t + pad - 3 * k + (i + 0.5) * line; r.draw(l + pad, m); ctx.font = r.italic ? font(400, 10.5, true) : plain; ctx.fillStyle = ink; ctx.fillText(texts[i], l + pad + swatch + 9 * k, m + 0.5 * k); }));
  }

  // ---- the scale, in the right lower corner
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w));
  if (ly && w >= 520 * k) {
    const len = ly * box.scale, text = `${ly.toLocaleString('en-GB')} light-year${ly === 1 ? '' : 's'}`, small = font(400, 10.5), bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 38 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, m = l + bw / 2, base = t + 28 * k;
    put(l, t, bw, bh, () => { ctx.font = small; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(text, m, t + 13.5 * k); ctx.strokeStyle = ink; ctx.lineWidth = 1.3 * k; ctx.beginPath(); ctx.moveTo(m - len / 2, base - 5 * k); ctx.lineTo(m - len / 2, base); ctx.lineTo(m + len / 2, base); ctx.lineTo(m + len / 2, base - 5 * k); ctx.moveTo(m, base - 3.5 * k); ctx.lineTo(m, base); ctx.stroke(); });
  }
  return on.done();
};
