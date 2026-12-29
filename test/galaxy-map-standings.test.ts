// What a system of a galaxy is beside "held" and what is between two powers, on the galaxy's 2D map (D3054, D3055,
// docs/research/galaxy-map-2d/PLAN.md part 6): how it is kept and dated, the shapes it has, and what a key says of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import * as cmd from '../src/domain/commands.ts';
import { suggestedTakesPart } from '../src/domain/takes-part.ts';
import { DEFAULT_GALAXY, SYSTEM_ID_BASE, type GalaxySettings } from '../src/space/galaxy.ts';
import { newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { groundsKey, type GroundsAsked, type HeldSystem, mapGrounds, type MapGrounds } from '../src/space/galaxy-map-borders.ts';
import { DESIGNS, designOf } from '../src/space/galaxy-map-designs.ts';
import { othersOn, powersOf, signsOn } from '../src/space/galaxy-map-draw.ts';
import { PART_KINDS } from '../src/space/galaxy-map-ground.ts';
import { along, barred, lainOn, onWay, placesOn, wayOf, wordsOn } from '../src/space/galaxy-map-lines.ts';
import { layNames, type NamesAsked, type Sign } from '../src/space/galaxy-map-names.ts';
import { alliances, type MapPart, type Tie } from '../src/space/galaxy-map-parts.ts';
import { SIGNS, type SignKind, sheetOf } from '../src/space/galaxy-map-sheet.ts';
import { holdingsAt } from '../src/space/realms.ts';
import { spaceScene } from '../src/space/scene.ts';
import type { Holding } from '../src/space/space-renderer.ts';
import { asKept, type Held, heldAt, heldBy, ownerOf, standAs, standsAt, tiesAt } from '../src/space/system-standing.ts';
import { depthAt } from '../src/star-look/name-path.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { World } from '../src/world-model/world.ts';

const Y = (year: number) => gregorian.fromCivil({ year }), ALWAYS = { kind: 'correct', t: NEG_INF } as const, S = SYSTEM_ID_BASE;
function project() {
  const world = new World(); cmd.seedProject(world, 'Standings'); const engine = new Engine(world), power = (name: string, color: string): string => cmd.createEntity(world, { type_id: 'polity', name, color }).result;
  const a = power('Aurel', '#4a86d6'), b = power('Bryn', '#d6604e'), c = power('Cairn', '#46aa78'), map = cmd.createSpaceMap(world, 'Galaxy', 'galaxy', undefined, { ...DEFAULT_GALAXY, ...newMilkyWay() }).result as string;
  const hold = (stars: number[], entity: string, year?: number) => cmd.holdStars(world, { spaceId: map, stars, entity, mode: year === undefined ? ALWAYS : { kind: 'change', t: Y(year) } });
  /** As the tool does it: what each system becomes, from what it is then. */
  const stand = (stars: number[], as: 'occupied' | 'disputed' | 'sphere', entity: string, year: number) => cmd.holdStars(world, { spaceId: map, stars, entity: '', mode: { kind: 'change', t: Y(year) }, each: new Map(stars.map((s) => [s, standAs(heldAt(engine, map, s, Y(year)), as, entity)!])) });
  return { world, engine, a, b, c, map, hold, stand };
}
const intents = (world: World): string[] => world.all('effect').filter((f) => f.kind === 'system').map((f) => f.intent);

test('what a system can become: occupied, disputed, leaning to a power; and what makes no sense is refused', () => {
  const held: Held = { entity: 'a', standing: null }, free: Held = { entity: '', standing: null }, taken: Held = { entity: 'b', standing: { kind: 'occupied', other: 'a' } };
  assert.deepEqual(standAs(held, 'occupied', 'b'), taken); assert.equal(ownerOf(taken), 'a'); assert.deepEqual(standAs(taken, 'occupied', 'c'), { entity: 'c', standing: { kind: 'occupied', other: 'a' } }, 'another takes it from the one who occupied it: it stays its owner\'s');
  assert.deepEqual([standAs(taken, 'occupied', 'a'), standAs(taken, 'occupied', '')], [held, held], 'its owner takes it back; nobody occupies it any more'); assert.deepEqual(standAs(taken, 'held', 'b'), { entity: 'b', standing: null }, 'kept for good');
  assert.deepEqual(standAs(held, 'disputed', 'b'), { entity: 'a', standing: { kind: 'disputed', other: 'b' } }); assert.deepEqual(standAs(held, 'sphere', 'b'), { entity: 'a', standing: { kind: 'sphere', other: 'b' } }); assert.deepEqual(standAs(free, 'sphere', 'b'), { entity: '', standing: { kind: 'sphere', other: 'b' } });
  assert.deepEqual(standAs({ entity: '', standing: { kind: 'sphere', other: 'b' } }, 'sphere', ''), free);
  for (const [now, as, who] of [[free, 'occupied', 'b'], [free, 'disputed', 'b'], [held, 'disputed', 'a'], [held, 'sphere', 'a'], [held, 'occupied', 'a'], [held, 'occupied', ''], [held, 'disputed', ''], [held, 'sphere', '']] as const) assert.equal(standAs(now, as, who), null, `${JSON.stringify(now)} ${as} ${who}`);
  for (const h of [held, free, taken, standAs(held, 'disputed', 'b')!, standAs(free, 'sphere', 'b')!]) assert.deepEqual(heldBy(asKept(h)), h, 'kept with one word more, and read again');
  assert.deepEqual(heldBy({ entity: 'a' }), held); assert.deepEqual([heldBy({ entity: 'a', owner: 'a' }), heldBy({ entity: '', owner: 'a' }), heldBy({ entity: '', rival: 'a' })].map((h) => h.standing), [null, null, null], 'a word that makes no sense is none');
});

test('kept on what holdings are kept on, and dated as they are; the 3D sees who holds a system now', () => {
  const { world, engine, a, b, c, map, hold, stand } = project(); hold([S, S + 1, S + 2], a); hold([S + 3], b);
  const before = intents(world); assert.deepEqual(before.map((t) => Object.keys(JSON.parse(t))), Array(4).fill(['op', 'star', 'entity']), 'a holding is written as it always was');
  const step = stand([S, S + 1], 'occupied', b, 2100); stand([S + 2], 'disputed', c, 2100); stand([S + 9], 'sphere', c, 2120); assert.deepEqual(intents(world).slice(0, 4), before);
  assert.deepEqual([...engine.systemsAt(map, Y(2150))].sort(([p], [q]) => p - q), [[S, b], [S + 1, b], [S + 2, a], [S + 3, b]], 'who holds it now is what the 3D and an older version read');
  assert.deepEqual([2099, 2100].map((y) => heldAt(engine, map, S, Y(y))), [{ entity: a, standing: null }, { entity: b, standing: { kind: 'occupied', other: a } }]); assert.deepEqual(heldAt(engine, map, S + 7, Y(2150)), { entity: '', standing: null });
  // (the same moment again replaces that step; one step of Undo takes a whole stretch back)
  const n = intents(world).length; stand([S + 2], 'sphere', b, 2100); assert.equal(intents(world).length, n); assert.deepEqual(heldAt(engine, map, S + 2, Y(2101)).standing, { kind: 'sphere', other: b });
  world.applyDiffs(invertDiffs(step.diffs)); assert.deepEqual(heldAt(engine, map, S + 1, Y(2150)), { entity: a, standing: null });
});

test('what the map is told at a date: an occupied system\'s ground stays its owner\'s, held as long as it was theirs; the powers named in any of it', () => {
  const { world, engine, a, b, c, map, hold, stand } = project(), at = (y: number) => standsAt(world, engine, map, Y(y), holdingsAt(world, engine, map, Y(y)));
  hold([S], a, 2000); hold([S + 1], a, 2050); assert.equal(at(2060).holdings.size, 2); assert.deepEqual([at(2060).stands.size, at(2060).named.size, at(2060).ties.length], [0, 0, 0], 'nothing said, nothing told'); const plain = holdingsAt(world, engine, map, Y(2060)); assert.equal(standsAt(world, engine, map, Y(2060), plain).holdings, plain, 'the holdings as they are');
  stand([S], 'occupied', b, 2100); const t = at(2110), h = t.holdings.get(S)!; assert.deepEqual([h.owner, h.name, h.color, h.since], [a, 'Aurel', '#4a86d6', Y(2000)]); assert.deepEqual([...t.named].map(([id, q]) => [id, q.name]).sort(), [[a, 'Aurel'], [b, 'Bryn']].sort()); assert.deepEqual(t.stands.get(S), { entity: b, standing: { kind: 'occupied', other: a } });
  assert.equal(powersOf(t.holdings)[0].capital, S, 'a capital stays one while it is occupied');
  assert.deepEqual(powersOf(t.holdings, t.stands).map((p) => [p.name, p.held]), [['Aurel', 1]], 'held now: what another occupies is not'); assert.deepEqual(othersOn(t, powersOf(t.holdings)).map((p) => [p.name, p.held]), [['Bryn', 1]], 'and who occupies it, with no ground of its own, is one of the powers of a key');
  stand([S + 1], 'disputed', c, 2100); assert.deepEqual(othersOn(at(2110), powersOf(at(2110).holdings)).map((p) => [p.name, p.held]), [['Bryn', 1], ['Cairn', 0]]);
});

test('what is between two powers at a date: of a war, a neutral zone, a closed and an open border the first there is, an alliance unless they are at war', () => {
  const { world, engine, a, b, c } = project(), tie = (kind: 'war' | 'alliance' | 'neutral' | 'closed' | 'open' | 'vassal', p: string, q: string, from: number, until?: number) => cmd.relate(world, { kind, a: p, b: q, mode: { kind: 'change', t: Y(from) }, until: until ? Y(until) : null }), at = (y: number) => tiesAt(world, engine, Y(y)).map((t) => `${t.kind} ${[t.a, t.b].map((id) => world.get('entity', id)!.name).sort().join(' ')}`).sort();
  tie('alliance', b, a, 2000); tie('open', a, b, 2010); tie('war', b, a, 2020, 2030); tie('neutral', c, a, 2010); tie('closed', a, c, 2010); tie('vassal', c, b, 2000);
  assert.deepEqual(at(1999), []); assert.deepEqual(at(2005), ['alliance Aurel Bryn']); assert.deepEqual(at(2015), ['alliance Aurel Bryn', 'neutral Aurel Cairn', 'open Aurel Bryn']); assert.deepEqual(at(2025), ['neutral Aurel Cairn', 'war Aurel Bryn'], 'allies at war are drawn at war'); assert.deepEqual(at(2035), at(2015));
  for (const t of tiesAt(world, engine, Y(2025))) assert.ok(t.a < t.b, 'the two always the same way round');
});

test('a power that is deleted: what it occupied is held as before that, what was taken from it is its holder\'s, a claim and a sphere of its are gone; one step of Undo', () => {
  const { world, engine, a, b, c, map, hold, stand } = project(); hold([S, S + 1, S + 2], a); hold([S + 3], b, 2000); stand([S], 'occupied', b, 2100); stand([S + 1], 'disputed', b, 2100); stand([S + 2], 'sphere', b, 2100); stand([S + 3], 'occupied', c, 2100); stand([S + 8], 'sphere', b, 2100);
  const all = (): Held[] => [0, 1, 2, 3, 8].map((i) => heldAt(engine, map, S + i, Y(2150))), was = all(), gone = cmd.deleteEntities(world, [b]);
  assert.deepEqual(all(), [a, a, a, c, ''].map((entity) => ({ entity, standing: null }))); assert.ok(!intents(world).some((t) => t.includes(b))); world.applyDiffs(invertDiffs(gone.diffs)); assert.deepEqual(all(), was);
});

test('an event in which systems are occupied, disputed or come under an influence: both powers take part', () => {
  const { world, engine, a, b, c, map, hold } = project(); hold([S, S + 1], a); const ev = cmd.createEvent(world, { name: 'The crossing', start: Y(2100), end: Y(2100) }).result;
  cmd.holdStars(world, { spaceId: map, stars: [S, S + 1], entity: '', mode: { kind: 'new', eventId: ev }, each: new Map([[S, { entity: b, standing: { kind: 'occupied', other: a } }], [S + 1, { entity: a, standing: { kind: 'disputed', other: c } }]]) }); void engine;
  assert.deepEqual([...suggestedTakesPart(world, ev)].sort(), [a, b, c].sort());
});

// ---- the shapes, on the default Milky Way: five powers, a middle one and four round it, some systems left free

const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, ...newMilkyWay() }, scene = spaceScene({ catalogue: 'galaxy', galaxy: MILKY_WAY } as never, { day: 0, ms: 0 }, () => {}), cat = scene.cat!, R = scene.radius, reach = scene.realmReach!;
/** (Nobody's, but leaning to the east: those of its outer stretch.) */
const leaning = (s: { x: number; y: number }): boolean => { const t = Math.atan2(s.y, s.x); return t > 0.2 && t < 1 && Math.hypot(s.x, s.y) > 0.48 * R; };
const powerAt = (x: number, y: number): string => { const r = Math.hypot(x, y); return r > 0.8 * R || leaning({ x, y }) ? '' : r < 0.17 * R ? 'middle' : ['east', 'north', 'west', 'south'][Math.floor((((Math.atan2(y, x) / Math.PI) * 2 + 4) % 4))]; };
const systems = cat.stars.filter((s) => s.minor), held: HeldSystem[] = systems.flatMap((s) => { const power = powerAt(s.x, s.y); return power ? [{ id: String(s.id), x: s.x, y: s.y, power }] : []; }), out = systems.filter((s) => !powerAt(s.x, s.y)), free = out.map(({ x, y }) => ({ x, y }));
const turn = (s: { x: number; y: number }): number => Math.atan2(s.y, s.x), plain = mapGrounds(held, reach, free);
const TIES: Tie[] = [{ kind: 'war', a: 'east', b: 'south' }, { kind: 'alliance', a: 'north', b: 'west' }, { kind: 'neutral', a: 'south', b: 'west' }, { kind: 'closed', a: 'middle', b: 'north' }, { kind: 'open', a: 'east', b: 'middle' }];
/** The south's systems next to the east are occupied by the east, the north's next to it claimed by it, some of the west's lean to the middle; of those nobody holds, some lean to the east. */
const said: HeldSystem[] = held.map((s) => (s.power === 'south' && turn(s) > -1.15 ? { ...s, by: 'east' } : s.power === 'north' && turn(s) < 2 ? { ...s, rival: 'east' } : s.power === 'west' && Math.hypot(s.x, s.y) < 0.35 * R ? { ...s, sphere: 'middle' } : s));
const leans = out.filter(leaning).map((s) => ({ id: String(s.id), x: s.x, y: s.y, sphere: 'east' })), rest = out.filter((s) => !leans.some((l) => l.id === String(s.id))).map(({ x, y }) => ({ x, y })), more: GroundsAsked = { ties: TIES, leans }, all = mapGrounds(said, reach, rest, more);
const inside = (g: MapGrounds, t: { win: MapPart['win']; field: Float32Array }, x: number, y: number): number => depthAt(t as never, g.h, x / g.unit, y / g.unit), ground = (g: MapGrounds, id: string) => g.grounds.find((t) => t.id === id)!, part = (kind: MapPart['kind'], own?: string): MapPart => all.parts!.find((p) => p.kind === kind && (own === undefined || p.own === own))!;

