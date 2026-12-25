// What is in the picture on a flight, over many of them (step 6b): between the worlds of random systems and of the kit's own,
//   node --disable-warning=ExperimentalWarning flights.ts [<root of the sources>] [<how many systems>] [<width over height>]
// (SIZES=enlarged: with the worlds enlarged; TRACE="r7 1007 1001": that one flight step by step; LIST=1: every flight of the kit's own system.)
// For each kind of flight: how long it takes (s), for how long there is nothing to look at (`bare`: no ball over 4 dots across
// its half, no star, not what it comes to; on the way out no world at all), nothing but points (`points`: no ball so large, no star), how fast it turns at most
// (degrees a second), how fast a star or a ball that is neither end crosses the picture (`swift`: widths of it a second; in how many flights one
// is there for under 0.3 s: a flash), what planning it costs (ms, at the click). The middle of all, one in ten, the worst.
import { resolve } from 'node:path';
const [ROOT = resolve(import.meta.dirname, '../../../../../..'), MANY = '14', RATIO = '1.7'] = process.argv.slice(2), at = (f: string) => import(resolve(ROOT, f));
const V = await at('src/globe3d/system-view.ts') as typeof import('../../../../../../src/globe3d/system-view.ts'), A = await at('src/globe3d/astro.ts') as typeof import('../../../../../../src/globe3d/astro.ts');
const { inventedWorld } = await at('src/globe3d/worlds.ts') as typeof import('../../../../../../src/globe3d/worlds.ts'), { systemRound } = await at('src/ui/globe-bodies.ts') as typeof import('../../../../../../src/ui/globe-bodies.ts');
const { STAR_CLASSES } = await at('src/space/own-system.ts') as typeof import('../../../../../../src/space/own-system.ts');
type Body = import('../../../../../../src/space/own-system.ts').OwnBody; type Sys = import('../../../../../../src/space/own-system.ts').OwnSystem;
const { sub, dot, len } = A, RAD = Math.PI / 180, T = Date.parse('2026-12-24T12:00:00Z'), ASPECT = Number(RATIO), W = 1916, H = W / ASPECT;
const lots = (seed: number) => { let a = (seed * 7919 + 13) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function randomSystem(rnd: () => number): Sys {
  const bodies: Body[] = []; let id = 1001;
  const n = rnd() < 0.7 ? 1 : rnd() < 0.6 ? 2 : 3, orbit = (au: number, e = 0.3 * rnd() * rnd(), tilt = 12 * rnd() * rnd()) => ({ au, e, tilt, node: 360 * rnd(), peri: 360 * rnd(), start: 360 * rnd() });
  for (let i = 0; i < n; i++) { const c = STAR_CLASSES[Math.floor(rnd() * 6)]; bodies.push({ id: id++, kind: 'star', name: `Star ${i}`, around: 0, orbit: orbit(n === 1 ? 0 : i < 2 ? 0.08 + 0.3 * rnd() : 40 + 100 * rnd()), radiusKm: c.radiusKm, color: c.color, star: c.id } as Body); }
  const planets = 2 + Math.floor(rnd() * 6); let au = 0.25 + 0.6 * rnd();
  for (let i = 0; i < planets; i++) {
    const giant = rnd() < 0.4, R = giant ? 24000 + 50000 * rnd() : 2000 + 6000 * rnd(), me = id++;
    bodies.push({ id: me, kind: 'planet', name: `Planet ${i}`, around: 0, orbit: orbit(au), radiusKm: R, color: '#88aacc' } as Body); au *= 1.35 + rnd();
    const moons = Math.floor(rnd() * (giant ? 5 : 2.4)); let km = R * (2.2 + 3 * rnd());
    for (let j = 0; j < moons; j++) { bodies.push({ id: id++, kind: 'moon', name: `Moon ${j}`, around: me, orbit: orbit(km / A.AU_KM, 0.05 * rnd()), radiusKm: Math.min(0.4 * R, 200 + 2500 * rnd()), color: '#cccccc' } as Body); km *= 1.5 + 1.5 * rnd(); }
  }
  return { bodies, next: id } as Sys;
}
/** The kit's own (app/made.ts). */
const asta: Sys = (() => {
  const o = (au: number, start: number, tilt = 0, e = 0) => ({ au, e, tilt, node: 0, peri: 0, start }), b = (id: number, kind: string, name: string, around: number, orbit: object, radiusKm: number) => ({ id, kind, name, around, orbit, radiusKm, color: '#888888', ...(kind === 'star' ? { star: 'G' } : {}) }) as unknown as Body;
  return { next: 1009, bodies: [b(1001, 'star', 'Asta', 0, o(0, 0), 695700), b(1002, 'planet', 'Tirra', 0, o(1, 100), 6371), b(1003, 'moon', 'Pim', 1002, o(260000 / A.AU_KM, 60, 4), 1100), b(1004, 'planet', 'Kesh', 0, o(1.55, 168, 1.5, 0.05), 5200), b(1005, 'planet', 'Oro', 0, o(3.4, 290, 1, 0.03), 64000), b(1006, 'moon', 'Nive', 1005, o(900000 / A.AU_KM, 210, 3), 2600), b(1007, 'planet', 'Cinder', 0, o(0.02, 20), 5800), b(1008, 'planet', 'Vael', 0, o(1.15, 250, 2), 6900)] } as Sys;
})();
/** A system with its worlds enlarged, as the globe draws it (globe-system.ts): on a map of a project made for it. */
const enlarged = process.env.SIZES === 'enlarged' ? await (async () => {
  const { spaceOf } = await at('src/ui/globe-system.ts') as typeof import('../../../../../../src/ui/globe-system.ts'), { World } = await at('src/world-model/world.ts') as typeof import('../../../../../../src/world-model/world.ts');
  const { createSpaceMap } = await at('src/domain/commands.ts') as typeof import('../../../../../../src/domain/commands.ts'), { worldSettings } = await at('src/world-model/world-settings.ts') as typeof import('../../../../../../src/world-model/world-settings.ts');
  const w = new World(), on = createSpaceMap(w, 'System', 'solar', undefined, undefined, true).result, row = w.get('map_space', on)!;
  return (sys: Sys) => spaceOf(w, { ...row, settings: JSON.stringify({ ...worldSettings(row), space: { catalogue: 'solar', own: sys } }) } as typeof row, 'enlarged')!.space;
})() : null;
const courseFor = (sys: Sys) => {
  const any = systemRound(sys, sys.bodies.find((b) => b.kind !== 'star')!.id)!, seats = new Map<number, ReturnType<typeof seatOf>>();
  const seatOf = (id: number) => { const b = sys.bodies.find((x) => x.id === id)!; return { world: inventedWorld({ name: b.name, R: b.radiusKm, tiltDeg: (b.id * 37) % 60, dayHours: 10 + (b.id * 7) % 40, yearDays: 100 + (b.id * 53) % 900, au: 1, locked: b.id % 5 === 0, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 } as never), sys: systemRound(sys, id)! }; };
  return V.courseOf(enlarged ? enlarged(sys) : { stars: any.stars, bodies: any.bodies, places: any.places }, (id: number) => { if (sys.bodies.find((b) => b.id === id)?.kind === 'star') return null; if (!seats.has(id)) seats.set(id, seatOf(id)); return seats.get(id)!; });
};
interface Told { kind: string; what: string; s: number; bare: number; points: number; turn: number; swift: number; flash: number; ms: number; clear: number; way: { about: string; bow: number; side: number } }
const all: Told[] = [], rnd = lots(77), systems: Array<[string, Sys]> = [['asta', asta], ...Array.from({ length: Number(MANY) }, (_, i) => [`r${i}`, randomSystem(rnd)] as [string, Sys])];
for (const [name, sys] of systems) {
  const c = courseFor(sys), kind = (id: number) => sys.bodies.find((b) => b.id === id)?.kind ?? 'outside', ids = c.discs(T).map((d) => d.id), pairs: Array<[number, number]> = [];
  if (name === 'asta') for (const a of ids) for (const b of [...ids, 0]) { if (a !== b) pairs.push([a, b]); if (!b) pairs.push([0, a]); }
  else for (let i = 0; i < 14; i++) { const a = rnd() < 0.12 ? 0 : ids[Math.floor(rnd() * ids.length)], b = rnd() < 0.12 ? 0 : ids[Math.floor(rnd() * ids.length)]; if (a !== b) pairs.push([a, b]); }
  const lines = c.space.bodies.map((b) => Array.from({ length: 60 }, (_, i) => c.space.places(T + i * 864e5 * 9).get(b.id)!)), far = V.outsideCam(lines, ASPECT);
  for (const [a, b] of pairs) {
    const d = c.discs(T), sa = a ? d.find((x) => x.id === a)! : null, first = sa ? V.goalAt(c, a, A.add(sa.at, [sa.R * 50, sa.R * 30, 0]), T, ASPECT)! : null;
    const cam = first ? { eye: A.add(sa!.at, first.off), fwd: A.normalize(A.scale(first.off, -1)), up: first.up, fov: first.fov } : far, t0 = performance.now();
    const goal = b ? V.goalAt(c, b, V.comesFrom?.(c, a, b, cam.eye, T) ?? cam.eye, T, ASPECT)! : V.outsideGoal(far), f = V.planFlight(c, cam, a, goal, T), ms = performance.now() - t0, N = 240;
    let bare = 0, points = 0, mb = 0, mp = 0, turn = 0, was = cam, swift = 0, flash = Infinity;
    const by = new Map<number, { p: [number, number]; from: number }>();
    if (process.env.TRACE === `${name} ${a} ${b}`) {
      const ang = (x: readonly number[], y: readonly number[]) => Math.atan2(len(A.cross(x as never, y as never)), dot(x as never, y as never)) / RAD, M = 50; let on = cam;
      console.log(`${name} ${a} to ${b}: ${f.seconds.toFixed(1)} s, length ${f.length.toFixed(1)}, clear ${f.clear.toFixed(2)}, ${f.way.about} ${(f.way.bow / RAD).toFixed(0)}/${(f.way.side / RAD).toFixed(0)}${f.way.tight ? ' tight' : ''}, over ${(f as never as { over?: number[] }).over?.map((x) => x.toFixed(2)).join(' to ')}`);
      for (let i = 0; i <= M; i++) {
        const time = T + (f.seconds * 1000 * i) / M, k = V.flightAt(f, c, i / M, time), one = (id: number) => { const x = c.discs(time).find((q) => q.id === id); if (!x) return ' '.repeat(38); const p = V.onPicture(k, W, H, x.at); return `${V.dotsOf(k.eye, x, k.fov, W).toFixed(1).padStart(8)} dots ${ang(sub(x.at, k.eye), k.fwd).toFixed(0).padStart(4)} off ${(p ? `${p[0].toFixed(0)},${p[1].toFixed(0)}` : '-').padEnd(13)}`; };
        const xa = c.discs(time).find((q) => q.id === a), xb = c.discs(time).find((q) => q.id === b);
        console.log(`${((i / M) * f.seconds).toFixed(2).padStart(6)} | ${one(a)}| ${one(b)}| apart ${xa && xb ? ang(sub(xa.at, k.eye), sub(xb.at, k.eye)).toFixed(0).padStart(4) : '   -'} | turns ${((ang(on.fwd, k.fwd) * M) / f.seconds).toFixed(0).padStart(4)}, head ${((ang(on.up, k.up) * M) / f.seconds).toFixed(0).padStart(4)} | lens ${k.fov.toFixed(0)}`); on = k;
      }
    }
    for (let i = 0; i <= N; i++) {
      const time = T + (f.seconds * 1000 * i) / N, k = V.flightAt(f, c, i / N, time), ds = c.discs(time); let ball = false, star = false, there = false;
      for (const x of ds) {
        const p = V.onPicture(k, W, H, x.at), r = V.dotsOf(k.eye, x, k.fov, W), q = V.discOn(k, W, H, x), seen = q ? q.x + q.out > 0 && q.x - q.out < W && q.y + q.out > 0 && q.y - q.out < H : false, inside = !!p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H && !V.hidden(k.eye, x.at, ds, x);
        if (seen && r >= 4 && !x.star) ball = true; if (x.star && (inside || (seen && r > 4))) star = true; if ((x.id === b || !b) && (inside || (seen && r > 4))) there = true;
      }
      for (const x of ds) {
        if (x.id === a || x.id === b) continue;
        const p = V.onPicture(k, W, H, x.at), in1 = !!p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H && (!!x.star || V.dotsOf(k.eye, x, k.fov, W) > 6) && !V.hidden(k.eye, x.at, ds, x), w = by.get(x.id);
        if (in1 && w) { swift = Math.max(swift, (Math.hypot(p![0] - w.p[0], p![1] - w.p[1]) / W) * (N / f.seconds)); w.p = [p![0], p![1]]; } else if (in1) by.set(x.id, { p: [p![0], p![1]], from: i }); else if (w) { by.delete(x.id); if (w.from) flash = Math.min(flash, ((i - w.from) * f.seconds) / N); }
      }
      const dt = f.seconds / N; bare = ball || star || there ? 0 : bare + dt; points = ball || star ? 0 : points + dt; mb = Math.max(mb, bare); mp = Math.max(mp, points);
      if (i) turn = Math.max(turn, (Math.acos(Math.min(1, dot(was.fwd, k.fwd))) / RAD) / dt); was = k;
    }
    const near = a && b && (sys.bodies.find((x) => x.id === a)!.around === b || sys.bodies.find((x) => x.id === b)!.around === a);
    all.push({ kind: !b ? 'out' : !a ? 'in from outside' : near ? 'moon and planet' : kind(a) === 'star' || kind(b) === 'star' ? 'star' : 'world to world', what: `${name} ${a} to ${b}`, s: f.seconds, bare: mb, points: mp, turn, swift, flash, ms, clear: f.clear, way: f.way });
  }
}
const say = (l: number[]) => { const s = l.slice().sort((x, y) => x - y), q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return `${q(0.5).toFixed(1).padStart(6)} ${q(0.9).toFixed(1).padStart(6)} ${s[s.length - 1].toFixed(1).padStart(6)}`; };
console.log(`${'(middle, one in ten, worst)'.padEnd(34)}${['seconds', 'bare, s', 'points, s', 'turning', 'swift', 'ms'].map((x) => x.padStart(20)).join(' ')}`);
for (const k of ['world to world', 'moon and planet', 'star', 'out', 'in from outside']) { const l = all.filter((x) => x.kind === k); if (l.length) console.log(`${k.padEnd(20)}${String(l.length).padStart(4)}${' '.repeat(10)}${[l.map((x) => x.s), l.map((x) => x.bare), l.map((x) => x.points), l.map((x) => x.turn), l.map((x) => x.swift), l.map((x) => x.ms)].map(say).join(' ')}  ${l.filter((x) => x.flash < 0.3).length} with a flash`); }
console.log('fastest turns:', all.slice().sort((a, b) => b.turn - a.turn).slice(0, 8).map((x) => `${x.what} ${x.turn.toFixed(0)} (${x.kind}, ${x.way.about} ${(x.way.bow / RAD).toFixed(0)}, ${x.s.toFixed(1)} s)`).join(', '));
console.log('flashes:', all.filter((x) => x.flash < 0.3).sort((a, b) => b.swift - a.swift).slice(0, 8).map((x) => `${x.what} ${x.flash.toFixed(2)} s at ${x.swift.toFixed(1)} (${x.s.toFixed(1)} s)`).join(', '));
console.log('least clear', all.reduce((a, b) => (b.clear < a.clear ? b : a)).clear.toFixed(3), '· barest:', all.slice().sort((a, b) => b.bare - a.bare).slice(0, 6).map((x) => `${x.what} ${x.bare.toFixed(1)}/${x.points.toFixed(1)}`).join(', '));
if (process.env.LIST) for (const x of all.filter((y) => y.what.startsWith('asta'))) console.log(x.what, `${x.s.toFixed(1)} s, bare ${x.bare.toFixed(2)}, points ${x.points.toFixed(2)}, turning ${x.turn.toFixed(0)}, swift ${x.swift.toFixed(1)}${x.flash < 9 ? ` for ${x.flash.toFixed(2)} s` : ''}, clear ${x.clear.toFixed(2)}, ${x.way.about} ${(x.way.bow / RAD).toFixed(0)}/${(x.way.side / RAD).toFixed(0)}`);
