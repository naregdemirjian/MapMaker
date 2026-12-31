// The Command table (D3065): the galaxy's 2D map as a display to steer by. The galaxy is seen in its own starlight, dim, so that what
// stands on it is read at once; its dust is hatched, its glowing gas outlined, and what was measured of it (galaxy-map-facts.ts) lies
// over it as hairlines with their values. Rings and wedges cut it into sectors, each with its code, and into parts of sectors the
// nearer it is seen; rulers round the display tell how far a place is from the galaxy's middle, across and up. What its read-outs
// tell is so: what the map holds; where the middle of the view is, and what lies there; how far and which way the capitals are from
// one's own place; what lies along the line through the view's middle, and whose it is.
import { blend, glsl, HATCHED, type MapDesign, type Marked, MONO, RAJDHANI, type Rgb } from './galaxy-map-design.ts';
import { round3 } from './galaxy-map-facts.ts';
import { bearingOf, curveIn, dial, levelWords, linesOf, onDial, onGalaxy, plotIn, stepsOn, wayOut } from './galaxy-map-frame.ts';
import { sight } from './galaxy-map-grid.ts';
import { signIn, type SignLook, stroke, ticks } from './galaxy-map-lines.ts';
import { knobsOf, many, strength } from './galaxy-map-look.ts';
import type { LayerName } from './galaxy-map-layers.ts';
import { codeOf, sectorOf } from './galaxy-map-sectors.ts';
import { css, type Ctx, laying, scaleLength, type SheetMaker, type SheetSaid, SIGNS } from './galaxy-map-sheet.ts';

const DARK: Rgb = [7, 10, 15], LIGHT: Rgb = [176, 214, 236], GRID: Rgb = [104, 146, 176], AMBER: Rgb = [255, 186, 88], PALE: Rgb = [234, 243, 249], ALARM: Rgb = [255, 70, 58], DUST: Rgb = [172, 150, 126], GAS: Rgb = [255, 128, 150], ARMS: Rgb = [112, 206, 232];
/** How starlight is shown: from how little of it to how much (Suns a square parsec, by powers), how its light rises, and how strongly in red, green and blue. The key shows the same. */
const LEAST = 0.4, MOST = 1500, RISES = 2.6, SHOWN: Rgb = [170, 205, 235], BENDS: Rgb = [1.35, 1.15, 0.95];
const tone = (t: number): Rgb => { const u = 1 - Math.exp(-RISES * t ** 3); return [0, 1, 2].map((i) => DARK[i] + SHOWN[i] * u ** BENDS[i]) as unknown as Rgb; };
/** How wide the display's edge is, that its rulers stand on (pixels). */
const EDGE = 20;

// ---- sectors: rings lettered from the middle outwards, twelve wedges numbered from the right round to the left as bearings are; nearer in each is four, told by a figure more

