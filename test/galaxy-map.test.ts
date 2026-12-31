// A galaxy's 2D map (D3041 to D3044, docs/research/galaxy-map-2d/PLAN.md): the powers' borders, the names, the lanes, the
// design kept with the map's look, the view offered, and the layers that come with the software.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { viewsOf } from '../src/ui/map-views.ts';
import { DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { draws6, newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { MADE } from '../src/space/galaxy6-shelf.ts';
import { workGalaxies6With } from '../src/space/galaxy6-view-work.ts';
import { DEFAULT_SKY, skyLookOf } from '../src/space/sky-look.ts';
import { spaceScene } from '../src/space/scene.ts';
import { makeSpaceView, spaceCamera } from '../src/space/space-view.ts';
import type { Holding } from '../src/space/space-renderer.ts';
import { depthAt } from '../src/star-look/name-path.ts';
import { groundsKey, mapGrounds, type HeldSystem, type MapGrounds } from '../src/space/galaxy-map-borders.ts';
import { sectorAt, sectorCode, sectorRing } from '../src/space/galaxy-map-command.ts';
import { DESIGNS, designOf } from '../src/space/galaxy-map-designs.ts';
import { armsIn, DISC, flatGalaxy, levelsOf } from '../src/space/galaxy-map-flat.ts';
import { GalaxyMapPainter, laneCurves, laneLines, powersOf, ringStep, upTo, type LaneCurve, type MapLane } from '../src/space/galaxy-map-draw.ts';
import { LAYER_NAMES, measured, ofByte, toByte } from '../src/space/galaxy-map-layers.ts';
import type { MapWindow } from '../src/space/galaxy-map-ground.ts';
import { layNames, type NamesAsked, type Sign } from '../src/space/galaxy-map-names.ts';
import { comesInSight, covers, goesRound, laidIn, MapPlates, roundOf } from '../src/space/galaxy-map-plate.ts';
import { FRAME, scaleLength, type Sheet, sheetOf, squares } from '../src/space/galaxy-map-sheet.ts';
import { SHIPPED } from '../src/space/galaxy-map-source.ts';
import { drawsMaps, groundsNow, windowOf } from '../src/space/galaxy-map-view.ts';
import { GalaxyVolume, leaveCard } from '../src/space/galaxy-volume.ts';

const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, ...newMilkyWay() }, DAY = { day: 0, ms: 0 };
const scene = spaceScene({ catalogue: 'galaxy', galaxy: MILKY_WAY } as never, DAY, () => {}), cat = scene.cat!, R = scene.radius, reach = scene.realmReach!;
/** Five powers: a middle one and four round it, some systems left free. */
const powerAt = (x: number, y: number): string => { const r = Math.hypot(x, y); return r > 0.8 * R ? '' : r < 0.17 * R ? 'middle' : ['east', 'north', 'west', 'south'][Math.floor((((Math.atan2(y, x) / Math.PI) * 2 + 4) % 4))]; };
const systems = cat.stars.filter((s) => s.minor), held: HeldSystem[] = systems.flatMap((s, i) => { const power = i % 9 ? powerAt(s.x, s.y) : ''; return power ? [{ id: String(s.id), x: s.x, y: s.y, power }] : []; });
const free = systems.filter((s) => !held.some((h) => h.id === String(s.id))).map(({ x, y }) => ({ x, y }));
const grounds = mapGrounds(held, reach, free);
const deep = (g: MapGrounds, id: string, x: number, y: number): number => { const t = g.grounds.find((q) => q.id === id)!; return depthAt(t, g.h, x / g.unit, y / g.unit) * g.unit; };
/** The area a ring goes round (light-years, over 0: a ground's own edge; under: a hole's). */
const area = (r: ArrayLike<number>, by: number): number => { let s = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const j = (i + 1) % n; s += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; } return (s / 2) * by * by; };
const inside = (r: ArrayLike<number>, x: number, y: number): boolean => { let is = false; for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) if (r[2 * i + 1] > y !== r[2 * j + 1] > y && x < ((r[2 * j] - r[2 * i]) * (y - r[2 * i + 1])) / (r[2 * j + 1] - r[2 * i + 1]) + r[2 * i]) is = !is; return is; };

test('the borders: every held system inside its own power\'s ground, a gap between neighbours, smooth, no specks', () => {
  assert.deepEqual(grounds.grounds.map((g) => g.id).sort(), ['east', 'middle', 'north', 'south', 'west']);
  for (const s of held) { assert.ok(deep(grounds, s.power, s.x, s.y) > 0, `${s.id} lies in ${s.power}`); for (const g of grounds.grounds) if (g.id !== s.power) assert.ok(deep(grounds, g.id, s.x, s.y) < 0, `${s.id} does not lie in ${g.id}`); }
  let least = Infinity, neighbours = 0;
  for (const g of grounds.grounds) {
    const own = held.filter((s) => s.power === g.id);
    for (const r of g.rings) {
      const n = r.length / 2, a = area(r, grounds.unit); assert.ok(n > 8);
      // (an island has a system in it, a hole is no speck or has a free system in it: SHAPE's `tidy`, 1,200 square units)
      const in_ = (q: { x: number; y: number }): boolean => inside(r, q.x / grounds.unit, q.y / grounds.unit);
      if (a > 0) assert.ok(own.some(in_), 'an island of a power\'s has a system of its own in it'); else assert.ok(-a > 1000 * grounds.unit ** 2 || free.some(in_) || held.some((s) => s.power !== g.id && in_(s)), 'a hole is no speck');
      let bends = 0; for (let i = 0; i < n; i++) {
        const p = [(i + n - 1) % n, i, (i + 1) % n].map((k) => [r[2 * k], r[2 * k + 1]]), ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], vx = p[2][0] - p[1][0], vy = p[2][1] - p[1][1], bend = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)); if (bend > 0.9) bends++;
        const x = r[2 * i] * grounds.unit, y = r[2 * i + 1] * grounds.unit; for (const o of grounds.grounds) if (o !== g) { const d = -deep(grounds, o.id, x, y); if (d < 3 * reach) { least = Math.min(least, d); neighbours++; } }
      }
      assert.ok(bends / n < 0.02, `${g.id}: a line that hardly ever turns sharply (${bends} of ${n})`);
    }
  }
  assert.ok(neighbours > 300 && least > 0.2 * 0.6 * grounds.unit, `neighbours keep apart (${(least / grounds.unit).toFixed(2)} units at the closest)`);
});

test('the borders follow who holds what, and nothing else: another system given is another state; a galaxy of another size is drawn alike', () => {
  const given = held.map((s) => (s.power === 'east' && deep(grounds, 'east', s.x, s.y) < 2 * reach ? { ...s, power: 'north' } : s)), then = mapGrounds(given, reach, free);
  assert.notEqual(groundsKey('g', given, reach), groundsKey('g', held, reach)); assert.equal(groundsKey('g', [...held].reverse(), reach), groundsKey('g', held, reach), 'whatever order they are given in');
  const size = (g: MapGrounds, id: string): number => g.grounds.find((q) => q.id === id)!.area * g.unit ** 2; assert.ok(size(then, 'north') > size(grounds, 'north') && size(then, 'east') < size(grounds, 'east'));
  const by = 0.1, small = mapGrounds(held.map((s) => ({ ...s, x: s.x * by, y: s.y * by })), reach * by, free.map(({ x, y }) => ({ x: x * by, y: y * by })));
  for (const g of grounds.grounds) { const q = small.grounds.find((o) => o.id === g.id)!; assert.equal(q.rings.length, g.rings.length); assert.ok(Math.abs(q.area / g.area - 1) < 1e-6); }
  assert.deepEqual(mapGrounds([], reach).grounds, []);
});

