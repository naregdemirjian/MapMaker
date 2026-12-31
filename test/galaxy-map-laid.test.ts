// What the borders of a galaxy's 2D map make of what is laid down by hand (D3058, D3059): ground given to a power, places kept
// clear, treaty lines, and borders that run along a grid of sectors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { workGalaxies6With } from '../src/space/galaxy6-view-work.ts';
import { type GroundsAsked, groundsKey, type HeldSystem, mapGrounds, type MapGrounds } from '../src/space/galaxy-map-borders.ts';
import { powersOf } from '../src/space/galaxy-map-draw.ts';
import type { Hand, HandLayer } from '../src/space/galaxy-map-hand.ts';
import { sectorOwners } from '../src/space/galaxy-map-laid.ts';
import { middleOf, outlineOf, type SectorGrid, sectorOf, sectorsOf } from '../src/space/galaxy-map-sectors.ts';
import { groundsNow } from '../src/space/galaxy-map-states.ts';
import { spaceScene } from '../src/space/scene.ts';
import type { Holding } from '../src/space/space-renderer.ts';
import { handAt, standsAt } from '../src/space/system-standing.ts';
import { depthAt } from '../src/star-look/name-path.ts';

const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, ...newMilkyWay() }, DAY = { day: 0, ms: 0 };
const scene = spaceScene({ catalogue: 'galaxy', galaxy: MILKY_WAY } as never, DAY, () => {}), cat = scene.cat!, R = scene.radius, reach = scene.realmReach!, GAP = 0.15 * reach;
const powerAt = (x: number, y: number): string => { const r = Math.hypot(x, y); return r > 0.8 * R ? '' : r < 0.17 * R ? 'middle' : ['east', 'north', 'west', 'south'][Math.floor((((Math.atan2(y, x) / Math.PI) * 2 + 4) % 4))]; };
const systems = cat.stars.filter((s) => s.minor), held: HeldSystem[] = systems.flatMap((s, i) => { const power = i % 9 ? powerAt(s.x, s.y) : ''; return power ? [{ id: String(s.id), x: s.x, y: s.y, power }] : []; });
const free = systems.filter((s) => !held.some((h) => h.id === String(s.id))).map(({ x, y }) => ({ x, y }));
const made = (more: GroundsAsked = {}): MapGrounds => mapGrounds(held, reach, free, more), plain = made(), laid = (layers: HandLayer[], lines: Hand['lines'] = []): Hand => ({ layers, lines });
/** How far inside a power's ground a place lies (light-years; less than 0: outside); whose ground it is. */
const deep = (g: MapGrounds, id: string, x: number, y: number): number => { const t = g.grounds.find((q) => q.id === id); return t ? depthAt(t, g.h, x / g.unit, y / g.unit) * g.unit : -Infinity; };
const whose = (g: MapGrounds, x: number, y: number): string => g.grounds.find((t) => deep(g, t.id, x, y) > 0)?.id ?? '';
const along = (p: readonly number[], n = 12): Array<[number, number, number, number]> => { const out: Array<[number, number, number, number]> = []; for (let i = 0; i + 3 < p.length; i += 2) for (let k = 0; k < n; k++) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy), t = (k + 0.5) / n; out.push([p[i] + dx * t, p[i + 1] + dy * t, -dy / l, dx / l]); } return out; };
/** The narrowest place between two grounds. */
const between = (g: MapGrounds, a: string, b: string): number => { let least = Infinity; for (const r of g.grounds.find((t) => t.id === a)!.rings) for (let i = 0; i < r.length; i += 2) least = Math.min(least, -deep(g, b, r[i] * g.unit, r[i + 1] * g.unit)); return least; };
const STROKE = { p: [20000, -14000, 26000, 6000, 18000, 20000], r: 2600 };

