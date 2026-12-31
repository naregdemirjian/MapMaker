// The Schematic (D3064): the galaxy's 2D map as an astronomer's plate. The galaxy is printed as a negative, dark on white, each of
// its measured layers in an ink of its own (old stars, young stars, dust, glowing gas); over it stands what was measured of it
// (galaxy-map-facts.ts): lines of equal starlight with their values, the crest of each arm, the bar's axis; round it a circle of
// degrees; beside it how much of each layer lies how far from the middle, and the galaxy's measures.
import { blend, glsl, INTER, type MapDesign, type Marked, type Rgb, WHITE } from './galaxy-map-design.ts';
import { type GalaxyFacts, round3, saysSuns } from './galaxy-map-facts.ts';
import { softPath } from './galaxy-map-flat.ts';
import { bearingsOn, type Crossing, curveIn, degreeStep, dial, leastDegree, onDial, plotIn, saysDegree } from './galaxy-map-frame.ts';
import { marks, signIn, type SignLook, stroke } from './galaxy-map-lines.ts';
import { knobsOf, many, strength } from './galaxy-map-look.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, SIGNS, WITHIN } from './galaxy-map-sheet.ts';

/** How wide its frame is (pixels). */
const FRAME = 18;
const PAPER: Rgb = [246, 247, 245], INK: Rgb = [22, 28, 40], GREY: Rgb = [104, 112, 126], OLD: Rgb = [70, 66, 78], YOUNG: Rgb = [40, 92, 168], DUST: Rgb = [190, 132, 62], GAS: Rgb = [216, 30, 60], CREST: Rgb = [14, 62, 140], FRONT: Rgb = [206, 22, 38];

/** What was measured, as lines: those of equal light and the arms' crests (light-years; made once). */
interface Lines { levels: Array<{ value: number; path: Path2D }>; arms: Path2D[] }
const made = new WeakMap<GalaxyFacts, Lines>();
function linesOf(f: GalaxyFacts): Lines {
  let q = made.get(f); if (q) return q; const open = (l: ArrayLike<number>): Path2D => { const p = new Path2D(), n = l.length / 2; p.moveTo(l[0], l[1]); for (let i = 1; i < n - 1; i++) p.quadraticCurveTo(l[2 * i], l[2 * i + 1], (l[2 * i] + l[2 * i + 2]) / 2, (l[2 * i + 1] + l[2 * i + 3]) / 2); p.lineTo(l[2 * n - 2], l[2 * n - 1]); return p; };
  made.set(f, q = { levels: f.levels.map((l) => ({ value: l.value, path: softPath(l.rings, 1) })), arms: f.arms.map((a) => open(a.line)) }); return q;
}
/** Lines of the galaxy's own drawn as wide as told on the screen. */
function onGalaxy(o: Marked, draw: (px: number) => void): void { const { ctx, scale: S, middle: [mx, my] } = o, c = Math.cos(o.turn), s = Math.sin(o.turn); ctx.save(); ctx.transform(S * c, S * s, S * s, -S * c, mx, my); ctx.lineJoin = 'round'; draw(o.size / S); ctx.restore(); }

