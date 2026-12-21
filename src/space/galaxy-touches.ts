// The Galaxy Studio's brushes (step 16a, D921; the plan D488, sections 2, 3 and 4: the Extras step's "Your own touches"
// card, Brush with what it paints, its size, strength and softness, and Clear; drawn lines and "your drawing as a start"
// were cut by the user on 20 December). Pure arithmetic: the same in Node and the browser.
//
// - A stroke is kept in the design as the brush left it: what it paints, its size (across, light-years), strength and
//   softness, Tint's colour, and its course as points in light-years in the galaxy's own frame (the plan's place for
//   strokes). Nothing of the galaxy moves it: a new winding, size, kind, start or Surprise me leaves every stroke where it
//   was painted, and its knots where they were (each stroke's random numbers are its own, from its number and the place
//   along it), so a stroke stays on the galaxy when the galaxy changes.
// - Each stroke becomes pieces the face-on maps already draw (galaxy-clouds.ts' numbers, CLOUD_FLOATS each), laid on the
//   whole maps and on the close ones alike, in light-years, so it looks the same at every size: Stars, a band of young
//   light with small groups in it; Star birth, knots (complexes of young groups, pink glowing regions with white-blue
//   hearts, now and then a ring round a cavity) on a faint band; Dust, a lane (sharp-edged pieces wandering a little and
//   broken in places, dark clouds along it, thin feathers leaving it), softer with softness; Clear dust, dust taken away
//   (pieces of negative depth: the 3D reads no dust below none); Old light, more of the old disc's light; Tint, a colour
//   laid over the light where painted, in a map of its own (the 3D and the quick picture multiply the light by it).
// - A soft brush is one row of wide soft pieces; a hard one up to four rows of narrower ones (a flat band, sharp edges).
import type { GalaxyDesign } from './galaxy-design.ts';
import type { GalaxyOption } from './galaxy-options.ts';
import { CLOUD_FLOATS, CLOUD_KIND, stream } from './galaxy-clouds.ts';
import { DUST_KIND } from './galaxy-dust.ts';
import { hash4 } from './galaxy-shape.ts';

/** What a brush paints. */
export type TouchWhat = 'stars' | 'birth' | 'dust' | 'clear' | 'old' | 'tint';
export const TOUCH_WHAT: ReadonlyArray<{ id: TouchWhat; name: string; tip: string }> = [
  { id: 'birth', name: 'Star birth', tip: 'Knots of new stars: blue clusters and pink glowing gas, as strung along real arms' },
  { id: 'stars', name: 'Stars', tip: 'Young blue-white starlight, smooth with small groups in it' },
  { id: 'dust', name: 'Dust', tip: 'A dark lane of dust, with dark clouds along it and thin feathers leaving it' },
  { id: 'clear', name: 'Clear dust', tip: 'Takes the dust away where you paint: lanes, clouds and the dust you painted' },
  { id: 'old', name: 'Old light', tip: 'More of the old stars\' warm light (only where the disc is: past its edge it has none)' },
  { id: 'tint', name: 'Tint', tip: 'A colour laid over the light where you paint (not the single stars)' },
];
/** A stroke, as kept. */
export interface Touch {
  /** Its own number (never reused within a design: its random numbers come from it). */
  id: number;
  what: TouchWhat;
  /** The brush's size across (light-years), strength (0 to 1) and softness (0 hard to 1 soft). */
  size: number; strength: number; soft: number;
  /** Tint's colour ("#rrggbb"), only for Tint. */
  tint?: string;
  /** Its course: x, y, x, y, … in light-years in the galaxy's frame (whole light-years). */
  pts: number[];
}

/** The most strokes a galaxy keeps, points in one, and points in all (about 0.3 MB of record at most). */
export const MOST_TOUCHES = 400, MOST_POINTS = 4000, MOST_ALL_POINTS = 40000;
/** The brush's limits (the plan: 10 to 20,000 light-years across). */
export const BRUSH = { size: [10, 20000] as const, strength: [0.02, 1] as const, soft: [0, 1] as const } as const;
/**
 * The brush's dials (the card's: the tool's own, not the galaxy's; each stroke keeps what they were when it was painted):
 * its size across (first), its strength and softness (More settings).
 */
