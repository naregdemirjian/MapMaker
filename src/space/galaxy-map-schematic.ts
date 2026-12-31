// The Schematic (D3049): the galaxy's 2D map as a diagram on a dark ground, wholly of flat shapes with clean edges: the disc as
// rings, the arms as ribbons with their names in them, the bar and the middle, the powers laid over them see-through. The
// shapes come from what the galaxy is built from (galaxy-map-flat.ts); of the card only the powers are asked, and without one
// they are flat shapes too.
import { blend, INTER, type MapDesign, type Marked, type Rgb, WHITE } from './galaxy-map-design.ts';
import { type FlatGalaxy, softPath } from './galaxy-map-flat.ts';
import { marks, signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { css, laying, scaleLength, type SheetMaker, SIGNS, WITHIN } from './galaxy-map-sheet.ts';

const SKY: Rgb = [13, 19, 32], PANEL: Rgb = [22, 31, 50], TEXT: Rgb = [226, 234, 247], MUTED: Rgb = [138, 156, 188], FRONT: Rgb = [255, 72, 84];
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
  if (o.lay) { ctx.restore(); o.lay(); return; }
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
  const signs = said.signs ?? [];
  if (said.powers.length && w >= 700 * k && h >= 420 * k) {
    const row = 21 * k, name = font(600, 12.5), fit = Math.max(1, Math.floor((0.5 * h) / row) - 1 - signs.length), all = said.powers, shown = all.length > fit ? all.slice(0, Math.max(1, fit - 1)) : all, more = all.length > shown.length ? `and ${all.length - shown.length} more` : '', text = shown.map((p) => short(p.name, name, 220 * k));
    const bw = 2 * pad + Math.max(24 * k + Math.max(...text.map((v) => wide(v, name)), more ? wide(more, name) : 0), ...signs.map((q) => 42 * k + wide(SIGNS[q], name))), list = 8 * k + (shown.length + (more ? 1 : 0)) * row, bh = list + 8 * k + (signs.length ? signs.length * row + 9 * k : 0), l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    on.put(l, t, bw, bh, () => {
      panel(l, t, bw, bh); ctx.font = name; ctx.textAlign = 'left';
      shown.forEach((p, i) => { const at = t + 8 * k + (i + 0.5) * row; ctx.beginPath(); ctx.arc(l + pad + 6 * k, at, 6 * k, 0, 2 * Math.PI); ctx.fillStyle = css(blend(SKY, p.colour, 0.5)); ctx.fill(); ctx.strokeStyle = css(blend(p.colour, WHITE, 0.3)); ctx.lineWidth = 2 * k; ctx.stroke(); ctx.fillStyle = css(TEXT); ctx.fillText(text[i], l + pad + 24 * k, at + 0.5 * k); });
      if (more) { ctx.fillStyle = css(MUTED); ctx.fillText(more, l + pad + 24 * k, t + 8 * k + (shown.length + 0.5) * row); }
      if (signs.length) { ctx.fillStyle = css(MUTED, 0.35); ctx.fillRect(l + pad, t + list + 3.5 * k, bw - 2 * pad, 1 * k); }
      signs.forEach((q, i) => { const at = t + list + 8 * k + (i + 0.5) * row; ctx.save(); ctx.translate(l + pad, at - 5.5 * k); signIn(ctx, SIGN_LOOK, SCHEMATIC.between, q, 32 * k, 11 * k, k); ctx.restore(); ctx.fillStyle = css(TEXT); ctx.font = name; ctx.textAlign = 'left'; ctx.fillText(SIGNS[q], l + pad + 42 * k, at + 0.5 * k); });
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
const SIGN_LOOK: SignLook = { own: [96, 124, 176], other: [226, 234, 247], ground: 0.55, rim: { colour: [150, 176, 222], width: 1.6 }, lines: [6, 2.4, 0.8], stripes: [10, 0.6], dots: [6, 1.1, 1], sphere: 0.25, zone: { colour: [96, 112, 144], alpha: 0.8, mark: [200, 212, 236], as: 'flat' }, allied: { colour: WHITE, width: 1.4, twice: true } };
export const SCHEMATIC: MapDesign = {
  id: 'schematic', name: 'Schematic', hint: 'The galaxy as a diagram: its arms as clean ribbons, its bar and middle as flat shapes.', sky: SKY, sheet, flat,
  ground: {
    reach: { in: 3, parts: 4 },
    power: [{ lay: `
  float edge = line(p, 0.0, mix(1.0, 2.0, alone)) * mix(0.5, 1.0, alone), fill = 0.27 * within(p); return vec4(own * fill * (1.0 - edge) + mix(own, vec3(1.0), 0.3) * edge, fill * (1.0 - edge) + edge);` }],
    parts: `
  float in_ = within(min(p - 1.2, q)); vec3 rim = mix(other, vec3(1.0), 0.3);
  // flat shapes with clean edges: stripes, blocks of both colours, large dots; allies: a double white line round them all (a lane is one)
  if (kind == OCCUPIED) return ink(rim, max(0.80 * in_ * bands(SLANT, 11.0), line(q, 0.0, 2.2) * within(p)));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 34.0); return over(ink(mix(own, other, b), 0.62 * in_), ink(mix(own, other, 0.5) * 0.4 + 0.6, 0.85 * line(q, 0.0, 1.6) * within(p))); }
  if (kind == SPHERE) return over(ink(other, 0.20 * in_), ink(rim, 0.85 * in_ * dots(12.0, 1.9)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(rgb(120.0, 136.0, 168.0), 0.62 * in_), ink(rgb(214.0, 224.0, 244.0), line(q, 0.7, 1.4))); }
  return over(ink(rgb(9.0, 13.0, 23.0), 0.6 * line(p, -3.2, 8.6)), ink(vec3(1.0), max(line(p, -1.7, 1.7), line(p, -5.3, 1.7))));`,
  },
  between: {
    // flat triangles that point across the front; a white line with blocks; short blocks alone
    war: (o) => { stroke(o, HALO, 0.6, 6); stroke(o, FRONT, 1, 3.2); marks(o, 26, [[[-10, 1], [-1, 1], [-5.5, 9]], [[10, -1], [1, -1], [5.5, -9]]], FRONT); },
    closed: (o) => { stroke(o, HALO, 0.6, 5.6); stroke(o, WHITE, 1, 2.6); marks(o, 16, [[[-2.2, -4.6], [2.2, -4.6], [2.2, 4.6], [-2.2, 4.6]]], WHITE); },
    open: (o) => { stroke(o, HALO, 0.6, 5); stroke(o, WHITE, 1, 2.8, [7, 8]); }, sphere: (o) => { stroke(o, blend(o.own, WHITE, 0.3), 1, 2, [9, 5]); },
    zone: { family: INTER, weight: 700, size: 10.5, track: 0.2, caps: true, colour: WHITE, alpha: 1, halo: { colour: HALO, alpha: 0.8, width: 3.4 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, SCHEMATIC.between, kind, w, h, k),
  },
  rings: { colour: [170, 192, 230], faint: 0.09, strong: 0.2, width: 1, spokes: 0.1, to: 1 },
  // (rows of round points, as a diagram has what is only a measure)
  grid: { strokes: [{ width: 3.4, alpha: 0.32, colour: HALO }, { width: 1.9, alpha: 0.72, colour: [166, 190, 232], dash: [0.01, 5.4] }], code: { family: INTER, weight: 600, size: 10.5, colour: [178, 198, 234], alpha: 1, halo: { colour: HALO, alpha: 0.6, width: 3 } } },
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