function marksOn(o: Marked): void {
  const { ctx, size: k, look, facts: f, radius } = o, r = radius * o.scale;
  if (f) {
    const lines = linesOf(f), seen = Math.min(1, look.lines), arms = Math.min(1, look.arms);
    if (seen) onGalaxy(o, (px) => { lines.levels.forEach(({ path }, i) => { ctx.strokeStyle = css(INK, (i % 2 ? 0.42 : 0.62) * seen); ctx.lineWidth = (i % 2 ? 0.6 : 0.95) * px * Math.max(1, look.lines); ctx.stroke(path); }); });
    if (arms) onGalaxy(o, (px) => { ctx.lineCap = 'butt'; lines.arms.forEach((path, i) => { const { great } = f.arms[i]; ctx.setLineDash([]); ctx.strokeStyle = css(PAPER, 0.5 * arms); ctx.lineWidth = (great ? 3.8 : 3.2) * px; ctx.stroke(path); ctx.strokeStyle = css(CREST, 0.95 * arms); ctx.lineWidth = (great ? 1.7 : 1.2) * px; ctx.setLineDash(great ? [] : [9 * px, 4 * px]); ctx.stroke(path); }); });
    if (arms && f.bar) { const { half, turn } = f.bar, x = half * Math.cos(turn), y = half * Math.sin(turn); onGalaxy(o, (px) => { ctx.lineCap = 'butt'; const e = 5 * px, nx = -Math.sin(turn) * e, ny = Math.cos(turn) * e; for (const [colour, wide] of [[css(PAPER, 0.7 * arms), 3.4], [css(CREST, 0.95 * arms), 1.1]] as const) { ctx.strokeStyle = colour; ctx.lineWidth = wide * px; ctx.setLineDash([12 * px, 3 * px, 2 * px, 3 * px]); ctx.beginPath(); ctx.moveTo(-x, -y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(s * x - nx, s * y - ny); ctx.lineTo(s * x + nx, s * y + ny); } ctx.stroke(); } }); }
  }
  // ---- the circle of degrees the plate ends at
  ctx.save(); ctx.lineCap = 'butt'; ctx.strokeStyle = css(INK, 0.8); ctx.lineWidth = 1 * k; ctx.beginPath(); ctx.arc(o.middle[0], o.middle[1], r, 0, 2 * Math.PI); ctx.stroke();
  dial(o, r, [{ each: 1, from: 0, to: 4, width: 0.6 }, { each: 5, from: 0, to: 7, width: 0.8 }, { each: 10, from: 0, to: 9, width: 1 }]);
  if (!o.few) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = css(INK, 0.85); for (let d = 0; d < 360; d += 10) { ctx.font = `${d % 30 ? 400 : 600} ${(10 * k).toFixed(1)}px ${INTER}`; onDial(o, r + 17 * k, d, saysDegree(d)); } } ctx.restore();
}

