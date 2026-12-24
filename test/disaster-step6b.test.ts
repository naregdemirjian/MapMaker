// The overhaul's step 6, second part (D13009): missiles' looks; the look of a condition placed with the Conditions
// tool; looks of one's own, saved and given again; one strike taken out of a brushed attack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian, compare } from '../src/core-time/index.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { disasterThings, strikesOn } from '../src/domain/disaster-things.ts';
import { setStrikes } from '../src/domain/disaster-sets.ts';
import { defaultLook, strikeLook } from '../src/domain/disasters.ts';
import { activeSources, fieldSourceOf } from '../src/domain/fields.ts';
import { missileLot, missileOf, missilesOn, missileStyleChecked } from '../src/domain/missile-looks.ts';
import { setMissileLooks } from '../src/domain/missile-look-commands.ts';
import { conditionAt, conditionLookOf, conditionOf, conditionsOn, newConditionSource, outlineColourOf } from '../src/domain/condition-looks.ts';
import { setConditionLooks } from '../src/domain/condition-look-commands.ts';
import { CONDITION_LOOK, MISSILE_LOOK, deleteOwnLook, disasterLookKind, disasterWearer, giveOwnLook, lookKindOfDisaster, lookToSave, ownLookKinds, ownLooksOf, saveOwnLook, wornBy } from '../src/domain/own-looks.ts';
import { STRIKE_LOOK } from '../src/domain/strike-look-commands.ts';

const T = (h: number, m = 0) => gregorian.fromCivil({ year: 2156, month: 5, day: 1, hour: h, minute: m });
const day = (d: number) => gregorian.fromCivil({ year: 2031, month: 3, day: d });
const project = () => { const world = new World(), { spaceId } = cmd.seedProject(world, 'Step 6').result; return { world, spaceId }; };
const style = (world: World, id: string) => JSON.parse(world.get('feature', id)!.style || '{}') as Record<string, unknown>;

test('missiles: one kept from before has no look and its style is untouched; a look is given to one, to all, in one undo each', () => {
  const { world, spaceId } = project();
  cmd.missileSalvo(world, { spaceId, name: 'Old', launch: T(10), arrive: T(10, 30), flights: [{ from: [0, 0], to: [10, 10] }, { from: [0, 0], to: [12, 8] }, { from: [1, 0], to: [14, 6] }] });
  const all = missilesOn(world, spaceId);
  assert.equal(all.length, 3);
  assert.ok(all.every((m) => m.look === null), 'kept: no look named');
  assert.deepEqual(style(world, all[0].id), {}, 'and nothing written into them');
  const one = setMissileLooks(world, [all[0].id], { missile: 'realistic', trail: 2 });
  assert.deepEqual(missilesOn(world, spaceId).map((m) => m.look), ['realistic', null, null]);
  assert.deepEqual(missileOf(world, all[0].id)!.style, { missile: 'realistic', trail: 2 });
  world.applyDiffs(invertDiffs(one.diffs));
  assert.deepEqual(style(world, all[0].id), {}, 'one undo: as before');
  // All of the map, and their layer with them: the next missile drawn there follows.
  const every = setMissileLooks(world, all.map((m) => m.id), { missile: 'symbol' }, true);
  assert.equal(every.result, 3);
  assert.ok(missilesOn(world, spaceId).every((m) => m.look === 'symbol'));
  const layer = world.all('layer').find((l) => l.kind === 'line')!;
  assert.equal(JSON.parse(layer.style).missile, 'symbol');
  assert.equal(JSON.parse(layer.style).look, 'missile', 'the layer keeps what it was');
  // A setting back at its usual is not written; one out of range is held to it.
  setMissileLooks(world, [all[1].id], { head: 9, path: false });
  assert.deepEqual(missileOf(world, all[1].id)!.style, { missile: 'symbol', head: 3, path: false });
  setMissileLooks(world, [all[1].id], { head: null, path: true });
  assert.deepEqual(style(world, all[1].id), { missile: 'symbol' });
  world.applyDiffs(invertDiffs(every.diffs));
  assert.deepEqual(missileStyleChecked({ missile: 'laser', trail: 'x', ring: false }), { ring: false });
  // Each its own lot, the same whenever asked.
  assert.equal(missileLot('feat_a'), missileLot('feat_a'));
  assert.notEqual(missileLot('feat_a'), missileLot('feat_b'));
  assert.ok([0, 1, 2].every((k) => missileLot('feat_a', k) >= 0 && missileLot('feat_a', k) < 1));
  assert.throws(() => setMissileLooks(world, ['nothing'], { missile: 'symbol' }), /no longer exist/);
});