test('with nothing said the grounds are those of before, to the point; words and relations are another state', () => {
  assert.deepEqual(Object.keys(plain), ['unit', 'h', 'grounds']); assert.deepEqual(mapGrounds(held, reach, free, { ties: [], leans: [] }), plain); assert.equal(groundsKey('g', held, reach, { ties: [], leans: [] }), groundsKey('g', held, reach));
  const keys = [held, said].flatMap((h) => [{}, { ties: TIES }, { leans }, { ties: TIES.slice(1) }].map((m) => groundsKey('g', h, reach, m))); assert.equal(new Set(keys).size, keys.length); assert.equal(groundsKey('g', [...said].reverse(), reach, { ties: [...TIES].reverse(), leans }), groundsKey('g', said, reach, more));
  // (a standing changes no border: the ground stays its owner's)
  const g = mapGrounds(said, reach, free); for (const t of g.grounds) assert.deepEqual(t.rings, ground(plain, t.id).rings);
});

test('occupied, disputed, leaning: a part of its owner\'s ground, with every system that is so in it and no other', () => {
  for (const [kind, own, other, is] of [['occupied', 'south', 'east', (s: HeldSystem) => !!s.by], ['disputed', 'north', 'east', (s: HeldSystem) => !!s.rival], ['sphere', 'west', 'middle', (s: HeldSystem) => !!s.sphere]] as const) {
    const p = part(kind, own), t = ground(all, own); assert.ok(p, `${kind}`); assert.deepEqual([p.other, p.within, p.win], [other, true, t.win]); assert.ok(p.rings.length > 0);
    let there = 0; for (const s of said) { if (s.power !== own) continue; const d = inside(all, p, s.x, s.y); if (is(s)) { assert.ok(d > 0, `${kind}: ${s.id}`); there++; } else assert.ok(d < 0, `${kind}, not ${s.id}`); } assert.ok(there > 5);
  }
  // (all of a power's systems: all of its ground, and no line within it)
  const whole = mapGrounds(held.map((s) => (s.power === 'east' ? { ...s, by: 'north' } : s)), reach, free), p = whole.parts!.find((q) => q.kind === 'occupied')!; assert.equal(p.rings.length, 0); assert.ok(p.field.every((v) => v > 0));
});

