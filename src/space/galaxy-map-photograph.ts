// The Photograph (D3041; made over in D3071): the galaxy's 2D map as a print of an observatory's photograph. The galaxy is the 3D
// view's own picture of it from straight above, developed as it is set to be: how long exposed, how strong its colours. What a power
// holds is tinted as photographs were tinted by hand: its colour lies over the light like a filter and leaves the dark dark, with a
// breath of light along the inside of its border, which is a hairline. Fine crosses stand at round distances, as on the glass plates
// of observatories; a thin ring of degrees runs round the galaxy; its title, its date and what it holds stand in the corner as under
// a print, with no boxes.
import { blend, CORMORANT, INTER, type MapDesign, type Marked, type Rgb, WHITE } from './galaxy-map-design.ts';
import { dial, onDial, ringBoxes } from './galaxy-map-frame.ts';
import { sight } from './galaxy-map-grid.ts';
import { marks as signs, signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { knobsOf, type Look, many, strength } from './galaxy-map-look.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS } from './galaxy-map-sheet.ts';

const BLACK: Rgb = [0, 0, 0], RED: Rgb = [255, 70, 58], PALE: Rgb = [226, 233, 246], SOFT: Rgb = [168, 182, 206], GOLD: Rgb = [255, 241, 212];

// ---- the picture

/** How strongly a power's colour filters the light of the galaxy in its ground (1: as if through glass of that colour alone). */
const FILTER = 0.42;
/** The filter of a power's colour: what it lets through of red, green and blue. */
const filterOf = (own: Rgb, strong: number): Rgb => { const most = Math.max(...own, 1), by = Math.min(1, FILTER * strong); return own.map((v) => 255 * (1 - by + (by * v) / most)) as unknown as Rgb; };
/** The 3D view's picture as it is developed: its colours, its exposure; then the filters of the powers over what they hold. */
function develop(ctx: Ctx, w: number, h: number, look: Look, grounds: ReadonlyArray<{ colour: Rgb; way: Path2D }>): void {
  const lay = (how: GlobalCompositeOperation, colour: Rgb, alpha: number): void => { ctx.globalCompositeOperation = how; ctx.globalAlpha = alpha; ctx.fillStyle = css(colour); ctx.fillRect(0, 0, w, h); }, { colour, galaxy: exposed } = look; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (colour < 1) lay('saturation', [128, 128, 128], 1 - colour); else if (colour > 1) { ctx.globalCompositeOperation = 'copy'; ctx.filter = `saturate(${colour.toFixed(3)})`; ctx.drawImage(ctx.canvas, 0, 0); ctx.filter = 'none'; }
  if (exposed < 1) lay('source-over', BLACK, 1 - exposed); else if (exposed > 1) lay('color-dodge', WHITE.map((v) => v * (1 - 1 / exposed)) as unknown as Rgb, 1); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; for (const g of grounds) { ctx.fillStyle = css(filterOf(g.colour, look.powers)); ctx.fill(g.way, 'evenodd'); } ctx.restore();
}

// ---- what stands on it

/** How far outside the galaxy's edge the ring of degrees reaches (pixels). */
const RING = 22;
/** How far apart the crosses stand (light-years): a round distance, no nearer than so many pixels. */
export function crossStep(scale: number, k: number): number { let best = 0; for (let p = 1; p < 1e6 && !best; p *= 10) for (const m of [1, 2, 5]) if (!best && m * p * scale >= 80 * k) best = m * p; return best; }
function marks(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, radius, look } = o, r = radius * S, { near, far, from, to } = sight(o), c = Math.cos(turn), s = Math.sin(turn);
  if (look.crosses > 0 && !o.sectors && !o.few) {
    const step = crossStep(S, k), a = ((W / 2 - mx) * c + (H / 2 - my) * s) / S / step, b = ((W / 2 - mx) * s - (H / 2 - my) * c) / S / step, reach = Math.hypot(W, H) / 2 / S / step, most = (radius * 0.985) / step; ctx.save(); ctx.lineCap = 'butt'; ctx.beginPath();
    if (step) for (let i = Math.ceil(a - reach); i <= a + reach; i++) for (let j = Math.ceil(b - reach); j <= b + reach; j++) { if ((!i && !j) || i * i + j * j > most * most) continue; const x = mx + S * step * (i * c + j * s), y = my + S * step * (i * s - j * c); if (x < 0 || y < 0 || x > W || y > H) continue; const e = 3.6 * k; ctx.moveTo(x - e * c, y - e * s); ctx.lineTo(x + e * c, y + e * s); ctx.moveTo(x + e * s, y - e * c); ctx.lineTo(x - e * s, y + e * c); }
    ctx.strokeStyle = css(BLACK, Math.min(1, 0.34 * look.crosses)); ctx.lineWidth = 2.4 * k; ctx.stroke(); ctx.strokeStyle = css(PALE, Math.min(1, 0.5 * look.crosses)); ctx.lineWidth = 0.9 * k; ctx.stroke(); ctx.restore();
  }
  if (!look.degrees || r > far || r + RING * k < near) return; ctx.save(); ctx.lineCap = 'butt'; ctx.strokeStyle = css(PALE, 0.62); ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.arc(mx, my, r, turn - to - 0.02, turn - from + 0.02); ctx.stroke(); dial(o, r, [{ each: 1, from: 0, to: 2.6, width: 0.6 }, { each: 5, from: 0, to: 4.4, width: 0.7 }, { each: 10, from: 0, to: 6.4, width: 0.9 }]);
  if (!o.few) { ctx.font = `400 ${(9.5 * k).toFixed(1)}px ${INTER}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = css(SOFT, 0.95); const each = r > 1400 * k ? 10 : 30; for (let d = 0; d < 360; d += each) onDial(o, r + 14.5 * k, d, `${d}°`); } ctx.restore();
}

// ---- its title and its key

const number = (v: number): string => Math.round(v).toLocaleString('en-GB'), EDGE = 14;
const SIGN_LOOK: SignLook = { own: [120, 172, 236], other: [240, 176, 96], ground: 0.3, rim: { colour: [214, 224, 242], width: 0.9 }, lines: [4, 1, 0.95], stripes: [6.4, 0.5], dots: [4.6, 0.75, 0.95], sphere: 0.16, zone: { colour: [190, 200, 218], alpha: 0.24, mark: [236, 241, 250], as: 'slant' }, allied: { colour: WHITE, width: 1.2 } };
const sheet: SheetMaker = (ctx, d, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, INTER, EDGE), { font, spaced, wide, short } = on, room = (EDGE + 18) * k, foot = y + h - room - (box.free?.left ?? 0), left = x + room, right = x + w - room, large = w >= 700 * k && h >= 420 * k, beside = said.look?.beside ?? 1, plain = font(400, 12), small = font(400, 11);
  // (the frame of the print: a hairline a little inside its edge)
  on.parts.push(() => { ctx.strokeStyle = css(PALE, 0.42); ctx.lineWidth = 0.8 * k; const e = EDGE * k; ctx.strokeRect(x + e, y + e, w - 2 * e, h - 2 * e); });
  /** Words on the picture itself, in one of its lower corners: that darkens softly, so that they are read over the brightest of it, and nothing else stands there. */
  const words = (l: number, t: number, bw: number, bh: number, draw: () => void): void => { const first = l < x + w / 2, from = first ? x : l - 12 * k; on.put(from, t - 14 * k, l + bw + (first ? 24 * k : 0) - from, first ? y + h - t + 14 * k : bh + 14 * k, () => {
    const wide_ = (first ? l + bw - x : x + w - l) + 170 * k, high = y + h - t + 120 * k; ctx.save(); ctx.translate(first ? x : x + w, y + h); ctx.scale(first ? wide_ : -wide_, -high); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [at, a] of [[0, 0.78], [0.45, 0.72], [0.66, 0.5], [0.84, 0.19], [1, 0]]) g.addColorStop(at, css([3, 5, 11], a)); ctx.fillStyle = g; ctx.fillRect(0, 0, 1, 1); ctx.restore(); draw();
  }); };

  // ---- the powers with what each holds, and the signs beside them; over them its name, its date and what it holds
  const row = 17 * k, all = large && beside > 0 ? said.powers : [], marked = large && beside > 0 ? said.signs ?? [] : [], fit = Math.max(3, Math.floor((0.4 * h) / row)), shown = all.length > fit ? all.slice(0, fit - 1) : all, more = all.length > shown.length ? `and ${all.length - shown.length} more` : '';
  const names = shown.map((p) => short(p.name, plain, 220 * k)), figures = shown.some((p) => p.held !== undefined), first = shown.length ? Math.max(...names.map((v) => 16 * k + wide(v, plain) + (figures ? 44 * k : 0)), 130 * k) : 0, second = marked.length ? Math.max(...marked.map((q) => 34 * k + wide(SIGNS[q], plain))) : 0, gap = first && second ? 30 * k : 0, rows = Math.max(shown.length + (more ? 1 : 0), marked.length), list = rows * row;
  if (said.title && w >= 520 * k) {
    const big = font(600, 38, false, CORMORANT), space = 5.4, title = short(said.title.toUpperCase(), big, Math.min(0.42 * w, 560 * k), space), sub = font(400, 17.5, true, CORMORANT), under = said.under || said.date || '', held = said.counts ? [`${number(said.counts.systems)} systems`, ...(said.powers.length ? [`${number(said.powers.length)} power${said.powers.length === 1 ? '' : 's'}`] : []), ...(said.counts.lanes ? [`${number(said.counts.lanes)} lane${said.counts.lanes === 1 ? '' : 's'}`] : [])].join(', ') : '';
    const bw = Math.max(wide(title, big, space), wide(under, sub), wide(held, small), first + gap + second), bh = 40 * k + (under ? 22 * k : 0) + (held ? 17 * k : 0) + (rows ? 26 * k + list : 0), t = foot - bh; words(left, t, bw, bh, () => {
      ctx.textAlign = 'left'; ctx.fillStyle = css(WHITE); ctx.font = big; spaced(space); ctx.fillText(title, left - 1 * k, t + 18 * k); spaced(0); let c = t + 49 * k; if (under) { ctx.font = sub; ctx.fillStyle = css(PALE); ctx.fillText(under, left, c); c += 20 * k; } if (held) { ctx.font = small; ctx.fillStyle = css(SOFT); ctx.fillText(held, left, c); c += 17 * k; } if (!rows) return;
      const from = foot - list; ctx.fillStyle = css(PALE, 0.4); ctx.fillRect(left, from - 13 * k, first + gap + second, 0.8 * k);
      shown.forEach((p, i) => { const at = from + (i + 0.5) * row; ctx.fillStyle = css(blend(p.colour, WHITE, 0.3)); ctx.fillRect(left, at - 4.5 * k, 2.2 * k, 9 * k); ctx.fillStyle = css(p.colour, 0.5); ctx.fillRect(left + 2.2 * k, at - 4.5 * k, 6.8 * k, 9 * k); ctx.textAlign = 'left'; ctx.font = plain; ctx.fillStyle = css(PALE); ctx.fillText(names[i], left + 16 * k, at + 0.5 * k); if (p.held !== undefined) { ctx.textAlign = 'right'; ctx.fillStyle = css(SOFT); ctx.fillText(number(p.held), left + first, at + 0.5 * k); } });
      if (more) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = css(SOFT); ctx.fillText(more, left + 16 * k, from + (shown.length + 0.5) * row); }
      marked.forEach((q, i) => { const at = from + (i + 0.5) * row; ctx.save(); ctx.translate(left + first + gap, at - 4.5 * k); signIn(ctx, SIGN_LOOK, d.between, q, 24 * k, 9 * k, k); ctx.restore(); ctx.textAlign = 'left'; ctx.font = plain; ctx.fillStyle = css(PALE); ctx.fillText(SIGNS[q], left + first + gap + 34 * k, at + 0.5 * k); });
    });
  }

  // ---- the scale: a hairline with its ends turned up
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w)); if (ly && w >= 520 * k) {
    const len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, plain)), bh = 28 * k, l = right - (box.free?.right ?? 0) - bw, t = y + h - room - bh, from = l + (bw - len) / 2, at = t + 24 * k;
    words(l, t, bw, bh, () => { ctx.textAlign = 'center'; ctx.font = plain; ctx.fillStyle = css(PALE); ctx.fillText(text, l + bw / 2, t + 8 * k); ctx.fillRect(from, at, len, 1.1 * k); for (const u of [0, 0.25, 0.5, 0.75, 1]) { const up = u % 0.5 ? 3 * k : u % 1 ? 4.4 * k : 6.4 * k; ctx.fillRect(from + u * (len - 1.1 * k), at - up, 1.1 * k, up); } });
  }
  return on.done();
};

const dark = (alpha: number, width: number): { colour: Rgb; alpha: number; width: number } => ({ colour: [2, 4, 9], alpha, width });
export const PHOTOGRAPH: MapDesign = {
  id: 'photograph', name: 'Photograph', hint: 'The galaxy itself from straight above, as a print from an observatory, tinted by hand where a power holds ground.', sky: [2, 3, 7], own: true, develop, marks, sheet,
  knobs: knobsOf({ systems: 0, soon: 2 }, [
    strength('colour', 'Colours', 'From black and white to twice as strong as they are'), strength('crosses', 'Crosses on the plate', 'Fine crosses at round distances, as on the glass plates of observatories'),
    many('degrees', 'Ring of degrees', 'Whether a ring of degrees runs round the galaxy', 1), many('beside', 'Beside it', 'Its title and scale alone; with the powers and the signs', 1),
  ]),
  taken: ({ scale, size: k, radius }) => ringBoxes(radius * scale + 0.5 * RING * k, 0.5 * RING * k, k),
  ground: {
    reach: { in: 90, parts: 8 },
    // (as the 3D view lays the same picture, light over the sky's colour; then as `develop` does it there)
    galaxy: `
  vec3 l = face(at), s = mix(12.92 * l, 1.055 * pow(max(l, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); s = 1.0 - (1.0 - s) * (1.0 - uSky);
  return clamp(mix(vec3(dot(s, vec3(0.30, 0.59, 0.11))), s, look_colour) * look_galaxy, 0.0, 1.0);`,
    // the filter over the light; a breath of the colour in the dark and along the inside of the border; the border itself
    power: [{ times: true, lay: `
  float by = min(1.0, ${FILTER} * look_powers), in_ = within(p); return vec4((1.0 - by + by * own / max(max(own.r, max(own.g, own.b)), 0.004)) * in_, in_);` }, { lay: `
  float in_ = within(p), q = max(p, 0.0), near_ = mix(0.35, 1.0, alone), k = min(look_powers, 1.5), edge = line(p, 0.6, 1.15) * mix(0.5, 1.0, alone), shade = 0.42 * line(p, -0.9, 2.6) * near_ * (1.0 - edge);
  vec3 lit = mix(own, vec3(1.0), 0.45), l = own * k * in_ * (0.05 + near_ * (0.17 * exp(-q / 26.0) + 0.20 * exp(-q / 6.0)));
  // (never lighter than it is opaque: it lies over the galaxy's own picture)
  float a = max(max(l.r, l.g), l.b); return vec4(l * (1.0 - edge) + lit * edge, max(edge, max(a, shade)));` }],
    parts: `
  float in_ = within(min(p - 1.2, q)); vec3 lit = mix(other, vec3(1.0), 0.42), black = vec3(0.01, 0.015, 0.03);
  if (kind == OCCUPIED) return over(ink(black, 0.26 * in_), over(ink(other, 0.14 * in_), ink(lit, max(in_ * 0.82 * hatch(SLANT, 7.0, 1.15), 0.95 * line(q, 0.0, 1.1) * within(p)))));
  if (kind == DISPUTED) { float b = bands(OTHER_SLANT, 18.0); return over(ink(black, 0.20 * in_), over(ink(mix(other, vec3(1.0), 0.12), in_ * b * 0.42), ink(vec3(1.0), 0.6 * line(q, 0.0, 0.9) * within(p)))); }
  if (kind == SPHERE) return over(ink(other, 0.13 * in_ + 0.16 * in_ * exp(-max(min(p, q), 0.0) / 12.0)), ink(mix(other, vec3(1.0), 0.6), in_ * 0.85 * dots(8.0, 0.95)));
  if (kind == NEUTRAL) { in_ = within(q); return over(over(ink(black, 0.30 * in_), ink(vec3(0.80, 0.84, 0.90), 0.18 * in_)), ink(vec3(1.0), max(0.42 * in_ * hatch(vec2(0.0, 1.0), 6.0, 0.9), 0.85 * line(q, 0.4, 0.9)))); }
  return over(ink(black, 0.45 * line(p, -3.2, 5.0)), ink(vec3(1.0), 0.96 * line(p, -3.2, 1.35)));`,
  },
  between: {
    war: (o) => { stroke(o, BLACK, 0.5, 5); stroke(o, RED, 1, 1.9); signs(o, 21, [[[-3.4, 0], [0, 3.4], [3.4, 0], [0, -3.4]]], RED); },
    closed: (o) => { stroke(o, BLACK, 0.5, 4.2); stroke(o, WHITE, 0.95, 1.2); ticks(o, 11, [[0, -3.8, 0, 3.8]], WHITE, 0.95, 1.1); },
    open: (o) => { stroke(o, BLACK, 0.4, 3); stroke(o, WHITE, 0.95, 1.2, [2.4, 5]); }, sphere: (o) => { stroke(o, BLACK, 0.35, 2.8); stroke(o, blend(o.own, WHITE, 0.6), 0.95, 1.1, [5, 3.4]); },
    zone: { family: CORMORANT, weight: 600, italic: true, size: 15, track: 0.1, colour: WHITE, alpha: 1, halo: dark(0.7, 3.4) },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, PHOTOGRAPH.between, kind, w, h, k),
  },
  rings: { colour: [200, 215, 240], faint: 0.12, strong: 0.26, width: 0.8, spokes: 0.16, to: 1 },
  // (as on a plate from an observatory: fine white strokes, a cross where they meet)
  grid: { strokes: [{ width: 2.6, alpha: 0.24, colour: BLACK }, { width: 0.9, alpha: 0.6, colour: [226, 234, 250], dash: [7, 5] }], joint: { form: 'cross', r: 5.5, colour: [244, 248, 255], alpha: 0.95 }, code: { family: INTER, weight: 600, size: 10, colour: [226, 235, 252], alpha: 0.92, halo: { colour: BLACK, alpha: 0.62, width: 3 } } },
  lanes: { colour: (own) => (own ? blend(own, WHITE, 0.72) : WHITE), strokes: [{ width: 3.4, alpha: 0.3, colour: BLACK }, { width: 1.15, alpha: 0.95 }], dash: [4.6, 3] },
  dots: { r: 1.15, colour: () => WHITE, alpha: 0.95, edge: { colour: BLACK, alpha: 0.45 } },
  capital: { form: 'ring', r: 5.2, dot: 1.8, line: 1.15, colour: WHITE, fill: null },
  places: { r: 3.6, colour: PALE }, chosen: [255, 226, 150],
  letters: {
    power: { family: CORMORANT, weight: 600, size: 24, most: 42, track: 1, caps: true, colour: (own) => blend(own, WHITE, 0.78), alpha: 0.97, halo: dark(0.42, 5) },
    arm: { family: CORMORANT, weight: 600, italic: true, size: 16.5, track: 0.34, colour: GOLD, alpha: 0.97, halo: dark(0.62, 4) },
    ring: { family: INTER, weight: 400, size: 9.5, colour: [204, 218, 242], alpha: 0.85, halo: dark(0.6, 3) },
    capital: { family: INTER, weight: 600, size: 12.5, colour: WHITE, alpha: 1, halo: dark(0.74, 3.4) },
    place: { family: INTER, weight: 400, italic: true, size: 11, colour: [222, 231, 248], alpha: 0.96, halo: dark(0.7, 3) },
    system: { family: INTER, weight: 400, size: 11, colour: WHITE, alpha: 1, halo: dark(0.7, 3) },
  },
};
