// The names on a galaxy's 2D map (D3043): where each stands, so that none lies on another. They are laid out for the whole map
// at once at a nearness, and stand still on it while it is moved: the powers' names large along their grounds, bent as the
// galaxy is; the arms' along the arms; the rings' distances; then the systems' by their rank, more of them the nearer it is seen.
// Worked out in the pixels of that nearness, x to the right and y down from the galaxy's middle, as the map is turned.
import { depthAt } from '../star-look/name-path.ts';
import type { MapGrounds } from './galaxy-map-borders.ts';

/** How a kind of name is written: its letters, how large (pixels), how far apart (ems), in capitals or not. */
export interface Lettering { family: string; weight: 400 | 600 | 700; italic?: boolean; size: number; track?: number; caps?: boolean }
export const fontOf = (l: Lettering, size = l.size): string => `${l.italic ? 'italic ' : ''}${l.weight} ${size.toFixed(2)}px ${l.family}`;
export type SignKind = 'capital' | 'place' | 'system';
/** A sign on the map with a name to it, those named first at the front: what it is, where (light-years), how large it is drawn (pixels). */
export interface Sign { id: number; name: string; kind: SignKind; x: number; y: number; r: number; /** On a lane: named before the others of its kind; where a line of lanes ends. */ stop?: boolean; end?: boolean; /** The one to be found on any map of its galaxy, whatever dots its name covers: the Sun. */ first?: boolean }
export interface NamesAsked {
  /** Pixels a light-year; the map's turn (radians); the galaxy's radius (light-years); how large everything is written (1: as on a screen). */
  scale: number; turn: number; radius: number; size: number;
  signs: readonly Sign[];
  /** The powers, the greatest first; the sign that is each one's capital. (D3060) `home`: of one for whom ground is drawn by hand, its systems (light-years): its name stands by them, not out on ground that has none, wherever it finds good room there. */
  powers: ReadonlyArray<{ id: string; name: string; capital?: number; home?: ReadonlyArray<readonly [number, number]> }>; grounds: MapGrounds | null;
  arms: ReadonlyArray<{ name: string; path: ReadonlyArray<readonly number[]> }>;
  /** The lanes' lines (light-years: x, y, x, y…); those of fronts and closed borders, that no name runs across if it can stand elsewhere. */
  lanes: ReadonlyArray<ArrayLike<number>>; fronts?: ReadonlyArray<ArrayLike<number>>;
  /** The rings that have their distance written: from one to the next, how many. */
  ring: { step: number; count: number } | null;
  letters: { power: Lettering & { most: number }; arm: Lettering; ring: Lettering; capital: Lettering; place: Lettering; system: Lettering; stop?: Lettering; end?: Lettering };
  /** Lanes the great names keep off: how far to each side of its middle one reaches (pixels), what a name on it costs, how close their stops are named; and whether the names lie beneath them, so that a lane may run between two words, but hides no letter. */
  lane?: { half: number; cost: number; stops: number; over?: boolean };
  /** Where the design writes or draws something itself (pixels from the galaxy's middle, as the map is turned: left, top, right, bottom, and what covering it costs; 1e9: not at all). */
  taken?: ReadonlyArray<readonly [number, number, number, number, number]>;
  /** Whether the arms are named before the powers, whose names then keep off theirs. */
  armsFirst?: boolean;
  /** A small map: of the powers' names only those that have room in their grounds. */
  few?: boolean;
  /** (D3063) How much is named, of 1: nothing (0); up to a fifth the powers and their capitals alone; a half: as the design has it (none told); all that finds room. */
  much?: number;
  /** How wide a text is in a font (pixels). */
  measure(text: string, font: string): number;
}
/** A name bent along a line: each letter's middle (light-years) and its turn on the screen (radians, clockwise), at the nearness it was laid out for. */
export interface Bent { of: 'power' | 'arm'; id: string; text: string; size: number; letters: Array<{ c: string; x: number; y: number; turn: number }> }
/** A name beside a sign: its left end and the middle of its height, from the sign's middle (pixels). */
export interface Beside { id: number; kind: SignKind; name: string; dx: number; dy: number; w: number; stop?: boolean; end?: boolean; /** The gaps between its words: from and to, from its left end, and half its height. */ gaps?: number[][] }
export interface RingWord { text: string; x: number; y: number; dx: number; dy: number; w: number }
export interface Names { scale: number; turn: number; bent: Bent[]; beside: Beside[]; rings: RingWord[]; /** Systems without a name that stand between two words of one beside its sign, and would read as one of its letters ("Westerlund+1"): they are not drawn. */ out: ReadonlySet<number> }