/** A sector's ring (light-years): the widest round number that a galaxy of this radius has five of. */
export function sectorRing(radius: number): number { let best = 0; for (let p = 10 ** Math.floor(Math.log10(radius / 5)); p <= radius / 5; p *= 10) for (const m of [1, 2, 5]) if (m * p <= radius / 5) best = Math.max(best, m * p); return best || radius / 5; }
/** How often a sector is cut in two each way at a nearness. */
const cutsOf = (scale: number, size: number, radius: number): number => Math.max(0, Math.floor(Math.log2((sectorRing(radius) * scale) / (150 * size))));
/** The code of a sector, or of a part of one: ring `i`, wedge `j` where each has been cut in two `n` times. */
export function sectorCode(i: number, j: number, n: number): string {
  let ring = i >> n, letters = ''; do { letters = String.fromCharCode(65 + (ring % 26)) + letters; ring = Math.floor(ring / 26) - 1; } while (ring >= 0);
  let parts = ''; for (let b = n - 1; b >= 0; b--) parts += 1 + ((j >> b) & 1) + 2 * ((i >> b) & 1); return `${letters}${String((j >> n) + 1).padStart(2, '0')}${parts && `-${parts}`}`;
}
/** The sector a place lies in (none beyond the galaxy's edge). */
export function sectorAt(x: number, y: number, radius: number, n: number): string | null {
  const r = Math.hypot(x, y); if (r >= radius) return null; const a = ((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1; return sectorCode(Math.floor((r / sectorRing(radius)) * 2 ** n), Math.min(12 * 2 ** n - 1, Math.floor(a * 12 * 2 ** n)), n);
}

/** Its own grid, unless one is set for the map (`MapDesign.grid` draws that), and the edge round all. */
function grid(o: Marked): void {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], radius, look } = o, much = look.net, n = o.few ? 0 : cutsOf(S, k, radius), base = sectorRing(radius), step = base / 2 ** n, edge = radius * S, { near, far, from, to } = sight(o), out = Math.min(edge, far + 2);
  ctx.lineCap = 'butt'; const ring = (r: number, alpha: number, width: number): void => { if (r < near || r > far) return; ctx.strokeStyle = css(GRID, alpha); ctx.lineWidth = width * k; ctx.beginPath(); ctx.arc(mx, my, r, turn - to - 0.02, turn - from + 0.02); ctx.stroke(); };
  const strong = (i: number): number => { let v = 0.36; for (let b = n; b > 0 && i & ((1 << b) - 1); b--) v *= 0.6; return Math.min(1, v * much); };
  if (!o.sectors && much) for (let i = Math.max(1, Math.ceil(near / (step * S))); i * step < radius * 0.999 && i * step * S <= far; i++) ring(i * step * S, strong(i), 0.8);
  // (each line of bearing begins where it is no closer to the next than reads well)
  const all = 12 * 2 ** n, by = (2 * Math.PI) / all; if (!o.sectors && much) for (let j = Math.ceil(from / by - 1e-6); j * by <= to; j++) {
    let b = n; while (b > 0 && j & ((1 << b) - 1)) b--; const every = (2 * Math.PI) / (12 * 2 ** (n - b)), main = b === n, start = Math.max(near - 2, main ? (j % (3 * 2 ** n) ? 34 * k : 14 * k) : 0, main ? 0 : (30 * k) / every); if (start >= out) continue;
    const a = turn - j * by; ctx.strokeStyle = css(GRID, strong(j)); ctx.lineWidth = 0.8 * k; ctx.beginPath(); ctx.moveTo(mx + start * Math.cos(a), my + start * Math.sin(a)); ctx.lineTo(mx + out * Math.cos(a), my + out * Math.sin(a)); ctx.stroke();
  }
  // The edge: a line with its degrees, three figures at every ten.
  if (edge > far || edge + 34 * k < near) return; ring(edge, 0.95, 1.1); ring(edge + 8 * k, 0.4, 0.7); ctx.strokeStyle = css(LIGHT, 0.75);
  dial(o, edge, [{ each: 1, from: 0, to: 3.5, width: 0.6 }, { each: 5, from: 0, to: 6.5, width: 0.8 }, { each: 10, from: 0, to: 8, width: 1.1 }]);
  if (!o.few) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let d = 0; d < 360; d += 10) { ctx.font = `400 ${(9 * k).toFixed(1)}px ${MONO}`; ctx.fillStyle = css(d % 30 ? GRID : PALE, d % 30 ? 0.95 : 1); onDial(o, edge + 15 * k, d, String(d).padStart(3, '0')); } }
}
/** What was measured, as hairlines: those of equal light, the arms' crests, the bar's axis; under them the grid. */
function marks(o: Marked): void {
  const { ctx, look, facts: f } = o, seen = Math.min(1, look.lines); ctx.save();
  if (f && seen) {
    const lines = linesOf(f); onGalaxy(o, (px) => {
      lines.levels.forEach(({ path }, i) => { if (o.few && i % 2) return; ctx.strokeStyle = css(LIGHT, (i % 2 ? 0.26 : 0.46) * seen); ctx.lineWidth = (i % 2 ? 0.6 : 0.85) * px; ctx.stroke(path); }); if (o.few) return;
      ctx.lineCap = 'butt'; ctx.setLineDash([7 * px, 5 * px]); lines.arms.forEach((path, i) => { ctx.strokeStyle = css(ARMS, (f.arms[i].great ? 0.72 : 0.44) * seen); ctx.lineWidth = (f.arms[i].great ? 1.1 : 0.9) * px; ctx.stroke(path); });
      if (f.bar) { const { half, turn } = f.bar, x = half * Math.cos(turn), y = half * Math.sin(turn), e = 5 * px, nx = -Math.sin(turn) * e, ny = Math.cos(turn) * e; ctx.strokeStyle = css(ARMS, 0.7 * seen); ctx.lineWidth = 0.9 * px; ctx.setLineDash([12 * px, 3 * px, 2 * px, 3 * px]); ctx.beginPath(); ctx.moveTo(-x, -y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(s * x - nx, s * y - ny); ctx.lineTo(s * x + nx, s * y + ny); } ctx.stroke(); }
      ctx.setLineDash([]);
    });
  }
  grid(o); ctx.restore();
}
/** The sectors' codes, how far out their rings lie, and the values of the lines of equal light: each where nothing else stands, or not at all. */
const codes: NonNullable<MapDesign['small']> = (o, free) => {
  const { ctx, scale: S, size: k, turn, middle: [mx, my], width: W, height: H, radius, look } = o, n = cutsOf(S, k, radius), ly = sectorRing(radius) / 2 ** n, step = ly * S, by = (2 * Math.PI) / (12 * 2 ** n), { near, far, from, to } = sight(o), taken: Array<[number, number, number, number]> = [], open = (l: number, t: number, r: number, b: number): boolean => free(l, t, r, b) && !taken.some((q) => q[0] < r && q[2] > l && q[1] < b && q[3] > t);
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = css(DARK, 0.7); ctx.lineWidth = 2.6 * k;
  if (look.net) {
    // (how far out: on the rings, at the four quarters)
    ctx.font = `400 ${(8.5 * k).toFixed(1)}px ${MONO}`; ctx.fillStyle = css(PALE, 0.78); for (let i = Math.max(1, Math.ceil(near / step)); i * step < Math.min(far, radius * S * 0.999); i++) for (let q = 0; q < 4; q++) {
      const a = turn - (q * Math.PI) / 2, text = Math.round(i * ly).toLocaleString('en-GB'), wide = ctx.measureText(text).width / 2 + 2 * k, x = mx + i * step * Math.cos(a), y = my + i * step * Math.sin(a); if (!open(x - wide, y - 5.5 * k, x + wide, y + 5.5 * k)) continue; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); taken.push([x - wide, y - 5.5 * k, x + wide, y + 5.5 * k]);
    }
    ctx.font = `400 ${(9 * k).toFixed(1)}px ${MONO}`; ctx.fillStyle = css(GRID, Math.min(1, 0.95 * look.net)); const wide = ctx.measureText(sectorCode(0, 0, n)).width / 2 + 2 * k, h = 6 * k;
    for (let i = Math.max(0, Math.floor(near / step)); i * step < Math.min(far, radius * S); i++) for (let j = Math.floor(from / by); j * by < to; j++) {
      const end = Math.min((i + 1) * step, radius * S), long = end - i * step; if (long < 24 * k || (i * step + long / 2) * by < 2 * wide + 8 * k) continue;
      for (const [u, v] of [[0.5, 0.5], [0.76, 0.3], [0.76, 0.7], [0.3, 0.5], [0.8, 0.5]]) {
        const r = i * step + u * long, a = turn - (j + v) * by, x = mx + r * Math.cos(a), y = my + r * Math.sin(a); if (x < 0 || y < 0 || x > W || y > H) break; if (!open(x - wide, y - h, x + wide, y + h)) continue; const code = sectorCode(i, ((j % (12 * 2 ** n)) + 12 * 2 ** n) % (12 * 2 ** n), n); ctx.strokeText(code, x, y); ctx.fillText(code, x, y); taken.push([x - wide, y - h, x + wide, y + h]); break;
      }
    }
  } ctx.restore();
  if (look.lines) levelWords(o, open, { font: `400 ${(8.5 * k).toFixed(1)}px ${MONO}`, ink: css(LIGHT, 0.95), halo: css(DARK, 0.8), wide: 3 });
};