/** The values of the lines of equal light, on them, where nothing else stands. */
const small: MapDesign['small'] = (o, free) => {
  const { ctx, scale: S, size: k, middle: [mx, my], facts: f, look, width: W, height: H } = o; if (!f || !look.lines) return; const c = Math.cos(o.turn), s = Math.sin(o.turn), px = (x: number, y: number): [number, number] => [mx + S * (x * c + y * s), my + S * (x * s - y * c)];
  ctx.save(); ctx.font = `500 ${(9.5 * k).toFixed(1)}px ${INTER}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const [n, { value, rings }] of f.levels.entries()) {
    const text = value < 9 ? value.toFixed(1).replace('.0', '') : String(Number(value.toPrecision(2))), wide = ctx.measureText(text).width / 2 + 2 * k, half = 6 * k, ring = rings.reduce((a, b) => (b.length > a.length ? b : a)), m = ring.length / 2; let at: [number, number, number] | null = null;
    // (one or more on each line, about the same bearing from line to line, so that they read as a row)
    for (let q = 0, had = 0; q < 24 && had < 2; q++) {
      const want = o.turn + 0.9 + n * 0.13 + (q * Math.PI) / 12; let best = -1, least = Infinity; for (let i = 0; i < m; i += 3) { const [x, y] = px(ring[2 * i], ring[2 * i + 1]); if (x < 0 || y < 0 || x > W || y > H) continue; const d = Math.abs(Math.atan2(Math.sin(Math.atan2(y - my, x - mx) - want), Math.cos(Math.atan2(y - my, x - mx) - want))); if (d < least) { least = d; best = i; } }
      if (best < 0 || least > 0.2) continue; const [x, y] = px(ring[2 * best], ring[2 * best + 1]); if ((at && Math.hypot(at[0] - x, at[1] - y) < 260 * k) || !free(x - wide, y - half, x + wide, y + half)) continue;
      const [ax, ay] = px(ring[2 * ((best + m - 3) % m)], ring[2 * ((best + m - 3) % m) + 1]), [bx, by] = px(ring[2 * ((best + 3) % m)], ring[2 * ((best + 3) % m) + 1]); let lean = Math.atan2(by - ay, bx - ax); if (Math.cos(lean) < 0) lean += Math.PI; if (Math.abs(Math.sin(lean)) > 0.96) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.strokeStyle = css(PAPER, 0.85); ctx.lineWidth = 3.4 * k; ctx.strokeText(text, 0, 0); ctx.fillStyle = css(INK, 0.9); ctx.fillText(text, 0, 0); ctx.restore(); at = [x, y, lean]; had++;
    }
  } ctx.restore();
};

/** How much of each layer lies how far from the middle: the stars' light above, dust and gas below, each a share of its most. */
function profile(ctx: Ctx, f: GalaxyFacts, radius: number, l: number, t: number, w: number, k: number, font: (weight: number, size: number, italic?: boolean) => string): void {
  const left = l + 34 * k, wide = w - 40 * k, top = plotIn(left, t + 40 * k, wide, 150 * k, [0, radius], [0.1, 1000], true), low = plotIn(left, t + 218 * k, wide, 62 * k, [0, radius], [0, 1]), at = (i: number): number => (i + 0.5) * f.step, far = Math.min(f.rings.old.length, Math.ceil(radius / f.step));
  ctx.textAlign = 'left'; ctx.fillStyle = css(INK); ctx.font = font(600, 11.5); ctx.fillText('What lies how far from the middle', l, t + 9 * k); ctx.lineJoin = 'round'; ctx.font = font(400, 10); ctx.fillStyle = css(GREY); ctx.fillText('Starlight, Suns a square parsec', left, t + 30 * k); ctx.fillText('Dust and glowing gas, of the most there is', left, t + 208 * k);
  for (const p of [top, low]) { ctx.strokeStyle = css(INK, 0.75); ctx.lineWidth = 0.8 * k; ctx.strokeRect(p.l, p.t, p.w, p.h); }
  const each = scaleLength(1, radius / 4.5), small = font(400, 9.5); ctx.font = small; ctx.fillStyle = css(GREY);
  ctx.strokeStyle = css(INK, 0.1); ctx.beginPath(); for (let v = each; v < radius * 0.999; v += each) for (const p of [top, low]) { ctx.moveTo(p.x(v), p.t); ctx.lineTo(p.x(v), p.t + p.h); } for (const v of [1, 10, 100]) { ctx.moveTo(top.l, top.y(v)); ctx.lineTo(top.l + top.w, top.y(v)); } ctx.stroke();
  ctx.strokeStyle = css(INK, 0.75); ctx.beginPath(); for (let e = -1; e < 3; e++) for (let q = 1; q < 10; q++) { const y = top.y(q * 10 ** e); ctx.moveTo(top.l, y); ctx.lineTo(top.l + (q === 1 ? 5 : 2.6) * k, y); ctx.moveTo(top.l + top.w, y); ctx.lineTo(top.l + top.w - (q === 1 ? 5 : 2.6) * k, y); } for (let v = 0; v < radius * 1.001; v += each / 5) for (const p of [top, low]) { const long = (Math.abs(v / each - Math.round(v / each)) < 1e-6 ? 5 : 2.6) * k; ctx.moveTo(p.x(v), p.t + p.h); ctx.lineTo(p.x(v), p.t + p.h - long); } ctx.lineWidth = 0.6 * k; ctx.stroke();
  ctx.textAlign = 'right'; for (const v of [0.1, 1, 10, 100, 1000]) ctx.fillText(String(v), top.l - 5 * k, top.y(v)); ctx.fillText('most', low.l - 5 * k, low.t + 4 * k); ctx.fillText('0', low.l - 5 * k, low.t + low.h);
  ctx.textAlign = 'center'; for (let v = 0; v < radius * 1.001; v += each) ctx.fillText(Math.round(v / 1000).toLocaleString('en-GB'), top.x(v), low.t + low.h + 10 * k); ctx.fillText('thousand light-years', low.l + low.w / 2, low.t + low.h + 23 * k);
  // (what is told by a distance: the bar's end, and how far out half the light lies)
  const said: Array<readonly [string, number]> = [...(f.bar ? [['bar', f.bar.half] as const] : []), ['half the light', f.half]]; ctx.setLineDash([2.5 * k, 2.5 * k]); ctx.strokeStyle = css(INK, 0.45); ctx.beginPath(); for (const [, v] of said) for (const p of [top, low]) { ctx.moveTo(p.x(v), p.t); ctx.lineTo(p.x(v), p.t + p.h); } ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); ctx.fillStyle = css(INK, 0.8); ctx.font = font(400, 9, true); for (const [text, v] of said) { ctx.textAlign = 'left'; ctx.save(); ctx.translate(top.x(v) - 5 * k, top.t + top.h - 5 * k); ctx.rotate(-Math.PI / 2); ctx.fillText(text, 0, 0); ctx.restore(); } ctx.restore();
  const mostOf = (n: 'dust' | 'glow'): number => Math.max(1e-9, ...f.rings[n].subarray(0, far)); const curves = [['old stars', top, f.rings.old, OLD], ['young stars', top, f.rings.young, YOUNG], ['dust', low, f.rings.dust.map((v) => v / mostOf('dust')), DUST], ['gas', low, f.rings.glow.map((v) => v / mostOf('glow')), GAS]] as const;
  for (const [name, p, values, colour] of curves) {
    if (values.every((v) => v <= 0)) continue; ctx.save(); ctx.beginPath(); ctx.rect(p.l, p.t, p.w, p.h); ctx.clip(); ctx.lineWidth = 1.6 * k; ctx.strokeStyle = css(colour); curveIn(ctx, p, values.subarray(0, far), at); ctx.stroke(); ctx.restore();
    // (named beside its curve: in the chart's own right upper corner, one under the other)
    const row = curves.filter((c) => c[1] === p).findIndex((c) => c[0] === name), y = p.t + (11 + 12.5 * row) * k, x = p.l + p.w - 62 * k; ctx.fillStyle = css(PAPER, 0.85); ctx.fillRect(x - 22 * k, y - 6 * k, 80 * k, 12 * k); ctx.strokeStyle = css(colour); ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.moveTo(x - 20 * k, y); ctx.lineTo(x - 5 * k, y); ctx.stroke(); ctx.textAlign = 'left'; ctx.font = font(400, 10); ctx.fillStyle = css(colour); ctx.fillText(name, x, y);
  }
}

const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k } = box, on = laying(ctx, box, INTER, FRAME), { f, font, wide, short } = on, room = f + WITHIN * k, foot = y + h - room, pad = 14 * k, facts = said.facts, r = (said.radius ?? 0) * box.scale + 34 * k, [mx, my] = said.middle ?? [x + w / 2, y + h / 2];
  // ---- the frame: where lines of bearing leave the sheet, their degrees stand round it (nearer than the circle that has them)
  on.parts.push(() => {
    ctx.fillStyle = css(PAPER, 0.96); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd'); ctx.strokeStyle = css(INK); ctx.lineWidth = 1 * k; ctx.strokeRect(x + f, y + f, w - 2 * f, h - 2 * f); if (!said.radius) return;
    const lies = { middle: [mx, my] as const, turn: said.turn ?? 0 }, edge = [x + f, y + f, x + w - f, y + h - f] as const, one = leastDegree(lies, edge), far = said.radius * box.scale, on_ = (c: Crossing): boolean => Math.hypot(c.x - mx, c.y - my) <= far, big = degreeStep(one, 64 * k), out = (c: Crossing, long: number): void => { ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + [0, 1, 0, -1][c.side] * long, c.y + [-1, 0, 1, 0][c.side] * long); };
    ctx.beginPath(); for (const [each, long] of [[degreeStep(one, 5 * k, big), 3.5], [degreeStep(one, 24 * k, big), 6]] as const) for (const c of bearingsOn(lies, edge, each)) if (on_(c)) out(c, long * k); ctx.lineWidth = 0.7 * k; ctx.stroke();
    ctx.font = font(400, 9.5); ctx.fillStyle = css(INK); ctx.textAlign = 'center'; for (const c of bearingsOn(lies, edge, big)) if (on_(c) && c.x > x + 2 * f && c.x < x + w - 2 * f === (c.side % 2 === 0) && c.y > y + 1.4 * f - (c.side % 2 ? 0 : f) && c.y < y + h - 1.4 * f + (c.side % 2 ? 0 : f)) { ctx.save(); ctx.translate(c.x + [0, 1, 0, -1][c.side] * 0.56 * f, c.y + [-1, 0, 1, 0][c.side] * 0.56 * f); if (c.side % 2) ctx.rotate(c.side === 1 ? Math.PI / 2 : -Math.PI / 2); ctx.fillStyle = css(PAPER); const v = saysDegree(c.at, big), wide = ctx.measureText(v).width + 6 * k; ctx.fillRect(-wide / 2, -6 * k, wide, 12 * k); ctx.fillStyle = css(INK); ctx.fillText(v, 0, 0.5 * k); ctx.restore(); }
  });
  /** A table's ground: a strong rule over it, a fine one under it. */
  const panel = (l: number, t: number, bw: number, bh: number): void => { ctx.fillStyle = css(PAPER, 0.92); ctx.fillRect(l, t, bw, bh); ctx.fillStyle = css(INK); ctx.fillRect(l, t, bw, 1.6 * k); ctx.fillRect(l, t + bh - 0.8 * k, bw, 0.8 * k); };
  /** Whether a box stands clear of the galaxy: a chart beside it is there only as long as it does. */
  const clear = (l: number, t: number, bw: number, bh: number): boolean => Math.hypot(Math.max(0, l - mx, mx - l - bw), Math.max(0, t - my, my - t - bh)) > r;
  const figures = facts && said.radius ? Math.round(said.look?.figures ?? 3) : 0, column = 292 * k, head = font(600, 11.5), text = font(400, 11.5), number = font(600, 11.5); let down = y + room;

  // ---- the title; under it what was measured of the galaxy, and of its arms
  const rows: Array<[string, string]> = facts ? [['Starlight', `${saysSuns(facts.light)} Suns`], ['Half of it within', `${round3(facts.half)} light-years`], ...(facts.falls ? [['Disc fades to a third every', `${round3(facts.falls * Math.log(3))} light-years`]] as Array<[string, string]> : []), ['Edge, at 1 Sun a square parsec', `${round3(facts.rim)} light-years`], ...(facts.bar ? [['Bar', `${round3(2 * facts.bar.half)} light-years, at ${Math.round((((facts.bar.turn * 180) / Math.PI) % 180 + 180) % 180)}°`]] as Array<[string, string]> : [])] : [], row = 17 * k, right = x + w - room;
  const listed = facts?.arms.slice(0, 8) ?? [], high = 12 * k + rows.length * row, armsHigh = 30 * k + listed.length * row, titleHigh = (said.under ? 60 : 40) * k, shows = figures > 1 && rows.length > 0 && w >= 1200 * k && clear(right - column, down, column, titleHigh + high);
  if (said.title && w >= 520 * k) {
    const big = font(700, 20), under = font(400, 12), most = shows ? column : 0.4 * w - 2 * pad, title = short(said.title, big, most), second = said.under ? short(said.under, under, most) : '', bw = shows ? column : Math.max(wide(title, big), second ? wide(second, under) : 0) + 2 * pad, l = right - bw, t = down, inset = shows ? 0 : pad;
    on.put(l, t, bw, titleHigh, () => { if (!shows) panel(l, t, bw, titleHigh); else { ctx.fillStyle = css(INK); ctx.fillRect(l, t, bw, 1.6 * k); } ctx.textAlign = 'left'; ctx.fillStyle = css(INK); ctx.font = big; ctx.fillText(title, l + inset, t + 23 * k); ctx.fillStyle = css(GREY); ctx.font = under; ctx.fillText(second, l + inset, t + 44 * k); }); down += titleHigh;
  }
  if (shows) {
    const l = right - column, t = down; on.put(l, t, column, high, () => { ctx.fillStyle = css(INK); ctx.fillRect(l, t, column, 0.8 * k); rows.forEach(([a, b], i) => { const at = t + 6 * k + (i + 0.5) * row; ctx.textAlign = 'left'; ctx.font = text; ctx.fillStyle = css(GREY); ctx.fillText(a, l, at); ctx.textAlign = 'right'; ctx.font = number; ctx.fillStyle = css(INK); ctx.fillText(b, l + column, at); }); ctx.fillStyle = css(INK); ctx.fillRect(l, t + high - 0.8 * k, column, 0.8 * k); }); down += high + 14 * k;
    if (figures > 2 && listed.length && clear(l, down, column, armsHigh)) { const t = down; on.put(l, t, column, armsHigh, () => {
      ctx.fillStyle = css(INK); ctx.fillRect(l, t, column, 1.6 * k); ctx.textAlign = 'left'; ctx.font = head; ctx.fillText('Arms', l, t + 12 * k); ctx.textAlign = 'right'; ctx.font = text; ctx.fillStyle = css(GREY); ctx.fillText('light-years out', l + column - 52 * k, t + 12 * k); ctx.fillText('pitch', l + column, t + 12 * k); ctx.fillStyle = css(INK); ctx.fillRect(l, t + 22 * k, column, 0.8 * k);
      listed.forEach((a, i) => { const at = t + 26 * k + (i + 0.5) * row; ctx.strokeStyle = css(CREST); ctx.lineWidth = (a.great ? 1.7 : 1.2) * k; ctx.setLineDash(a.great ? [] : [5 * k, 2.4 * k]); ctx.beginPath(); ctx.moveTo(l, at); ctx.lineTo(l + 18 * k, at); ctx.stroke(); ctx.setLineDash([]); ctx.textAlign = 'left'; ctx.font = text; ctx.fillStyle = css(INK); ctx.fillText(short(a.name.replace(/ Arm$/, ''), text, 122 * k), l + 25 * k, at); ctx.textAlign = 'right'; ctx.fillText(`${round3(a.from)} – ${round3(a.to)}`, l + column - 52 * k, at); ctx.fillText(a.pitch === null ? '–' : `${a.pitch.toFixed(1)}°`, l + column, at); });
      ctx.fillStyle = css(INK); ctx.fillRect(l, t + armsHigh - 0.8 * k, column, 0.8 * k); }); }
  }
  // ---- how much lies how far from the middle, under the software's own buttons
  const chart = 312 * k, from = y + Math.max(room, 78 * k); if (facts && said.radius && figures > 0 && w >= 1200 * k && clear(x + room, from, column + 20 * k, chart)) on.put(x + room, from, column + 20 * k, chart, () => profile(ctx, facts, said.radius!, x + room, from, column + 20 * k, k, font));

  // ---- the powers and the signs
  const signs = said.signs ?? [];
  if (said.powers.length && w >= 700 * k && h >= 420 * k) {
    const line = 18 * k, name = font(400, 11.5), fit = Math.max(1, Math.floor((0.46 * h) / line) - 1 - signs.length), all = said.powers, shown = all.length > fit ? all.slice(0, Math.max(1, fit - 1)) : all, more = all.length > shown.length ? `and ${all.length - shown.length} more` : '', names = shown.map((p) => short(p.name, name, 220 * k));
    const bw = 2 * pad + Math.max(38 * k + Math.max(...names.map((v) => wide(v, name)), more ? wide(more, name) : 0), ...signs.map((q) => 38 * k + wide(SIGNS[q], name))), list = 8 * k + (shown.length + (more ? 1 : 0)) * line, bh = list + 8 * k + (signs.length ? signs.length * line + 9 * k : 0), l = x + room, t = foot - (box.free?.left ?? 0) - bh;
    on.put(l, t, bw, bh, () => {
      panel(l, t, bw, bh); ctx.font = name; ctx.textAlign = 'left';
      shown.forEach((p, i) => { const at = t + 8 * k + (i + 0.5) * line; ctx.fillStyle = css(blend(PAPER, p.colour, 0.3)); ctx.fillRect(l + pad, at - 5 * k, 28 * k, 10 * k); ctx.strokeStyle = css(blend(p.colour, INK, 0.38)); ctx.lineWidth = 1.2 * k; ctx.strokeRect(l + pad, at - 5 * k, 28 * k, 10 * k); ctx.fillStyle = css(INK); ctx.fillText(names[i], l + pad + 38 * k, at + 0.5 * k); });
      if (more) { ctx.fillStyle = css(GREY); ctx.fillText(more, l + pad + 38 * k, t + 8 * k + (shown.length + 0.5) * line); }
      if (signs.length) { ctx.fillStyle = css(INK, 0.35); ctx.fillRect(l + pad, t + list + 3.5 * k, bw - 2 * pad, 0.8 * k); }
      signs.forEach((q, i) => { const at = t + list + 8 * k + (i + 0.5) * line; ctx.save(); ctx.translate(l + pad, at - 5 * k); signIn(ctx, SIGN_LOOK, SCHEMATIC.between, q, 28 * k, 10 * k, k); ctx.restore(); ctx.fillStyle = css(INK); ctx.font = name; ctx.textAlign = 'left'; ctx.fillText(SIGNS[q], l + pad + 38 * k, at + 0.5 * k); });
    });
  }
  const ly = scaleLength(box.scale, Math.min(260 * k, 0.2 * w)), small = font(400, 11.5);
  if (ly && w >= 520 * k) {
    const len = ly * box.scale, text = `${ly.toLocaleString('en-GB')} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 40 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, from = l + (bw - len) / 2;
    on.put(l, t, bw, bh, () => { panel(l, t, bw, bh); ctx.textAlign = 'center'; ctx.fillStyle = css(INK); ctx.font = small; ctx.fillText(text, l + bw / 2, t + 15 * k); ctx.strokeStyle = css(INK); ctx.lineWidth = 0.9 * k; ctx.strokeRect(from, t + 27 * k, len, 4 * k); for (let i = 0; i < 4; i += 2) { ctx.fillStyle = css(INK); ctx.fillRect(from + (i * len) / 4, t + 27 * k, len / 4, 4 * k); } });
  }
  return on.done();
};