test('a pocket with a system nobody holds stays open; without one it is filled', () => {
  const round: HeldSystem[] = Array.from({ length: 20 }, (_, i) => ({ id: String(i), x: 3.2 * reach * Math.cos((i * Math.PI) / 10), y: 3.2 * reach * Math.sin((i * Math.PI) / 10), power: 'a' }));
  assert.equal(mapGrounds(round, reach).grounds[0].rings.length, 1); assert.equal(mapGrounds(round, reach, [{ x: 0, y: 0 }]).grounds[0].rings.length, 2);
});

test('the grounds are made beside the page: those before are seen meanwhile, the newest state asked for comes next, and each is made once', async () => {
  const asked: Array<{ held: HeldSystem[]; done: (g: MapGrounds) => void }> = []; workGalaxies6With((_task, args) => new Promise((done) => { asked.push({ held: (args as { held: HeldSystem[] }).held, done: done as never }); }));
  const states = [100, 200, 300, 400].map((n) => new Map(systems.slice(0, n).map((s) => [s.id, { owner: 'a', name: 'A', color: '#ff0000' } as Holding]))), made = (n: number): MapGrounds => ({ unit: n, h: 1, grounds: [] }), settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  let told = 0; const end = drawsMaps(() => told++);
  assert.equal(groundsNow(cat, reach, new Map()), null); assert.equal(groundsNow(cat, reach, states[0]), null); assert.equal(asked.length, 1); groundsNow(cat, reach, states[0]); assert.equal(asked.length, 1, 'asked for once');
  asked[0].done(made(1)); await settle(); assert.equal(told, 1); assert.equal(groundsNow(cat, reach, states[0])!.unit, 1);
  assert.equal(groundsNow(cat, reach, states[1])!.unit, 1, 'the ones before, while these are made'); groundsNow(cat, reach, states[2]); groundsNow(cat, reach, states[3]); assert.equal(asked.length, 2, 'one at a time');
  asked[1].done(made(2)); await settle(); assert.equal(asked.length, 3); assert.equal(asked[2].held.length, 400, 'then the newest, not those passed over'); asked[2].done(made(4)); await settle();
  assert.equal(groundsNow(cat, reach, states[3])!.unit, 4); assert.equal(groundsNow(cat, reach, states[0])!.unit, 1); assert.equal(asked.length, 3, 'kept'); end(); workGalaxies6With(null as never);
});

// ---- names

const rank = (s: (typeof cat.stars)[number]): number => (held[0].id === String(s.id) ? 0 : s.minor ? 2 : 1), measure = (t: string, font: string): number => 0.56 * Number(/([\d.]+)px/.exec(font)![1]) * t.length;
const signs: Sign[] = [...cat.stars].sort((a, b) => rank(a) - rank(b)).map((s) => ({ id: s.id, name: s.name, kind: rank(s) === 0 ? 'capital' : rank(s) === 1 ? 'place' : 'system', x: s.x, y: s.y, r: 3 }));
const asked = (scale: number, o: Partial<NamesAsked> = {}): NamesAsked => ({ scale, turn: 0, radius: R, size: 1, signs, powers: grounds.grounds.map((g) => ({ id: g.id, name: `The ${g.id} realm` })), grounds, arms: (scene.armNames ?? []).flatMap((a) => (a.path ? [{ name: a.name, path: a.path }] : [])), lanes: [], ring: { step: ringStep(scale), count: Math.floor((1.2 * R) / ringStep(scale)) }, letters: DESIGNS[0].letters, measure, ...o });

const pixels = (scale: number, turn: number) => (x: number, y: number): [number, number] => [scale * (x * Math.cos(turn) + y * Math.sin(turn)), scale * (x * Math.sin(turn) - y * Math.cos(turn))];
/** Lays the names out and has none lie on another, nor on a capital's sign. */
function laidClear(o: NamesAsked): ReturnType<typeof layNames> {
  const n = layNames(o), at = new Map(o.signs.map((s) => [s.id, s])), px = pixels(o.scale, o.turn), boxes: Array<{ of: string; l: number; t: number; r: number; b: number }> = [];
  for (const s of o.signs) if (s.kind === 'capital') { const [x, y] = px(s.x, s.y), r = 0.8 * s.r; boxes.push({ of: `the sign of ${s.name}`, l: x - r, r: x + r, t: y - r, b: y + r }); }
  for (const b of n.beside) { const s = at.get(b.id)!, [x, y] = px(s.x, s.y), h = 0.42 * o.letters[b.kind].size; boxes.push({ of: `${b.name} ${b.id}`, l: x + b.dx, r: x + b.dx + b.w, t: y + b.dy - h, b: y + b.dy + h }); }
  for (const q of n.rings) { const [x, y] = px(q.x, q.y), h = 0.42 * o.letters.ring.size; boxes.push({ of: q.text, l: x + q.dx, r: x + q.dx + q.w, t: y + q.dy - h, b: y + q.dy + h }); }
  n.bent.forEach((b, i) => { for (const c of b.letters) { const [x, y] = px(c.x, c.y), h = 0.3 * b.size; boxes.push({ of: `${b.text} ${i}`, l: x - h, r: x + h, t: y - h, b: y + h }); } });
  boxes.sort((a, b) => a.l - b.l); for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length && boxes[j].l < boxes[i].r; j++) { const a = boxes[i], b = boxes[j]; assert.ok(a.of === b.of || a.t >= b.b || b.t >= a.b, `at ${(1 / o.scale).toFixed(0)} light-years a pixel “${a.of}” lies on “${b.of}”`); }
  return n;
}

test('names: none lies on another, at any nearness and turn; every power is named, and the nearer, the more systems are', () => {
  let before = 0;
  for (const [scale, turn] of [[1118 * 0.46 / R, 0], [1 / 78, 0.5], [1 / 27, 0], [1 / 7.8, -2]] as const) {
    const n = laidClear(asked(scale, { turn }));
    for (const g of grounds.grounds) assert.ok(n.bent.some((b) => b.of === 'power' && b.id === g.id), `${g.id} is named`); const count = n.beside.filter((b) => b.kind === 'system').length; assert.ok(count >= before, `${count} systems named`); before = count; assert.ok(n.beside.some((b) => b.kind === 'capital'));
  }
  assert.ok(before > 0.9 * systems.length, `close in nearly all are (${before} of ${systems.length})`);
});

test('names: a power\'s goes round its capital and the capital\'s name, wherever in its ground that is', () => {
  // (each of twelve places in every ground, from the one deepest inside it outwards)
  const inner = grounds.grounds.map((g) => held.filter((s) => s.power === g.id).sort((a, b) => deep(grounds, g.id, b.x, b.y) - deep(grounds, g.id, a.x, a.y)));
  for (let k = 0; k < 12; k++) for (const design of DESIGNS) {
    const capitals = new Set(inner.map((l) => Number(l[Math.floor((k * l.length) / 14)].id))), first = (s: Sign): number => (capitals.has(s.id) ? 0 : 1);
    const n = laidClear(asked((1118 * 0.46) / R, { letters: design.letters, powers: grounds.grounds.map((g, i) => ({ id: g.id, name: `The ${g.id} realm`, capital: Number(inner[i][Math.floor((k * inner[i].length) / 14)].id) })), signs: [...signs].sort((a, b) => first(a) - first(b)).map((s) => (capitals.has(s.id) ? { ...s, kind: 'capital', r: design.capital.r } : { ...s, kind: s.kind === 'capital' ? 'system' : s.kind })) }));
    assert.equal(n.beside.filter((b) => b.kind === 'capital').length, 5); for (const g of grounds.grounds) assert.ok(n.bent.some((b) => b.of === 'power' && b.id === g.id), `${g.id} is named`);
  }
});