test('ground given by hand is that power\'s whatever systems lie there, or none; the others keep off it', () => {
  const g = made({ hand: laid([{ id: '1', who: 'east', parts: [STROKE] }]) }), across = held.filter((s) => s.power === 'south' && deep(g, 'east', s.x, s.y) > 0);
  for (const [x, y, u, v] of along(STROKE.p)) for (const o of [-0.9, 0, 0.9]) assert.ok(deep(g, 'east', x + o * STROKE.r * u, y + o * STROKE.r * v) > 0, 'all of the stroke is theirs');
  assert.ok(across.length > 0, 'the southern systems under it lie in the east\'s ground now'); assert.ok(between(g, 'east', 'south') > 0.8 * GAP, 'the gap is kept along it');
  assert.equal(whose(plain, 22000, -9000), 'south'); for (const s of held) if (s.y < -30000) assert.equal(whose(g, s.x, s.y), whose(plain, s.x, s.y), 'far from it nothing changed');
  assert.deepEqual(g.grounds.find((t) => t.id === 'west')!.rings, plain.grounds.find((t) => t.id === 'west')!.rings, 'a power it does not touch keeps its border to the point');
  // Where no system is, for a power that holds none.
  const alone = made({ hand: laid([{ id: '2', who: 'rim', parts: [{ p: [-46000, 30000, -40000, 42000], r: 3000 }] }]) }); assert.equal(whose(plain, -43000, 36000), ''); assert.equal(whose(alone, -43000, 36000), 'rim'); assert.ok(Math.abs(deep(alone, 'rim', -43000, 36000) - 3000) < 0.6 * alone.h * alone.unit, 'as wide as it was painted');
  assert.equal(mapGrounds([], reach, [], { hand: laid([{ id: '2', who: 'rim', parts: [{ ring: [0, 0, 9000, 0, 9000, 9000, 0, 9000] }] }]) }).grounds.length, 1, 'also where nobody holds a system');
});

test('what is drawn later lies over what was drawn before; what is taken away gives back what the systems have', () => {
  const square = (x: number, y: number, r: number) => ({ ring: [x - r, y - r, x + r, y - r, x + r, y + r, x - r, y + r] }), one: HandLayer = { id: '1', who: 'east', parts: [square(-20000, -20000, 7000)] };
  const over = made({ hand: laid([one, { id: '2', who: 'north', parts: [square(-20000, -20000, 3000)] }]) }); assert.equal(whose(over, -20000, -20000), 'north'); assert.equal(whose(over, -25500, -20000), 'east'); assert.ok(between(over, 'north', 'east') > 0.8 * GAP);
  const back = made({ hand: laid([one, { id: '2', who: '', parts: [square(-20000, -20000, 3500)] }]) }); assert.equal(whose(plain, -20000, -20000), 'west'); assert.equal(whose(back, -20000, -20000), 'west', 'whoever holds the systems there'); assert.equal(whose(back, -25500, -20000), 'east');
});

test('kept clear: nobody\'s, and the borders stop at its edge', () => {
  const part = { ring: [5000, -30000, 24000, -30000, 24000, -14000, 5000, -14000] }, g = made({ hand: laid([{ id: '1', who: '', clear: true, parts: [part] }]) });
  for (let x = 5400; x < 24000; x += 1500) for (let y = -29600; y < -14000; y += 1500) assert.equal(whose(g, x, y), '', 'no border reaches in'); assert.equal(whose(plain, 14000, -20000), 'south'); assert.ok(held.some((s) => s.x > 5000 && s.x < 24000 && s.y > -30000 && s.y < -14000), 'though systems are held in it');
  assert.ok(Math.abs(deep(g, 'south', 24000, -22000)) < 0.6 * g.h * g.unit, 'the border is its edge: no gap to it'); assert.equal(whose(g, 24600, -22000), 'south');
  // It is laid over ground given before, and ground given later over it.
  const later = made({ hand: laid([{ id: '1', who: '', clear: true, parts: [part] }, { id: '2', who: 'middle', parts: [{ p: [14000, -22000], r: 2500 }] }]) }); assert.equal(whose(later, 14000, -22000), 'middle'); assert.equal(whose(later, 20000, -22000), '');
});