test('a sphere of influence outside all grounds: round the systems that lean, on nobody\'s ground', () => {
  const p = part('sphere', ''); assert.equal(p.other, 'east'); assert.equal(p.within, false); let alone_ = 0; for (const s of leans) { const near = inside(all, ground(all, 'east'), s.x, s.y); if (near > 0) continue; assert.ok(inside(all, p, s.x, s.y) > 0, s.id); alone_++; } assert.ok(alone_ > 10, 'those that do not stand in its own ground already'); for (const s of rest) assert.ok(inside(all, p, s.x, s.y) <= 0, 'one that leans to nobody lies in none');
  const { win, field } = p; for (let j = 0; j < win.ny; j += 3) for (let i = 0; i < win.nx; i += 3) if (field[j * win.nx + i] > all.h) for (const t of all.grounds) assert.ok(depthAt(t as never, all.h, (i + win.i0) * all.h, (j + win.j0) * all.h) < 0.5 * all.h, 'on nobody\'s ground');
  // (a power with a sphere alone, and no ground)
  const alone = mapGrounds([], reach, [], { leans }); assert.equal(alone.grounds.length, 0); assert.equal(alone.parts!.length, 1); assert.ok(alone.parts![0].field.some((v) => v > 0));
});

test('a neutral zone: a strip as wide as is set, neither\'s ground, with a line through its middle for its words', () => {
  const zone = (neutral?: number): { g: MapGrounds; p: MapPart } => { const g = neutral === undefined ? all : mapGrounds(said, reach, rest, { ...more, set: { all: { neutral } } }); return { g, p: g.parts!.find((q) => q.kind === 'neutral')! }; }, apart = (g: MapGrounds): number => { let least = Infinity; for (const r of ground(g, 'south').rings) for (let i = 0; i < r.length; i += 2) least = Math.min(least, -depthAt(ground(g, 'west') as never, g.h, r[i], r[i + 1])); return (least * g.unit) / reach; };
  const { p } = zone(); assert.deepEqual([p.own, p.other].sort(), ['south', 'west']); assert.ok(Math.abs(apart(all) - 1) < 0.15, `one reach wide with nothing set (${apart(all).toFixed(2)})`); assert.ok(Math.abs(apart(zone(2).g) - 2) < 0.25); assert.ok(apart(plain) < 0.3, 'and no wider than any gap without one'); const near = said.filter((s) => inside(all, ground(all, s.power), s.x, s.y) <= 0); assert.ok(near.length < 0.02 * said.length && near.every((s) => (s.power === 'south' || s.power === 'west') && inside(all, p, s.x, s.y) > 0), 'a system outside its own power\'s ground stands in the zone, and nowhere else');
  const l = all.lines!.find((q) => q.kind === 'neutral')!; assert.ok(l.ways.length >= 1); let deep = 0, n = 0; for (const w of l.ways) for (let i = 0; i < w.length; i += 2) { n++; if (depthAt(p as never, all.h, w[i], w[i + 1]) > 0.25 * reach / all.unit) deep++; for (const t of all.grounds) assert.ok(depthAt(t as never, all.h, w[i], w[i + 1]) < 0.3 * all.h); } assert.ok(deep > 0.8 * n, `${deep} of ${n} well inside`);
});

