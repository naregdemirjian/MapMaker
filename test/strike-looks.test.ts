// (D7007) The looks of nuclear strikes with names: made, given, changed with what a strike has of its own kept, taken
// off, deleted, undone; for strikes, brushed attacks and every new strike. Strikes kept from before never change alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { STRIKE_LOOK, USUAL_STRIKE, isStrikeLook, projectStrikeLook, setProjectStrikeLook, strikeLookOf, strikeLookWith, strikeOf, strikeSettingsIn, strikeWearer, strikesWearing, wholeStrikeLook, wornStrikeLook, type StrikeLook } from '../src/domain/strike-look-commands.ts';
import { changeNamedLook, copyNamedLook, deleteNamedLook, lookNamed, looksOf, makeLook, ownWay, takeLookOff, wearLook, wearersOf } from '../src/domain/looks-store.ts';
import { defaultLook, strikeLook } from '../src/domain/disasters.ts';
import { disasterThings } from '../src/domain/disaster-things.ts';
import { gregorian } from '../src/core-time/index.ts';

const t0 = gregorian.parse('2000-01-01')!.instant;
const named = strikeLook(defaultLook('nuclear'), 'symbol');
function project(n = 3, look = named) {
  const world = new World(), spaceId = cmd.seedProject(world, 'P').result.spaceId as string;
  for (let i = 0; i < n; i++) cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, at: [(i % 60) * 2 - 60, Math.floor(i / 60) * 3], t: t0, seed: i + 1, look });
  return { world, spaceId, ids: [...disasterThings(world).keys()] };
}
const has = (w: World, id: string) => strikeLookOf(strikeOf(w, id)!.look)!;
const all = (w: World) => JSON.stringify([w.all('feature').map((f) => [f.id, f.style]).sort(), w.all('meta').filter((r) => r.key !== 'created_at').sort((a, b) => a.key.localeCompare(b.key))]);
const first: StrikeLook = { appearance: 'realistic', extras: { smoke: true }, style: { playSeconds: 12, parts: { cloud: 1.5 }, cloudColour: '#ddccbb' } };

test('a look given makes a strike as it says and nothing else, whatever it had', () => {
  const { world, ids } = project(2);
  cmd.setDisasterLooks(world, [ids[0]], { appearance: 'rings', extras: { fallout: true }, style: { parts: { fires: 0 }, ringsShown: { light: false }, sign: 'dot' } });
  const id = makeLook(world, STRIKE_LOOK, 'First strike', first).result;
  wearLook(world, id, ids.map(strikeWearer));
  for (const x of ids) { assert.deepEqual(has(world, x), first); assert.equal(wornStrikeLook(world, x), id); }
  assert.deepEqual(strikesWearing(world, wearersOf(world, id)), { n: 2, every: false });
  assert.deepEqual(strikeLookWith({ appearance: 'rings', extras: { zone: true }, style: { ringColours: { light: '#112233' } } }, wholeStrikeLook(first, null)), first);
});

test('changed in one place all follow, what one has by hand stays; as the look again; each undone to the letter', () => {
  const { world, ids } = project(3), id = makeLook(world, STRIKE_LOOK, 'First strike', first, strikeWearer(ids[0])).result;
  // (Made from what was designed: worn at once.)
  assert.equal(wornStrikeLook(world, ids[0]), id);
  wearLook(world, id, ids.map(strikeWearer));
  cmd.setDisasterLooks(world, [ids[1]], { style: { parts: { cloud: 0.4 } } });
  assert.equal(wornStrikeLook(world, ids[1]), id, 'changed by hand in its own Properties, it wears the look still');
  assert.ok(ownWay(STRIKE_LOOK, first, has(world, ids[1])) && !ownWay(STRIKE_LOOK, first, has(world, ids[0])));
  const before = all(world), next = strikeLookWith(first, { extras: { zone: true }, style: { parts: { cloud: 2, fires: 0 }, playSeconds: undefined } });
  const r = changeNamedLook(world, id, next);
  assert.deepEqual(has(world, ids[0]), next);
  assert.deepEqual(has(world, ids[1]), strikeLookWith(next, { style: { parts: { cloud: 0.4 } } }));
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(all(world), before);
  // (Changed on the one with its own way: it takes what was set there.)
  changeNamedLook(world, id, next, { at: strikeWearer(ids[1]), settings: strikeSettingsIn({ style: { parts: { cloud: 2 } } }) });
  assert.deepEqual(has(world, ids[1]), next);
  cmd.setDisasterLooks(world, [ids[1]], { extras: { smoke: false } });
  wearLook(world, id, [strikeWearer(ids[1])]);
  assert.deepEqual(has(world, ids[1]), next);
});