export const BRUSH_OPTIONS: readonly GalaxyOption[] = [
  { key: 'brushSize', name: 'Brush size', ends: ['fine', 'broad'], type: 'number', at: 'touch.size', min: BRUSH.size[0], max: BRUSH.size[1], log: true, default: 2000, past: 'any size: a stroke is yours', tiers: ['shape'], step: 'extras', first: true, build: '16', tip: 'How wide the brush paints, in light-years: an arm of the Milky Way is about 3,000 across, its star clouds a few hundred, a cluster ten to a hundred. It is drawn as wide at every size of picture' },
  { key: 'brushStrength', name: 'Strength', ends: ['faint', 'strong'], type: 'number', at: 'touch.strength', min: BRUSH.strength[0], max: BRUSH.strength[1], default: 0.5, past: 'a share, 0 to 1', tiers: ['shape'], step: 'extras', first: false, build: '16', tip: 'How much each stroke paints: at a half, star light about as bright as an arm half way out, dust about as dark as its lanes' },
  { key: 'brushSoft', name: 'Softness', ends: ['hard', 'soft'], type: 'number', at: 'touch.soft', min: BRUSH.soft[0], max: BRUSH.soft[1], default: 0.5, past: 'a share, 0 to 1', tiers: ['shape'], step: 'extras', first: false, build: '16', tip: 'Hard: an even band with sharp edges; soft: fading out to the sides' },
];
export const brushOption = (key: string): GalaxyOption | undefined => BRUSH_OPTIONS.find((o) => o.key === key);

/** Tint's colours: a few swatches, each about as bright, so that a tint changes the colour more than the brightness. */
export const TINTS: ReadonlyArray<{ hex: string; name: string }> = [
  { hex: '#5b8cff', name: 'blue' }, { hex: '#46c8c0', name: 'teal' }, { hex: '#7cc95a', name: 'green' }, { hex: '#e8c25a', name: 'gold' },
  { hex: '#f08a4b', name: 'orange' }, { hex: '#ee5a5a', name: 'red' }, { hex: '#f07ac0', name: 'pink' }, { hex: '#a679ff', name: 'violet' },
];
/** The kinds of piece beyond the clouds' and dust's (galaxy-glsl.ts TOUCH5_FS): old light; a dab of tint (its own map). */
export const TOUCH_KIND = { old: 6, tint: 7 } as const;

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
const WHATS = new Set<string>(TOUCH_WHAT.map((w) => w.id));