test('names: the Sun is named on the Milky Way at any nearness, turn and design, whatever crowds round it', () => {
  const sun = signs.find((s) => s.name === 'Sun')!, first = signs.map((s) => (s === sun ? { ...s, first: true } : s));
  for (const d of DESIGNS) for (let i = 0; i <= 12; i++) for (const turn of [0, 1.1]) for (const names of ['The %s realm', 'Reach']) {
    const scale = (1118 * 0.4 / R) * 1.4 ** i, n = laidClear(asked(scale, { signs: first, turn, letters: d.letters, powers: grounds.grounds.map((g) => ({ id: g.id, name: names.replace('%s', g.id) })) }));
    assert.ok(n.beside.some((b) => b.id === sun.id), `${d.name}, ${(1 / scale).toFixed(0)} light-years a pixel, turned ${turn}, ${names}`);
  }
});

test('names: a star between two words of a name is not drawn; one under its letters or beside it is, and one with a name or a lane', () => {
  const scale = 1 / 27, place: Sign = { id: 1, name: 'Westerlund 1', kind: 'place', x: 0, y: 0, r: 3 }, at = (id: number, x: number, y: number, o: Partial<Sign> = {}): Sign => ({ id, name: '', kind: 'system', x: x / scale, y: -y / scale, r: 2, ...o }), lay = (stars: Sign[]) => layNames(asked(scale, { signs: [place, ...stars], powers: [], grounds: null, arms: [], ring: null, taken: [[-200, -60, -5, 60, 1e9], [-200, -60, 200, -7, 1e9], [-200, 7, 200, 60, 1e9]] }));
  // (it has room to the right of its sign alone)
  const b = lay([]).beside[0], one = b.w / 12, gap = b.dx + 10.5 * one; assert.deepEqual(b.gaps!.map(([l, r]) => [l / one, r / one].map(Math.round)), [[10, 11]]);
  const n = lay([at(2, gap, b.dy), at(3, b.dx + 4.5 * one, b.dy), at(4, gap, b.dy + 14), at(5, gap, b.dy + 2, { stop: true })]); assert.equal(n.beside[0].dx, b.dx); assert.deepEqual([...n.out], [2]);
});

test('names: no lane runs through a ring\'s distance; the rings beside it keep theirs', () => {
  const scale = 1 / 7.8, px = pixels(scale, 0), h = 0.5 * DESIGNS[0].letters.ring.size, said = (lanes: number[][]) => layNames(asked(scale, { lanes, signs: [], arms: [], powers: [] })).rings, through = (l: number[], q: ReturnType<typeof said>[number]): boolean => {
    const [x, y] = px(q.x, q.y); for (let i = 0; i + 3 < l.length; i += 2) for (let k = 0; k <= 400; k++) { const [a, b] = px(l[i] + ((l[i + 2] - l[i]) * k) / 400, l[i + 1] + ((l[i + 3] - l[i + 1]) * k) / 400); if (a > x + q.dx && a < x + q.dx + q.w && b > y + q.dy - h && b < y + q.dy + h) return true; } return false; };
  // (lanes that would run through it at every slant)
  for (let turn = 0; turn < 12; turn++) for (const off of [-300, 0, 250]) { const a = (turn * Math.PI) / 12, lane = [350 + off - 9000 * Math.cos(a), 30060 - 9000 * Math.sin(a), 350 + off + 9000 * Math.cos(a), 30060 + 9000 * Math.sin(a)], all = said([lane]); assert.ok(!all.some((q) => through(lane, q)), `lane ${turn}, ${off}`); assert.ok(all.length > 0.8 * said([]).length); }
});

test('names: where the lanes are the subject, none runs through a power\'s name, but between two of its words', () => {
  const scale = (1118 * 0.46) / R, px = pixels(scale, 0), route = designOf('route'), size = route.letters.power.size, inner = grounds.grounds.map((g) => held.filter((s) => s.power === g.id).sort((a, b) => deep(grounds, g.id, b.x, b.y) - deep(grounds, g.id, a.x, a.y))[0]);
  let clear = 0;
  for (let turn = 0; turn < 12; turn++) {
    // (a lane through the deepest place of every ground, the smallest too, where the name is written smaller for it)
    const a = (turn * Math.PI) / 12, lanes = inner.map((s) => [s.x - 9000 * Math.cos(a), s.y - 9000 * Math.sin(a), s.x + 9000 * Math.cos(a), s.y + 9000 * Math.sin(a)]), n = laidClear(asked(scale, { lanes, lane: route.lanes.room, letters: route.letters, signs: [], arms: [], ring: null }));
    for (const g of grounds.grounds) assert.ok(n.bent.some((b) => b.id === g.id), `${g.id} is named`);
    for (const b of n.bent) if (++clear) for (const c of b.letters) for (const l of lanes) for (let k = 0; k <= 200; k++) { const [x, y] = px(l[0] + ((l[2] - l[0]) * k) / 200, l[1] + ((l[3] - l[1]) * k) / 200), [u, v] = px(c.x, c.y); assert.ok(Math.hypot(x - u, y - v) > 0.3 * b.size, `lanes turned by ${turn * 15} degrees: “${c.c}” of “${b.text}” (${b.size.toFixed(0)} of ${size} pixels)`); }
  }
  assert.ok(clear >= 60, `${clear} names looked at`);
});

test('names: a small map has those of the powers that have room and can be read, and no others', () => {
  const at = (height: number): ReturnType<typeof layNames> => laidClear(asked((height * 0.46) / R, { few: true, size: Math.max(0.5, Math.min(1, height / 620)), signs: signs.filter((s) => s.kind === 'capital').map((s) => ({ ...s, name: '' })), arms: [], ring: null })), named = [155, 360, 560].map((h) => at(h).bent);
  for (const l of named) for (const b of l) assert.ok(b.of === 'power' && b.size >= 8.5 && b.letters.every((c) => deep(grounds, b.id, c.x, c.y) > 0), `${b.text}, ${b.size} pixels large`);
  assert.equal(named[0].length, 0); assert.ok(named[2].length >= 3 && named[2].length >= named[1].length, `${named[1].length}, then ${named[2].length} named`);
});

// ---- lanes, capitals, rings