const HALO = PAPER;
const SIGN_LOOK: SignLook = { own: [104, 130, 176], other: [190, 80, 60], ground: 0.3, rim: { colour: [60, 82, 124], width: 1.1 }, lines: [4.4, 1, 0.9], stripes: [8, 0.5], dots: [5, 0.8, 0.9], sphere: 0.12, zone: { colour: [120, 128, 142], alpha: 0.32, mark: INK, as: 'slant' }, allied: { colour: INK, width: 1, twice: true }, crossed: true };
export const SCHEMATIC: MapDesign = {
  id: 'schematic', name: 'Schematic', hint: 'The galaxy as an astronomer’s plate: a negative with its lines of equal light, its arms and bar as they were measured.', measured: true, paper: true, sky: PAPER, sheet, marks: marksOn, small,
  knobs: knobsOf({ systems: 0, soon: 2.5 }, [
    strength('lines', 'Lines of equal light', 'How strong the lines of equal starlight are; none leaves them out', 1, 1),
    strength('arms', 'Arms and bar', 'How strong the lines along the crest of each arm and the bar’s axis are; none leaves them out', 1, 1),
    many('figures', 'Charts and tables', 'How many of the three beside the galaxy: what lies how far from the middle, its measures, its arms. They are there as long as the galaxy leaves them room', 3),
  ]),
  ground: {
    helps: `
/** An ink laid on the paper so thickly (0 to 1), over what is there. */
vec3 laid(vec3 c, vec3 ink, float a) { return c * mix(vec3(1.0), ink, clamp(a, 0.0, 1.0)); }`,
    galaxy: `
  vec4 v = fine(at), w = wide(at); float old = v.x * uNorm.x, t = clamp(log(max(old, 1e-3) / 0.7) / log(900.0 / 0.7), 0.0, 1.0), g = look_galaxy, by = px / (uHalf / MEANT), calm = mix(0.5, 1.0, smoothstep(4.0, 60.0, by));
  // (close in the inks are thinner, for what stands on them to be read; by: light-years a pixel, for a galaxy of the Milky Way’s size)
  vec3 c = ${glsl(PAPER)};
  c = laid(c, ${glsl(OLD)}, (0.62 * pow(t, 1.4) + 0.45 * smoothstep(0.62, 1.0, t)) * calm * g);
  c = laid(c, ${glsl(YOUNG)}, (1.0 - exp(-0.62 * v.y)) * 0.86 * mix(0.8, 1.0, calm) * g);
  c = laid(c, ${glsl(DUST)}, (1.0 - exp(-0.5 * max(v.z - 0.25, 0.0))) * 0.62 * mix(0.7, 1.0, calm) * g);
  // (glowing gas: a pale tint and its outline)
  c = laid(c, ${glsl(GAS)}, (0.42 * smoothstep(0.4, 2.6, v.w) + 0.62 * line(v.w, 0.7, slope(v.w), 0.9)) * min(g, 1.0));
  // (nearer, finer lines of equal light come in between the measured ones: every quarter of a magnitude)
  float m = log(max(dot(w.xy, uNorm.xy), 1e-3)) / log(10.0) * 10.0, e = slope(m), q = abs(fract(m + 0.5) - 0.5) / max(e, 1e-6); return laid(c, ${glsl(INK)}, 0.30 * look_lines * smoothstep(64.0, 34.0, by) * step(0.0, m) * clamp((0.35 - q) * uOne + 0.5, 0.0, 1.0));`,
    reach: { in: 3, parts: 4 },
    power: [{ lay: `
  float edge = line(p, 0.0, mix(0.8, 1.5, alone)) * mix(0.5, 1.0, alone), fill = (0.15 + 0.10 * (1.0 - smoothstep(0.0, 9.0, p))) * look_powers * within(p); vec3 dark = own * 0.62; return vec4(own * fill * (1.0 - edge) + dark * edge, fill * (1.0 - edge) + edge);` }],
    parts: `
  float in_ = within(min(p - 1.0, q)); vec3 rim = other * 0.6;
  if (kind == OCCUPIED) return ink(rim, max(0.62 * in_ * hatch(SLANT, 7.0, 1.0), line(q, 0.0, 1.2) * within(p)));
  if (kind == DISPUTED) return over(over(ink(mix(own, other, 0.5), 0.10 * in_), ink(own * 0.6, 0.7 * in_ * hatch(OTHER_SLANT, 7.0, 1.1))), ink(rim, max(0.7 * in_ * hatch(SLANT, 7.0, 1.1), 0.9 * line(q, 0.0, 1.2) * within(p))));
  if (kind == SPHERE) return over(ink(other, 0.09 * in_), ink(rim, 0.75 * in_ * dots(9.0, 1.1)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(rgb(255.0, 255.0, 255.0), 0.55 * in_), ink(${glsl(INK)}, max(line(q, 0.4, 0.9), 0.34 * in_ * hatch(OTHER_SLANT, 6.0, 0.8)))); }
  return ink(${glsl(INK)}, max(line(p, -1.2, 1.0), 0.8 * line(p, -3.6, 0.8)));`,
  },
  between: {
    war: (o) => { stroke(o, HALO, 0.7, 4.4); stroke(o, FRONT, 1, 1.8); marks(o, 22, [[[-7, 0.6], [-1, 0.6], [-4, 6]], [[7, -0.6], [1, -0.6], [4, -6]]], FRONT); },
    closed: (o) => { stroke(o, HALO, 0.7, 4.4); stroke(o, INK, 1, 1.5); marks(o, 13, [[[-1.2, -3.6], [1.2, -3.6], [1.2, 3.6], [-1.2, 3.6]]], INK); },
    open: (o) => { stroke(o, HALO, 0.7, 4); stroke(o, INK, 0.95, 1.3, [5, 4]); }, sphere: (o) => { stroke(o, blend(o.own, INK, 0.4), 0.95, 1.2, [6, 3.4]); },
    zone: { family: INTER, weight: 600, size: 10, track: 0.16, caps: true, colour: INK, alpha: 1, halo: { colour: HALO, alpha: 0.9, width: 3.2 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, SCHEMATIC.between, kind, w, h, k),
  },
  rings: { colour: [30, 44, 72], faint: 0.13, strong: 0.24, width: 0.7, spokes: 0.17, to: 1 },
  grid: { strokes: [{ width: 2.6, alpha: 0.5, colour: HALO }, { width: 0.9, alpha: 0.75, colour: [40, 58, 96] }], code: { family: INTER, weight: 600, size: 10, colour: [40, 58, 96], alpha: 1, halo: { colour: HALO, alpha: 0.75, width: 2.8 } } },
  lanes: { colour: (own) => (own ? blend(own, INK, 0.6) : INK), strokes: [{ width: 3.6, alpha: 0.75, colour: HALO }, { width: 1.3, alpha: 1 }], room: { half: 3, cost: 0.3, stops: 52 } },
  dots: { r: 1.25, colour: () => INK, alpha: 0.9, edge: { colour: PAPER, alpha: 0.7 } },
  capital: { form: 'ring', r: 5, dot: 1.9, line: 1.5, colour: INK, fill: WHITE },
  places: { r: 3.4, colour: [60, 66, 80] }, chosen: [214, 96, 0],
  letters: {
    power: { family: INTER, weight: 600, size: 20, most: 32, track: 0.7, caps: true, colour: (own) => blend(own, INK, 0.5), alpha: 0.95, halo: { colour: HALO, alpha: 0.6, width: 3.4 } },
    arm: { family: INTER, weight: 600, italic: true, size: 11.5, track: 0.12, colour: CREST, alpha: 1, halo: { colour: PAPER, alpha: 0.95, width: 5 } },
    ring: { family: INTER, weight: 400, size: 10, colour: [60, 74, 104], alpha: 1, halo: { colour: PAPER, alpha: 0.85, width: 3 } },
    capital: { family: INTER, weight: 700, size: 13.5, colour: INK, alpha: 1, halo: { colour: PAPER, alpha: 0.88, width: 3.6 } },
    place: { family: INTER, weight: 400, italic: true, size: 11, colour: [50, 58, 74], alpha: 1, halo: { colour: PAPER, alpha: 0.85, width: 3 } },
    system: { family: INTER, weight: 400, size: 11, colour: INK, alpha: 1, halo: { colour: PAPER, alpha: 0.85, width: 3 } },
  },
};
