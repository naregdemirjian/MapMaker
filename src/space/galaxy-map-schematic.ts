// The Schematic (D3049): the galaxy's 2D map as a diagram on a dark ground, wholly of flat shapes with clean edges: the disc as
// rings, the arms as ribbons with their names in them, the bar and the middle, the powers laid over them see-through. The
// shapes come from what the galaxy is built from (galaxy-map-flat.ts); nothing is asked of the card.
import { blend, INTER, type MapDesign, type Marked, type Rgb, WHITE } from './galaxy-map-design.ts';
import { type FlatGalaxy, softPath } from './galaxy-map-flat.ts';
import { css, laying, scaleLength, type SheetMaker, WITHIN } from './galaxy-map-sheet.ts';

const SKY: Rgb = [13, 19, 32], PANEL: Rgb = [22, 31, 50], TEXT: Rgb = [226, 234, 247], MUTED: Rgb = [138, 156, 188];
/** The disc's rings, the outermost first; the shapes of a galaxy without arms, and of one that is old stars throughout. */
const DISCS: readonly Rgb[] = [[20, 29, 48], [25, 36, 59], [30, 44, 71]], YOUNG: readonly Rgb[] = [[20, 29, 48], [27, 40, 65], [36, 53, 86], [48, 70, 112], [63, 91, 143], [84, 118, 178]], OLD: readonly Rgb[] = [[21, 30, 48], [28, 38, 58], [40, 48, 67], [66, 66, 76], [128, 108, 82], [214, 178, 112]];
const PIECE: Rgb = [42, 58, 91], LESSER: Rgb = [59, 82, 127], GREAT: Rgb = [92, 123, 178], BAR: Rgb = [196, 156, 92], MIDDLE: Rgb = [245, 215, 145];

interface Paths { shapes: Array<{ colour: Rgb; path: Path2D }> }
const made = new WeakMap<FlatGalaxy, Paths>();
function pathsOf(g: FlatGalaxy): Paths {
  let p = made.get(g); if (p) return p; const shapes: Paths['shapes'] = [], add = (colour: Rgb, rings: ReadonlyArray<ArrayLike<number>>): void => { shapes.push({ colour, path: softPath(rings, 1) }); };
  g.discs.forEach((r, i) => { const path = new Path2D(); path.arc(0, 0, r, 0, 2 * Math.PI); shapes.push({ colour: DISCS[i], path }); });
  g.levels.forEach((rings, i) => add((g.old ? OLD : YOUNG)[i], rings));
  for (const r of g.ribbons) add(r.kind === 'piece' ? blend(PIECE, LESSER, 0.5 * r.firm) : r.kind === 'ring' ? blend(LESSER, GREAT, r.firm) : blend(LESSER, GREAT, r.firm), [r.outline]);
  if (g.bar) add(BAR, [g.bar]); if (g.middle) add(MIDDLE, [g.middle]); made.set(g, p = { shapes }); return p;
}
function flat(o: Marked, g: FlatGalaxy | null): void {
  const { ctx, scale: S, middle: [mx, my], size: k } = o, c = Math.cos(o.turn), s = Math.sin(o.turn); ctx.save(); ctx.transform(S * c, S * s, S * s, -S * c, mx, my); ctx.lineJoin = 'round';
  if (g) for (const { colour, path } of pathsOf(g).shapes) { ctx.fillStyle = css(colour); ctx.fill(path, 'evenodd'); }
  for (const p of o.powers) { const b = o.ground(p.id); if (!b) continue; ctx.fillStyle = css(p.colour, 0.27); ctx.fill(b, 'evenodd'); ctx.strokeStyle = css(blend(p.colour, WHITE, 0.3)); ctx.lineWidth = (2 * k) / S; ctx.stroke(b); }
  ctx.restore();
}

