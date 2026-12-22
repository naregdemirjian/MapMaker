// A country's land as a band in a row of a timeline (D656, D677): as high as its land is of the most it ever held, a step at
// each change and a slope where one takes a while; on it the signs of what it gained and lost.
import { compare, NEG_INF, toApproxYear } from '../../core-time/index.ts';
import { landAtFirst, spellsOf, turnsOf, type LandLine, type LandMark } from '../../domain/land-ledger.ts';
import { luminance, mixWhite, rgbOf } from '../ink.ts';

/** The years a timeline shows, on `w` pixels. */
export interface Years { start: number; end: number; w: number }
export const xAt = (s: Years, y: number): number => ((y - s.start) / (s.end - s.start)) * s.w;

/** (Pixels.) The least a band stands above its foot where any land is held; half a sign; signs nearer than this are one. */
const LEAST = 3, SIGN = 5, NEAR = 11;
/** How high the band stands for some land, in a row where the most it ever held is `h` high. */
export const levelOf = (l: LandLine, area: number, h: number): number => (area <= 0 || !l.most ? 0 : Math.max(LEAST, (area / l.most) * h));

/** The top of a country's band through the years shown, from the left end to the right: how far along, how high. */
export function bandOf(l: LandLine, s: Years, h: number): Array<[number, number]> {
  const turns = turnsOf(l), level = (a: number) => levelOf(l, a, h);
  let i = 0, hi = turns.length;
  while (i < hi) { const m = (i + hi) >> 1; if (turns[m].y <= s.start) i = m + 1; else hi = m; }
  /** Its land at a year between turn `n - 1` and turn `n`. */
  const between = (y: number, n: number): number => {
    const a = turns[n - 1], b = turns[n];
    return !a ? landAtFirst(l) : !b ? a.now : a.now + ((b.was - a.now) * (y - a.y)) / (b.y - a.y);
  };
  const out: Array<[number, number]> = [[0, level(between(s.start, i))]];
  for (; i < turns.length && turns[i].y < s.end; i++) { const x = xAt(s, turns[i].y); out.push([x, level(turns[i].was)], [x, level(turns[i].now)]); }
  out.push([s.w, level(between(s.end, i))]);
  return out;
}

/** What a sign of gain or loss stands for: one change of a country's land, or several too near to tell apart. */
export interface LandSign { x: number; /** How high it stands. */ up: number; /** Gained less lost. */ net: number; marks: LandMark[] }
/** The signs in the years shown. (What the starting map gave is no change.) */
export function signsOf(l: LandLine, s: Years, h: number): LandSign[] {
  const out: LandSign[] = [];
  let from = -Infinity;
  for (const m of l.marks) {
    if (compare(m.t, NEG_INF) <= 0) continue;
    const x = xAt(s, toApproxYear(m.t));
    if (x < -SIGN || x > s.w + SIGN) continue;
    const net = m.gained - m.lost, last = out[out.length - 1], up = levelOf(l, m.area, h);
    if (last && x - from < NEAR) { last.marks.push(m); if (Math.abs(net) > Math.abs(last.net)) { last.x = x; last.up = up; last.net = net; } continue; }
    from = x;
    out.push({ x, up, net, marks: [m] });
  }
  return out;
}
/** Where it ends for good, if it does: its last land lost (years). */
export function endOf(l: LandLine): number | null {
  const last = spellsOf(l).at(-1);
  return last?.to ? toApproxYear(last.to) : null;
}

/** A colour that reads on the timeline's ground: a dark one lifted. */
export function onGround(colour: string): string {
  const rgb = rgbOf(colour), l = rgb ? luminance(rgb) : 1;
  return l < 0.02 ? mixWhite(colour, 0.35) : l < 0.06 ? mixWhite(colour, 0.2) : colour;
}

/** A band drawn standing on `foot`. */
export function paintBand(ctx: CanvasRenderingContext2D, band: Array<[number, number]>, foot: number, colour: string): void {
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = colour;
  ctx.globalAlpha *= 0.42;
  ctx.beginPath();
  ctx.moveTo(band[0][0], foot);
  for (const [x, up] of band) ctx.lineTo(x, foot - up);
  ctx.lineTo(band[band.length - 1][0], foot);
  ctx.fill();
  ctx.globalAlpha /= 0.42;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let on = false;
  for (let i = 1; i < band.length; i++) {
    const [x0, a] = band[i - 1], [x1, b] = band[i];
    if (!a && !b) { on = false; continue; }
    if (!on) ctx.moveTo(x0, foot - a);
    ctx.lineTo(x1, foot - b);
    on = true;
  }
  ctx.stroke();
  ctx.restore();
}

/** ▲ filled: gained; ▽ hollow: lost. (`ring`: its event is chosen; `lit`: the pointer is on it.) */
export function paintSign(ctx: CanvasRenderingContext2D, x: number, y: number, gained: boolean, look: { ring?: boolean; lit?: boolean } = {}): void {
  const d = gained ? -1 : 1, r = look.lit ? SIGN + 1 : SIGN, ink = look.ring ? '#ffd166' : '#f0f0f0';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + d * r * 0.8); ctx.lineTo(x - r, y - d * r * 0.8); ctx.lineTo(x + r, y - d * r * 0.8); ctx.closePath();
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(16,16,16,0.75)'; ctx.stroke();
  ctx.fillStyle = gained ? ink : '#1d1d1d'; ctx.fill();
  ctx.lineWidth = 1.3; ctx.strokeStyle = ink; ctx.stroke();
  ctx.restore();
}