/** What stands where, for asking what a box would cover: things that may not be covered, and things that cost a little. */
class Room {
  private cells = new Map<number, number[]>(); private at: number[] = []; private seen: number[] = []; private turn = 0;
  private each(l: number, t: number, r: number, b: number, f: (key: number) => void): void { for (let j = Math.floor(t / 48); j <= Math.floor(b / 48); j++) for (let i = Math.floor(l / 48); i <= Math.floor(r / 48); i++) f((i + 32768) * 65536 + j + 32768); }
  put(l: number, t: number, r: number, b: number, cost: number): number {
    const k = this.at.length / 5; this.at.push(l, t, r, b, cost); this.seen.push(0);
    this.each(l, t, r, b, (key) => { const c = this.cells.get(key); if (c) c.push(k); else this.cells.set(key, [k]); }); return k;
  }
  /** Takes away again what was put there. */
  lift(k: number): void { this.at[5 * k + 4] = 0; }
  /** What a box covers, added up (Infinity: something that may not be). */
  cost(l: number, t: number, r: number, b: number): number {
    const { at, seen } = this, now = ++this.turn; let s = 0;
    this.each(l, t, r, b, (key) => { for (const k of this.cells.get(key) ?? []) { if (seen[k] === now) continue; seen[k] = now; const o = k * 5; if (at[o] < r && at[o + 2] > l && at[o + 1] < b && at[o + 3] > t) s += at[o + 4]; } });
    return s;
  }
}

// ---- the lines a power's name may follow: arcs round the galaxy's middle, and straight ones

/** A line through a ground: an arc round the middle (`arc`: its radius), or straight on; how far inside the border each point of it lies (light-years), `step` apart; the best any name on it could be (the first to be looked at). */
interface Track { arc: number; x: number; y: number; a: number; step: number; deep: Float32Array; best: number }
const pointOn = (t: Track, s: number): [number, number, number] => { if (t.arc) { const a = t.a + s / t.arc; return [t.arc * Math.cos(a), t.arc * Math.sin(a), a + Math.PI / 2]; } return [t.x + s * Math.cos(t.a), t.y + s * Math.sin(t.a), t.a]; };
/** How much better a name reads that is bent as the galaxy is. */
const ROUND = 1.7;
const tracksOf = new WeakMap<MapGrounds, Map<string, Track[]>>();
function tracks(g: MapGrounds, radius: number): Map<string, Track[]> {
  let all = tracksOf.get(g); if (all) return all; all = new Map(); tracksOf.set(g, all);
  const step = Math.max(g.h * g.unit * 1.5, radius / 160);
  for (const t of g.grounds) {
    const out: Track[] = [], u = g.unit, deep = (x: number, y: number) => depthAt(t, g.h, x / u, y / u) * u; all.set(t.id, out);
    const x0 = t.win.i0 * g.h * u, y0 = t.win.j0 * g.h * u, w = t.win.nx * g.h * u, h = t.win.ny * g.h * u, cx = x0 + w / 2, cy = y0 + h / 2, far = Math.hypot(w, h) / 2, mid = Math.hypot(cx, cy);
    for (let r = Math.max(radius / 14, mid - far); r <= mid + far; r += radius / 60) {
      // (begun where the ring is outside the ground, so that no stretch of it is cut in two)
      const n = Math.ceil((2 * Math.PI * r) / step), ring = Float32Array.from({ length: n }, (_, i) => deep(r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n))); let low = 0;
      for (let i = 1; i < n; i++) if (ring[i] < ring[low]) low = i; if (ring[low] > 0) low = Math.round(0.75 * n);
      out.push({ arc: r, x: 0, y: 0, a: (2 * Math.PI * low) / n, step: (2 * Math.PI * r) / n, deep: Float32Array.from({ length: n + 1 }, (_, i) => ring[(low + i) % n]), best: 0 });
    }
    for (let k = 0; k < 12; k++) for (let v = -far; v <= far; v += radius / 40) {
      const a = (k * Math.PI) / 12, c = Math.cos(a), s = Math.sin(a), x = cx - far * c - v * s, y = cy - far * s + v * c, n = Math.ceil((2 * far) / step); let any = false;
      const d = Float32Array.from({ length: n + 1 }, (_, i) => { const q = deep(x + i * step * c, y + i * step * s); any ||= q > 0; return q; }); if (any) out.push({ arc: 0, x, y, a, step, deep: d, best: 0 });
    }
    for (const q of out) q.best = (0.45 + (0.55 * q.deep.reduce((a, b) => Math.max(a, b), 0)) / (t.depth * u)) * (q.arc ? ROUND : 1); out.sort((a, b) => b.best - a.best);
  }
  return all;
}