test('a front runs between what each of the two holds: round an occupied part, no longer along the border it is taken over', () => {
  const l = all.lines!.find((q) => q.kind === 'war')!, p = part('occupied', 'south'); assert.deepEqual([l.a, l.b], ['east', 'south']); let along_ = 0, far = 0;
  for (const w of l.ways) for (let i = 0; i < w.length; i += 2) { const cut = depthAt(p as never, all.h, w[i], w[i + 1]), own = depthAt(ground(all, 'south') as never, all.h, w[i], w[i + 1]); if (own > 0 && Math.abs(cut) < all.h) along_++; const e = depthAt(ground(all, 'east') as never, all.h, w[i], w[i + 1]); if (Math.min(Math.abs(cut), Math.abs(e)) > 2.5 * all.h) far++; } assert.ok(along_ > 10, 'it runs along the occupied part'); assert.equal(far, 0, 'and nowhere else');
  // (its left is the first of the two's side: signs that point across know whose they are)
  let left = 0, right = 0; for (const w of l.ways) for (let i = 2; i + 3 < w.length; i += 2) { const dx = w[i + 2] - w[i - 2], dy = w[i + 3] - w[i - 1], d = Math.hypot(dx, dy) || 1, x = w[i] - (dy / d) * 3 * all.h, y = w[i + 1] + (dx / d) * 3 * all.h; const e = Math.max(depthAt(ground(all, 'east') as never, all.h, x, y), Math.min(depthAt(p as never, all.h, x, y), depthAt(ground(all, 'south') as never, all.h, x, y))); if (e > 0) left++; else right++; } assert.ok(left > 6 * right, `${left} with the east on their left, ${right} without`);
  const peace = mapGrounds(said, reach, rest, { leans, ties: TIES.slice(1) }); assert.ok(!peace.lines!.some((q) => q.kind === 'war'));
  assert.ok(all.lines!.some((q) => q.kind === 'closed') && all.lines!.some((q) => q.kind === 'open'));
});