const lane = (a: number, b: number, colour: string | null = null): MapLane => ({ a, b, colour, progress: 1 });
test('lanes: smooth through the systems they go on through, bowed a little alone, and grown as far as they are', () => {
  const at = new Map([[1, { x: 0, y: 0 }], [2, { x: 100, y: 20 }], [3, { x: 190, y: 90 }], [4, { x: 100, y: 120 }]]), [p, q, side] = laneCurves([lane(1, 2), lane(2, 3), lane(2, 4)], (id) => at.get(id)) as LaneCurve[];
  const ends = (c: LaneCurve): number[] => [c[0], c[1], c[6], c[7]]; assert.deepEqual(ends(p), [0, 0, 100, 20]); assert.deepEqual(ends(q), [100, 20, 190, 90]); assert.deepEqual(ends(side), [100, 20, 100, 120]);
  assert.ok(Math.abs(Math.atan2(p[7] - p[5], p[6] - p[4]) - Math.atan2(q[3] - q[1], q[2] - q[0])) < 1e-9, 'one line through the second system');
  const [alone] = laneCurves([lane(1, 2)], (id) => at.get(id)) as LaneCurve[], bow = Math.abs((alone[2] - alone[0]) * 20 - (alone[3] - alone[1]) * 100); assert.ok(bow > 1, 'a lane alone is no ruled line');
  const half = upTo(q, 0.5); assert.deepEqual([half[0], half[1]], [100, 20]); assert.ok(Math.hypot(half[6] - 145, half[7] - 55) < 25); assert.deepEqual(upTo(q, 1).map((v) => Math.round(v * 1e6)), q.map((v) => Math.round(v * 1e6)));
  assert.deepEqual(laneCurves([lane(1, 99)], (id) => at.get(id)), [null], 'to a system that is not there');
});

test('lanes as lines: those that go on end to end are one, ended at a capital; each lane is in one, and lines that meet have colours of their own', () => {
  const at = new Map([[1, { x: 0, y: 0 }], [2, { x: 100, y: 5 }], [3, { x: 200, y: 0 }], [4, { x: 300, y: 8 }], [5, { x: 200, y: 120 }], [6, { x: 205, y: 240 }], [7, { x: 200, y: -110 }]]), of = (id: number) => at.get(id);
  // (two lines cross at 3: one from left to right, one from below to above)
  const lanes = [lane(3, 2), lane(1, 2), lane(3, 4), lane(5, 3), lane(5, 6), lane(7, 3), lane(1, 99)], lines = laneLines(lanes, of, new Set(), 4);
  assert.deepEqual(lines.map((l) => (l.stops[0] < l.stops[l.stops.length - 1] ? l.stops : [...l.stops].reverse())), [[1, 2, 3, 4], [6, 5, 3, 7]]); assert.deepEqual(lines.flatMap((l) => l.lanes).sort(), [0, 1, 2, 3, 4, 5], 'each lane once, one to nowhere left out');
  for (const l of lines) l.lanes.forEach((n, i) => assert.deepEqual([lanes[n].a, lanes[n].b].sort(), [l.stops[i], l.stops[i + 1]].sort(), 'its lanes in the order of its stops'));
  assert.notEqual(lines[0].tint, lines[1].tint); assert.deepEqual(laneLines([...lanes, lane(6, 1)], of, new Set(), 4).slice(0, 2).map((l) => l.tint), lines.map((l) => l.tint), 'a new lane leaves the others\' colours alone');
  // (a capital ends every line that comes to it)
  const ended = laneLines(lanes, of, new Set([3]), 8); assert.deepEqual(ended.map((l) => l.stops.length).sort(), [2, 2, 3, 3]); assert.equal(new Set(ended.map((l) => l.tint)).size, 4, 'four lines that meet, four colours'); for (const l of ended) assert.ok(!l.stops.slice(1, -1).includes(3));
  // (a ring of lanes is one line that comes back to where it began, and more lines than colours are lines still)
  const round = new Map([0, 1, 2, 3, 4, 5].map((i) => [i, { x: 100 * Math.cos(i), y: 100 * Math.sin(i) }])), ring = laneLines([0, 1, 2, 3, 4, 5].map((i) => lane(i, (i + 1) % 6)), (id) => round.get(id), new Set(), 1); assert.equal(ring.length, 1); assert.equal(ring[0].stops[0], ring[0].stops[ring[0].stops.length - 1]); assert.equal(ring[0].lanes.length, 6);
});

test('the Route diagram\'s key: its lines by their two ends, the longest first, no more than there is room for', () => {
  const box = { x: 0, y: 0, w: 1916, h: 1118, scale: 0.0128, size: 1 }, said = { title: 'Oruun', under: 'Lanes', powers: [], lanes: true, turn: 0 }, line = (i: number, stops: number, round = false) => ({ colour: [0, 90, 200] as [number, number, number], from: `From${i}`, to: `To${i}`, stops, round });
  const drawn: string[] = []; sheetOf(taking(drawn), designOf('route'), { ...said, lines: [line(1, 3), line(2, 9), line(3, 5, true)] }, box)!.draw(); const at = ['From2 – To2', 'From3, round', 'From1 – To1'].map((t) => drawn.indexOf(t)); assert.ok(at[0] >= 0 && at[0] < at[1] && at[1] < at[2], drawn.join('|')); assert.ok(drawn.includes('9 stops'));
  drawn.length = 0; sheetOf(taking(drawn), designOf('route'), { ...said, lines: Array.from({ length: 90 }, (_, i) => line(i, 2)) }, box)!.draw(); const more = drawn.map((t) => /^and (\d+) more$/.exec(t)?.[1]).find(Boolean); assert.equal(Number(more) + drawn.filter((t) => t.startsWith('From')).length, 90);
  drawn.length = 0; sheetOf(taking(drawn), designOf('route'), said, box)!.draw(); assert.ok(!drawn.includes('Lanes between') && !drawn.some((t) => t.endsWith('stops')), 'no lanes, no key');
});

test('a power\'s capital is the system it has held longest; rings, squares and the scale are round numbers that read well', () => {
  const h = (owner: string, day: number | null): Holding => ({ owner, name: owner, color: '#112233', since: day === null ? null : { day, ms: 0 } }) as Holding;
  const p = powersOf(new Map([[5, h('a', 10)], [6, h('a', 3)], [7, h('a', 3)], [8, h('b', null)], [9, h('b', 1)]])); assert.deepEqual(p.map((q) => [q.id, q.held, q.capital]), [['a', 3, 6], ['b', 2, 8]]);
  for (const s of [1e-3, 0.0086, 0.013, 0.037, 0.13, 1.2]) { const step = ringStep(s); assert.ok(step * s >= 100 && step * s < 250); assert.match(String(step), /^[125]0*$/); const l = scaleLength(s, 260); assert.ok(l * s <= 260 && l * s > 100); }
  assert.deepEqual(squares(1872, 1074), { across: 10, down: 6 }); const q = squares(5000, 300); assert.ok(q.across <= 26 && q.down >= 2);
});