/** A design's strokes as kept, checked: known kinds, numbers unique, values on their tracks, points whole and within bounds. */
export function touchesOf(v: unknown): Touch[] {
  if (!Array.isArray(v)) return [];
  const out: Touch[] = [], seen = new Set<number>();
  let all = 0;
  for (const t0 of v.slice(0, MOST_TOUCHES)) {
    if (!t0 || typeof t0 !== 'object') continue;
    const t = t0 as Record<string, unknown>;
    const id = fin(t.id) ? Math.floor(t.id) : 0;
    if (id < 1 || id > 1e9 || seen.has(id) || typeof t.what !== 'string' || !WHATS.has(t.what) || !Array.isArray(t.pts)) continue;
    const raw = t.pts.slice(0, MOST_POINTS * 2), pts: number[] = [];
    for (let i = 0; i + 1 < raw.length; i += 2) { const x = raw[i], y = raw[i + 1]; if (fin(x) && fin(y) && Math.abs(x) < 1e7 && Math.abs(y) < 1e7) pts.push(Math.round(x), Math.round(y)); }
    if (!pts.length || all + pts.length / 2 > MOST_ALL_POINTS) continue;
    all += pts.length / 2;
    seen.add(id);
    const what = t.what as TouchWhat;
    out.push({
      id, what,
      size: clamp(fin(t.size) ? t.size : 2000, BRUSH.size[0], BRUSH.size[1]),
      strength: clamp(fin(t.strength) ? t.strength : 0.5, BRUSH.strength[0], BRUSH.strength[1]),
      soft: clamp(fin(t.soft) ? t.soft : 0.5, BRUSH.soft[0], BRUSH.soft[1]),
      ...(what === 'tint' ? { tint: typeof t.tint === 'string' && /^#[0-9a-f]{6}$/i.test(t.tint) ? t.tint.toLowerCase() : TINTS[0].hex } : {}),
      pts,
    });
  }
  return out;
}

/** A design's strokes (none: an empty list). */
export const designTouches = (d: GalaxyDesign | null | undefined): readonly Touch[] => d?.touches ?? [];
/** The next stroke's number. */
export const nextTouchId = (d: GalaxyDesign): number => Math.max(0, ...designTouches(d).map((t) => t.id)) + 1;
/** A stroke added (the studio's step: one a stroke), within the limits (else the design as it was). */
export function addTouch(d: GalaxyDesign, t: Omit<Touch, 'id'> & { id?: number }): GalaxyDesign {
  if (d.gen.shape < 1) return d;
  const now = designTouches(d), id = t.id ?? nextTouchId(d);
  const kept = touchesOf([...now, { ...t, id }]);
  if (kept.length !== now.length + 1) return d;
  return { ...d, touches: kept };
}
/** Every stroke taken away (Clear). */
export function clearTouches(d: GalaxyDesign): GalaxyDesign {
  if (!d.touches) return d;
  const { touches: _gone, ...rest } = d;
  return rest;
}
/** The last stroke taken away (none: as it was). */
export function dropLastTouch(d: GalaxyDesign): GalaxyDesign {
  const now = designTouches(d);
  if (!now.length) return d;
  return now.length === 1 ? clearTouches(d) : { ...d, touches: now.slice(0, -1) };
}
/** How many points are left to paint with (the record's limit). */
export const pointsLeft = (d: GalaxyDesign | null | undefined): number => MOST_ALL_POINTS - designTouches(d).reduce((n, t) => n + t.pts.length / 2, 0);

/**
 * A point added to a stroke being painted, thinned: kept when it lies at least a quarter of the brush's size (and 5
 * light-years) from the last kept one, so that a slow hand keeps no more points than a quick one.
 */
export function strokeWith(pts: readonly number[], x: number, y: number, size: number): number[] {
  const n = pts.length;
  if (n >= 2) { const dx = x - pts[n - 2], dy = y - pts[n - 1]; if (dx * dx + dy * dy < Math.max(5, size / 4) ** 2) return pts as number[]; }
  if (n >= MOST_POINTS * 2) return pts as number[];
  return [...pts, Math.round(x), Math.round(y)];
}

/** A short key of a list of strokes (for the maps' key and caches): its numbers, settings and a hash of its points. */
export function touchesKey(ts: readonly Touch[]): string {
  return ts.map((t) => `${t.id}:${t.what}:${t.size}:${t.strength}:${t.soft}:${t.tint ?? ''}:${pointsHash(t.pts)}`).join(';');
}
function pointsHash(p: readonly number[]): string {
  let h = 0x811c9dc5 ^ p.length;
  for (const v of p) { h = Math.imul(h ^ (v & 0xffff), 0x01000193) >>> 0; h = Math.imul(h ^ ((v >>> 16) & 0xffff), 0x01000193) >>> 0; }
  return (h >>> 0).toString(36);
}

// ---------- The pieces ----------

/** The pieces, written as the graphics card takes the clouds. */
class Out {
  data = new Float32Array(CLOUD_FLOATS * 512);
  n = 0;
  add(x: number, y: number, a: number, b: number, lum: number, kind: number, angle: number, turn: number): void {
    if (!(a > 0) || !(b > 0) || !Number.isFinite(lum) || lum === 0) return;
    if ((this.n + 1) * CLOUD_FLOATS > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const o = this.n++ * CLOUD_FLOATS, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = a; d[o + 3] = b; d[o + 4] = lum; d[o + 5] = kind; d[o + 6] = angle; d[o + 7] = turn;
  }
  done(): Float32Array { return this.data.slice(0, this.n * CLOUD_FLOATS); }
}

/** A place along a stroke: where, which way it runs (radians), how far along (light-years). */
interface Along { x: number; y: number; way: number; s: number }
/** The stroke's course measured: its points' distances along it and its length. */
function course(pts: readonly number[]): { xs: number[]; ys: number[]; ss: number[]; L: number } {
  const xs: number[] = [], ys: number[] = [], ss: number[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const x = pts[i], y = pts[i + 1], k = xs.length;
    ss.push(k ? ss[k - 1] + Math.hypot(x - xs[k - 1], y - ys[k - 1]) : 0);
    xs.push(x); ys.push(y);
  }
  return { xs, ys, ss, L: ss[ss.length - 1] ?? 0 };
}
/** The place `s` light-years along a course. */
function at(c: ReturnType<typeof course>, s: number): Along {
  const n = c.xs.length;
  if (n === 1 || c.L <= 0) return { x: c.xs[0], y: c.ys[0], way: 0, s: 0 };
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c.ss[m] <= s) lo = m; else hi = m; }
  const seg = Math.max(1e-9, c.ss[hi] - c.ss[lo]), f = clamp((s - c.ss[lo]) / seg, 0, 1);
  return { x: c.xs[lo] + (c.xs[hi] - c.xs[lo]) * f, y: c.ys[lo] + (c.ys[hi] - c.ys[lo]) * f, way: Math.atan2(c.ys[hi] - c.ys[lo], c.xs[hi] - c.xs[lo]), s };
}
/** A place `v` light-years across the course (to its left) from `p`. */
const across = (p: Along, v: number): [number, number] => [p.x - Math.sin(p.way) * v, p.y + Math.cos(p.way) * v];
/** A smooth number of about ±1 along a stroke, wandering over `wave` light-years (value noise from its own numbers). */
function wander(id: number, k: number, s: number, wave: number): number {
  const t = s / wave, i = Math.floor(t), f = t - i, g = f * f * (3 - 2 * f);
  const v = (j: number) => (hash4(id, k, (j + 1_000_000) >>> 0, 0x70c) + 0.5) / 4294967296 * 2 - 1;
  return v(i) + (v(i + 1) - v(i)) * g;
}

/** The most pieces of one stroke's band (a long thin stroke's pieces lie further apart beyond it). */
const MOST_BAND = 24000;

/**
 * A band of soft round pieces along the course (`kind`): one row for a soft brush, up to four for a hard one, so placed
 * and of such a peak that the band's middle holds `level` (the maps' units); `uneven` (0 to 1) how much its light wanders
 * along it, over about its width and a half (none: even, as Tint is).
 */
function band(out: Out, c: ReturnType<typeof course>, W: number, soft: number, level: number, kind: number, id: number, turn = -1, uneven = 0): void {
  const rows = 1 + Math.round(3 * (1 - soft)), pitch = W / rows, a = (rows === 1 ? 0.55 : 0.62) * pitch;
  let step = a * 0.5;
  const count = Math.max(1, Math.floor(c.L / step) + 1);
  if (count * rows > MOST_BAND) step = c.L / (MOST_BAND / rows);
  const n = c.L > 0 ? Math.floor(c.L / step) + 1 : 1;
  // (The sums of the overlapping pieces at the band's middle: along it, and across its rows.)
  let fa = 1;
  if (n > 1) { fa = 0; for (let k = -12; k <= 12; k++) fa += Math.exp(-2 * ((k * step) / a) ** 2); }
  let fc = 0;
  for (let i = 0; i < rows; i++) fc += Math.exp(-2 * (((i - (rows - 1) / 2) * pitch) / a) ** 2);
  const peak = level / (fa * fc), u = stream(id, 0x5b, kind, rows);
  for (let k = 0; k < n; k++) {
    const s = n > 1 ? Math.min(c.L, k * step) : 0, p = at(c, s);
    const f = uneven > 0 ? Math.max(0.1, 1 + uneven * (0.8 * wander(id, 9, s, W * 1.5) + 0.5 * wander(id, 10, s, W * 0.5))) : 1;
    for (let i = 0; i < rows; i++) {
      const [x, y] = across(p, (i - (rows - 1) / 2) * pitch + (uneven > 0 ? uneven * 0.12 * W * wander(id, 11 + i, s, W) : 0));
      out.add(x, y, a, a, peak * f, kind, p.way, turn >= 0 ? turn : u() * 100);
    }
  }
}

/** How bright each kind paints at full strength (the maps' units: an arm's ridge of young light half way out is about 1). */
const LEVEL = { stars: 0.8, birth: 1.0, dust: 6.0, clear: 6.0, old: 2.5 } as const;
/** A size between lo and hi, larger ones rarer as a power (as the clouds' sizes: N(larger than D) as D to the -g). */
const sized = (u: number, lo: number, hi: number, g: number): number => { const a = Math.pow(lo, -g), d = a - Math.pow(hi, -g); return Math.pow(a - u * d, -1 / g); };
/** About a normal number (the sum of three uniform ones, scaled). */
const normal = (v: () => number): number => (v() + v() + v() - 1.5) * 2;

/**
 * A group of young stars of `light` (its size d across, as wide as `e` of that the other way), and in a larger one a few
 * clusters of 10 to 100 light-years holding part of its light, as the galaxy's own groups hold theirs (seen close in).
 */
function group(out: Out, v: () => number, x: number, y: number, d: number, e: number, light: number, angle: number): void {
  const inner = d > 150 ? 2 + Math.floor(v() * 4) : 0, keep = inner ? 0.6 : 1;
  out.add(x, y, d / 2, (d / 2) * e, (2 * light * keep) / (Math.PI * (d / 2) ** 2 * e), CLOUD_KIND.stars, angle, v() * 100);
  for (let j = 0; j < inner; j++) {
    const c = clamp(sized(v(), 10, Math.min(100, d * 0.15), 1.5), 10, 100);
    out.add(x + normal(v) * d * 0.18, y + normal(v) * d * 0.18, c / 2, c / 2, (2 * light * (1 - keep) / inner) / (Math.PI * (c / 2) ** 2), CLOUD_KIND.stars, 0, v() * 100);
  }
}

/**
 * Knots of new stars along a course (Star birth): complexes of many sizes at uneven gaps, each of young groups scattered
 * about it, with pink glowing regions (white-blue hearts) on one side of the stroke, now and then a ring round a cavity;
 * lone small groups between. `level`: the young light per area they hold on average.
 */
function knots(out: Out, c: ReturnType<typeof course>, W: number, level: number, id: number): void {
  let s = 0, k = 0;
  while (s <= c.L && k < 4000) {
    const v = stream(id, 0x6c, k++, 0);
    const D = clamp(sized(v(), W * 0.25, W * 1.3, 1.4), 25, 6000), gap = D * (0.7 + 2.2 * v() * v());
    const p = at(c, Math.min(c.L, s));
    const [cx, cy] = across(p, normal(v) * W * 0.16);
    // (Its young light: the band's level over its share of the stroke, varying much.)
    const L = level * W * (gap + D * 0.5) * (0.35 + 1.3 * v() * v());
    out.add(cx, cy, D * 0.55, D * 0.42, (2 * L * 0.15) / (Math.PI * D * 0.55 * D * 0.42), CLOUD_KIND.stars, p.way + normal(v) * 0.5, v() * 100);
    const n = 3 + Math.floor(v() * 6), sizes: number[] = [];
    for (let g = 0; g < n; g++) sizes.push(sized(v(), D * 0.08, D * 0.45, 1.2));
    const sum = sizes.reduce((x, d) => x + d ** 1.5, 0);
    for (let g = 0; g < n; g++) {
      const d = sizes[g], e = 0.6 + 0.4 * v(), gx = cx + normal(v) * D * 0.28, gy = cy + normal(v) * D * 0.28;
      group(out, v, gx, gy, d, e, L * 0.85 * d ** 1.5 / sum, v() * Math.PI);
    }
    // (Pink regions, on the stroke's one side (its left, as an arm's inner edge), a few a complex.)
    const pinks = 1 + Math.floor(v() * 3.5);
    for (let j = 0; j < pinks; j++) {
      const r = clamp(sized(v(), D * 0.05, D * 0.3, 1.2), 8, 1500), ring = r > 120 && v() < 0.15, gl = L * 0.32 * (0.3 + v()) / pinks;
      const [gx, gy] = across(at(c, Math.min(c.L, Math.max(0, s + normal(v) * D * 0.35))), normal(v) * W * 0.12 + W * 0.12);
      out.add(gx, gy, r, r, ring ? gl / (1.519 * r * r) : (2 * gl) / (Math.PI * r * r), ring ? CLOUD_KIND.ring : CLOUD_KIND.glow, 0, v() * 100);
    }
    // (Lone small groups in the gap after it.)
    const lone = Math.floor(gap / Math.max(20, W * 0.25) * v() * 1.5);
    for (let j = 0; j < lone; j++) {
      const d = clamp(sized(v(), W * 0.04, W * 0.18, 1.5), 10, 1000), [x, y] = across(at(c, Math.min(c.L, s + D * 0.5 + v() * gap)), normal(v) * W * 0.22);
      out.add(x, y, d / 2, d / 2, (2 * level * W * d * 0.12) / (Math.PI * (d / 2) ** 2), CLOUD_KIND.stars, v() * Math.PI, v() * 100);
    }
    s += Math.max(gap, D * 0.3);
    if (c.L <= 0) break;
  }
}

/**
 * Young stars along a course (Stars): in groups of many sizes gathered in loose clumps (about one a brush-width along),
 * scattered across the stroke, most of its light; `level` their light per area on average.
 */
function groups(out: Out, c: ReturnType<typeof course>, W: number, level: number, id: number): void {
  const clump = Math.max(W * 0.9, 20), n = c.L > 0 ? Math.min(4000, Math.floor(c.L / clump) + 1) : 1;
  for (let k = 0; k < n; k++) {
    const v = stream(id, 0x7d, k, 0), s = n > 1 ? (k + (v() - 0.5) * 0.8) * (c.L / (n - 1)) : 0, p = at(c, clamp(s, 0, c.L));
    const L = level * W * (c.L > 0 ? c.L / n : W) * (0.4 + 1.2 * v());
    const m = 4 + Math.floor(v() * 8), sizes: number[] = [];
    for (let j = 0; j < m; j++) sizes.push(clamp(sized(v(), W * 0.04, W * 0.35, 1.3), 8, 2500));
    const sum = sizes.reduce((x, d) => x + d ** 1.6, 0);
    const [cx, cy] = across(p, normal(v) * W * 0.15);
    for (let j = 0; j < m; j++) {
      const d = sizes[j], e = 0.55 + 0.45 * v(), x = cx + normal(v) * W * 0.3, y = cy + normal(v) * W * 0.3;
      group(out, v, x, y, d, e, L * d ** 1.6 / sum, v() * Math.PI);
    }
  }
}

/** A lane of dust along a course (Dust): sharp-edged pieces wandering and broken, dark clouds along it, thin feathers. */
function lane(out: Out, c: ReturnType<typeof course>, W: number, soft: number, level: number, id: number): void {
  const width = W * 0.7, step = Math.max(4, width * 0.6), n = c.L > 0 ? Math.min(20000, Math.floor(c.L / step) + 1) : 1;
  const hard = level * (1 - 0.6 * soft);
  for (let k = 0; k < n; k++) {
    const s = n > 1 ? (k * c.L) / (n - 1) : 0, p = at(c, s);
    // (Broken in places: about one stretch in eight left out, where its own noise is low.)
    if (n > 3 && wander(id, 2, s, W * 2.5) < -0.62) continue;
    const [x, y] = across(p, W * 0.14 * wander(id, 1, s, W * 3));
    out.add(x, y, Math.max(step, width * 0.6), width / 2, hard / 1.77, DUST_KIND.piece, p.way, k * 0.37 + id);
  }
  // (Softer with softness: a wide soft band of dust about it.)
  if (soft > 0.05) band(out, c, W * 1.3, 1, level * 0.45 * soft, DUST_KIND.cloud, id ^ 0x55, -1, 0.5);
  // Dark clouds along it, and thin feathers leaving it.
  let s = 0, k = 0;
  while (s <= c.L && k < 3000) {
    const v = stream(id, 0x8e, k++, 0), p = at(c, s), d = W * (0.35 + 0.45 * v());
    const [x, y] = across(p, (v() - 0.5) * W * 0.6);
    out.add(x, y, d / 2, d / 2, level * 0.55, DUST_KIND.cloud, 0, v() * 100);
    if (v() < 0.55 && c.L > W) {
      // (A feather: a thin soft filament leaving the lane at about 50 degrees, to either side, bending back.)
      const side = v() < 0.5 ? -1 : 1, len = W * (1.2 + 1.2 * v()), w = W * 0.18, bend = 0.5 * side;
      let fx = x, fy = y, ang = p.way + side * (0.85 + 0.2 * v());
      const pieces = 5, seg = len / pieces;
      for (let j = 0; j < pieces; j++) {
        fx += Math.cos(ang) * seg; fy += Math.sin(ang) * seg;
        out.add(fx - Math.cos(ang) * seg / 2, fy - Math.sin(ang) * seg / 2, seg, w / 2, (level * 0.5 * (1 - j / pieces)) / 1.77, DUST_KIND.soft, ang, v() * 100);
        ang -= bend * 0.18;
      }
    }
    s += W * (1.4 + 1.6 * v());
    if (c.L <= 0) break;
  }
}

/** A colour "#rrggbb" packed as the graphics card reads it back (r + 256 g + 65,536 b: exact in a float). */
export const packTint = (hex: string): number => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) + 256 * ((n >> 8) & 255) + 65536 * (n & 255); };