test('allies: one outline round all of them, and their border between them told from the outer one', () => {
  const p = part('allied'); assert.deepEqual(p.members, ['north', 'west']); for (const s of said) { const d = inside(all, p, s.x, s.y); if (s.power !== 'north' && s.power !== 'west') assert.ok(d < 0); else if (inside(all, ground(all, s.power), s.x, s.y) > 0) assert.ok(d > 0); }
  for (const id of ['north', 'west']) { const t = ground(all, id); let same = 0, apart = 0, n = 0; for (const r of t.rings) for (let i = 0; i < r.length; i += 2) { n++; const b = depthAt({ ...t, field: t.bloc! } as never, all.h, r[i], r[i + 1]); if (b < all.h) same++; else if (b > 2 * all.h) apart++; } assert.ok(same > 0.4 * n && apart > 0.05 * n, `${id}: ${same} of ${n} on the outer line, ${apart} within`); }
  assert.equal(ground(all, 'south').bloc, undefined);
  const tie = (a: string, b: string): Tie => ({ kind: 'alliance', a, b }), four = new Set(['a', 'b', 'c', 'd']); assert.deepEqual(alliances([tie('a', 'b'), tie('b', 'c'), tie('a', 'c')], four), [['a', 'b', 'c']], 'three all allied with each other: one'); assert.deepEqual(alliances([tie('a', 'b'), tie('b', 'c')], four), [['a', 'b'], ['b', 'c']], 'an ally\'s ally is none'); assert.deepEqual(alliances([tie('a', 'x')], four), [], 'one of them has no ground');
});