/** A canvas that only takes down what is written on it. */
const taking = (drawn: string[]): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, { get: (o, k) => o[k as string] ?? (k === 'measureText' ? (t: string) => ({ width: 6 * t.length }) : k === 'fillText' ? (t: string) => { drawn.push(t); } : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: () => undefined }) : () => undefined), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as CanvasRenderingContext2D;
test('the Atlas\'s sheet: no name is cut by its frame, nor by the boxes of its title, key and scale', () => {
  const drawn: string[] = [], ctx = taking(drawn);
  const W = 1916, H = 1118, atlas = designOf('atlas'), said = { title: 'The Milky Way', under: 'Powers and their borders, 1 January 2150', powers: Array.from({ length: 40 }, (_, i) => ({ name: `Power ${i}`, colour: [90, 120, 200] as [number, number, number] })), lanes: true }, box = { x: 0, y: 0, w: W, h: H, scale: 0.0128, size: 1 };
  const s = sheetOf(ctx, atlas, said, box)!, name = (x: number, y: number): boolean => s.cuts(x, y - 6, x + 50, y + 6); assert.equal(drawn.length, 0, 'laid out, not drawn yet'); assert.ok(!name(W / 2, H / 2));
  for (const [x, y] of [[FRAME - 10, 500], [W - FRAME - 40, 500], [900, FRAME + 2], [900, H - FRAME - 2], [W - 60, 60], [60, H - 60], [W - 80, H - 50]]) assert.ok(name(x, y), `${x}, ${y}`);
  s.draw(); for (const t of ['THE MILKY WAY', 'Power 0', 'Capital', 'Lane', 'Dust', '20,000 light-years', 'A', '1']) assert.ok(drawn.includes(t), t); assert.ok(drawn.some((t) => /^and \d+ more$/.test(t)), 'more powers than the key has room for');
  drawn.length = 0; sheetOf(ctx, atlas, { ...said, has: ['old'] }, box)!.draw(); assert.ok(drawn.includes('Old stars of the middle') && !drawn.includes('Dust'), 'the key of a galaxy without dust says none');
  drawn.length = 0; sheetOf(ctx, atlas, { ...said, has: null }, box)!.draw(); assert.ok(drawn.includes('Capital') && !drawn.includes('Few stars to many') && !drawn.includes('Dust'), 'nor any tint where the galaxy is not drawn');
});

test('every sheet has the map\'s name, its date and a scale, keeps names off its frame and boxes, and leaves the middle and the app\'s own corner free', () => {
  const said = { title: 'The Milky Way', under: 'Powers and their borders, 1 January 2150', powers: [{ name: 'Core Dominion', colour: [90, 120, 200] as [number, number, number], held: 31 }], lanes: true, turn: 0.4, date: '1 January 2150', counts: { systems: 1234, lanes: 9 }, at: [21000, 9000] as const, radius: 60000 }, W = 1916, H = 1118, free = { left: 32, right: 116 };
  for (const d of DESIGNS) {
    const drawn: string[] = [], s = sheetOf(taking(drawn), d, said, { x: 0, y: 0, w: W, h: H, scale: 0.0128, size: 1, free })!; assert.equal(drawn.length, 0, `${d.name}: laid out, not drawn yet`);
    assert.ok(!s.cuts(W / 2 - 60, H / 2 - 6, W / 2 + 60, H / 2 + 6)); assert.ok(s.cuts(-20, 400, 5, 412) && (d.id === 'photograph' ? s.cuts(60, H - 150, 120, H - 136) : s.cuts(W - 120, 60, W - 60, 74)), `${d.name}: its edge and its title`); assert.ok(!s.cuts(W - 100, H - 40, W - 50, H - 30), `${d.name}: the app's buttons`);
    s.draw(); const all = drawn.join(' ').toLowerCase(); for (const q of ['the milky way', '1 january 2150', '20,000 light-years']) assert.ok(all.includes(q), `${d.name}: ${q}`);
    // (a small window has no room for boxes: its edge alone, or less)
    drawn.length = 0; sheetOf(taking(drawn), d, said, { x: 0, y: 0, w: 400, h: 300, scale: 0.0128, size: 1, free })!.draw(); assert.ok(drawn.length < 40);
  }
});

test('great names on a sheet: a letter that its frame or a box would cut is not drawn, one close beside them is paler', () => {
  const none = function (): unknown { return new Proxy({}, { get: () => () => undefined }); }; Object.assign(globalThis, { Path2D: none, DOMMatrix: none });
  const W = 1916, H = 1118, owners = new Map(grounds.grounds.map((g, i) => [g.id, { owner: g.id, name: `The ${g.id} realm`, color: ['#4a86d6', '#d6604e', '#46aa78', '#d6aa46', '#a06ec8'][i % 5] }])), holdings = new Map<number, Holding>(held.map((h) => [Number(h.id), owners.get(h.power)!]));
  const content = { radius: R, stars: cat.stars, arms: scene.armNames ?? [], holdings, lanes: [], grounds, title: 'The Milky Way', date: '1 January 2150', flat: null }, zoom = (across: number): number => Math.log2(((W / across) * R) / (0.46 * H));
  for (const d of DESIGNS) {
    let sheet: Sheet | null = null, clear = 0, pale = 0; const own = d.sheet!, painter = new GalaxyMapPainter(), design = { ...d, sheet: (...a: Parameters<typeof own>) => (sheet = own(...a)) };
    for (let i = 0; i < 24; i++) {          // (the map dragged across the galaxy, near and nearer)
      const across = i % 2 ? 20000 : 45000, x = (i / 23 - 0.5) * 1.2 * R, y = 0.3 * R * Math.sin(i);
      const at = [0, 0], kept: unknown[] = [], letters: Array<[number, number, number, number]> = [];
      const ctx: Record<string, unknown> = { globalAlpha: 1, save: () => kept.push(ctx.globalAlpha), restore: () => { ctx.globalAlpha = kept.pop(); }, translate: (a: number, b: number) => { at[0] = a; at[1] = b; }, measureText: (s: string) => ({ width: 6 * s.length }), createLinearGradient: none, createRadialGradient: none, fillText: (s: string, a: number) => { if (s.length === 1 && a === 0 && ctx.textAlign === 'center') letters.push([at[0], at[1], 0.42 * Number(/([\d.]+)px/.exec(ctx.font as string)![1]), ctx.globalAlpha as number]); } };
      painter.draw(new Proxy(ctx, { get: (o, k) => o[k as string] ?? (() => undefined) }) as unknown as CanvasRenderingContext2D, makeSpaceView({ ...spaceCamera(zoom(across)), target: [x, y, 0] }, W, H, R, true), design, content, { selected: null });
      for (const [a, b, e, alpha] of letters) { const far = sheet!.clear(a - e, b - e, a + e, b + e); assert.ok(far > 0, `${d.name}: a letter at ${a.toFixed(0)}, ${b.toFixed(0)}`); assert.ok(alpha > 0 && (alpha === 1) === (far >= 9)); if (alpha < 1) pale++; else clear++; }
    }
    assert.ok(clear > 200 && pale > 2, `${d.name}: ${clear} letters clear, ${pale} paler`);
  }
});