test('a treaty line: the border of the two follows it, whoever\'s systems lie between it and where that was', () => {
  const points = [-9000, 9000, -14000, 1500, -22000, 6000, -32000, 3000, -41000, 9000], g = made({ hand: laid([], [{ id: 't', a: 'north', b: 'west', points }]) }); let here = 0;
  // (at every place of it where the two had all the ground before)
  const theirs = (m: MapGrounds, x: number, y: number): boolean => ['north', 'west'].includes(whose(m, x, y));
  for (const [x, y, u, v] of along(points, 8)) { const [ax, ay, bx, by] = [x - 700 * u, y - 700 * v, x + 700 * u, y + 700 * v]; if (!theirs(plain, ax, ay) || !theirs(plain, bx, by)) continue; here++; assert.deepEqual([whose(g, ax, ay), whose(g, bx, by)], ['north', 'west'], `both sides at ${x.toFixed(0)}, ${y.toFixed(0)}`); assert.equal(whose(g, x, y), '', 'the gap lies on the line'); }
  assert.ok(here > 15, `most of it (${here})`); assert.ok(held.some((s) => s.power === 'north' && deep(g, 'west', s.x, s.y) > 0), 'the northern systems on its far side lie in the west\'s ground');
  for (const id of ['east', 'south', 'middle']) assert.deepEqual(g.grounds.find((t) => t.id === id)!.rings, plain.grounds.find((t) => t.id === id)!.rings, 'the others\' borders are what they were');
  // Between two that do not meet it changes nothing; nor does one that lies off both their grounds.
  for (const line of [{ id: 't', a: 'north', b: 'south', points }, { id: 't', a: 'north', b: 'west', points: [-60000, 20000, -70000, 30000] }]) { const same = made({ hand: laid([], [line]) }); for (const t of plain.grounds) assert.ok(Math.abs(same.grounds.find((q) => q.id === t.id)!.area / t.area - 1) < 0.004, `${t.id} as it was`); }
  // With a neutral zone between the two the zone runs along the line.
  const zone = made({ ties: [{ kind: 'neutral', a: 'north', b: 'west' }], hand: laid([], [{ id: 't', a: 'north', b: 'west', points }]) }), strip = zone.parts!.find((p) => p.kind === 'neutral')!; assert.ok(strip.rings.length); assert.ok(depthAt(strip as never, zone.h, -18000 / zone.unit, 3750 / zone.unit) > 0); assert.ok(between(zone, 'north', 'west') > 0.8 * reach);
});

test('a treaty line between two whose systems stand evenly, their border through the very middles of the maker\'s cells, the line\'s ends on them too', () => {
  const step = 0.8 * reach, rows: HeldSystem[] = []; for (let i = -6; i <= 6; i++) for (let j = -5; j <= 5; j++) if (i) rows.push({ id: `${i},${j}`, x: i * step, y: j * step, power: i < 0 ? 'a' : 'b' });
  for (const [far, half] of [[0.4, 1.5], [0.8, 3], [1.6, 3], [2.4, 1.5], [1.6, 7]] as const) {
    const g = mapGrounds(rows, reach, [], { hand: laid([], [{ id: 't', a: 'a', b: 'b', points: [far * reach, -half * reach, far * reach, half * reach] }]) });
    for (const y of [-1.2, 0, 0.7]) for (let x = -5; x < 6; x += 0.05) if (Math.abs(x - far) > 0.13) assert.equal(whose(g, x * reach, y * reach), x < far ? 'a' : 'b', `a line ${far} of a system's reach beyond the border, ${half} long to each side: at ${x.toFixed(2)}, ${y} (and no crack where the border was)`);
  }
});