/** Darker towards the display's corners; and where the middle of the view is, that its read-outs are told of. */
function pane(ctx: Ctx, w: number, h: number, k: number): void {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0.44 * Math.min(w, h), w / 2, h / 2, 0.58 * Math.hypot(w, h)); g.addColorStop(0, 'rgba(2,3,6,0)'); g.addColorStop(1, 'rgba(2,3,6,0.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (Math.min(w, h) < 360 * k) return; ctx.strokeStyle = css(PALE, 0.75); ctx.lineWidth = 1 * k; ctx.beginPath(); const a = 13 * k, b = 6 * k; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(w / 2 + x * a, h / 2 + y * (a - b)); ctx.lineTo(w / 2 + x * a, h / 2 + y * a); ctx.lineTo(w / 2 + x * (a - b), h / 2 + y * a); } ctx.stroke();
}

const number = (v: number): string => Math.round(v).toLocaleString('en-GB');
/** A share as it is told of what there is the most of. */
const share = (v: number, most: number): string => (most > 0 ? `${Math.round((100 * Math.max(0, v)) / most)} %` : '–');
/** Suns a square parsec, to two figures. */
const suns = (v: number): string => (v < 0.095 ? '0' : v < 10 ? v.toFixed(1) : number(Number(v.toPrecision(2))));

/** What lies along the line through the middle of the view, as far as the galaxy goes: its light, its dust, and whose ground it is. */
function section(ctx: Ctx, said: SheetSaid, x0: number, x1: number, W2: number, S: number, l: number, t: number, w: number, k: number, dusty: boolean, font: (weight: number, size: number, italic?: boolean, family?: string) => string): void {
  const f = said.facts!, [ax, ay] = said.at!, cos = Math.cos(said.turn ?? 0), sin = Math.sin(said.turn ?? 0), left = l + 34 * k, wide = w - 34 * k, top = plotIn(left, t + 18 * k, wide, 104 * k, [x0, x1], [0.1, Math.max(2000, 1.5 * (f.most[0] + f.most[1]))], true), low = plotIn(left, t + (dusty ? 130 : 122) * k, wide, dusty ? 30 * k : 0, [x0, x1], [0, 1]), n = 220, light = new Float32Array(n), dust = new Float32Array(n), on: Array<string | null> = [], at = (i: number): number => x0 + ((x1 - x0) * i) / (n - 1), small = font(400, 8.5, false, MONO), mx = said.middle![0];
  for (let i = 0; i < n; i++) { const d = (at(i) - W2) / S, x = ax + d * cos, y = ay + d * sin, v = f.at(x, y); light[i] = v[0] + v[1]; dust[i] = v[2] / Math.max(f.most[2], 1e-9); const own = said.whose?.(x, y); on.push(own ? css(bright(own)) : null); }
  ctx.font = small; ctx.lineJoin = 'round'; ctx.strokeStyle = css(GRID, 0.24); ctx.lineWidth = 0.7 * k; const each = scaleLength(S, (x1 - x0) / 3.2);
  ctx.beginPath(); for (const v of [1, 10, 100, 1000]) { ctx.moveTo(top.l, top.y(v)); ctx.lineTo(top.l + top.w, top.y(v)); } for (let i = Math.ceil((x0 - mx) / (each * S)); i * each * S <= x1 - mx; i++) { const x = top.x(mx + i * each * S); ctx.moveTo(x, top.t); ctx.lineTo(x, low.t + low.h); } ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.rect(top.l, top.t, top.w, top.h); ctx.clip(); curveIn(ctx, top, light, at); ctx.lineTo(top.l + top.w, top.t + top.h); ctx.lineTo(top.l, top.t + top.h); ctx.closePath(); ctx.fillStyle = css(LIGHT, 0.14); ctx.fill(); ctx.strokeStyle = css(LIGHT); ctx.lineWidth = 1.2 * k; curveIn(ctx, top, light, at); ctx.stroke(); ctx.restore();
  if (dusty) { curveIn(ctx, low, dust, at); ctx.lineTo(low.l + low.w, low.t + low.h); ctx.lineTo(low.l, low.t + low.h); ctx.closePath(); ctx.fillStyle = css(DUST, 0.26); ctx.fill(); ctx.strokeStyle = css(DUST); ctx.lineWidth = 1.1 * k; curveIn(ctx, low, dust, at); ctx.stroke(); }
  // (whose it is, as a band beneath)
  const band = low.t + low.h + 5 * k; for (let i = 0; i < n; i++) if (on[i]) { let j = i; while (j + 1 < n && on[j + 1] === on[i]) j++; ctx.fillStyle = on[i]!; ctx.fillRect(top.x(at(i)), band, Math.max(1, ((j - i + 1) * top.w) / (n - 1)), 4 * k); i = j; }
  ctx.strokeStyle = css(GRID, 0.7); ctx.lineWidth = 0.8 * k; ctx.strokeRect(top.l, top.t, top.w, top.h); if (dusty) ctx.strokeRect(low.l, low.t, low.w, low.h); if (W2 > x0 && W2 < x1) { ctx.strokeStyle = css(PALE, 0.7); ctx.setLineDash([2 * k, 2 * k]); ctx.beginPath(); ctx.moveTo(top.x(W2), top.t); ctx.lineTo(top.x(W2), low.t + low.h); ctx.stroke(); ctx.setLineDash([]); }
  ctx.fillStyle = css(GRID); ctx.textAlign = 'right'; for (const v of [1, 10, 100, 1000]) ctx.fillText(number(v), top.l - 5 * k, top.y(v)); if (dusty) ctx.fillText('dust', low.l - 5 * k, low.t + low.h / 2);
  ctx.textAlign = 'center'; for (let i = Math.ceil((x0 - mx) / (each * S)); i * each * S <= x1 - mx; i++) { const x = top.x(mx + i * each * S), text = signed(i * each); if (x > top.l + 14 * k && x < top.l + top.w - 14 * k) ctx.fillText(text, x, band + 13 * k); }
}
/** A distance across or up, less than 0 to the left and downwards. */
const signed = (v: number): string => `${v < 0 ? '−' : ''}${number(Math.abs(v))}`;