test('a salvo with looks: its missiles have theirs, and each strike it ends in is a strike as any other, with the strikes\' look', () => {
  const { world, spaceId } = project();
  cmd.missileSalvo(world, { spaceId, name: 'New', launch: T(10), arrive: T(10, 30), yieldKt: 500, look: 'realistic', strikeLook: strikeLook(defaultLook('nuclear')!, 'realistic'),
    flights: [{ from: [44.5, 40.2], to: [73, 33.7] }, { from: [44.5, 40.2], to: [67, 24.9] }, { from: [44.5, 40.2], to: [60, 30], shotDown: 0.5 }] });
  assert.deepEqual(missilesOn(world, spaceId).map((m) => m.look), ['realistic', 'realistic', 'realistic']);
  const strikes = strikesOn(world, spaceId);
  assert.equal(strikes.length, 2, 'one where each arrives; none for the one shot down');
  assert.ok(strikes.every((th) => th.look?.appearance === 'realistic' && th.size === 500 && compare(th.t!, T(10, 30)) === 0), 'things with the look, struck as the missile arrives');
  assert.deepEqual(strikes.map((th) => th.at.map((v) => Math.round(v))), [[73, 34], [67, 25]]);
  // Without the words nothing is other than before the looks.
  const { world: w2, spaceId: s2 } = project();
  cmd.missileSalvo(w2, { spaceId: s2, name: 'As ever', launch: T(10), arrive: T(10, 30), yieldKt: 500, color: '#ff0000', flights: [{ from: [0, 0], to: [10, 10] }] });
  assert.deepEqual(style(w2, missilesOn(w2, s2)[0].id), { color: '#ff0000' });
  assert.equal([...disasterThings(w2).values()].filter((th) => th.look?.appearance).length, 0);
});

function withConditions() {
  const { world, spaceId } = project();
  const layer = cmd.createLayer(world, spaceId, 'Radiation', 'field').result;
  const put = (name: string, at: [number, number], source = {}) => cmd.addFieldSource(world, { layerId: layer, name, at, mode: { kind: 'change', t: day(1) }, source: { radiusKm: 200, rise: 0, hold: 100, decay: 50, ...source } }).result;
  return { world, spaceId, layer, put };
}

test('a placed condition: found by itself (no part of a disaster), shown as colours or an outline, named on the map; one undo', () => {
  const { world, spaceId, layer, put } = withConditions();
  const a = put('Zone A', [10, 10]), b = put('Zone B', [40, 10]);
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 300, at: [80, 20], t: day(1) });
  assert.deepEqual(conditionsOn(world, spaceId).map((c) => c.id), [a, b], 'the drought\'s own conditions are not among them');
  const part = [...disasterThings(world).values()][0].parts[0].featureId;
  assert.equal(conditionOf(world, part), null);
  const type = conditionOf(world, a)!.type;
  assert.deepEqual(conditionLookOf(conditionOf(world, a)!.source, type), { shown: 'colours' });
  const one = setConditionLooks(world, [a], { shown: 'outline', name: true });
  assert.deepEqual(conditionLookOf(conditionOf(world, a)!.source, type), { shown: 'outline', name: true });
  assert.equal(conditionOf(world, a)!.source.outline, outlineColourOf(type), 'in its type\'s own colour');
  assert.equal(conditionOf(world, a)!.source.label, true);
  assert.deepEqual(conditionLookOf(conditionOf(world, b)!.source, type), { shown: 'colours' }, 'the other untouched');
  // Its colour, and back to colours: the name stays.
  setConditionLooks(world, [a], { colour: '#123456' });
  assert.deepEqual(conditionLookOf(conditionOf(world, a)!.source, type), { shown: 'outline', colour: '#123456', name: true });
  setConditionLooks(world, [a], { shown: 'colours' });
  assert.deepEqual(conditionLookOf(conditionOf(world, a)!.source, type), { shown: 'colours', name: true });
  world.applyDiffs(invertDiffs(one.diffs));
  // (The later changes were made after it: undone here only to show one step is one change.)
  assert.equal(setConditionLooks(world, [a, b], { shown: 'outline' }).result, 2);
  assert.ok(conditionsOn(world, spaceId).every((c) => c.source.outline));
  // What the tool places: the usual is the outline in the type's colour with its name; its colours when chosen so.
  const layerStyle = world.get('layer', layer)!.style;
  assert.deepEqual(newConditionSource({ radiusKm: 50 }, layerStyle), { radiusKm: 50, outline: outlineColourOf(type), label: true });
  assert.deepEqual(newConditionSource({ radiusKm: 50, outline: '' }, layerStyle), { radiusKm: 50 });
  assert.deepEqual(newConditionSource({ outline: '#112233' }, layerStyle), { outline: '#112233', label: true });
  // A source read back keeps its name's mark, and one without has none.
  assert.equal(fieldSourceOf({ label: true }, 'radiation').label, true);
  assert.equal('label' in fieldSourceOf({}, 'radiation'), false);
  // Pressed where it lies, while it is there; not where nothing is, nor before it began.
  const engine = new Engine(world);
  assert.equal(conditionAt(world, engine, spaceId, day(5), 10.3, 10.2, 20, undefined, compare), a);
  assert.equal(conditionAt(world, engine, spaceId, day(5), 40, 10.5, 20, undefined, compare), b);
  // (At the very moment a usual one begins it has no strength yet: its own place is pressed all the same.)
  const young = cmd.addFieldSource(world, { layerId: layer, name: 'Young', at: [120, -10], mode: { kind: 'change', t: day(5) } }).result!;
  const now = new Engine(world);
  assert.equal(conditionAt(world, now, spaceId, day(5), 120.05, -10, 20, undefined, compare), young);
  assert.equal(conditionAt(world, now, spaceId, day(4), 120.05, -10, 20, undefined, compare), null);
  assert.equal(conditionAt(world, engine, spaceId, day(5), 25, -30, 20, undefined, compare), null);
  assert.equal(conditionAt(world, engine, spaceId, gregorian.fromCivil({ year: 2031, month: 2, day: 1 }), 10, 10, 20, undefined, compare), null);
  assert.equal(conditionAt(world, engine, spaceId, day(5), 80, 20, 20, undefined, compare), null, 'a disaster\'s condition is the disaster\'s');
  assert.ok(activeSources(world, engine, layer, day(5), compare).length >= 2);
});

