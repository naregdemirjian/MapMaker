// The outline of some parcels of the ground taken together, and the borders that were there at one moment and not at another
// (D677): as lines of longitudes and latitudes, for whatever shows them over a map.
import type { Arrangement } from '../geo-kernel/arrangement.ts';

export type Line = Array<[number, number]>;

/** The rings round some parcels, as if they were one. */
export function outlineOf(arr: Arrangement, faces: Iterable<number>): Line[] {
  const inside = new Set(faces), next = new Map<number, number[]>(), cycles = arr.topology().cycles;
  for (const f of inside) for (const c of arr.faceCycleIds(f)) for (const h of cycles.get(c) ?? []) {
    const s = arr.segments.get(h >> 1)!, other = (h & 1) === 0 ? s.right_face : s.left_face;
    if (inside.has(other)) continue;
    const from = arr.halfEdgeFrom(h), l = next.get(from);
    if (l) l.push(h); else next.set(from, [h]);
  }
  return chains(arr, next);
}

/** The borders between different holders at one moment that are none, or between others, at another. */
export function bordersGone(arr: Arrangement, before: (face: number) => string | null, now: (face: number) => string | null): Line[] {
  // (Each pair's border the same way round, so that its pieces join.)
  const pairs = new Map<string, Map<number, number[]>>();
  for (const s of arr.segments.values()) {
    const a = before(s.left_face) ?? '', b = before(s.right_face) ?? '';
    if (a === b || now(s.left_face) !== now(s.right_face)) continue;
    const h = s.id * 2 + (a < b ? 0 : 1), pair = a < b ? `${a}|${b}` : `${b}|${a}`, from = arr.halfEdgeFrom(h);
    let next = pairs.get(pair);
    if (!next) pairs.set(pair, (next = new Map()));
    const l = next.get(from);
    if (l) l.push(h); else next.set(from, [h]);
  }
  return [...pairs.values()].flatMap((next) => chains(arr, next));
}

/** Half-edges put end to end: lines from where they begin, then what is left of them, rings. */
function chains(arr: Arrangement, next: Map<number, number[]>): Line[] {
  const out: Line[] = [], at = (v: number): [number, number] => { const p = arr.vertices.get(v)!; return [p.lon / 1e7, p.lat / 1e7]; };
  const led = new Set<number>();
  for (const l of next.values()) for (const h of l) led.add(arr.halfEdgeFrom(h ^ 1));
  for (const [v, starts] of [...[...next].filter(([v]) => !led.has(v)), ...next]) while (starts.length) {
    const line: Line = [at(v)];
    for (let l: number[] | undefined = starts, to = v; l?.length; l = next.get(to)) { to = arr.halfEdgeFrom(l.pop()! ^ 1); line.push(at(to)); }
    out.push(line);
  }
  return out;
}