/** Its read-outs, its rulers and its key. */
const sheet: SheetMaker = (ctx, _, said, box) => {
  const { x, y, w, h, size: k, scale: S } = box, on = laying(ctx, box, RAJDHANI, EDGE), { f, font, spaced, wide, short } = on, room = f + 12 * k, foot = y + h - room, facts = said.facts, figures = said.look?.figures ?? 4, has = (n: LayerName): boolean => !!facts?.has.includes(n), [mx, my] = said.middle ?? [x + w / 2, y + h / 2], r = (said.radius ?? 0) * S;
  const tiny = font(400, 8.5, false, MONO), small = font(400, 10.5, false, MONO), key = css(GRID), value = css(PALE), pad = 12 * k, row = 16 * k, rule = (l: number, t: number, bw: number, a = 0.38): void => { ctx.fillStyle = css(GRID, a); ctx.fillRect(l, t, bw, 0.9 * k); };
  /** Whether a box stands clear of the galaxy and its degrees: a chart beside it is there only as long as it does. */
  const clear = (l: number, t: number, bw: number, bh: number): boolean => r > 0 && Math.hypot(Math.max(0, l - mx, mx - l - bw), Math.max(0, t - my, my - t - bh)) > r + 30 * k;
  const panel = (l: number, t: number, bw: number, bh: number): void => { ctx.fillStyle = css(DARK, 0.82); ctx.fillRect(l, t, bw, bh); ctx.strokeStyle = css(GRID, 0.4); ctx.lineWidth = 0.9 * k; ctx.strokeRect(l, t, bw, bh); ctx.strokeStyle = css(LIGHT, 0.95); ctx.lineWidth = 1.4 * k; const e = 7 * k; ctx.beginPath(); for (const [cx, cy, sx, sy] of [[l, t, 1, 1], [l + bw, t, -1, 1], [l, t + bh, 1, -1], [l + bw, t + bh, -1, -1]]) { ctx.moveTo(cx + sx * e, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * e); } ctx.stroke(); };
  const caption = (text: string, l: number, t: number, align: CanvasTextAlign = 'left'): void => { ctx.font = tiny; ctx.textAlign = align; ctx.fillStyle = key; spaced(0.5); ctx.fillText(text, l, t); spaced(0); };

  // ---- the rulers: how far from the galaxy's middle, across and up; the middle of the view on each
  on.parts.push(() => {
    ctx.fillStyle = css(DARK, 0.94); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.rect(x + f, y + f, w - 2 * f, h - 2 * f); ctx.fill('evenodd'); ctx.strokeStyle = css(GRID, 0.75); ctx.lineWidth = 0.9 * k; ctx.strokeRect(x + f, y + f, w - 2 * f, h - 2 * f); if (!said.radius) return;
    const edge = [x + f, y + f, x + w - f, y + h - f] as const, lies = { middle: [mx, my] as const, turn: 0 }, main = [1, 2, 5].flatMap((m) => Array.from({ length: 7 }, (_, e) => m * 10 ** e)).sort((a, b) => a - b).find((v) => v * S >= 92 * k) ?? 1e6, lead = String(main)[0], out = (c: { side: number; x: number; y: number }, long: number): void => { ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + [0, 1, 0, -1][c.side] * long, c.y + [-1, 0, 1, 0][c.side] * long); };
    for (const [each, long, a] of [[main / 10, 2.6, 0.6], [main / (lead === '5' ? 5 : 2), 4.6, 0.8], [main, 7, 1]] as const) { ctx.strokeStyle = css(LIGHT, a); ctx.lineWidth = 0.8 * k; ctx.beginPath(); for (const c of stepsOn(lies, edge, each * S)) out(c, long * k); ctx.stroke(); }
    ctx.font = tiny; ctx.textAlign = 'center'; ctx.fillStyle = css(PALE, 0.9); for (const c of stepsOn(lies, edge, main * S)) { const along = c.side % 2 ? c.y - y : c.x - x, end = c.side % 2 ? h : w; if (along < 40 * k || along > end - 40 * k) continue; ctx.save(); ctx.translate(c.x + [0, 1, 0, -1][c.side] * 13.5 * k, c.y + [-1, 0, 1, 0][c.side] * 13.5 * k); if (c.side % 2) ctx.rotate(c.side === 1 ? Math.PI / 2 : -Math.PI / 2); ctx.fillText(c.at ? signed(c.at * main) : '0 light-years', 0, 0); ctx.restore(); }
    ctx.fillStyle = css(AMBER); ctx.beginPath(); for (const [cx, cy, dx, dy] of [[x + w / 2, y + f, 0, 1], [x + w / 2, y + h - f, 0, -1], [x + f, y + h / 2, 1, 0], [x + w - f, y + h / 2, -1, 0]]) { const u = 3.4 * k, v = 5 * k; ctx.moveTo(cx + dy * u, cy + dx * u); ctx.lineTo(cx - dy * u, cy - dx * u); ctx.lineTo(cx + dx * v, cy + dy * v); ctx.closePath(); } ctx.fill();
  });

  // ---- the map's name, its date, what it holds; where the middle of the view is, and what lies there
  const column = 304 * k, right = x + w - room; let down = y + room;
  if (said.title && w >= 520 * k) {
    const big = font(700, 24), across = w / S, dist = said.at ? Math.hypot(...said.at) : 0, sector = said.at && said.radius ? said.sectors ? dist < said.radius ? codeOf(said.sectors, sectorOf(said.sectors, ...said.at), said.radius) : null : sectorAt(said.at[0], said.at[1], said.radius, cutsOf(S, k, said.radius)) : null, v = facts && said.at && figures > 0 ? facts.at(...said.at) : null, tall = h >= 420 * k;
    const held = said.counts ? [['SYSTEMS', number(said.counts.systems)], ...(said.powers.length ? [['POWERS', number(said.powers.length)]] : []), ...(said.counts.lanes ? [['LANES', number(said.counts.lanes)]] : [])] : [], view = [['ACROSS', `${number(across > 5000 ? Math.round(across / 100) * 100 : across)} light-years`], ...(sector ? [['MIDDLE', `sector ${sector}`]] : [])];
    const rows = tall ? [held, view, ...(said.at && figures > 0 ? [[['FROM THE CORE', `${dist < 1 ? '0' : round3(dist)} light-years`], ...(dist >= 1 ? [['BEARING', `${String(Math.round(bearingOf(...said.at)) % 360).padStart(3, '0')}°`]] : [])]] : []), ...(v ? [[['STARLIGHT', `${suns(v[0] + v[1])} Suns/pc²`], ...(has('dust') ? [['DUST', share(v[2], facts!.most[2])]] : []), ...(has('glow') ? [['GAS', share(v[3], facts!.most[3])]] : [])]] : [])].filter((q) => q.length) : [];
    const title = short(said.title.toUpperCase(), big, column - 2 * pad, 2.2), bh = (said.date ? 54 : 38) * k + rows.length * 32 * k, l = right - column, t = down;
    on.put(l, t, column, bh, () => {
      panel(l, t, column, bh); ctx.textAlign = 'left'; ctx.fillStyle = value; ctx.font = big; spaced(2.2); ctx.fillText(title, l + pad, t + 20 * k); spaced(0); if (said.date) { ctx.font = small; ctx.fillStyle = css(AMBER); ctx.fillText(said.date, l + pad, t + 40 * k); }
      rows.forEach((q, i) => { const at = t + (said.date ? 54 : 38) * k + i * 32 * k, two = q.length === 2; rule(l + pad, at, column - 2 * pad); q.forEach(([a, b], j) => { const from = l + pad + (two ? j * 0.6 : j * 0.42 + (j > 1 ? 0.06 - 0.16 * (i > 1 ? 1 : 0.84) : 0)) * (column - 2 * pad); caption(a, from, at + 9 * k); ctx.font = small; ctx.fillStyle = value; ctx.fillText(b, from, at + 22 * k); }); });
    }); down += bh + 12 * k;
  }

  // ---- the capitals, how far and which way from one's own place: beside the galaxy; those out of sight, on the edge towards them
  const seats = said.powers.filter((p) => p.seat), own = said.own; if (figures > 1 && seats.length && w >= 700 * k && h >= 420 * k) {
    const shown = seats.slice(0, 12), bh = 27 * k + shown.length * row + 5 * k, l = right - column, t = down, name = font(600, 13);
    if (own && w >= 1200 * k && clear(l, t, column, bh)) { on.put(l, t, column, bh, () => {
      panel(l, t, column, bh); caption(short(`FROM ${own.name.toUpperCase()} TO`, tiny, 150 * k, 0.5), l + pad, t + 13 * k); caption('LIGHT-YEARS', l + column - pad - 58 * k, t + 13 * k, 'right'); caption('BEARING', l + column - pad, t + 13 * k, 'right'); rule(l + pad, t + 22 * k, column - 2 * pad);
      shown.forEach((p, i) => { const at = t + 25 * k + (i + 0.5) * row, dx = p.seat!.x - own.x, dy = p.seat!.y - own.y, d = Math.hypot(dx, dy); ctx.fillStyle = css(bright(p.colour)); ctx.fillRect(l + pad, at - 3.5 * k, 7 * k, 7 * k); ctx.textAlign = 'left'; ctx.fillStyle = value; ctx.font = name; ctx.fillText(short(p.seat!.name, name, 130 * k), l + pad + 15 * k, at); ctx.font = small; ctx.textAlign = 'right'; ctx.fillText(d < 1 ? '0' : round3(d), l + column - pad - 58 * k, at); ctx.fillText(d < 1 ? '–' : `${String(Math.round(bearingOf(dx, dy)) % 360).padStart(3, '0')}°`, l + column - pad, at); });
    }); down += bh + 12 * k; }
  }

  // ---- what lies along the line through the middle of the view; and what the galaxy's own ground means
  const from = y + Math.max(room, 78 * k), chart = 352 * k, x0 = Math.max(x + f, mx - r), x1 = Math.min(x + w - f, mx + r); let under = from;
  if (facts && said.at && said.middle && figures > 2 && w >= 1200 * k && x1 - x0 > 60 * k && clear(x + room, under, chart, 206 * k)) { const l = x + room, t = under, dusty = has('dust'), bh = (dusty ? 206 : 168) * k; on.put(l, t, chart, bh, () => { panel(l, t, chart, bh); caption('STARLIGHT ALONG THE LINE THROUGH THE VIEW’S MIDDLE', l + pad, t + 13 * k); section(ctx, said, x0, x1, x + w / 2, S, l + 6 * k, t + 8 * k, chart - 6 * k - pad, k, dusty, font); }); under += bh + 12 * k; }
  if (facts && figures > 3 && w >= 1200 * k && clear(x + room, under, chart, 74 * k)) { const l = x + room, t = under, arms = facts.arms.length > 0, bh = (has('dust') || has('glow') || arms ? 74 : 48) * k; on.put(l, t, chart, bh, () => {
    panel(l, t, chart, bh); caption('STARLIGHT, SUNS TO A SQUARE PARSEC', l + pad, t + 13 * k); const bw = chart - 2 * pad, at = (v: number): number => l + pad + (Math.log(v / LEAST) / Math.log(MOST / LEAST)) * bw; for (let i = 0; i < 120; i++) { ctx.fillStyle = css(tone((i + 0.5) / 120)); ctx.fillRect(l + pad + (i * bw) / 120, t + 21 * k, bw / 120 + 0.6, 9 * k); } ctx.strokeStyle = css(GRID, 0.6); ctx.lineWidth = 0.8 * k; ctx.strokeRect(l + pad, t + 21 * k, bw, 9 * k);
    ctx.fillStyle = css(PALE, 0.9); ctx.font = tiny; ctx.textAlign = 'center'; for (const v of [1, 10, 100, 1000]) { ctx.fillRect(at(v) - 0.4 * k, t + 30 * k, 0.8 * k, 3 * k); ctx.fillText(number(v), at(v), t + 39 * k); }
    let from_ = l + pad; const line = t + 59 * k, box_ = (): void => { ctx.beginPath(); ctx.rect(from_, line - 5 * k, 22 * k, 10 * k); }, named = (text: string): void => { caption(text, from_ + 29 * k, line); from_ += 29 * k + wide(text, tiny, 0.5) + 20 * k; };
    if (has('dust')) { ctx.save(); box_(); ctx.clip(); ctx.strokeStyle = css(DUST, 0.8); ctx.lineWidth = 0.9 * k; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(from_, line - 4 * k + i * 2.8 * k); ctx.lineTo(from_ + 22 * k, line - 4 * k + i * 2.8 * k); } ctx.stroke(); ctx.restore(); ctx.strokeStyle = css(GRID, 0.6); ctx.lineWidth = 0.8 * k; box_(); ctx.stroke(); named('DUST THAT HIDES'); }
    if (has('glow')) { ctx.fillStyle = css(GAS, 0.28); box_(); ctx.fill(); ctx.strokeStyle = css(GAS); ctx.lineWidth = 1 * k; ctx.stroke(); named('GLOWING GAS'); }
    if (arms) { ctx.strokeStyle = css(ARMS); ctx.lineWidth = 1.1 * k; ctx.setLineDash([7 * k, 4 * k]); ctx.beginPath(); ctx.moveTo(from_, line); ctx.lineTo(from_ + 22 * k, line); ctx.stroke(); ctx.setLineDash([]); named('ARM'); }
  }); }

  // ---- the powers with what each holds, and the signs
  const signs = said.signs ?? [], powers = said.powers.filter((p) => p.held !== undefined), fit = Math.max(0, Math.floor((0.46 * h) / row) - 2 - signs.length), shown = powers.length > fit ? powers.slice(0, Math.max(0, fit - 1)) : powers;
  if (shown.length && w >= 700 * k && h >= 420 * k) {
    const name = font(600, 13.5), more = powers.length > shown.length ? `and ${powers.length - shown.length} more` : '', texts = shown.map((p) => short(p.name.toUpperCase(), name, 190 * k, 0.5)), parts = shown.some((p) => p.share !== undefined), figure = parts ? 126 * k : 84 * k, longest = Math.max(...texts.map((v) => wide(v, name, 0.5)), 60 * k), bw = Math.max(2 * pad + 17 * k + longest + figure, ...signs.map((q) => 2 * pad + 32 * k + wide(SIGNS[q].toUpperCase(), name, 0.5))), list = 26 * k + (shown.length + (more ? 1 : 0)) * row, bh = list + 5 * k + (signs.length ? signs.length * row + 7 * k : 0), l = x + room, t = foot - (box.free?.left ?? 0) - bh, held = l + bw - pad - (parts ? 40 * k : 0);
    on.put(l, t, bw, bh, () => {
      panel(l, t, bw, bh); caption('SYSTEMS HELD', held, t + 13 * k, 'right'); if (parts) caption('AREA', l + bw - pad, t + 13 * k, 'right'); rule(l + pad, t + 22 * k, bw - 2 * pad);
      shown.forEach((p, i) => { const at = t + 25 * k + (i + 0.5) * row, c = bright(p.colour); ctx.fillStyle = css(c, 0.3); ctx.fillRect(l + pad, at - 4 * k, 9 * k, 8 * k); ctx.strokeStyle = css(c); ctx.lineWidth = 1.1 * k; ctx.strokeRect(l + pad, at - 4 * k, 9 * k, 8 * k); ctx.textAlign = 'left'; ctx.fillStyle = value; ctx.font = name; spaced(0.5); ctx.fillText(texts[i], l + pad + 17 * k, at); spaced(0); ctx.font = small; ctx.textAlign = 'right'; ctx.fillText(number(p.held!), held, at); if (p.share !== undefined) { ctx.fillStyle = css(LIGHT); ctx.fillText(`${p.share < 0.0995 ? (100 * p.share).toFixed(1) : Math.round(100 * p.share)} %`, l + bw - pad, at); } });
      if (more) { ctx.textAlign = 'left'; ctx.font = small; ctx.fillStyle = key; ctx.fillText(more, l + pad + 17 * k, t + 25 * k + (shown.length + 0.5) * row); }
      if (signs.length) rule(l + pad, t + list + 2 * k, bw - 2 * pad);
      signs.forEach((q, i) => { const at = t + list + 6 * k + (i + 0.5) * row; ctx.save(); ctx.translate(l + pad, at - 4.5 * k); signIn(ctx, SIGN_LOOK, COMMAND.between, q, 23 * k, 9 * k, k); ctx.restore(); ctx.textAlign = 'left'; ctx.fillStyle = value; ctx.font = name; spaced(0.5); ctx.fillText(SIGNS[q].toUpperCase(), l + pad + 32 * k, at); spaced(0); });
    });
  }

  // ---- the scale
  const ly = scaleLength(S, Math.min(260 * k, 0.2 * w));
  if (ly && w >= 520 * k) {
    const len = ly * S, text = `${number(ly)} light-year${ly === 1 ? '' : 's'}`, bw = Math.max(len, wide(text, small)) + 2 * pad, bh = 38 * k, l = x + w - room - (box.free?.right ?? 0) - bw, t = foot - bh, start = l + (bw - len) / 2, at = t + 29 * k;
    on.put(l, t, bw, bh, () => { panel(l, t, bw, bh); ctx.textAlign = 'center'; ctx.font = small; ctx.fillStyle = value; ctx.fillText(text, l + bw / 2, t + 13 * k); ctx.fillStyle = css(LIGHT); ctx.fillRect(start, at, len, 1.1 * k); for (let i = 0; i <= 10; i++) { const u = (i % 5 ? 3 : 6) * k; ctx.fillRect(start + (i * len) / 10 - 0.5 * k, at - u, 1 * k, u); } });
  }

  // ---- on the edge: which way the capitals out of sight lie, and how far from the middle of the view
  if (figures > 1 && said.at && w >= 700 * k && h >= 420 * k) {
    const cos = Math.cos(said.turn ?? 0), sin = Math.sin(said.turn ?? 0), [ax, ay] = said.at, edge = [x + f + 12 * k, y + f + 12 * k, x + w - f - 12 * k, y + h - f - 12 * k] as const, name = font(700, 12.5); for (const p of seats.slice(0, 16)) {
      const dx = p.seat!.x - ax, dy = p.seat!.y - ay, q = wayOut(edge, x + w / 2 + S * (dx * cos + dy * sin), y + h / 2 + S * (dx * sin - dy * cos)); if (!q) continue; const said_ = p.seat!.name.toUpperCase(), far = `${round3(Math.hypot(dx, dy))} ly`, bw = Math.max(wide(said_, name, 0.4), wide(far, tiny)) + 24 * k, bh = 27 * k, flat = q.side % 2 === 0;
      // (moved along the edge until it lies on nothing: neither a read-out nor the software's own buttons)
      let at: [number, number] | null = null; for (let i = 0; i < 36 && !at; i++) { const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 18 * k, cx = Math.max(edge[0] + bw / 2, Math.min(edge[2] - bw / 2, q.x + (flat ? off : 0))), cy = Math.max(edge[1] + bh / 2, Math.min(edge[3] - bh / 2, q.y + (flat ? 0 : off))), l = q.side === 1 ? edge[2] - bw : q.side === 3 ? edge[0] : cx - bw / 2, t = q.side === 0 ? edge[1] : q.side === 2 ? edge[3] - bh : cy - bh / 2; if (l < x + 500 * k && t < y + 74 * k) continue; if (t + bh > y + h - 70 * k && (l + bw > x + w - 150 * k || l < x + 360 * k)) continue; const c = on.done().clear(l, t, l + bw, t + bh); if (c >= 6 * k || (c >= -0.01 && c === Math.min(l - x - f, x + w - f - l - bw, t - y - f, y + h - f - t - bh))) at = [l, t]; }
      if (!at) continue; const [l, t] = at, c = bright(p.colour), ax_ = q.side === 1 ? l + bw - 7 * k : l + 7 * k; on.put(l, t, bw, bh, () => { ctx.fillStyle = css(DARK, 0.78); ctx.fillRect(l, t, bw, bh); ctx.save(); ctx.translate(ax_, t + bh / 2); ctx.rotate(Math.atan2(q.dy, q.dx)); ctx.fillStyle = css(c); ctx.beginPath(); ctx.moveTo(6 * k, 0); ctx.lineTo(-4 * k, -4.5 * k); ctx.lineTo(-1.5 * k, 0); ctx.lineTo(-4 * k, 4.5 * k); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.textAlign = q.side === 1 ? 'right' : 'left'; const tx = q.side === 1 ? l + bw - 18 * k : l + 18 * k; ctx.font = name; ctx.fillStyle = value; spaced(0.4); ctx.fillText(said_, tx, t + 9 * k); spaced(0); ctx.font = tiny; ctx.fillStyle = css(LIGHT); ctx.fillText(far, tx, t + 20.5 * k); });
    }
  }
  return on.done();
};