test('taken off or deleted, a strike keeps how it looks', () => {
  const { world, ids } = project(2), id = makeLook(world, STRIKE_LOOK, 'A', first).result, copy = copyNamedLook(world, id).result;
  wearLook(world, id, [strikeWearer(null), ...ids.map(strikeWearer)]);
  takeLookOff(world, id, strikeWearer(ids[0]));
  assert.deepEqual([wornStrikeLook(world, ids[0]), has(world, ids[0])], [null, first]);
  const before = all(world), r = deleteNamedLook(world, id);
  assert.equal(r.result, 2);
  assert.deepEqual([wornStrikeLook(world, ids[1]), has(world, ids[1]), projectStrikeLook(world)], [null, first, first]);
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(all(world), before);
  assert.deepEqual(looksOf(world, STRIKE_LOOK).map((l) => [l.id, l.name]), [[id, 'A'], [copy, 'A 2']]);
  assert.ok(isStrikeLook(lookNamed(world, id)));
});

test('what new strikes get is the project\'s; those there stay, one kept from before the looks too', () => {
  const { world, spaceId, ids } = project(1, defaultLook('nuclear'));
  assert.equal(strikeLookOf(strikeOf(world, ids[0])!.look), null);
  const was = JSON.stringify(world.all('feature'));
  assert.equal(projectStrikeLook(world), null);
  const id = makeLook(world, STRIKE_LOOK, 'A', first).result;
  wearLook(world, id, [strikeWearer(null)]);
  assert.deepEqual(projectStrikeLook(world), first);
  changeNamedLook(world, id, USUAL_STRIKE);
  assert.deepEqual([projectStrikeLook(world), wornStrikeLook(world, null)], [USUAL_STRIKE, id]);
  setProjectStrikeLook(world, first);
  assert.equal(wornStrikeLook(world, null), null);
  assert.equal(JSON.stringify(world.all('feature')), was);
  setProjectStrikeLook(world, null);
  assert.equal(world.get('meta', 'strike_look'), undefined);
  // (An attack brushed at once is one thing that wears it, and counts as many as it holds.)
  cmd.addDisasterScatter(world, { spaceId, disaster: 'nuclear', least: 100, most: 1000, path: [[10, 10], [20, 12]], widthKm: 500, count: 40, spreadDays: 1, t: t0, look: named });
  const set = [...disasterThings(world).values()].find((th) => th.set)!;
  wearLook(world, id, [strikeWearer(set.id)]);
  assert.deepEqual([has(world, set.id), strikesWearing(world, wearersOf(world, id)).n], [USUAL_STRIKE, 40]);
});

test('a look worn by 300 strikes changed on all: well under half a second', () => {
  const { world, ids } = project(300), id = makeLook(world, STRIKE_LOOK, 'A', first).result;
  wearLook(world, id, ids.map(strikeWearer));
  // (A tenth of them each with something of its own.)
  ids.slice(0, 30).forEach((x, i) => cmd.setDisasterLooks(world, [x], { style: { playSeconds: 5 + i } }));
  const t = performance.now();
  changeNamedLook(world, id, { ...first, style: { cloudColour: '#ffeecc' } });
  const ms = performance.now() - t;
  if (process.env.SAY) console.log(`300 strikes: ${ms.toFixed(0)} ms`);
  assert.ok(ms < 500, `${ms.toFixed(0)} ms`);
  assert.deepEqual(has(world, ids[29]).style, { cloudColour: '#ffeecc', playSeconds: 34 });
});

test('its look taken off (D13004), a strike is one from before again and wears none; another kind of disaster is no strike', () => {
  const { world, spaceId, ids } = project(2), id = makeLook(world, STRIKE_LOOK, 'First strike', first, strikeWearer(ids[0])).result;
  // (As it is kept once taken off: every condition's tag without the look.)
  const bare = structuredClone(world.rows('feature').filter((f) => (f.style ?? '').includes(ids[0])));
  world.applyDiffs(bare.map((f) => { const st = JSON.parse(f.style!); const { appearance: _a, extras: _e, style: _s, wears: _w, ...rest } = st.disaster.look; return { table: 'feature' as const, before: f, after: { ...f, style: JSON.stringify({ ...st, disaster: { ...st.disaster, look: rest } }) } }; }));
  assert.equal(strikeLookOf(strikeOf(world, ids[0])!.look), null);
  assert.equal(wornStrikeLook(world, ids[0]), null);
  assert.equal(wearersOf(world, id).length, 0);
  wearLook(world, id, [strikeWearer(ids[0])]);
  assert.deepEqual(has(world, ids[0]), first, 'given one again');
  cmd.addDisaster(world, { spaceId, disaster: 'flood', size: 5, at: [8, 40], t: t0, seed: 9, look: strikeLook(defaultLook('flood'), 'symbol', {}, {}, undefined, 'flood') });
  const flood = [...disasterThings(world).values()].find((x) => x.kind === 'flood')!.id;
  assert.equal(strikeOf(world, flood), null);
  const styles = () => JSON.stringify(world.all('feature').map((f) => [f.id, f.style]).sort()), was = styles();
  assert.deepEqual(strikesWearing(world, wearersOf(world, id)), { n: 1, every: false });
  try { wearLook(world, id, [strikeWearer(flood)]); } catch { /* refused */ }
  assert.ok(styles() === was, 'a flood takes no look of a strike');
});