/** One stroke's pieces: for the face-on maps (clouds, dust, old light), and for the tint's map. */
export function strokePieces(t: Touch): { maps: Float32Array; tint: Float32Array } {
  const c = course(t.pts), W = t.size, maps = new Out(), tint = new Out(), id = t.id;
  switch (t.what) {
    case 'stars': band(maps, c, W, t.soft, LEVEL.stars * t.strength * 0.3, CLOUD_KIND.stars, id, -1, 0.7); groups(maps, c, W, LEVEL.stars * t.strength * 0.7, id); break;
    case 'birth': band(maps, c, W, t.soft, LEVEL.birth * t.strength * 0.15, CLOUD_KIND.stars, id, -1, 0.8); knots(maps, c, W, LEVEL.birth * t.strength * 0.85, id); break;
    case 'dust': lane(maps, c, W, t.soft, LEVEL.dust * t.strength, id); break;
    case 'clear': band(maps, c, W, t.soft, -LEVEL.clear * t.strength, DUST_KIND.cloud, id, -1, 0.3); break;
    case 'old': band(maps, c, W, t.soft, LEVEL.old * t.strength, TOUCH_KIND.old, id, -1, 0.3); break;
    case 'tint': band(tint, c, W, t.soft, t.strength, TOUCH_KIND.tint, id, packTint(t.tint ?? TINTS[0].hex)); break;
  }
  return { maps: maps.done(), tint: tint.done() };
}