test('borders by sectors: each is the ground of whoever holds most of the systems in it; the brush gives and takes whole ones', () => {
  const grid: SectorGrid = { kind: 'rings', size: 10000, wedges: 12 }, spots = [{ x: 14000, y: 1500, power: 'a' }, { x: 15000, y: 2500, power: 'a' }, { x: 16000, y: 2000, power: 'b' }, { x: 1000, y: 14000, power: 'a' }, { x: 1500, y: 15000, power: 'b' }];
  const owners = sectorOwners(grid, R, spots, undefined); assert.equal(owners.get(sectorOf(grid, 14000, 1500).join())!.who, 'a', 'two of three'); assert.ok(!owners.has(sectorOf(grid, 1000, 14000).join()), 'one each: nobody\'s'); assert.equal(owners.size, 1);
  for (const by of [grid, { kind: 'squares', size: 8000 }, { kind: 'hexes', size: 8000 }] as SectorGrid[]) {
    const g = made({ sectors: { grid: by, radius: R } }), of = sectorOwners(by, R, held, undefined); let theirs = 0;
    for (const c of sectorsOf(by, R)) { const [x, y] = middleOf(by, c), who = of.get(c.join())?.who ?? ''; assert.equal(whose(g, x, y), who, `${by.kind} ${c}`); if (who) theirs++; } assert.ok(theirs > 20);
    // Every point of a border lies on a sector's edge, or half a gap from it.
    const edges = sectorsOf(by, R).map((c) => outlineOf(by, c)), off = (x: number, y: number): number => { let best = Infinity; for (const p of edges) for (let i = 0; i < p.length; i += 2) { const o = (i + 2) % p.length, dx = p[o] - p[i], dy = p[o + 1] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - p[i] - t * dx, y - p[i + 1] - t * dy)); } return best; };
    for (const t of g.grounds) for (const r of t.rings) for (let i = 0; i < r.length; i += 26) assert.ok(off(r[i] * g.unit, r[i + 1] * g.unit) < 0.5 * GAP + g.h * g.unit, `${by.kind}: the border runs along the sectors`); assert.ok(between(g, 'east', 'north') > 0.8 * GAP);
  }
  const given = made({ sectors: { grid, radius: R }, hand: laid([{ id: '1', who: 'middle', parts: [{ cells: [3, 2, 3, 3], of: grid }] }, { id: '2', who: '', clear: true, parts: [{ cells: [2, 6], of: grid }] }]) });
  assert.equal(whose(given, ...middleOf(grid, [3, 2])), 'middle'); assert.equal(whose(given, ...middleOf(grid, [3, 3])), 'middle'); assert.equal(whose(given, ...middleOf(grid, [2, 6])), '', 'kept clear');
  // A shape gives those whose middle lies in it.
  const [x, y] = middleOf(grid, [4, 8]), shaped = made({ sectors: { grid, radius: R }, hand: laid([{ id: '1', who: 'north', parts: [{ ring: [x - 900, y - 900, x + 900, y - 900, x + 900, y + 900, x - 900, y + 900] }] }]) }); assert.equal(whose(shaped, x + 2500, y), 'north', 'the whole sector'); assert.notEqual(whose(shaped, ...middleOf(grid, [4, 7])), 'north');
});

test('by what grounds are kept: the hand and the grid are in it, and nothing where neither is', () => {
  const hand = laid([{ id: '1', who: 'east', parts: [STROKE] }]), key = (more: GroundsAsked): string => groundsKey('g', held, reach, more), bare = groundsKey('g', held, reach);
  assert.equal(key({}), bare); assert.equal(new Set([bare, key({ hand }), key({ sectors: { grid: { kind: 'squares', size: 8000 }, radius: R } }), key({ sectors: { grid: { kind: 'squares', size: 9000 }, radius: R } })]).size, 4); assert.equal(key({ hand }), key({ hand: laid([{ id: '1', who: 'east', parts: [STROKE] }]) }));
});

test('on the map at a date: ground by hand is there from its date on, and whoever has it is a power of the map', async () => {
  const w = new World(); cmd.seedProject(w, 'By hand'); const id = cmd.createSpaceMap(w, 'Galaxy', 'galaxy', undefined, MILKY_WAY).result as string, who = cmd.createEntity(w, { type_id: 'polity', name: 'Rim Watch', color: '#40a060' }).result as string, at = (day: number) => ({ day, ms: 0 });
  cmd.drawGround(w, { spaceId: id, mode: { kind: 'change', t: at(40) }, entity: who, parts: [{ p: [-43000, 36000], r: 3000 }] });
  const engine = new Engine(w), now = (day: number) => standsAt(w, engine, id, at(day), new Map()); assert.equal(now(39).hand, undefined); const { hand, named } = now(41); assert.equal(hand!.layers.length, 1); assert.equal(named.get(who)!.name, 'Rim Watch'); assert.equal(handAt(engine, id, at(50)), hand, 'the same as long as it is the same');
  assert.deepEqual(powersOf(new Map<number, Holding>(), undefined, hand, named).map((p) => [p.id, p.name, p.held, p.capital]), [[who, 'Rim Watch', 0, -1]]);
  workGalaxies6With(null as never); assert.equal(groundsNow(cat, reach, new Map(), { stands: new Map(), ties: [] }), null); let g = groundsNow(cat, reach, new Map(), { hand }); for (let i = 0; !g && i < 200; i++) { await new Promise((r) => setTimeout(r, 10)); g = groundsNow(cat, reach, new Map(), { hand }); } assert.equal(whose(g!, -43000, 36000), who); assert.equal(groundsNow(cat, reach, new Map(), { hand }), g, 'kept');
});