/** Its title, the powers, the scale: flat panels. */
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, INTER, 3), { f, font, wide, short } = on, room = f + (WITHIN + 17) * k, foot = y + h - room, pad = 15 * k;
  const panel = (l: number, t: number, bw: number, bh: number): void => { ctx.beginPath(); ctx.roundRect(l, t, bw, bh, 7 * k); ctx.fillStyle = css(PANEL, 0.92); ctx.fill(); };
  if (said.title && w >= 520 * k) {
    const big = font(700, 21), small = font(400, 12.5), most = 0.4 * w - 2 * pad, title = short(said.title, big, most), under = said.under ? short(said.under, small, most) : '', bw = Math.max(wide(title, big), under ? wide(under, small) : 0) + 2 * pad, bh = (under ? 60 : 42) * k, l = x + w - room - bw, t = y + room;
    on.put(l, t, bw, bh, () => { panel(l, t, bw, bh); ctx.textAlign = 'left'; ctx.fillStyle = css(TEXT); ctx.font = big; ctx.fillText(title, l + pad, t + 22 * k); ctx.fillStyle = css(MUTED); ctx.font = small; ctx.fillText(under, l + pad, t + 43 * k); });
  }
  if (said.powers.length && w >= 700 * k && h >= 420 * k) {
    const row = 21 * k, name = font(600, 12.5), fit = Math.max(1, Math.floor((0.5 * h) / row) - 1), all = said.powers, shown = all.length > fit ? all.slice(0, Math.max(1, fit - 1)) : all, more = all.length > shown.length ? `and ${all.length - shown.length} more` : '', text = shown.map((p) => short(p.name, name, 220 * k));
    const bw = 2 * pad + 24 * k + Math.max(...text.map((v) => wide(v, name)), more ? wide(more, name) : 0), bh = (shown.length + (more ? 1 : 0)) * row + 16 * k, l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    on.put(l, t, bw, bh, () => {
      panel(l, t, bw, bh); ctx.font = name; ctx.textAlign = 'left';
      shown.forEach((p, i) => { const at = t + 8 * k + (i + 0.5) * row; ctx.beginPath(); ctx.arc(l + pad + 6 * k, at, 6 * k, 0, 2 * Math.PI); ctx.fillStyle = css(blend(SKY, p.colour, 0.5)); ctx.fill(); ctx.strokeStyle = css(blend(p.colour, WHITE, 0.3)); ctx.lineWidth = 2 * k; ctx.stroke(); ctx.fillStyle = css(TEXT); ctx.fillText(text[i], l + pad + 24 * k, at + 0.5 * k); });
      if (more) { ctx.fillStyle = css(MUTED); ctx.fillText(more, l + pad + 24 * k, t + 8 * k + (shown.length + 0.5) * row); }
    });
  }
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w)), small = font(400, 12);
  if (ly && w >= 520 * k) {
    const len = ly * box.scale, text = `${ly.toLocaleString('en-GB')} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 42 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2;
    on.put(l, t, bw, bh, () => { panel(l, t, bw, bh); ctx.textAlign = 'center'; ctx.fillStyle = css(TEXT); ctx.font = small; ctx.fillText(text, l + bw / 2, t + 15 * k); for (let i = 0; i < 4; i++) { ctx.fillStyle = css(i % 2 ? MUTED : TEXT); ctx.fillRect(from + (i * len) / 4, t + 28 * k, len / 4, 4 * k); } });
  }
  return on.done();
};

const HALO: Rgb = [9, 13, 23];
export const SCHEMATIC: MapDesign = {
  id: 'schematic', name: 'Schematic', hint: 'The galaxy as a diagram: its arms as clean ribbons, its bar and middle as flat shapes.', sky: SKY, sheet, flat,
  rings: { colour: [170, 192, 230], faint: 0.09, strong: 0.2, width: 1, spokes: 0.1, to: 1 },
  lanes: { colour: (own) => (own ? blend(own, WHITE, 0.72) : WHITE), strokes: [{ width: 5.2, alpha: 0.6, colour: HALO }, { width: 2.3, alpha: 1 }], room: { half: 3, cost: 0.3, stops: 52 } },
  dots: { r: 1.3, colour: () => [222, 231, 248], alpha: 0.85 },
  capital: { form: 'ring', r: 6.6, dot: 2.4, line: 2.2, colour: WHITE, fill: SKY },
  places: { r: 3.8, colour: [176, 194, 226] }, chosen: [255, 214, 90],
  letters: {
    power: { family: INTER, weight: 700, size: 23, most: 36, track: 0.75, caps: true, colour: (own) => blend(own, WHITE, 0.72), alpha: 1, halo: { colour: HALO, alpha: 0.4, width: 3.4 } },
    arm: { family: INTER, weight: 600, size: 11, track: 0.42, caps: true, colour: [220, 231, 250], alpha: 1, halo: { colour: [38, 56, 92], alpha: 0.55, width: 2.6 } },
    ring: { family: INTER, weight: 400, size: 11, colour: [184, 200, 230], alpha: 0.95, halo: { colour: HALO, alpha: 0.5, width: 2.6 } },
    capital: { family: INTER, weight: 700, size: 16, colour: WHITE, alpha: 1, halo: { colour: HALO, alpha: 0.82, width: 4 } },
    place: { family: INTER, weight: 400, size: 12, colour: [186, 202, 230], alpha: 1, halo: { colour: HALO, alpha: 0.72, width: 3.2 } },
    system: { family: INTER, weight: 400, size: 12, colour: [212, 223, 243], alpha: 1, halo: { colour: HALO, alpha: 0.72, width: 3.2 } },
  },
};