/** A power's colour as this display shows it: light enough for the dark. */
const bright = (c: Rgb): Rgb => { const most = Math.max(...c, 1), up = Math.max(1, 226 / most); return blend([c[0] * up, c[1] * up, c[2] * up], [226, 238, 248], 0.14); };

const SIGN_LOOK: SignLook = { own: [96, 158, 200], other: [226, 238, 248], ground: 0.3, rim: { colour: [140, 184, 212], width: 1 }, lines: [4.2, 0.9, 0.9], stripes: [7, 0.55], dots: [5, 0.8, 0.95], sphere: 0.14, zone: { colour: DARK, alpha: 1, mark: LIGHT, as: 'level' }, allied: { colour: LIGHT, width: 1, twice: true }, crossed: true };
export const COMMAND: MapDesign = {
  id: 'command', name: 'Command table', hint: 'A display to steer by: the galaxy in its own light, sectors with codes, rulers, distances and bearings, who holds what.', measured: true, sky: DARK, pane, marks, small: codes, sheet,
  knobs: knobsOf({ systems: 1, soon: 2 }, [
    strength('lines', 'Lines of what was measured', 'How strong the lines of equal light, the arms’ and the bar’s are; none leaves them out', 1, 1),
    strength('net', 'Net of sectors', 'How strong the rings, the lines of bearing and the sectors’ codes are; none leaves them out'),
    strength('hidden', 'Dust and gas', 'How strongly the dust that hides and the glowing gas are marked'),
    many('figures', 'Read-outs', 'How many: what lies at the middle of the view; the ways to the capitals; what lies along the middle line; what the colours mean. The last three stand beside the galaxy, as long as it leaves them room', 4),
  ]),
  ground: {
    helps: `${HATCHED}
/** A colour light enough for the dark. */
vec3 lit(vec3 c) { float m = max(max(c.r, c.g), max(c.b, 0.004)); return mix(c * max(1.0, 0.886 / m), vec3(0.886, 0.933, 0.973), 0.14); }`,
    galaxy: `
  vec4 v = fine(at), w = wide(at); float all = dot(v.xy, uNorm.xy), t = clamp(log(max(all, 1e-3) / ${LEAST.toFixed(2)}) / log(${(MOST / LEAST).toFixed(1)}), 0.0, 1.0), by = px / (uHalf / MEANT), g = look_galaxy;
  // (close in it is dimmer, for what stands on it to be read; by: light-years a pixel, for a galaxy of the Milky Way’s size)
  float u = 1.0 - exp(-${RISES.toFixed(2)} * t * t * t), away = smoothstep(4.0, 70.0, by); vec3 l = ${glsl(SHOWN)} * pow(vec3(u), vec3(${BENDS.map((v) => v.toFixed(2)).join(', ')})) * mix(0.8, 1.0, away) * g;
  // (dust: it hides what lies behind it, and is hatched as it comes nearer; glowing gas: a pale tint, then its outline too)
  float hides = 1.0 - exp(-0.7 * max(v.z - 0.1, 0.0)); l *= 1.0 - 0.66 * hides * min(1.0, look_hidden);
  l += ${glsl(DUST)} * look_hidden * smoothstep(0.42, 0.95, hides) * (0.02 + 0.13 * (1.0 - 0.7 * away) * hatched(at, vec2(0.0, 1.0), 3.4, 0.8));
  l = mix(l, ${glsl(GAS)}, min(1.0, look_hidden * (0.05 + 0.19 * away) * smoothstep(0.5, 2.6, v.w) + look_hidden * (0.42 * (1.0 - away) * line(v.w, 0.8, slope(v.w), 0.8))));
  // (nearer, finer lines of equal light come in between the measured ones: every quarter of a magnitude)
  float m = log(max(dot(w.xy, uNorm.xy), 1e-3)) / log(10.0) * 10.0, q = abs(fract(m + 0.5) - 0.5) / max(slope(m), 1e-6);
  return ${glsl(DARK)} + l + ${glsl(LIGHT)} * 0.17 * look_lines * smoothstep(64.0, 34.0, by) * step(0.0, m) * clamp((0.35 - q) * uOne + 0.5, 0.0, 1.0);`,
    reach: { in: 30, parts: 12 },
    power: [{ lay: `
  // a tint, stronger and hatched along the border; a fine line; outside it a dark one, so that two borders stand apart
  float in_ = within(p), near_ = mix(0.4, 1.0, alone), rim = in_ * (1.0 - smoothstep(2.0, 24.0, p)) * near_, edge = line(p, 0.8, mix(0.9, 1.6, alone)) * mix(0.5, 1.0, alone), shade = 0.55 * near_ * line(p, -1.2, 2.2); vec3 c = lit(own);
  float fill = look_powers * (0.115 * in_ + 0.13 * rim), marks_ = look_powers * 0.34 * rim * hatched(place, vec2(0.70710678), 4.0, 0.8), a = max(min(1.0, fill + marks_), edge);
  return vec4(c * a, max(max(0.55 * fill, 0.4 * marks_), max(edge, shade)));` }],
    parts: `
  float in_ = within(min(p - 1.6, q)); vec3 mine = lit(own), theirs = lit(other), dark = rgb(6.0, 9.0, 14.0);
  if (kind == OCCUPIED) return over(ink(theirs, 0.10 * in_ * look_powers), ink(theirs, max(0.72 * in_ * hatch(SLANT, 6.0, 1.0), 0.95 * line(q, 0.0, 1.3) * within(p))));
  if (kind == DISPUTED) return over(over(ink(dark, 0.35 * in_), ink(mine, 0.6 * in_ * hatch(OTHER_SLANT, 6.0, 1.0))), ink(theirs, max(0.7 * in_ * hatch(SLANT, 6.0, 1.0), 0.95 * line(q, 0.0, 1.3) * within(p))));
  if (kind == SPHERE) return over(ink(theirs, 0.05 * in_ * look_powers), ink(theirs, 0.85 * in_ * dots(8.5, 0.95)));
  if (kind == NEUTRAL) { in_ = within(q); return over(ink(dark, 0.78 * in_), ink(${glsl(LIGHT)}, max(0.4 * in_ * hatch(vec2(0.0, 1.0), 4.0, 0.8), 0.95 * line(q, 0.4, 1.0)))); }
  return ink(${glsl(PALE)}, max(line(p, -1.8, 1.0), 0.75 * line(p, -4.2, 0.9)));`,
  },
  between: {
    // two rows of barbs that meet on a red line; a barred line; lines apart
    war: (o) => { stroke(o, DARK, 0.7, 6); stroke(o, ALARM, 1, 1.8); ticks(o, 24, [[-3.4, 6, 0, 1.6], [3.4, 6, 0, 1.6], [-3.4, -6, 0, -1.6], [3.4, -6, 0, -1.6]], [255, 128, 110], 1, 1.3); },
    closed: (o) => { stroke(o, DARK, 0.8, 5.4); stroke(o, PALE, 1, 1, [], 1.6); stroke(o, PALE, 1, 1, [], -1.6); ticks(o, 8, [[0, -1.6, 0, 1.6]], PALE, 1, 1.2); },
    open: (o) => { stroke(o, DARK, 0.6, 3.6); stroke(o, PALE, 0.95, 1.2, [9, 7]); }, sphere: (o) => { stroke(o, bright(o.own), 0.95, 1.2, [7, 4]); },
    zone: { family: MONO, weight: 400, size: 9.5, track: 0.16, caps: true, colour: PALE, alpha: 1, halo: { colour: DARK, alpha: 0.9, width: 3.6 } },
    sign: (ctx, kind, w, h, k) => signIn(ctx, SIGN_LOOK, COMMAND.between, kind, w, h, k),
  },
  // (its own lines, a small cross where they meet)
  grid: { within: true, strokes: [{ width: 0.9, alpha: 0.5, colour: GRID }], joint: { form: 'cross', r: 4, colour: LIGHT, alpha: 0.8 }, code: { family: MONO, weight: 400, size: 9.5, colour: LIGHT, alpha: 0.92, halo: { colour: DARK, alpha: 0.72, width: 3 } } },
  rings: { colour: GRID, faint: 0, strong: 0, width: 1, bare: true, step: (scale, size, radius) => sectorRing(radius) / 2 ** cutsOf(scale, size, radius) },
  lanes: { colour: () => AMBER, strokes: [{ width: 4.4, alpha: 0.6, colour: DARK }, { width: 1.5, alpha: 0.96 }], room: { half: 3, cost: 0.3, stops: 52 } },
  dots: { form: 'square', r: 1.15, colour: (own) => (own ? blend(bright(own), [255, 255, 255], 0.4) : [150, 172, 188]), alpha: 0.95, edge: { colour: DARK, alpha: 0.5 } },
  capital: { form: 'diamond', r: 6.2, dot: 1.5, line: 1.4, colour: [246, 251, 255], fill: DARK },
  places: { r: 3.4, colour: LIGHT }, chosen: AMBER,
  letters: {
    power: { family: RAJDHANI, weight: 700, size: 23, most: 38, track: 0.85, caps: true, colour: (own) => blend(bright(own), [255, 255, 255], 0.36), alpha: 0.96, halo: { colour: DARK, alpha: 0.62, width: 4 } },
    arm: { family: RAJDHANI, weight: 600, size: 13, track: 0.3, caps: true, colour: ARMS, alpha: 0.95, halo: { colour: DARK, alpha: 0.85, width: 4.4 } },
    ring: { family: MONO, weight: 400, size: 9, colour: GRID, alpha: 0.9, halo: { colour: DARK, alpha: 0.8, width: 3 } },
    capital: { family: RAJDHANI, weight: 700, size: 16, track: 0.05, caps: true, colour: [255, 255, 255], alpha: 1, halo: { colour: DARK, alpha: 0.84, width: 3.6 } },
    place: { family: RAJDHANI, weight: 600, size: 12.5, colour: [186, 222, 242], alpha: 1, halo: { colour: DARK, alpha: 0.8, width: 2.8 } },
    system: { family: RAJDHANI, weight: 600, size: 12.5, track: 0.02, colour: [236, 244, 250], alpha: 1, halo: { colour: DARK, alpha: 0.8, width: 2.8 } },
  },
};