test('the Command table\'s sectors: five rings or more, each sector and part of one with a code of its own, the one a place lies in; its read-outs are the map\'s own facts', () => {
  assert.deepEqual([60000, 36000, 5000, 1200, 750].map(sectorRing), [10000, 5000, 1000, 200, 100]); assert.equal(sectorCode(2, 6, 0), 'C07'); assert.equal(sectorCode(5, 13, 1), 'C07-4'); assert.equal(sectorCode(27, 0, 0), 'AB01');
  for (const n of [0, 1, 2]) {
    const all = new Set<string>(), step = sectorRing(R) / 2 ** n, by = (2 * Math.PI) / (12 * 2 ** n); let count = 0;
    for (let i = 0; i * step < R; i++) for (let j = 0; j < 12 * 2 ** n; j++) { const code = sectorCode(i, j, n), r = Math.min((i + 0.5) * step, R * 0.999), a = (j + 0.5) * by; all.add(code); count++; assert.equal(sectorAt(r * Math.cos(a), r * Math.sin(a), R, n), code); if (n) assert.equal(sectorAt(r * Math.cos(a), r * Math.sin(a), R, n - 1)!.replace('-', ''), code.replace('-', '').slice(0, -1), 'a part\'s code begins with that of its whole'); }
    assert.equal(all.size, count);
  }
  assert.equal(sectorAt(R * 1.01, 0, R, 0), null);
  const drawn: string[] = [], box = { x: 0, y: 0, w: 1916, h: 1118, scale: 0.0128, size: 1 }, said = { title: 'Oruun', under: '', date: '3 May 2210', powers: [{ name: 'Karaz League', colour: [80, 120, 220] as [number, number, number], held: 64 }], lanes: true, counts: { systems: 1601, lanes: 35 }, at: [21000, 9000] as const, radius: R };
  sheetOf(taking(drawn), designOf('command'), said, box)!.draw(); for (const t of ['ORUUN', '3 May 2210', '1,601', '35', '149,700 light-years', `sector ${sectorAt(21000, 9000, R, 0)}`, 'KARAZ LEAGUE', '64']) assert.ok(drawn.includes(t), t);
  drawn.length = 0; sheetOf(taking(drawn), designOf('command'), { ...said, powers: [], counts: { systems: 1601, lanes: 0 } }, box)!.draw(); assert.ok(!drawn.includes('POWERS') && !drawn.includes('LANES') && !drawn.includes('SYSTEMS HELD'), 'nothing of what is not there');
});

test('the galaxy as flat shapes: its arms from the bar\'s ends to where the disc ends, none a hair or a ring round the rim, each named in its own ribbon', () => {
  const g = flatGalaxy(MILKY_WAY, null)!, arms = g.ribbons.filter((r) => r.kind === 'arm'), end = DISC * R, bar = g.bar!, far = (r: ArrayLike<number>) => Math.max(...Array.from({ length: r.length / 2 }, (_, i) => Math.hypot(r[2 * i], r[2 * i + 1])));
  assert.equal(arms.length, 4); assert.equal(arms.filter((a) => a.firm > 0.9).length, 2, 'two great arms'); assert.equal(g.levels.length, 0); assert.ok(g.discs[0] === end && g.discs.every((r, i) => !i || r < g.discs[i - 1]));
  assert.ok(far(bar) > 11000 && far(bar) < 17000, `the bar's half length ${far(bar)}`); assert.ok(far(g.middle!) < 0.5 * far(bar)); for (let i = 0; i < g.middle!.length; i += 2) assert.ok(inside(bar, 0.97 * g.middle![i], 0.97 * g.middle![i + 1]) || Math.hypot(g.middle![i], g.middle![i + 1]) < 6000, 'the middle lies in the bar');
  for (const r of g.ribbons) {
    const n = r.outline.length / 4, wide = Array.from({ length: n }, (_, i) => Math.hypot(r.outline[2 * i] - r.outline[4 * n - 2 - 2 * i], r.outline[2 * i + 1] - r.outline[4 * n - 1 - 2 * i])), most = Math.max(...wide), mid = (i: number): [number, number] => [(r.outline[2 * i] + r.outline[4 * n - 2 - 2 * i]) / 2, (r.outline[2 * i + 1] + r.outline[4 * n - 1 - 2 * i]) / 2];
    assert.ok(far(r.outline) <= 1.01 * end, 'nothing beyond the disc'); assert.ok(most > (r.kind === 'arm' ? 1200 : 450) && most < 3500, `${r.kind}: ${most.toFixed(0)} light-years wide`); if (r.kind !== 'arm') continue;
    assert.ok(Math.min(...wide) > 0.1 * most, 'ended before it is a hair'); for (let i = 1; i < n; i++) assert.ok(Math.abs(wide[i] - wide[i - 1]) < 0.12 * most, 'its width goes over slowly'); if (r.firm > 0.9) assert.ok(inside(bar, ...mid(0)), 'a great arm begins under the bar\'s end');
    let round = 0; for (let i = 1; i < n; i++) { const [x, y] = mid(i), [u, v] = mid(i - 1); if (Math.hypot(x, y) > 0.8 * end) round += Math.abs(Math.atan2(u * y - v * x, u * x + v * y)); } assert.ok(round < 0.55 * Math.PI, `it runs ${((round * 180) / Math.PI).toFixed(0)}° along the rim`);
  }
  const named = armsIn(g, scene.armNames!); assert.equal(named.length, 5); assert.equal(new Set(named.map((a) => a.path[Math.floor(a.path.length / 2)].join())).size, 5, 'each in a ribbon of its own'); assert.equal(armsIn(g, scene.armNames!), named, 'worked out once');
  for (const a of named) { const own = scene.armNames!.find((q) => q.name === a.name)!.path!; const off = own.map((p) => Math.min(...a.path.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])))).sort((x, y) => x - y); assert.ok(off[Math.floor(off.length / 2)] < 1500, `${a.name}: ${off[Math.floor(off.length / 2)].toFixed(0)} light-years off its own line`); }
});

test('the galaxy as flat shapes: one without arms by its lines of equal light, each inside the one before, and nothing until they are there', () => {
  const n = 256, half = 40000, cells = new Uint8Array(n * n * 4), radius = 36000, at = (i: number): number => ((i + 0.5) / n) * 2 * half - half; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cells[4 * (j * n + i)] = toByte('old', 900 * Math.exp(-Math.hypot(at(i), 1.6 * at(j)) / 7000));
  const levels = levelsOf({ key: 'x', n, half, cells, radius, norm: [1, 1, 1, 1], has: [] }); assert.equal(levels.length, 6);
  levels.forEach((rings, k) => { assert.equal(rings.length, 1); const r = rings[0]; let wide = 0, high = 0; for (let i = 0; i < r.length; i += 2) { wide = Math.max(wide, Math.abs(r[i])); high = Math.max(high, Math.abs(r[i + 1])); } assert.ok(Math.abs(wide / high - 1.6) < 0.16, `its true shape: ${(wide / high).toFixed(2)}`); if (k) for (let i = 0; i < r.length; i += 20) assert.ok(inside(levels[k - 1][0], r[i], r[i + 1])); const as = Math.sqrt(area(r, 1) / Math.PI) / radius; assert.ok(Math.abs(as - [0.86, 0.68, 0.52, 0.37, 0.235, 0.12][k]) < 0.02); });
});

test('names: none lies on what a design writes round the galaxy itself (the ring of degrees)', () => {
  let some = 0; for (const d of DESIGNS) for (const [scale, turn] of [[(1118 * 0.46) / R, 0], [1 / 40, 0.7], [1 / 7.8, -2]] as const) {
    const taken = d.taken?.({ scale, turn, size: 1, radius: R }); if (!taken) continue; some += taken.length; const n = layNames(asked(scale, { turn, letters: d.letters, taken })), px = pixels(scale, turn), at = new Map(signs.map((s) => [s.id, s]));
    const boxes = [...n.beside.map((b) => { const s = at.get(b.id)!, [x, y] = px(s.x, s.y), h = 0.42 * d.letters[b.kind].size; return [x + b.dx, y + b.dy - h, x + b.dx + b.w, y + b.dy + h]; }), ...n.rings.map((q) => { const [x, y] = px(q.x, q.y), h = 0.42 * d.letters.ring.size; return [x + q.dx, y + q.dy - h, x + q.dx + q.w, y + q.dy + h]; }), ...n.bent.flatMap((b) => b.letters.map((c) => { const [x, y] = px(c.x, c.y), h = 0.3 * b.size; return [x - h, y - h, x + h, y + h]; }))];
    for (const [l, t, r, b, cost] of taken) if (cost >= 1e9) for (const q of boxes) assert.ok(q[0] >= r || q[2] <= l || q[1] >= b || q[3] <= t, `${d.name}: ${[l, t].map(Math.round)}`);
  }
  assert.ok(some > 0);
});

