// The lanes of a galaxy's 2D map as a network (D3066), for a design they are the subject of: the lines they make with their
// numbers, how long each leg and each line is and which way a leg runs, and how far the powers' first systems are from one
// another along the lanes. All of it from the systems' own places, in light-years.
import type { Star } from './catalogue.ts';
import type { LaneCurve, LaneLine, MapLane } from './galaxy-map-draw.ts';

/** A system on a line: how far along it (light-years). */
export interface NetStop { id: number; name: string; x: number; y: number; far: number }
/** From one stop of a line to the next: how far, by which lane, and its curve on the map (`back`: that runs the other way). */
export interface NetLeg { long: number; lane: number; curve: LaneCurve; back: boolean }
/** A line: its number in the key (the one with the most stops is 1), which of its design's colours it has, whether it ends where it begins, how long it is. */
export interface NetLine { no: number; tint: number; round: boolean; long: number; stops: NetStop[]; legs: NetLeg[] }
/** The lines, and how far the powers' first systems that lie on them are from one another the shortest way along the lanes (null: no way leads there). */
export interface Network { lines: NetLine[]; seats: Array<{ id: number; name: string }>; between: Array<Array<number | null>> }

type At = ReadonlyMap<number, Star>;
const apart = (a: Star, b: Star): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The shortest ways along the lanes from one system to all others. */
function waysFrom(id: number, next: ReadonlyMap<number, ReadonlyArray<readonly [number, number]>>): Map<number, number> {
  const far = new Map<number, number>([[id, 0]]), done = new Set<number>(), heap: Array<[number, number]> = [[0, id]];
  const up = (i: number): void => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, down = (i: number): void => { for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
  while (heap.length) {
    const [d, at] = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; down(0); } if (done.has(at)) continue; done.add(at);
    for (const [to, long] of next.get(at) ?? []) { const v = d + long; if (v < (far.get(to) ?? Infinity)) { far.set(to, v); heap.push([v, to]); up(heap.length - 1); } }
  }
  return far;
}

/** The network a map's lanes make: of its lines (`laneLines`), their curves, and the powers' first systems, the greatest power's first. */
export function networkOf(lines: readonly LaneLine[], lanes: readonly MapLane[], curves: ReadonlyArray<LaneCurve | null>, stars: At, seats: readonly number[]): Network {
  const all = lines.map((l): Omit<NetLine, 'no'> => {
    let far = 0; const legs: NetLeg[] = [], stops: NetStop[] = []; l.stops.forEach((id, i) => { const s = stars.get(id)!; if (i) { const lane = l.lanes[i - 1], long = apart(stars.get(l.stops[i - 1])!, s); far += long; legs.push({ long, lane, curve: curves[lane]!, back: lanes[lane].a !== l.stops[i - 1] }); } stops.push({ id, name: s.name, x: s.x, y: s.y, far }); });
    return { tint: l.tint, round: l.stops.length > 2 && l.stops[0] === l.stops[l.stops.length - 1], long: far, stops, legs };
  }).sort((a, b) => b.stops.length - a.stops.length || b.long - a.long).map((l, i) => ({ no: i + 1, ...l }));
  const next = new Map<number, Array<[number, number]>>(), add = (a: number, b: number, long: number): void => { const q = next.get(a); if (q) q.push([b, long]); else next.set(a, [[b, long]]); };
  for (const l of lanes) { const a = stars.get(l.a), b = stars.get(l.b); if (!a || !b || a === b) continue; const long = apart(a, b); add(l.a, l.b, long); add(l.b, l.a, long); }
  const on = seats.filter((id) => next.has(id)).slice(0, 12); return { lines: all, seats: on.map((id) => ({ id, name: stars.get(id)!.name })), between: on.map((id) => { const far = waysFrom(id, next); return on.map((to) => far.get(to) ?? null); }) };
}

/** Where a leg's curve is at a share of it, from its line's stop before to the next, and which way it runs there (light-years; not a unit long). */
export function onLeg(l: NetLeg, share: number): [number, number, number, number] {
  const c = l.curve, t = l.back ? 1 - share : share, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t, s = l.back ? -1 : 1;
  const run = (i: 0 | 1): number => s * 3 * (u * u * (c[2 + i] - c[i]) + 2 * u * t * (c[4 + i] - c[2 + i]) + t * t * (c[6 + i] - c[4 + i])); return [a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7], run(0), run(1)];
}