/** Strokes' pieces made before (by the stroke), so that one more stroke makes only its own. */
const madeStrokes = new Map<string, { maps: Float32Array; tint: Float32Array }>();
/** All of a galaxy's strokes' pieces, in order: for its face-on maps, and for its tint's map (none: empty). */
export function touchPieces(ts: readonly Touch[]): { maps: Float32Array; tint: Float32Array } {
  const parts = ts.map((t) => {
    const k = touchesKey([t]);
    let p = madeStrokes.get(k);
    if (!p) { p = strokePieces(t); madeStrokes.set(k, p); if (madeStrokes.size > 600) madeStrokes.delete(madeStrokes.keys().next().value!); }
    return p;
  });
  const join = (which: 'maps' | 'tint') => {
    const n = parts.reduce((a, p) => a + p[which].length, 0), out = new Float32Array(n);
    let o = 0;
    for (const p of parts) { out.set(p[which], o); o += p[which].length; }
    return out;
  };
  return { maps: join('maps'), tint: join('tint') };
}

/** How a stroke reads in words (undo's label, the card's list). */
export const touchWords = (t: Pick<Touch, 'what' | 'size'>): string => `${TOUCH_WHAT.find((w) => w.id === t.what)?.name ?? t.what}, ${Math.round(t.size).toLocaleString('en-GB')} light-years across`;