test('the window the card draws is the view\'s: moved, near or far, turned', () => {
  for (const camera of [{ zoom: 0, rotation: 0, target: [0, 0, 0] }, { zoom: 2.3, rotation: 40, target: [12000, -9000, 0] }]) {
    const v = makeSpaceView({ lon: -60, lat: 28, projection: 'equirectangular', ...camera } as never, 1000, 700, R, true), w = windowOf(v, 2000, 1400); assert.equal(w.size, 2, 'a sharp screen has two of its pixels for one of a design'); assert.equal(windowOf(v, 1000, 700, 0.5).size, 0.5);
    for (const [x, y] of [[0, 0], [20000, -5000], [-7000, 31000]]) { const dx = (x - w.at[0]) / w.ly, dy = (y - w.at[1]) / w.ly, sx = dx * Math.cos(w.turn) + dy * Math.sin(w.turn) + 1000, sy = 700 - (dy * Math.cos(w.turn) - dx * Math.sin(w.turn)), [px, py] = v.project([x, y, 0])!; assert.ok(Math.hypot(sx - 2 * px, sy - 2 * py) < 1e-6, `${[sx, sy]} for ${[2 * px, 2 * py]}`); }
  }
});

test('a ground kept as a picture: moved, nearer or turned, every place lies where the map has it; a shift uncovers each new pixel once', () => {
  const a = { width: 1000, height: 700, at: [9000, -4000], ly: 40, turn: 0.4, size: 1 } as const, on = (w: MapWindow, x: number, y: number): [number, number] => { const dx = (x - w.at[0]) / w.ly, dy = (y - w.at[1]) / w.ly, c = Math.cos(w.turn), s = Math.sin(w.turn); return [w.width / 2 + dx * c + dy * s, w.height / 2 + dx * s - dy * c]; };
  for (const b of [a, { ...a, at: [9400, -3700] }, { ...a, ly: 22, at: [7000, -5000] }, { ...a, turn: -0.9 }, { ...a, width: 500, height: 900, ly: 71 }] as MapWindow[]) {
    const m = laidIn(a, b); for (const [x, y] of [[0, 0], [12000, -9000], [-3000, 8000]]) { const [p, q] = on(a, x, y), [r, s] = on(b, x, y), u = p - 500, v = q - 350; assert.ok(Math.hypot(m[0] * u + m[2] * v + m[4] - r, m[1] * u + m[3] * v + m[5] - s) < 1e-6); }
  }
  for (const [dx, dy] of [[0, 0], [30, 0], [0, -12], [-45, 18], [7, 9], [-2000, 5], [3, 60]]) {
    const W = 100, H = 60, seen = new Uint8Array(W * H); for (const [l, t, w, h] of comesInSight(dx, dy, W, H)) for (let y = t; y < t + h; y++) for (let x = l; x < l + w; x++) seen[y * W + x]++;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) assert.equal(seen[y * W + x], x >= dx && x < W + dx && y >= dy && y < H + dy ? 0 : 1, `${[x, y]} after ${[dx, dy]}`);
  }
  assert.ok(covers(a, a) && covers(a, { ...a, ly: 20 }) && covers(a, { ...a, ly: 20, turn: 1.4 })); for (const w of [{ ...a, ly: 41 }, { ...a, at: [9100, -4000] }, { ...a, turn: 0.45 }] as MapWindow[]) assert.ok(!covers(a, w));
});

test('what is kept of what lies round a window covers it however it is turned, a little moved or stepped back, for a fraction of its cost', () => {
  for (const w of [{ width: 1916, height: 1118, at: [9000, -4000], ly: 27, turn: 0.4, size: 1 }, { width: 900, height: 1500, at: [0, 0], ly: 3, turn: -2, size: 2 }] as MapWindow[]) {
    const r = roundOf(w), far = (w.width / 6) * w.ly; assert.ok(r.width * r.height < 0.3 * w.width * w.height && goesRound(r, w)); assert.ok(Math.abs(r.size * r.ly - w.size * w.ly) < 1e-9, 'its lines as broad on the galaxy as the window\'s own');
    for (let t = 0; t < 6.3; t += 0.1) for (const at of [w.at, [w.at[0] + far * Math.cos(2 * t), w.at[1] + far * Math.sin(2 * t)]] as Array<[number, number]>) assert.ok(covers(r, { ...w, at, turn: w.turn + t }), `turned by ${t}`);
    assert.ok(covers(r, { ...w, ly: 1.2 * w.ly, turn: w.turn + 1 }) && goesRound(r, { ...w, turn: 1, ly: 1.2 * w.ly })); assert.ok(!goesRound(r, { ...w, at: [w.at[0] + 3 * far, w.at[1]] }), 'too far off'); assert.ok(!goesRound(r, { ...w, ly: w.ly / 2 }), 'too rough for a window so much nearer');
  }
});