// ---- how it is drawn

test('every design says how it draws each standing, a neutral zone and the line round allies, and has a hand for every line', () => {
  for (const d of DESIGNS) {
    assert.ok(d.ground.parts, d.name); for (const k of PART_KINDS) if (k !== 'allied') assert.ok(d.ground.parts!.includes(k.toUpperCase()), `${d.name}: ${k}`); assert.match(d.ground.parts!, /return [^;]*;\s*$/, `${d.name}: what is left is the allies' line`); assert.ok(d.ground.power.some((p) => /\balone\b/.test(p.lay)), `${d.name}: a border towards an ally is weaker`);
    for (const k of ['war', 'closed', 'open', 'sphere'] as const) assert.equal(typeof d.between[k], 'function'); assert.ok(d.between.zone.size > 8);
  }
  // (and no two alike)
  assert.equal(new Set(DESIGNS.map((d) => d.ground.parts)).size, DESIGNS.length); assert.equal(new Set(DESIGNS.map((d) => d.between.war.toString())).size, DESIGNS.length);
});

test('a key names what is on the map, and only that', () => {
  assert.deepEqual(signsOn(all), ['occupied', 'disputed', 'sphere', 'war', 'allied', 'neutral', 'closed', 'open']); assert.deepEqual(signsOn(plain), []); assert.deepEqual(signsOn(null), []); assert.deepEqual(signsOn(mapGrounds(said, reach, rest)), ['occupied', 'disputed', 'sphere']);
  const taking = (drawn: string[]) => new Proxy({} as Record<string, unknown>, { get: (o, k) => o[k as string] ?? (k === 'measureText' ? (t: string) => ({ width: 6 * t.length }) : k === 'fillText' ? (t: string) => { drawn.push(t); } : k === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : () => undefined), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as CanvasRenderingContext2D;
  const base = { title: 'The Milky Way', under: '1 January 2150', date: '1 January 2150', powers: [{ name: 'Core Dominion', colour: [90, 120, 200] as [number, number, number], held: 31 }], lanes: true, lines: [{ colour: [200, 40, 40] as [number, number, number], from: 'A', to: 'B', stops: 9, round: false }], radius: 60000 }, box = { x: 0, y: 0, w: 1916, h: 1118, scale: 0.0128, size: 1 };
  for (const id of ['atlas', 'relief', 'command', 'route', 'schematic']) {
    const told = (signs?: SignKind[], has?: null): string => { const drawn: string[] = []; sheetOf(taking(drawn), designOf(id), { ...base, ...(signs ? { signs } : {}), ...(has === null ? { has } : {}) }, box)!.draw(); return drawn.join('|').toLowerCase(); };
    const every = Object.keys(SIGNS) as SignKind[], none = told(), some = told(['disputed', 'neutral']), full = told(every); for (const k of every) { const name = SIGNS[k].toLowerCase(); assert.ok(!none.includes(name), `${id}: ${name}`); assert.equal(some.includes(name), k === 'disputed' || k === 'neutral', `${id}: ${name}`); assert.ok(full.includes(name), `${id}: ${name}`); }
  }
});

test('lines on the map: marks at equal steps that stand still, one at the least; words that are never upside down, where their way is straight', () => {
  const w = wayOf([0, 0, 30, 0, 30, 40], (x, y) => [2 * x, 2 * y]); assert.equal(w.long, 140); assert.deepEqual(onWay(w, 100).map((v) => Math.round(v * 100) / 100), [60, 40, 0, 1]);
  const at = (scale: number, every: number, long = 1000): number[] => { const far: number[] = [], q = wayOf([0, 0, long, 0], (x, y) => [scale * x, scale * y]); along({ ways: [q], width: 1e6, height: 1e6 }, every, (_x, _y, _a, _b, grown, f) => { if (grown === 1) far.push(f / scale); }); return far.sort((a, b) => a - b); };
  assert.deepEqual(at(0.01, 60), [500], 'a short one has its mark in the middle'); const near = at(1, 60), nearer = at(2.1, 60); assert.ok(near.length > 7 && nearer.length > near.length); for (const f of near) assert.ok(nearer.some((g) => Math.abs(g - f) < 1e-6), 'those there stay where they are');
  const level = (points: number[]): number => { const letters = wordsOn(wayOf(points, (x, y) => [x, y]), placesOn(wayOf(points, (x, y) => [x, y]), 1000)[0], 'Neutral zone', () => 8, 2)!; for (const l of letters) assert.ok(Math.abs(l.turn) <= Math.PI / 2 + 1e-9); return letters[0].x < letters[letters.length - 1].x ? letters[0].x : NaN; };
  assert.ok(level([0, 0, 900, 0]) > 0); assert.ok(level([900, 0, 0, 0]) > 0, 'a way that runs to the left is written on to the right'); assert.equal(wordsOn(wayOf([0, 0, 50, 0], (x, y) => [x, y]), 25, 'Neutral zone', () => 8, 2), null, 'none where there is no room');
  // (the same places however near the map is)
  const bent = [0, 0, 200, 0, 260, 120, 320, 0, 700, 0], share = (s: number): number => { const q = wayOf(bent, (x, y) => [s * x, s * y]); return placesOn(q, 1e6)[0] / q.long; }; assert.ok(Math.abs(share(1) - share(3)) < 1e-9); const f = share(1) * wayOf(bent, (x, y) => [x, y]).long; assert.ok(f > 200 + 268 + 40 || f < 160, 'not over the bend');
});

test('a zone\'s name keeps clear of a lane through its zone and of the systems in it, about its middle, wherever it can', () => {
  const zone = wayOf([0, 0, 900, 0], (x, y) => [x, y]), say = (far: number) => wordsOn(zone, far, 'Neutral zone', () => 8, 2)!, lane = [[430, -200, 455, 0, 470, 200]], crowd = [[380, 2, 1.2], [402, -3, 1.2], [520, 1, 1.2]] as const, cost = (far: number, lanes = lane, signs: typeof crowd | readonly [] = []): number => lainOn(say(far), 11, lanes, 1, signs);
  assert.equal(placesOn(zone, 1000)[0], 450, 'the middle, with nothing in the way'); assert.equal(cost(450, [], []), 0); assert.ok(cost(450) >= 0.5, 'a lane through a letter'); assert.equal(cost(455 + 72 - 57, lane), cost(470), 'the same place');
  const clear = placesOn(zone, 1000, (f) => cost(f))[0]; assert.ok(clear !== 450 && cost(clear) === 0 && Math.abs(clear - 450) < 180, `clear of the lane at ${clear}`);
  const both = placesOn(zone, 1000, (f) => cost(f, lane, crowd))[0]; assert.equal(cost(both, lane, crowd), 0); assert.ok(both < 360 || both > 520, `and of the systems at ${both}`);
  const firsts = new Set<number>(); placesOn(zone, 200, (_, first) => { firsts.add(first); return 0; }); assert.deepEqual([...firsts].sort((a, b) => a - b), [2, 4], 'the one in the middle is there first');
});

test('names keep off a front and a closed border: a power\'s, a system\'s and a ring\'s distance, wherever they can stand elsewhere', () => {
  const signs: Sign[] = cat.stars.filter((s) => s.name).map((s) => ({ id: s.id, name: s.name, kind: 'system', x: s.x, y: s.y, r: 3 })), measure = (t: string, font: string): number => 0.56 * Number(/([\d.]+)px/.exec(font)![1]) * t.length, lines = all.lines!; assert.ok(barred(lines, all.unit, 100).length >= 2); assert.deepEqual(barred(lines.filter((l) => l.kind === 'neutral' || l.kind === 'open'), all.unit, 100), []);
  for (const l of barred(lines, 1, 0.7)) for (let i = 2; i < l.length; i += 2) assert.ok(Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]) < 1.1, 'points as close as is asked');
  const named = (d: (typeof DESIGNS)[number], scale: number, fronts: number[][] | undefined, some = signs, name = (id: string): string => `The ${id} realm`) => layNames({ scale, turn: 0, radius: R, size: 1, signs: some, powers: all.grounds.map((g) => ({ id: g.id, name: name(g.id) })), grounds: all, arms: [], lanes: [], ...(fronts ? { fronts } : {}), ring: { step: 5000, count: 14 }, letters: d.letters, lane: d.lanes.room, measure }), home = (1118 * 0.46) / R;
  /** How many of a map's names run across one: of the powers', of the others. */
  const across = (d: (typeof DESIGNS)[number], scale: number, keep: boolean): { powers: number; others: number; named: number } => {
    const fronts = barred(lines, all.unit, 14 / scale), n = named(d, scale, keep ? fronts : undefined), at = new Map(signs.map((s) => [s.id, s]));
    const spots = fronts.flatMap((l) => Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i] * scale, -l[2 * i + 1] * scale])), hit = (x0: number, y0: number, x1: number, y1: number): boolean => spots.some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1);
    return { powers: n.bent.filter((b) => b.letters.some((c) => hit(c.x * scale - 0.34 * b.size, -c.y * scale - 0.34 * b.size, c.x * scale + 0.34 * b.size, -c.y * scale + 0.34 * b.size))).length, named: n.beside.length, others: n.beside.filter((b) => { const s = at.get(b.id)!, h = 0.4 * d.letters.system.size; return hit(s.x * scale + b.dx, -s.y * scale + b.dy - h, s.x * scale + b.dx + b.w, -s.y * scale + b.dy + h); }).length + n.rings.filter((q) => hit(q.x * scale + q.dx, -q.y * scale + q.dy - 5, q.x * scale + q.dx + q.w, -q.y * scale + q.dy + 5)).length };
  };
  const was = { powers: 0, others: 0, named: 0 }, now = { powers: 0, others: 0, named: 0 }; for (const d of DESIGNS) for (const scale of [home, 1 / 27]) for (const [sum, keep] of [[was, false], [now, true]] as const) { const q = across(d, scale, keep); sum.powers += q.powers; sum.others += q.others; sum.named += q.named; }
  assert.ok(was.powers >= 5 && was.others >= 5, `of names that do not know of them some do (${was.powers} and ${was.others})`); assert.deepEqual([now.powers, now.others], [0, 0]); assert.ok(now.named > was.named - 20, `and as many systems are named (${now.named} of ${was.named})`);
  // (nor between two letters of a word: a front laid there through every power's name, and the names laid again)
  let through = 0, still = 0; for (const d of DESIGNS) for (const scale of [home, 1.6 * home, 1 / 27]) for (const b of named(d, scale, undefined, [], () => 'Reach').bent) {
    const [, p, q] = b.letters, x = (p.x + q.x) / 2, y = (p.y + q.y) / 2, dx = q.x - p.x, dy = q.y - p.y, front = Array.from({ length: 41 }, (_, j) => [x - (dy * (j - 20)) / 10, y + (dx * (j - 20)) / 10]);
    const cut = (l: ReadonlyArray<{ x: number; y: number }>, text: string): boolean => { let k = 0, was: { x: number; y: number } | null = null; for (const c of text) { if (c === ' ') { was = null; continue; } const at = l[k++]; if (was) { const a = was, side = (v: number[]): number => (at.x - a.x) * (v[1] - a.y) - (at.y - a.y) * (v[0] - a.x), over = (v: { x: number; y: number }): number => (v.x - x) * dx + (v.y - y) * dy; if (over(a) * over(at) < 0 && front.some((v, j) => j && side(v) * side(front[j - 1]) <= 0)) return true; } was = at; } return false; };
    assert.ok(cut(b.letters, b.text)); through++; const again = named(d, scale, [front.flat()], [], () => 'Reach').bent.find((o) => o.id === b.id); assert.ok(again, 'it is written all the same'); if (cut(again.letters, again.text)) still++;
  }
  assert.ok(through >= 75 && still <= 2, `${still} of ${through}`);
});

test('the Holdings a map draws are never those of the 3D changed', () => {
  const { world, engine, a, b, map, hold, stand } = project(); hold([S], a); stand([S], 'occupied', b, 2100); const now: Map<number, Holding> = holdingsAt(world, engine, map, Y(2110)), t = standsAt(world, engine, map, Y(2110), now); assert.equal(now.get(S)!.owner, b); assert.equal(t.holdings.get(S)!.owner, a); assert.notEqual(t.holdings, now);
});
