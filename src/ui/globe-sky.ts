// (D1137) The worlds in the globe's sky, for the user: their names over it, a press on one, and the finder of eclipses and
// passages: which pairs can be asked for, the search in small pieces (so that the page never stands still), its words. The
// numbers are the globe's (src/globe3d/bodies.ts, sky.ts); what is kept of it is the studio's (globe-state.ts).
import type { GlobeView, GlobeWorlds } from '../globe3d/view.ts';
import type { InSky, Listed } from '../globe3d/sky.ts';
import type { FarCamera } from '../globe3d/far.ts';
import type { Meeting, Pair } from '../globe3d/bodies.ts';

// ---------------------------------------------------------------- the names
export interface SkyName { id: number; text: string; /** Its box: left, top, right, bottom. */ box: [number, number, number, number]; x: number; y: number }
const meets = (a: readonly number[], b: readonly number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Where the names stand: beside a small world, under a wide one (over it, where the picture ends under it), the widest first;
 * one that would lie on another, or on what is over the globe (`keepOut`), is left out. `u`: one of the page's dots.
 */
export function namePlaces(seen: readonly InSky[], W: number, H: number, u: number, width: (text: string) => number, keepOut: ReadonlyArray<readonly number[]> = []): SkyName[] {
  const out: SkyName[] = [], h = 9 * u, m = 6 * u;
  for (const s of [...seen].sort((a, b) => b.r - a.r || (a.kind === 'sun' ? -1 : 0) - (b.kind === 'sun' ? -1 : 0))) {
    const w = width(s.name), r = s.kind === 'sun' ? Math.max(s.r, 14 * u) : s.r;
    const ways: Array<[number, number]> = r < 24 * u
      ? [[s.x + r + 7 * u, s.y], [s.x - r - 7 * u - w, s.y], [s.x - w / 2, s.y + r + 14 * u]]
      : [[s.x - w / 2, s.y + r + 14 * u], [s.x - w / 2, s.y - r - 14 * u], [s.x - w / 2, s.y]];
    for (const [x, y] of ways) {
      const box: SkyName['box'] = [x - 2 * u, y - h, x + w + 2 * u, y + h];
      if (box[0] < m || box[1] < m || box[2] > W - m || box[3] > H - m || keepOut.some((k) => meets(k, box)) || out.some((o) => meets(o.box, box))) continue;
      out.push({ id: s.id, text: s.name, box, x, y });
      break;
    }
  }
  return out;
}

let face = '';
/** The interface's own letters, for what is written over the globe. */
export const namesFace = (): string => (face ||= getComputedStyle(document.body).fontFamily || 'sans-serif');
/** The names written over a picture of the globe (`u`: how many of its dots one of the page's is). What was written. */
export function writeNames(ctx: CanvasRenderingContext2D, seen: readonly InSky[], W: number, H: number, u: number, keepOut?: ReadonlyArray<readonly number[]>): SkyName[] {
  ctx.save();
  ctx.font = `500 ${(12.5 * u).toFixed(1)}px ${namesFace()}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const names = namePlaces(seen, W, H, u, (t) => ctx.measureText(t).width, keepOut);
  ctx.strokeStyle = 'rgba(4, 7, 12, 0.72)'; ctx.lineWidth = 3 * u; ctx.fillStyle = '#dbe2ea';
  for (const n of names) { ctx.strokeText(n.text, n.x, n.y); ctx.fillText(n.text, n.x, n.y); }
  ctx.restore();
  return names;
}

/** The canvas the worlds' names are written on, over the globe (it lets the pointer through). */
let layer: HTMLCanvasElement | null = null, written: SkyName[] = [];
export function skyLayer(host: HTMLElement | null): void {
  if (!host) { layer?.remove(); return; }
  if (!layer) {
    layer = Object.assign(document.createElement('canvas'), { className: 'globe-worlds' });
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    layer.dataset.testid = 'globe-worlds';
  }
  host.appendChild(layer);
}
/** After each frame: the names where the worlds stand now (the layer hidden where there are none). */
export function drawSkyNames(v: GlobeView, W: number, H: number, far: FarCamera, on: boolean, keepOut: (c: HTMLCanvasElement) => ReadonlyArray<readonly number[]>): void {
  const c = layer;
  if (!c) return;
  const seen = on ? v.skyNow(far, W, H) : [];
  if (!seen.length) { written = []; if (c.style.display !== 'none') { c.style.display = 'none'; c.dataset.names = ''; } return; }
  c.style.display = '';
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  written = writeNames(ctx, seen, W, H, Math.min(window.devicePixelRatio || 1, 2), keepOut(c));
  c.dataset.names = written.map((n) => n.text).join('|');
}

/** (D1170) The same in a solar system of the user's own: its worlds' names, and the lines of its orbits. */
export function drawSystemOver(v: GlobeView, W: number, H: number, o: { names: boolean; lines: boolean }, keepOut: (c: HTMLCanvasElement) => ReadonlyArray<[number, number, number, number]>): void {
  const c = layer;
  if (!c) return;
  if (c.style.display === 'none') c.style.display = '';
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const got = o.names || o.lines ? v.over(ctx, W, H, { ...o, u: Math.min(window.devicePixelRatio || 1, 2), font: namesFace(), keepOut: keepOut(c), was: stood }) : null;
  written = got?.names ?? []; stood = got?.at ?? [];
  c.dataset.names = written.map((n) => n.text).join('|');
}
/** Where the names stood in the picture before. */
let stood: NonNullable<ReturnType<GlobeView['over']>>['at'] = [];

/** The world pressed at a place (the page's own dots from the globe's corner): by its name or its face, a small one within a finger's breadth. */
function worldUnder(v: GlobeView, x: number, y: number): number | null {
  const k = Math.min(window.devicePixelRatio || 1, 2), X = x * k, Y = y * k;
  return written.find((w) => X >= w.box[0] && X <= w.box[2] && Y >= w.box[1] && Y <= w.box[3])?.id ?? (v.at !== null ? v.bodyAt(X, Y, 11 * k) : v.worldAt(X, Y, 11 * k));
}
/** (D1256) A double click selects: `turn` a world there, `own` the one the camera is at (under the pointer, large), `none` lets go, on the empty sky. A single one does nothing, but is not the ground's behind it. */
export const skyHand = (v: () => GlobeView | null, turn: (id: number) => void, own: () => void, none: () => void): GlobeWorlds => ({
  moves: (x, y) => { const g = v(); return g && worldUnder(g, x, y) !== null ? 'pointer' : null; },
  pressed: (x, y) => { const g = v(); return !!g && worldUnder(g, x, y) !== null; },
  double: (x, y) => {
    const g = v(), id = g ? worldUnder(g, x, y) : null, k = Math.min(window.devicePixelRatio || 1, 2);
    if (id !== null) { turn(id); return true; }
    if (g?.emptyAt(x * k, y * k)) { none(); return true; }
    own();
    return false;
  },
  leaves: () => undefined,
});

// ---------------------------------------------------------------- the finder of eclipses and passages
/** Something the finder can be asked for: two worlds, or a world in this one's shadow. `often`: among those looked for where no pair is chosen. */
export interface Asked { key: string; label: string; pairs: Pair[]; group: string; often: boolean }

/**
 * What can stand in line as seen from here: each star with every world of this one's family (its moons, what it goes round,
 * the other moons of that) and every planet; this world's shadow on its family; and any two worlds. (Of other planets' moons: none.)
 */
export function askable(list: readonly Listed[], home: { id: number; name: string; around: number } | null): Asked[] {
  if (!home) return [];
  const suns = list.filter((o) => o.kind === 'sun'), balls = list.filter((o) => o.kind !== 'sun'), out: Asked[] = [];
  const mine = (b: Listed) => (b.kind === 'moon' ? b.around === home.id || (home.around > 0 && b.around === home.around) : b.id === home.around);
  const family = balls.filter(mine), others = balls.filter((b) => b.kind === 'planet' && !mine(b)), all = [...family, ...others];
  for (const s of suns) {
    for (const b of family) out.push({ key: `${b.id}<${s.id}`, label: `${b.name} before ${s.name}`, pairs: [{ front: b.id, back: s.id }], group: 'Eclipses', often: true });
    for (const o of suns) if (o !== s) out.push({ key: `${o.id}<${s.id}`, label: `${o.name} before ${s.name}`, pairs: [{ front: o.id, back: s.id }], group: 'Eclipses', often: true });
  }
  for (const b of family) out.push({ key: `${b.id}~`, label: `${b.name} in ${home.name}’s shadow`, pairs: suns.map((s) => ({ on: b.id, of: s.id })), group: 'Eclipses', often: true });
  for (const s of suns) for (const b of others) out.push({ key: `${b.id}<${s.id}`, label: `${b.name} crosses ${s.name}`, pairs: [{ front: b.id, back: s.id }], group: 'Passages before a star', often: true });
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => out.push({ key: `${a.id}=${b.id}`, label: `${a.name} and ${b.name}`, pairs: [{ front: a.id, back: b.id }, { front: b.id, back: a.id }], group: 'Worlds before worlds', often: false })));
  return out;
}

const YEAR = 365.25 * 864e5;
/** Looks for the soonest of some pairs' meetings after a moment (the last before it, `dir` -1), a little at a time: `go` says before each piece whether to go on, and hears how far it has come. */
export async function findMeeting(of: (p: Pair, from: number, dir: 1 | -1, years: number) => Meeting | null, pairs: readonly Pair[], from: number, dir: 1 | -1, go: (time: number) => boolean, { years = 1000, ms = 9000 } = {}): Promise<{ m: Meeting | null; until: number }> {
  let best: Meeting | null = null, until = from + dir * years * YEAR, rest = performance.now();
  const end = performance.now() + ms, LAP = 0.2;
  for (const [i, p] of pairs.entries()) {
    const most = best ? Math.abs(best.time - from) / YEAR : years;
    // (Each piece begins a little before the end of the one before: a meeting at the seam is not missed.)
    for (let done = 0, span = 0.5; done < most;) {
      const t0 = performance.now(), n = Math.min(span, most - done), lap = Math.min(LAP, done), m = of(p, from + dir * (done - lap) * YEAR, dir, n + lap);
      if (m && (!best || Math.abs(m.time - from) < Math.abs(best.time - from))) best = m;
      if (m) break;
      done += n;
      const took = performance.now() - t0, now = from + dir * done * YEAR;
      span = Math.max(0.5, Math.min(50, (span * 25) / Math.max(1, took)));
      // (Its share of the time gone without a word: said how far it looked.)
      if (performance.now() > end - (ms * (pairs.length - 1 - i)) / pairs.length) { if (Math.abs(now - from) < Math.abs(until - from)) until = now; break; }
      if (performance.now() - rest > 30) { await new Promise((r) => setTimeout(r, 0)); rest = performance.now(); if (!go(now)) return { m: null, until }; }
    }
  }
  return { m: best, until };
}

/** What a meeting is, in words. */
export function meetingWords(m: Meeting, list: readonly Listed[], home: { name: string } | null): string {
  const name = (id: number) => list.find((o) => o.id === id)?.name ?? '?', KIND: Record<string, string> = { total: 'Total', annular: 'Ring-shaped', partial: 'Partial', penumbral: 'Faint (penumbral)' };
  // (Of several suns: which one's light it loses; the others light it still. D1252: said as what stands before what.)
  if ('on' in m.pair) return `${KIND[m.type] ?? 'Partial'} eclipse of ${name(m.pair.on)}${list.filter((o) => o.kind === 'sun').length > 1 ? `: ${home?.name ?? 'this world'} hides ${name(m.pair.of)} from it` : ` in ${home?.name ?? 'this world'}’s shadow`}`;
  const f = name(m.pair.front), b = name(m.pair.back), star = list.some((o) => 'back' in m.pair && o.id === m.pair.back && o.kind === 'sun');
  if (m.type === 'transit') return `${f} crosses ${b}`;
  if (star) return `${KIND[m.type] ?? 'Partial'} eclipse of ${b} by ${f}`;
  return m.type === 'total' ? `${f} hides ${b}` : `${f} passes before ${b}`;
}

/** A world in the sky, in words: what it is, how wide, how far from the world shown. */
export function worldWords(o: Listed, list: readonly Listed[], home: { id: number; name: string } | null): string {
  const num = (v: number) => (v < 1e6 ? `${Math.round(v / (v < 1e4 ? 10 : 100)) * (v < 1e4 ? 10 : 100)}`.replace(/\B(?=(\d{3})+$)/g, ',') : `${(v / 1e6).toFixed(v < 1e7 ? 1 : 0)} million`);
  const of = o.kind !== 'moon' ? null : o.around === home?.id ? home.name : list.find((x) => x.id === o.around)?.name;
  return `${o.kind === 'sun' ? 'star' : of ? `moon of ${of}` : o.kind} · ${num(2 * o.R)} km wide · ${num(o.km)} km away`;
}