test('a galaxy that was wholly in sight is moved as that one picture: nothing is drawn anew at the edges; where a design draws something beyond the galaxy, what is kept of that goes round it (D3074)', () => {
  const was = (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas; type Laid = { on: unknown; at: number[] }; let laid: Laid[] = [];
  const canvas = class { width: number; height: number; constructor(w: number, h: number) { this.width = w; this.height = h; } getContext(): unknown { return pen(this); } }, pen = (own: unknown): unknown => { let m = [1, 0, 0, 1, 0, 0]; return new Proxy({ canvas: own, setTransform: (...a: number[]) => { m = a; }, drawImage: (on: unknown, x: number, y: number) => { laid.push({ on, at: [m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y] }); } } as Record<string, unknown>, { get: (o, k) => o[k as string] ?? (() => undefined), set: () => true }); };
  try {
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = canvas; const w: MapWindow = { width: 1916, height: 1118, at: [0, 0], ly: 117, turn: 0, size: 1 }, screen = pen(null) as CanvasRenderingContext2D, plates = new MapPlates(), whole = plates.keep('a', w, 1, () => undefined, true).on;
    const goes = (to: Partial<MapWindow>, beyond = false, of = 'a', least = 0.5): Laid[] | null => { laid = []; return plates.goes(screen, of, { ...w, ...to }, least, beyond) ? laid : null; };
    const [one, ...more] = goes({ at: [-117 * 40.3, 0] })!; assert.ok(!more.length && one.on === whole, 'laid once'); assert.deepEqual(one.at, [40, 0], 'moved by whole pixels'); assert.equal(goes({ turn: 1 })!.length, 1); assert.equal(goes({ ly: 300 })!.length, 1); assert.equal(goes({ ly: 70 })!.length, 1);
    assert.equal(goes({ ly: 50 }), null, 'too near for it: drawn'); assert.equal(goes({}, false, 'b'), null, 'something else is seen'); assert.equal(goes({ turn: 1 }, true), null, 'nothing kept of what lies beyond');
    const round = roundOf(w); plates.keepRound('a', round, () => undefined); const two = goes({ turn: 1 }, true)!; assert.ok(two.length === 2 && two[1].on === whole && (two[0].on as { width: number }).width === round.width, 'round it what is kept, then the picture'); assert.equal(goes({ at: [117 * 100, 0] }, true)!.length, 2); assert.equal(goes({ at: [117 * 1500, 0] }, true), null, 'farther than what is kept goes');
    // (moved half out of sight and left there, the galaxy's other half is still in the picture before)
    const half = plates.keep('a', { ...w, at: [117 * 900, 0] }, 1, () => undefined).on; const both = goes({ at: [117 * 500, 0] })!; assert.ok(both.length === 2 && both[0].on === whole && both[1].on === half); assert.equal(goes({ at: [117 * 500, 0] }, true), null, 'what lies beyond is kept for the whole one alone');
  } finally { (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = was; }
});

test('while a map is moved nothing is made beside it, until it rests; a render goes on', () => {
  const was = performance.now; let now = 5000; performance.now = () => now;
  try {
    const v = Object.assign(Object.create(GalaxyVolume.prototype), { gl: { fenceSync: () => ({}) }, tick: 1, batch: null, under: null, wanting: new Map(), opened: 0, six: null }) as unknown as { allow(who: string, now?: number, six?: boolean): number };
    const given = (): string => ['six', 'small', 'quick', 'final', 'render'].filter((who) => v.allow(who, now, who !== 'render') > 0).join(' ');
    assert.equal(given(), 'six small quick final render'); leaveCard(150); assert.equal(given(), 'final render'); now += 100; leaveCard(150); now += 149; assert.equal(given(), 'final render'); now += 1; assert.equal(given(), 'six small quick final render');
  } finally { performance.now = was; }
});

// ---- the view, the design, the layers

test('Map is offered beside 3D and Picture where the galaxy is of the new look, while working', () => {
  const w = new World(), map = (g: GalaxySettings) => w.get('map_space', cmd.createSpaceMap(w, 'G', 'galaxy', undefined, g).result as string)!, ids = (sp: ReturnType<typeof map>, presenting = false) => viewsOf(sp, presenting, true).map((v) => v.id);
  const now = map(MILKY_WAY); assert.ok(draws6(spaceSettingsOf(now)!.galaxy)); assert.deepEqual(ids(now), ['3d', 'map', 'picture']); assert.deepEqual(ids(now, true), ['3d', 'picture'], 'not in Presentation, whose shots do not have it yet');
  const older = map(DEFAULT_GALAXY); assert.ok(!draws6(spaceSettingsOf(older)!.galaxy)); assert.deepEqual(ids(older), ['3d', 'picture'], 'an older galaxy is as it was');
});

test('the design is kept with the map\'s look, one step of Undo; a look without one is written as it always was', () => {
  for (const l of [undefined, JSON.parse(JSON.stringify(DEFAULT_SKY))]) assert.deepEqual(Object.keys(skyLookOf(l)).sort(), Object.keys(DEFAULT_SKY).sort());
  for (const bad of [null, 3, {}, { design: 4 }, { design: '<b>' }, { design: '' }]) assert.ok(!('galaxyMap' in skyLookOf({ ...DEFAULT_SKY, galaxyMap: bad } as never)));
  const w = new World(), id = cmd.createSpaceMap(w, 'G', 'galaxy', undefined, MILKY_WAY).result as string, look = (): unknown => spaceSettingsOf(w.get('map_space', id))?.look?.galaxyMap, before = w.get('map_space', id)!.settings;
  assert.equal(look(), undefined); assert.equal(designOf(undefined), DESIGNS[0]); assert.equal(DESIGNS[0].id, 'luminous');
  cmd.setSkyLook(w, id, { ...DEFAULT_SKY, galaxyMap: { design: 'atlas' } }); assert.deepEqual(look(), { design: 'atlas' }); assert.equal(designOf('atlas').name, 'Atlas');
  cmd.setSkyLook(w, id, { ...DEFAULT_SKY, galaxyMap: { design: 'of-a-later-version' } }); assert.deepEqual(look(), { design: 'of-a-later-version' }, 'kept, though this version draws the first for it'); assert.equal(designOf('of-a-later-version'), DESIGNS[0]);
  assert.notEqual(w.get('map_space', id)!.settings, before);
});

test('what a galaxy has of its own: a middle of old stars, dust; faint wisps are none', () => {
  const n = 128, half = 60000, cells = (dust: number, middle: number): Uint8Array => { const out = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) * 2, o = (j * n + i) * 4; out[o] = toByte('old', 1.2 * Math.exp(-r * 2) + (r < 0.12 ? middle : 0)); out[o + 1] = toByte('young', 0.3); out[o + 2] = toByte('dust', Math.floor(i / 8) % 5 === 0 ? dust * (0.5 + (i % 8) / 8) : 0); } return out; };
  const has = (dust: number, middle: number): string => measured(cells(dust, middle), n, half, half).has.join();
  assert.equal(has(1.5, 20), 'old,dust'); assert.equal(has(0.05, 20), 'old'); assert.equal(has(1.5, 0), 'dust'); assert.equal(has(0, 0), '');
});

test('the table of designs: each its own name, and a paint the card can be asked for', () => {
  assert.deepEqual(DESIGNS.map((d) => d.id), ['luminous', 'atlas', 'photograph', 'relief', 'antique', 'command', 'route', 'schematic']); assert.equal(new Set(DESIGNS.map((d) => d.name)).size, DESIGNS.length);
  for (const d of DESIGNS) {
    assert.match(d.id, /^[a-z0-9-]{1,40}$/); assert.equal(d.ground.galaxy === undefined, !!d.flat, `${d.name}: its galaxy drawn by the card or as flat shapes`); assert.ok(d.sheet, `${d.name}: a sheet of its own`);
    if (!d.flat) assert.match(d.ground.galaxy!, /return /); assert.ok(d.ground.power.length > 0 && d.ground.power.every((p) => /return /.test(p.lay))); assert.equal(!!d.sheetOf, !!d.ground.clear, `${d.name}: a ground that is seen through has a paper beneath it`);
    // (what is worked out once for a galaxy: a step looks at those before it alone, and a smoothed one is not the first)
    d.ground.made?.forEach((s, i) => { if ('blur' in s) { assert.ok(i > 0 && s.blur > 0); return; } assert.match(s.make, /return /); for (const m of s.make.matchAll(/\bu?[sS]tep(\d+)\b/g)) assert.ok(Number(m[1]) < i, `${d.name}: step ${i} looks at step ${m[1]}`); });
  }
});

test('the Milky Way\'s layers that come with the software are of the galaxy as it is made now, and small', () => {
  assert.equal(SHIPPED.made, MADE, 'how galaxies are made has changed: make them again (docs/research/galaxy-map-2d/kit/README.md)'); let bytes = 0;
  SHIPPED.files.forEach((f, i) => { const b = readFileSync(join(import.meta.dirname, '..', f)), at = b.indexOf('VP8 '); assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP'); const wide = b.readUInt16LE(at + 14) & 0x3fff; assert.equal(wide, i < 2 ? SHIPPED.n / 2 : SHIPPED.n, f); bytes += b.length; });
  assert.ok(bytes < 1.2e6, `${bytes} bytes`); for (const l of LAYER_NAMES) for (const v of [0, 0.01, 0.5, 40]) { const b = toByte(l, v); assert.ok(Math.abs(toByte(l, ofByte(l, b)) - b) <= 1); }
});