test('looks of one\'s own: saved from a disaster with a name, worn by it, given to another, deleted; a missile\'s and a condition\'s as recipes', () => {
  const { world, spaceId, put } = withConditions();
  const place = (lon: number) => { cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 300, at: [lon, 20], t: day(1), look: strikeLook(defaultLook('drought')!, 'symbol', undefined, undefined, undefined, 'drought') }); return [...disasterThings(world).values()].at(-1)!.id; };
  const a = place(20), b = place(60);
  const th = (id: string) => disasterThings(world).get(id)!;
  cmd.setDisasterLooks(world, [a], { appearance: 'realistic', style: { groundColour: '#aa8844' } });
  const kind = lookKindOfDisaster('drought')!;
  assert.equal(kind, disasterLookKind('drought'));
  assert.equal(lookKindOfDisaster('nuclear'), STRIKE_LOOK, 'a strike\'s looks are the Looks area\'s own kind');
  const saved = saveOwnLook(world, kind, 'Dust bowl', lookToSave(th(a))!, disasterWearer('drought', a));
  assert.deepEqual(ownLooksOf(world, kind).map((l) => l.name), ['Dust bowl']);
  assert.equal(wornBy(world, th(a)), saved.result, 'what it was saved from wears it');
  assert.equal(th(a).look!.style!.groundColour, '#aa8844', 'and looks as before');
  assert.equal(wornBy(world, th(b)), null);
  const given = giveOwnLook(world, saved.result, [disasterWearer('drought', b)]);
  assert.equal(th(b).look!.appearance, 'realistic');
  assert.equal(th(b).look!.style!.groundColour, '#aa8844');
  assert.equal(wornBy(world, th(b)), saved.result);
  world.applyDiffs(invertDiffs(given.diffs));
  assert.equal(th(b).look!.appearance, 'symbol', 'one undo');
  giveOwnLook(world, saved.result, [disasterWearer('drought', b)]);
  // A look of another kind is not this kind's.
  assert.equal(ownLooksOf(world, disasterLookKind('flood')).length, 0);
  // Deleted: what wore it keeps how it looks.
  assert.equal(deleteOwnLook(world, saved.result).result, 2);
  assert.equal(ownLooksOf(world, kind).length, 0);
  assert.equal(th(b).look!.style!.groundColour, '#aa8844');
  assert.equal(wornBy(world, th(b)), null);
  // A missile's look: a recipe, the missile's own from then on.
  cmd.missileSalvo(world, { spaceId, name: 'M', launch: T(10), arrive: T(11), look: 'symbol', flights: [{ from: [0, 0], to: [10, 10] }, { from: [0, 0], to: [12, 8] }] });
  const [m1, m2] = missilesOn(world, spaceId);
  setMissileLooks(world, [m1.id], { missile: 'realistic', trail: 2.5, launch: false });
  const ml = saveOwnLook(world, MISSILE_LOOK, 'Long trail', missileOf(world, m1.id)!.style);
  giveOwnLook(world, ml.result, [{ on: 'feature', id: m2.id }]);
  assert.deepEqual(missileOf(world, m2.id)!.style, { missile: 'realistic', trail: 2.5, launch: false });
  // A condition's.
  const c1 = put('Zone A', [10, -10]), c2 = put('Zone B', [40, -10]);
  setConditionLooks(world, [c1], { shown: 'outline', colour: '#00aaff', name: true });
  const cl = saveOwnLook(world, CONDITION_LOOK, 'Blue line', conditionLookOf(conditionOf(world, c1)!.source, 'radiation'));
  giveOwnLook(world, cl.result, [{ on: 'feature', id: c2 }]);
  assert.deepEqual(conditionLookOf(conditionOf(world, c2)!.source, 'radiation'), { shown: 'outline', colour: '#00aaff', name: true });
  assert.deepEqual(ownLooksOf(world, CONDITION_LOOK).map((l) => l.name), ['Blue line']);
  // Our kinds for a list: every disaster's but the strike's, missiles', conditions'; each with a plain name.
  const kinds = ownLookKinds();
  assert.deepEqual(kinds.map((k) => k.kind.id), ['disaster-earthquake', 'disaster-volcano', 'disaster-flood', 'disaster-wildfire', 'disaster-meteor', 'disaster-drought', 'disaster-accident', 'missile', 'condition']);
  assert.ok(kinds.every((k) => k.name.length > 3));
});