const norm = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** What a closed way of points goes round (its sign: which way round). */
const areaOf = (q: readonly number[][]): number => { let a = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) a += q[j][0] * q[i][1] - q[i][0] * q[j][1]; return a / 2; };
/** Whether any of some closed ways passes within so many pixels of a box about a place (half as wide and as high as told). */
const nearWay = (ways: readonly number[][][], [x, y]: readonly number[], w: number, h: number, within: number): boolean => ways.some((q) => q.some((p, i) => {
  const n = q[(i + 1) % q.length], m = Math.max(1, Math.ceil(Math.hypot(n[0] - p[0], n[1] - p[1]) / 12)); for (let j = 0; j < m; j++) { const a = p[0] + ((n[0] - p[0]) * j) / m, b = p[1] + ((n[1] - p[1]) * j) / m; if (Math.hypot(Math.max(0, Math.abs(a - x) - w), Math.max(0, Math.abs(b - y) - h)) <= within) return true; } return false;
}));
/** Of the two ways a line can be read, whether this one is it: from left to right, one that stands on end upwards. (`a`: its direction on the screen, y up.) */
const readable = (a: number): boolean => { const d = norm(a); return d > -1.35 && d <= 1.8; };

/** Up to so much is named, only the powers and their capitals are (`NamesAsked.much`). */
export const HEADS = 0.2;
/** Lays out all names of a map at a nearness. */
export function layNames(asked: NamesAsked): Names {
  const much = asked.much ?? 0.5, heads = much <= HEADS, wants = 2 ** (4 * (0.5 - much)), o: NamesAsked = much > 0 ? asked : { ...asked, signs: asked.signs.map((s) => ({ ...s, name: '' })), powers: [], arms: [] };
  const S = o.scale, k = o.size, cos = Math.cos(o.turn), sin = Math.sin(o.turn), room = new Room(), bent: Bent[] = [], beside: Beside[] = [], rings: RingWord[] = [];
  const px = (x: number, y: number): [number, number] => { const a = x * S, b = -y * S; return [a * cos - b * sin, a * sin + b * cos]; };
  const back = (x: number, y: number): [number, number] => [(x * cos + y * sin) / S, -(y * cos - x * sin) / S];
  const said = (l: Lettering, s: string): string => (l.caps ? s.toUpperCase() : s);
  // What is there already: every sign (a little dear), the capitals' (not to be covered), the lanes.
  const spots = o.signs.map((s) => px(s.x, s.y));
  o.signs.forEach((s, i) => { const [x, y] = spots[i], r = s.r * k + 1.5; room.put(x - r, y - r, x + r, y + r, s.kind === 'capital' ? 1e9 : s.first ? 4 : s.kind === 'place' ? 0.6 : 0.35); });
  for (const [l, t, r, b, cost] of o.taken ?? []) room.put(l, t, r, b, cost);
  const ways = new Room(), fronts = new Room(), along = (lines: ReadonlyArray<ArrayLike<number>>, half: number, cost: number, alike: Room[]): void => { for (const l of lines) for (let i = 2; i + 1 < l.length; i += 2) {
    const [ax, ay] = px(l[i - 2], l[i - 1]), [bx, by] = px(l[i], l[i + 1]), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 14));
    for (let q = 0; q <= n; q++) { const x = ax + ((bx - ax) * q) / n, y = ay + ((by - ay) * q) / n; if (q < n) room.put(x - half, y - half, x + half, y + half, cost); for (const r of alike) r.put(x - 6, y - 6, x + 6, y + 6, 1); }
  } };
  along(o.lanes, o.lane ? o.lane.half * k : 2, o.lane?.cost ?? 0.22, [ways]); along(o.fronts ?? [], 5 * k, 0.5, [ways, fronts]);
  /** Letters set along a line, `way`: 1 as the line runs, -1 against it; their boxes, and each one's with the way to it from the letter before in its word. (`long`: how many pixels one of the line's own lengths is.) */
  const set = (chars: string[], widths: number[], gap: number, from: number, way: 1 | -1, on: (s: number) => [number, number, number], size: number, long: number): { letters: Bent['letters']; boxes: number[][]; joined: number[][] } => {
    const letters: Bent['letters'] = [], boxes: number[][] = [], joined: number[][] = []; let s = from, before: [number, number] | null = null;
    chars.forEach((c, i) => { const [x, y, a] = on(s + (way * widths[i]) / 2); s += way * (widths[i] + gap); if (c === ' ') { before = null; return; } const t = -(way > 0 ? a : a + Math.PI) + o.turn, q = px(x, y), e = 0.36 * size, w = (widths[i] * long) / 2, bx = Math.abs(Math.cos(t)) * w + Math.abs(Math.sin(t)) * e, by = Math.abs(Math.sin(t)) * w + Math.abs(Math.cos(t)) * e; letters.push({ c, x, y, turn: t }); const b = [q[0] - bx, q[1] - by, q[0] + bx, q[1] + by], [u, v] = before ?? q; boxes.push(b); joined.push([Math.min(b[0], u), Math.min(b[1], v), Math.max(b[2], u), Math.max(b[3], v)]); before = q; });
    return { letters, boxes, joined };
  };
  /** What letters cover, each no more than 1 (Infinity: something that may not be); and how often a front, or a lane they should keep off, runs through a letter or between two of one word. */
  const covered = (boxes: number[][]): number => { let s = 0; for (const b of boxes) { const c = room.cost(b[0], b[1], b[2], b[3]); if (c >= 1e8) return Infinity; s += Math.min(1, c); } return s; };
  const hidden = (r: { boxes: number[][]; joined: number[][] }): number => { let s = 0; if (o.lane) for (const all of o.lane.over ? [r.boxes, r.joined] : [r.boxes]) for (const b of all) if (ways.cost(b[0], b[1], b[2], b[3])) s++; for (const all of [r.boxes, r.joined]) for (const b of all) if (fronts.cost(b[0], b[1], b[2], b[3])) s++; return s; };
  const wide = (l: Lettering, s: string, space = 0.42): number[] => { const f = fontOf(l, 100); return [...s].map((c) => (c === ' ' ? space : o.measure(c, f) / 100)); };

  /** The eight places a sign's name may stand at (its left end and the middle of its height, from the sign's middle; its box) with what each costs, the best first. */
  const about = (i: number, l: Lettering): { text: string; w: number; gaps: number[][]; places: Array<{ cost: number; dx: number; dy: number; box: [number, number, number, number] }> } => {
    const s = o.signs[i], [x, y] = spots[i], text = said(l, s.name), size = l.size * k, long = (n: number): number => o.measure(text.slice(0, n), fontOf(l, size)) + (l.track ?? 0) * size * n, w = long(text.length), r = s.r * k + 3.5 * k, h = 0.52 * size, d = 0.72 * (r + h);
    return { text, w, gaps: [...text.matchAll(/ /g)].map((m) => [long(m.index), long(m.index + 1), h]), places: [[r, 0, 0], [0.75 * r + 1, -d, 0.12], [0.75 * r + 1, d, 0.14], [-r - w, 0, 0.16], [-0.75 * r - 1 - w, -d, 0.24], [-0.75 * r - 1 - w, d, 0.26], [-w / 2, r + h, 0.2], [-w / 2, -r - h, 0.22]].map(([dx, dy, c]) => { const box: [number, number, number, number] = [x + dx - 1.5, y + dy - h, x + dx + w + 1.5, y + dy + h]; return { cost: c + room.cost(...box), dx, dy, box }; }).sort((p, q) => p.cost - q.cost) };
  };
  /** Puts a name beside its sign, at the best place, or not at all if that costs more than `most`. */
  const put = (i: number, l: Lettering, most: number): { told: Beside; at: number } | null => {
    const s = o.signs[i], { text, w, gaps, places: [best] } = about(i, l); if (best.cost > most) return null; const [x0, y0, x1, y1] = best.box, told: Beside = { id: s.id, kind: s.kind, name: text, dx: best.dx, dy: best.dy, w, ...(s.stop ? { stop: true } : {}), ...(s.end ? { end: true } : {}), ...(gaps.length ? { gaps } : {}) };
    beside.push(told); return { told, at: room.put(x0 - 1.5, y0, x1 + 1.5, y1, 1e9) };
  };

  // ---- the capitals: their names keep their places clear of the powers', but for each one's own power, which may have its capital's name stand elsewhere
  const capitals = new Map<number, { i: number; now: ReturnType<typeof put> }>(); o.signs.forEach((s, i) => { if (s.kind === 'capital' && s.name) capitals.set(s.id, { i, now: put(i, o.letters.capital, Infinity) }); });

  /** Whether a border runs through a box: some of it lies inside a ground, some of it not. */
  const bordered = (l: number, t: number, r: number, b: number): boolean => { const g = o.grounds; return !!g && g.grounds.some((q) => { let ins = 0; for (let i = 0; i < 15; i++) { const [x, y] = back(l + ((r - l) * (i % 5)) / 4, t + ((b - t) * Math.floor(i / 5)) / 2); if (depthAt(q, g.h, x / g.unit, y / g.unit) > 0) ins++; } return ins > 0 && ins < 15; }); };
  // ---- the arms, along their lines, again after a while close in
  const nameArms = (): void => {
    if (!heads) for (const a of o.arms) {
      if (a.path.length < 3) continue; const l = o.letters.arm, size = l.size * k, text = said(l, a.name), chars = [...text], em = wide(l, text).map((w) => w * size), gap = (l.track ?? 0.3) * size, w = em.reduce((x, y) => x + y, 0) + gap * (chars.length - 1);
      const pts = a.path.map((q) => px(q[0], q[1])), at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const all = at[at.length - 1]; if (all < w * 1.04) continue;
      // (a point of the line at a length along it, in light-years and as it runs there, y up)
      const on = (s: number): [number, number, number] => { let lo = 1, hi = at.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (at[m] < s) lo = m + 1; else hi = m; } const i = lo, f = Math.max(0, Math.min(1, (s - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]))), p = a.path[i - 1], q = a.path[i], u = a.path[Math.max(0, i - 2)], v = a.path[Math.min(a.path.length - 1, i + 1)]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, Math.atan2(v[1] - u[1], v[0] - u[0])]; };
      const tried: Array<[number, ReturnType<typeof set>, number]> = [], stride = Math.max(w * 0.2, all / 400);
      for (let mid = w / 2 + 4; mid <= all - w / 2 - 4; mid += stride) {
        const dir = on(mid)[2] - o.turn, way = readable(dir) ? 1 : -1, r = set(chars, em, gap, mid - (way * w) / 2, way, on, size, 1); let cost = 0.25 * Math.abs(mid / all - 0.5) + 0.35 * Math.abs(Math.sin(dir)) ** 2, last: number | null = null;
        for (const q of r.letters) { if (last !== null && Math.abs(norm(q.turn - last)) > 0.42) cost = Infinity; last = q.turn; } for (const b of r.boxes) cost += Math.min(1e9, room.cost(b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1)) * 0.5 + (o.armsFirst && bordered(b[0], b[1], b[2], b[3]) ? 0.7 : 0); if (cost < (o.armsFirst ? 6 : 2.4)) tried.push([cost, r, mid]);
      }
      const done: number[] = []; for (const [, r, mid] of tried.sort((x, y) => x[0] - y[0])) { if (done.some((d) => Math.abs(d - mid) < 1450 * k)) continue; done.push(mid); bent.push({ of: 'arm', id: a.name, text, size, letters: r.letters }); for (const b of r.boxes) room.put(b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2, 1e9); }
    }
  };
  if (o.armsFirst) nameArms();

  // ---- the powers
  const outside: Array<{ id: string; text: string; size: number }> = [];
  if (o.grounds) for (const p of o.powers) {
    const t = o.grounds.grounds.find((q) => q.id === p.id); if (!t || !p.name.trim()) continue;
    const l = o.letters.power, text = said(l, p.name.trim()), chars = [...text], sets = (o.lane?.over ? [0.42, 0.85] : [0.42]).map((space) => { const em = wide(l, text, space); return { em, sum: em.reduce((a, b) => a + b, 0) }; }), [{ em, sum }] = sets, n = chars.length, side = Math.sqrt(t.area) * o.grounds.unit * S, deepest = t.depth * o.grounds.unit;
    const most = l.most * k, least = Math.max(o.few ? 8.5 : 0, Math.min(10.5 * k, l.size * k)), aim = Math.max(least, Math.min(most, 0.062 * side + 0.16 * l.size * k)), lines = tracks(o.grounds, o.radius).get(p.id)!, loose = l.track ?? 1.1;
    let placed = 0; const middles: number[][] = [], own = capitals.get(p.capital ?? NaN); if (own?.now) { room.lift(own.now.at); beside.splice(beside.indexOf(own.now.told), 1); }
    const there = own ? about(own.i, o.letters.capital).places.filter((q) => q.cost < 1e8) : [], leaves = (boxes: number[][]): number => (there.length ? there.find((q) => !boxes.some((b) => b[0] - 2 < q.box[2] && b[2] + 2 > q.box[0] && b[1] - 2 < q.box[3] && b[3] + 2 > q.box[1]))?.cost ?? Infinity : 0);
    /** (Whether letters lie by its systems: none far from all of them.) */
    const near = o.radius / 14, athome = (r: { letters: Bent['letters'] }): boolean => r.letters.every(({ x, y }) => p.home!.some(([a, b]) => Math.hypot(a - x, b - y) < near));
    /** The best place for it at a size (`home`: by its systems). */
    const find = (size: number, home = false): { size: number; letters: Bent['letters']; boxes: number[][]; middle: number[]; under: number; room: number } | null => {
      const need = (0.62 * size + 2 * k) / S; let best = 0, chosen: ReturnType<typeof find> = null;
      // (beneath lanes also with its words wider apart, so that one may run between them)
      for (const { em, sum } of sets) for (const q of lines) {
        const small = sum * size + 0.1 * size * (n - 1), full = sum * size + loose * size * (n - 1); if (q.best <= best) break; if (q.arc && q.arc * S < 3.4 * size) continue;
        for (let i = 0, m = q.deep.length; i < m; i++) {
          if (q.deep[i] < need) continue; const from = i; let s = 0; while (i < m && q.deep[i] >= need) s += q.deep[i++];
          const run = (i - 1 - from) * q.step * S; if (run < small + 0.4 * size) continue;
          const long = Math.min(full, Math.max(small, 0.8 * run), q.arc ? 2.5 * q.arc * S : Infinity), mid = ((from + i - 1) / 2) * q.step; if (long < small) continue;
          const at = (0.25 + 0.75 * (long / full)) * (0.45 + (0.55 * s) / (i - from) / deepest) * (q.arc ? ROUND : 1);
          // (in the middle of the stretch, or, where something is in the way that may not be covered, as little on or back as keeps clear of it)
          // (off lanes by small steps first)
          for (let j = 0, fine = o.lane?.over ? 12 : 0; j < 9 + fine; j++) {
            const at_ = j <= fine ? j : j - fine, off = (at_ % 2 ? 1 : -1) * (at_ + 1 >> 1) * (j <= fine ? 0.3 * size : 0.11 * run); if (Math.abs(off) > (run - long) / 2) { if (j < fine) continue; break; } const here = mid + off / S, dir = pointOn(q, here)[2] - o.turn, steep = Math.abs(Math.sin(dir)), score = (at * (1 - (q.arc ? 0.08 : 0.5) * steep * steep)) / (1 + Math.abs(off) / run); if (score <= best) continue;
            const way = readable(dir) ? 1 : -1, r = set(chars, em.map((w) => (w * size) / S), (long - sum * size) / Math.max(1, n - 1) / S, here - (way * long) / 2 / S, way, (v) => pointOn(q, v), size, S); if (home && !athome(r)) continue; const hit = covered(r.boxes) + 0.5 * leaves(r.boxes), under = hidden(r); if (hit === Infinity) continue;
            const now = score / (1 + 0.16 * hit + 0.5 * under); if (now > best) { best = now; chosen = { size, letters: r.letters, boxes: r.boxes, middle: px(...(pointOn(q, here).slice(0, 2) as [number, number])), under, room: score }; } if (!under) break;
          }
        }
      }
      return chosen;
    };
    // (as large as it finds room; beneath a lane rather a little smaller, if it is clear of all lanes so: in the smallest ground too)
    const seek = (home = false): ReturnType<typeof find> => {
      let chosen: ReturnType<typeof find> = null; for (let size = aim; size >= least * 0.999 && (!chosen || (chosen.under && o.lane?.over && size > 0.6 * aim)); size = size > least ? Math.max(least, size * 0.84) : 0) { const at = find(size, home); if (at && (!chosen || at.under < chosen.under)) chosen = at; }
      if (chosen?.under && o.lane?.over) for (let size = Math.min(0.92 * chosen.size, least); size >= 8.4 * k && chosen.under; size *= 0.92) { const at = find(size, home); if (at && at.under < chosen.under) chosen = at; }
      return chosen;
    };
    // (out on ground drawn by hand only if there is far less room for it by its systems: what is in its way does not count, for out there nothing is)
    let chosen = seek(); if (chosen && p.home && !athome(chosen)) { const at = seek(true); if (at && at.size * at.room >= 0.5 * chosen.size * chosen.room) chosen = at; }
    if (chosen) {
      const { size } = chosen, need = (0.62 * size + 2 * k) / S; placed = size; middles.push(chosen.middle); bent.push({ of: 'power', id: p.id, text, size, letters: chosen.letters.map(({ c, x, y, turn }) => ({ c, x, y, turn })) }); for (const b of chosen.boxes) room.put(b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2, 1e9); if (own) own.now = put(own.i, o.letters.capital, Infinity);
      // Close in, where one name would mostly be out of sight: again at even distances along the same arcs.
      const every = 1500 * k, between = 950 * k, about = (0.26 * every) / S, depth = (x: number, y: number): number => depthAt(t, o.grounds!.h, x / o.grounds!.unit, y / o.grounds!.unit) * o.grounds!.unit; if (side < 1700 * k) continue;
      const long = (sum * size + loose * size * (n - 1)) * 0.86;
      for (let j = Math.ceil((0.05 * o.radius * S) / between); j * between <= 1.6 * o.radius * S; j++) {
        const arc = (j * between) / S, a0 = (j % 2) * 0.5, m = Math.max(1, Math.round((2 * Math.PI * arc * S) / every));
        for (let i = 0; i < m; i++) {
          // (the clearest place about there: a little further in or out, on or back)
          const due = ((i + a0) * 2 * Math.PI) / m; if (depth(arc * Math.cos(due), arc * Math.sin(due)) + about < need) continue;
          let least = Infinity, best: { r: ReturnType<typeof set>; c: [number, number] } | null = null;
          for (const [out, on, off] of ABOUT) {
            if (off >= least) break; const at = arc + (out * between) / S, mid = due * at + (on * every) / S, q: Track = { arc: at, x: 0, y: 0, a: 0, step: 0, deep: NONE, best: 0 }, c = px(...(pointOn(q, mid).slice(0, 2) as [number, number])); if (middles.some((b) => Math.hypot(b[0] - c[0], b[1] - c[1]) < 900 * k)) continue;
            let ok = true; for (let e = -0.55; e <= 0.55 && ok; e += 0.11) { const [x, y] = pointOn(q, mid + (e * long) / S); ok = depth(x, y) > need * 1.3; } if (!ok) continue;
            const way = readable(pointOn(q, mid)[2] - o.turn) ? 1 : -1, r = set(chars, em.map((w) => (w * size) / S), (long - sum * size) / Math.max(1, n - 1) / S, mid - (way * long) / 2 / S, way, (v) => pointOn(q, v), size, S); let hit = off; for (const b of r.boxes) if ((hit += room.cost(b[0], b[1], b[2], b[3])) >= least) break;
            if (hit < Math.min(least, 1e8)) { least = hit; best = { r, c }; }
          }
          if (!best) continue; middles.push(best.c); bent.push({ of: 'power', id: p.id, text, size, letters: best.r.letters }); for (const b of best.r.boxes) room.put(b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2, 1e9);
        }
      }
    }
    if (!placed && own) own.now = put(own.i, o.letters.capital, Infinity); if (!placed && !o.few) outside.push({ id: p.id, text, size: Math.max(least, 0.62 * l.size * k) });
  }

  // ---- the powers whose name has no room inside: beside their ground, as near as may be
  for (const p of outside) {
    const t = o.grounds!.grounds.find((q) => q.id === p.id)!, l = o.letters.power, em = wide(l, p.text), gap = 0.12 * p.size, w = em.reduce((a, b) => a + b, 0) * p.size + gap * (em.length - 1); if (!t.rings.length || Math.sqrt(t.area) * o.grounds!.unit * S < 9) continue;
    const h = 0.5 * p.size, off = 7 * k + h, ways = t.rings.map((r) => { const q: number[][] = []; for (let i = 0; i + 1 < r.length; i += 2) q.push(px(r[i] * o.grounds!.unit, r[i + 1] * o.grounds!.unit)); return q; });
    /** The best place beside all of some pieces of it. */
    const by = (some: readonly number[][][]): number[] | null => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of some) for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let best = 3, at: number[] | null = null;
      for (const [x, y, c] of [[cx, y1 + off, 0], [cx, y0 - off, 0.05], [x1 + 8 * k + w / 2, cy, 0.15], [x0 - 8 * k - w / 2, cy, 0.2], [cx + w / 3, y1 + off, 0.2], [cx - w / 3, y1 + off, 0.2], [cx, y1 + off + 2.4 * h, 0.35], [cx, y0 - off - 2.4 * h, 0.35]]) { const v = c + room.cost(x - w / 2 - 2, y - h, x + w / 2 + 2, y + h); if (v < best) { best = v; at = [x, y]; } } return at;
    };
    let at = by(ways);
    // (D3060: pieces far from one another lie round places that are near none of them: then it is beside the largest that has room for it)
    if (ways.length > 1 && (!at || !nearWay(ways, at, w / 2, h, off + 2.5 * p.size))) { const size = ways.map(areaOf), first = Math.sign(size.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)), piece = ways.map((q, i) => ({ q, size: size[i] * first })).filter((q) => q.size > 0).sort((a, b) => b.size - a.size).map(({ q }) => by([q])).find((q) => q); if (piece) at = piece; }
    if (!at) continue; let s = at[0] - w / 2; const letters: Bent['letters'] = [];
    [...p.text].forEach((c, i) => { const q = back(s + (em[i] * p.size) / 2, at![1]); s += em[i] * p.size + gap; if (c !== ' ') letters.push({ c, x: q[0], y: q[1], turn: 0 }); });
    bent.push({ of: 'power', id: p.id, text: p.text, size: p.size, letters }); room.put(at[0] - w / 2 - 3, at[1] - h - 1, at[0] + w / 2 + 3, at[1] + h + 1, 1e9);
  }

  if (!o.armsFirst) nameArms();

  // ---- the rings' distances, on the line up from the middle; close in on others too, so that one of them is in sight; none with a lane through it, nor on a border if it can stand beside it
  if (o.ring) {
    const l = o.letters.ring, size = l.size * k, f = fontOf(l, size), h = 0.5 * size, apart = [360, 90, 30, 15, 10, 5, 2, 1].find((d, i, all) => i === all.length - 1 || (d * Math.PI * 0.5 * o.radius * S) / 180 < 2600 * k)!;
    for (let d = 90; d < 450; d += apart) for (let i = 1; i <= o.ring.count; i++) {
      const r = i * o.ring.step, a = (d * Math.PI) / 180, x = r * Math.cos(a), y = r * Math.sin(a), [sx, sy] = px(x, y), text = `${r.toLocaleString('en-GB')} light-years`, w = o.measure(text, f); if (apart < 360 && ((apart * Math.PI) / 180) * r * S < 700 * k && (d - 90) % 90) continue;
      const free = [[4 * k, -h - 3 * k], [-4 * k - w, -h - 3 * k], [4 * k, h + 3 * k]].filter(([dx, dy]) => room.cost(sx + dx - 2, sy + dy - h, sx + dx + w + 2, sy + dy + h) <= 0.3 && !ways.cost(sx + dx, sy + dy - h, sx + dx + w, sy + dy + h)), at = free.find(([dx, dy]) => !bordered(sx + dx, sy + dy - h, sx + dx + w, sy + dy + h)) ?? free[0];
      if (at) { const [dx, dy] = at; rings.push({ text, x, y, dx, dy, w }); room.put(sx + dx - 3, sy + dy - h - 1, sx + dx + w + 3, sy + dy + h + 1, 1e9); }
    }
  }

  // ---- the places and the systems: each far enough from those named before it, the farther the less it counts
  const named = new Map<string, number[][]>(), cell = 160 * k, near = (x: number, y: number, d: number): boolean => { const ci = Math.floor(x / cell), cj = Math.floor(y / cell), n = Math.ceil(d / cell); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) for (const q of named.get(`${ci + i},${cj + j}`) ?? []) if (Math.hypot(q[0] - x, q[1] - y) < d) return true; return false; };
  const keep = (x: number, y: number): void => { const key = `${Math.floor(x / cell)},${Math.floor(y / cell)}`, c = named.get(key); if (c) c.push([x, y]); else named.set(key, [[x, y]]); };
  // How far apart the systems stand on the map (pixels): crowded, only those on lanes are named; with room, all.
  const systems = Math.max(1, o.signs.reduce((c, s) => c + (s.kind === 'system' ? 1 : 0), 0)), apart = (S * o.radius * Math.sqrt(Math.PI / systems)) / k;
  if (!heads) o.signs.forEach((s, i) => {
    const [x, y] = spots[i], e = 0.7 * s.r * k; if (s.kind === 'capital') { keep(x, y); return; } if (!s.name || room.cost(x - e, y - e, x + e, y + e) >= 1e8) return;          // (one that lies under a name itself has none)
    const d = wants * (s.kind === 'place' ? 34 : s.stop ? (s.end ? 0.6 : 1) * (o.lane?.stops ?? 52) : apart < 62 * Math.min(1, Math.sqrt(wants)) ? Infinity : Math.min(160, Math.max(20, 150 - 1.9 * (apart - 62)))); if (d === Infinity || near(x, y, d * k)) return;
    if (put(i, s.kind === 'place' ? o.letters.place : (s.end && o.letters.end) || (s.stop && o.letters.stop) || o.letters.system, s.first ? 1e8 : s.kind === 'place' ? 1.3 : s.stop ? 1.1 : apart < 95 ? 0.75 : 1)) keep(x, y);
  });
  // ---- the stars between two words of a name
  const out = new Set<number>(), where = new Map(o.signs.map((s, i) => [s.id, i])), told = new Set(beside.map((b) => b.id));
  for (const b of beside) for (const [from, to, h] of b.gaps ?? []) { const [x, y] = spots[where.get(b.id)!]; o.signs.forEach((s, i) => { const u = spots[i][0] - x - b.dx, v = spots[i][1] - y - b.dy; if (u > from - 1 && u < to + 1 && Math.abs(v) < h && s.kind === 'system' && !s.stop && !told.has(s.id)) out.add(s.id); }); }
  return { scale: S, turn: o.turn, bent, beside, rings, out };
}
const NONE = new Float32Array(0);
/** Where a name repeated close in may stand about its place: shares of the way from one to the next, outward and along; what being that far off costs. The nearest first. */
const ABOUT: ReadonlyArray<readonly [number, number, number]> = [0, -0.07, 0.07, -0.14, 0.14, -0.21, 0.21].flatMap((out) => [0, -0.07, 0.07, -0.14, 0.14].map((on) => [out, on, 0.8 * Math.hypot(out, on)] as const)).sort((a, b) => a[2] - b[2]);