test('one strike taken out of a brushed attack: a thing of its own at its place, size and moment; the rest one thing, each as it was; one undo', () => {
  const { world, spaceId } = project();
  const id = (() => { cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: 100, most: 5000, path: [[10, 40], [30, 45]], widthKm: 300, count: 40, spreadDays: 2, t: day(1), seed: 11, look: strikeLook(defaultLook('nuclear')!, 'symbol') }); return [...disasterThings(world).values()][0].id; })();
  const set = () => disasterThings(world).get(id)!;
  const before = setStrikes(set().set!), j = 7;
  const rows = (s: ReturnType<typeof setStrikes>) => Array.from({ length: s.n }, (_, k) => [s.lon[k], s.lat[k], s.kt[k], s.delay[k], s.seed[k]].join(','));
  const was = rows(before);
  const out = cmd.takeFromSet(world, id, j);
  const after = setStrikes(set().set!);
  assert.equal(set().set!.count, 39);
  assert.equal(after.n, 39);
  assert.deepEqual(rows(after), was.filter((_, k) => k !== j), 'every other as it was: place, size, moment and lot');
  assert.equal(after.span, before.span, 'played over the same seconds');
  const one = disasterThings(world).get(out.result)!;
  assert.ok(!one.set && one.kind === 'nuclear' && one.look?.appearance === 'symbol');
  assert.ok(Math.abs(one.at[0] - before.lon[j]) < 1e-9 && Math.abs(one.at[1] - before.lat[j]) < 1e-9);
  assert.ok(Math.abs(one.size - before.kt[j]) < 1e-3 * before.kt[j]);
  assert.equal(one.parts[0].source.seed, before.seed[j], 'by the lot it had in the set');
  assert.ok(Math.abs(((one.t!.day - set().t!.day) + (one.t!.ms - set().t!.ms) / 86_400_000) - before.delay[j]) < 1e-6, 'at its own moment');
  assert.equal(strikesOn(world, spaceId).length, 2);
  // The conditions of the set pass it over too.
  const engine = new Engine(world), part = set().parts[0];
  assert.equal(activeSources(world, engine, part.layerId, day(20), compare).filter((a) => a.id.startsWith(`${part.featureId}#`)).length <= 39, true);
  // It is changed and deleted by itself.
  cmd.setDisasterLooks(world, [one.id], { appearance: 'realistic' });
  assert.equal(set().look!.appearance, 'symbol');
  cmd.removeDisaster(world, one.id);
  assert.equal(setStrikes(set().set!).n, 39, 'the rest stay');
  // A second one, then both undone in turn: the set whole again.
  const second = cmd.takeFromSet(world, id, 0);
  assert.equal(setStrikes(set().set!).n, 38);
  assert.deepEqual(set().set!.scatter.out, [0, j]);
  world.applyDiffs(invertDiffs(second.diffs));
  assert.equal(setStrikes(set().set!).n, 39);
  assert.throws(() => cmd.takeFromSet(world, id, 99), /not among them/);
  assert.throws(() => cmd.takeFromSet(world, out.result, 0), /no longer exists|not many/);
});
