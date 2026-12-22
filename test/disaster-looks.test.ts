// The ready-made looks of a nuclear strike (D13001, the disasters overhaul's step 1): Symbol, Realistic, Rings. A new
// strike has no smoke and no fallout; its look changes in one command and one undo, for one, for all on a map or for
// some; a strike kept from before is planned and stored as before until it is given a look; the seconds of the
// Realistic look and each strike's lot are plain arithmetic, the same whenever asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { planDisaster, DISASTERS, defaultLook, oldLook, lookChecked, strikeLook, strikeLookAfter, nuclearRings, type DisasterLook } from '../src/domain/disasters.ts';
import { appearanceChecked, signSize, staysAt, firesAt, strikeLot, strikeMoment, signArrival, yieldText, SIGN_SIZE, STRIKE_SECONDS } from '../src/domain/disaster-looks.ts';
import { disasterThings, disasterAt, strikesOn, burntKm } from '../src/domain/disaster-things.ts';
import { gregorian, compare } from '../src/core-time/index.ts';

const staged: DisasterLook = { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false };

async function project() {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Looks').result;
  const t = gregorian.fromCivil({ year: 2031, month: 3, day: 14 });
  const shown = (id: string) => disasterThings(world).get(id)!.parts.filter((p) => !p.source.hidden).map((p) => p.type).sort();
  return { world, cmd, invertDiffs, spaceId, t, shown };
}

test('disasters without a look named are planned exactly as before the ready-made looks (pinned from the sources before D13001)', () => {
  const cases: Array<[string, number, number, unknown]> = [];
  for (const d of DISASTERS) cases.push([d.id, d.size.value, 60, defaultLook(d.id)], [d.id, d.size.value, 60, undefined], [d.id, d.size.max, 200, oldLook(d.id)]);
  for (const kt of [15, 1000, 50000]) cases.push(['nuclear', kt, 60, staged], ['nuclear', kt, 135, { ...staged, burst: 'ground', rings: true, zones: true, air: true }], ['nuclear', kt, 0, { wind: 'steady', ground: 'land' }], ['nuclear', kt, 0, { ...staged, flat: true }]);
  const text = JSON.stringify(cases.map(([id, size, wind, look]) => [lookChecked(look ?? null), planDisaster(id as 'nuclear', size, wind, (look ?? undefined) as DisasterLook | undefined)]));
  assert.equal(cases.length, 39);
  assert.equal(createHash('sha256').update(text).digest('hex'), '89254f0746497db56ff5f072e4ee0bcd715510f28176348c406f057bdcc36a44');
});

test('a look is stored only where it differs from the usual; none on a flat map; a strike kept from before has none', () => {
  assert.deepEqual(appearanceChecked({}), {}, 'no look named: nothing');
  assert.deepEqual(appearanceChecked({ appearance: 'hologram' }), {}, 'an unknown look: nothing');
  assert.deepEqual(appearanceChecked({ appearance: 'symbol', extras: { smoke: false, zone: true, more: true }, style: { sign: 'trefoil', size: SIGN_SIZE, colour: '#FFD23C', byYield: true } }), { appearance: 'symbol', extras: { zone: true } });
  assert.deepEqual(appearanceChecked({ appearance: 'rings', style: { sign: 'cloud', size: 500, colour: 'red', stays: 7, ringNames: false, trueSize: true, yieldText: false, byYield: false } }).style, { sign: 'cloud', size: 72, byYield: false, stays: 7, yieldText: false, trueSize: true, ringNames: false });
  assert.equal(lookChecked({ ...staged, appearance: 'realistic', flat: true })!.appearance, undefined, 'flat maps keep the looks of before');
  assert.equal(lookChecked({ ...staged })!.appearance, undefined);
  const look = strikeLook(staged);
  assert.deepEqual([look.appearance, look.rings, look.zones, look.burst, look.extras, look.style], ['symbol', false, false, 'air', undefined, undefined], 'a new strike: a Symbol, nothing else switched on');
  // A setting put back to its usual value, or switched off, is not carried along from the look before.
  const tuned = strikeLook(staged, 'symbol', { zone: true, name: true }, { sign: 'burst', size: 40 });
  const back = strikeLookAfter({ kind: 'nuclear', look: tuned }, { extras: { zone: false, name: false }, style: { sign: undefined, size: undefined } });
  assert.deepEqual([back.appearance, back.extras, back.style], ['symbol', undefined, undefined]);
  assert.deepEqual(strikeLookAfter({ kind: 'nuclear', look: tuned }, { appearance: 'rings' }).style, { sign: 'burst', size: 40 }, 'another look keeps the settings');
  // One kept from before: Rings if it was drawn as map rings, else a Symbol; its danger zone carried along.
  assert.equal(strikeLookAfter({ kind: 'nuclear', look: { ...staged, rings: true, zones: true } }, {}).appearance, 'rings');
  assert.deepEqual(strikeLookAfter({ kind: 'nuclear', look: { ...staged, rings: true, zones: true } }, {}).extras, { zone: true });
  assert.equal(strikeLookAfter({ kind: 'nuclear', look: null }, {}).appearance, 'symbol');
});

test('a new strike with a look shows no smoke, no fallout and no radiation: every condition of it is hidden unless chosen', () => {
  for (const burst of ['air', 'ground'] as const) for (const a of ['symbol', 'realistic', 'rings'] as const) {
    const plan = planDisaster('nuclear', 1000, 60, strikeLook({ ...staged, burst }, a));
    assert.deepEqual(plan.sources.filter((s) => !s.source.hidden).map((s) => s.type), [], `${a}, ${burst}: nothing drawn as a condition`);
    assert.ok(plan.sources.some((s) => s.type === 'fallout') && plan.sources.some((s) => s.type === 'haze'), 'its fallout and smoke are there to switch on');
  }
  const withFallout = planDisaster('nuclear', 1000, 60, strikeLook(staged, 'symbol', { fallout: true }));
  assert.deepEqual(withFallout.sources.filter((s) => !s.source.hidden).map((s) => s.type), ['fallout']);
  assert.equal(withFallout.sources.find((s) => s.type === 'fallout')!.source.ground, 'land', 'fallout lies on the land only');
  const withSmoke = planDisaster('nuclear', 1000, 60, strikeLook(staged, 'realistic', { smoke: true }));
  assert.deepEqual(withSmoke.sources.filter((s) => !s.source.hidden).map((s) => s.type), ['haze']);
  // The plan before is still all there under the look (the same parts in the same order), so that a strike's parts keep their numbers.
  const before = planDisaster('nuclear', 1000, 60, staged), after = planDisaster('nuclear', 1000, 60, strikeLook(staged));
  assert.deepEqual(after.sources.slice(0, before.sources.length).map((s) => s.type), before.sources.map((s) => s.type));
  // (D13002) Many with a brush and a look named are one thing drawn by the map itself, its fallout and smoke too when
  // chosen: their three conditions of before are kept (the recipe lives in them) and none is shown.
  const many = planDisaster('nuclear', 300, 60, { wind: 'steady', ground: 'all', ...appearanceChecked({ appearance: 'symbol' }) });
  assert.deepEqual(many.sources.map((s) => [s.type, !!s.source.hidden]), [['damage', true], ['fire', true], ['radiation', true]]);
  const manyFallout = planDisaster('nuclear', 300, 60, { wind: 'steady', ground: 'all', ...appearanceChecked({ appearance: 'symbol', extras: { fallout: true } }) });
  assert.ok(manyFallout.sources.every((s) => s.source.hidden));
  // Without a look named (a flat map's, or one kept from before) they are the three conditions of before, shown.
  assert.deepEqual(planDisaster('nuclear', 300, 60, { wind: 'steady', ground: 'all' }).sources.map((s) => !!s.source.hidden), [false, false, false]);
});

test('the look changes in one command and one undo: for one strike, for all on the map, for some', async () => {
  const { world, cmd, invertDiffs, spaceId, t, shown } = await project();
  const place = (lon: number, look?: DisasterLook) => { cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [lon, 45], t, seed: 7 + lon, ...(look ? { look } : {}) }); return [...disasterThings(world).values()].at(-1)!.id; };
  const a = place(1, strikeLook(staged)), b = place(2, strikeLook(staged)), c = place(3, strikeLook(staged));
  assert.deepEqual(strikesOn(world, spaceId).map((th) => th.id), [a, b, c]);
  assert.deepEqual([a, b, c].map(shown), [[], [], []], 'new strikes: no condition drawn');
  const looks = () => [a, b, c].map((id) => disasterThings(world).get(id)!.look!.appearance);
  // One.
  const one = cmd.setDisasterLooks(world, [a], { appearance: 'realistic' });
  assert.equal(one.result, 1);
  assert.deepEqual(looks(), ['realistic', 'symbol', 'symbol']);
  assert.deepEqual(shown(a), [], 'still no smoke or fallout');
  world.applyDiffs(invertDiffs(one.diffs));
  assert.deepEqual(looks(), ['symbol', 'symbol', 'symbol'], 'one undo takes it back');
  // All on the map.
  const all = cmd.setDisasterLooks(world, strikesOn(world, spaceId).map((th) => th.id), { appearance: 'rings' });
  assert.equal(all.result, 3);
  assert.equal(all.label, 'Look of 3 nuclear strikes');
  assert.deepEqual(looks(), ['rings', 'rings', 'rings']);
  world.applyDiffs(invertDiffs(all.diffs));
  assert.deepEqual(looks(), ['symbol', 'symbol', 'symbol']);
  // Some; what is shown with a look switched on and off; a setting.
  cmd.setDisasterLooks(world, [a, c, c], { appearance: 'realistic', extras: { fallout: true }, style: { stays: 365.25 } });
  assert.deepEqual(looks(), ['realistic', 'symbol', 'realistic']);
  assert.deepEqual([shown(a), shown(b), shown(c)], [['fallout'], [], ['fallout']]);
  assert.equal(disasterThings(world).get(c)!.look!.style!.stays, 365.25);
  cmd.setDisasterLooks(world, [a], { extras: { fallout: false, smoke: true } });
  assert.deepEqual(shown(a), ['haze']);
  // A part switched on by hand under "More settings" stays when the look changes again.
  const th = disasterThings(world).get(b)!, ruins = th.parts.find((p) => p.type === 'damage')!;
  cmd.showDisasterPart(world, b, ruins.part, true);
  cmd.setDisasterLooks(world, [b], { appearance: 'rings', style: { ringNames: false } });
  assert.deepEqual(shown(b), ['damage'], 'what was shown by hand is left as it is');
  // Its yield changed: still a look, still nothing unasked.
  cmd.updateDisaster(world, a, { size: 300 });
  const a2 = disasterThings(world).get(a)!;
  assert.deepEqual([a2.size, a2.look!.appearance, a2.look!.extras, shown(a)], [300, 'realistic', { smoke: true }, ['haze']]);
  assert.throws(() => cmd.setDisasterLooks(world, ['nothing'], { appearance: 'symbol' }), /No nuclear strike/);
  // Another kind is left alone.
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 500, at: [20, 40], t });
  const drought = [...disasterThings(world).values()].at(-1)!;
  assert.throws(() => cmd.setDisasterLooks(world, [drought.id], { appearance: 'symbol' }), /No nuclear strike/);
});

test('a strike kept from before is stored and found as before until it is given a look by its one command, and one undo brings it back', async () => {
  const { world, cmd, invertDiffs, spaceId, t, shown } = await project();
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [5, 45], t, seed: 4321, look: staged });
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 100, windDeg: 60, at: [8, 45], t, seed: 99, look: { ...staged, rings: true, zones: true } });
  const [kept, ringed] = [...disasterThings(world).values()];
  const rows = () => JSON.stringify(world.all('feature').map((f) => [f.id, JSON.stringify(f)]).sort((x, y) => (String(x[0]) < String(y[0]) ? -1 : 1)));
  const before = rows(), shownBefore = shown(kept.id);
  assert.equal(kept.look!.appearance, undefined);
  assert.ok(shownBefore.includes('radiation') && shownBefore.includes('smoke'), 'kept: its conditions as before');
  // Its other settings changed: it stays one from before.
  cmd.updateDisaster(world, kept.id, { windDeg: 90 });
  assert.equal(disasterThings(world).get(kept.id)!.look!.appearance, undefined);
  cmd.updateDisaster(world, kept.id, { windDeg: 60 });
  assert.equal(rows(), before, 'and back: stored exactly as it was');
  // The one button: every kept strike on the map given the new look.
  const given = cmd.setDisasterLooks(world, [kept.id, ringed.id], {});
  const now = (id: string) => disasterThings(world).get(id)!;
  assert.deepEqual([now(kept.id).look!.appearance, now(ringed.id).look!.appearance], ['symbol', 'rings']);
  assert.deepEqual(now(ringed.id).look!.extras, { zone: true }, 'its danger zone is kept');
  assert.deepEqual([shown(kept.id), shown(ringed.id)], [[], []], 'their smoke and fallout are switched off');
  assert.deepEqual([now(kept.id).look!.rings, now(ringed.id).look!.zones], [false, false], 'the rings and zones of before are not drawn beside the new ones');
  world.applyDiffs(invertDiffs(given.diffs));
  assert.equal(rows(), before, 'one undo: exactly as before');
});

test('found under the pointer by its look: a sign by its size, rings within the outer ring, burnt ground within its reach', async () => {
  const { world, cmd, spaceId, t } = await project();
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [5, 45], t, seed: 1, look: strikeLook(staged) });
  const th = [...disasterThings(world).values()][0], later = { day: t.day + 1, ms: 0 }, R = 6371.0088;
  // (A degree of latitude is 111.2 km.)
  const at = (km: number, near: number, when = later) => disasterAt(world, spaceId, when, 5, 45 + km / 111.195, near, R, compare);
  assert.equal(at(0, 2), th.id);
  assert.equal(at(2.5, 2), th.id, 'a sign is larger than a point: found a little beside its middle');
  assert.equal(at(12, 2), null, 'a Symbol is its sign, not its reach on the ground');
  assert.equal(at(0, 2, { day: t.day - 1, ms: 0 }), null, 'not before it strikes');
  cmd.setDisasterLooks(world, [th.id], { appearance: 'rings' });
  const outer = nuclearRings(1000, 'air')[0].km;
  assert.equal(at(outer - 1, 0.5), th.id);
  assert.equal(at(outer + 2, 0.5), null);
  cmd.setDisasterLooks(world, [th.id], { appearance: 'realistic' });
  assert.equal(at(burntKm(1000, 'air') - 0.5, 0.2), th.id);
  assert.equal(at(burntKm(1000, 'air') + 1, 0.2), null);
  cmd.setDisasterLooks(world, [th.id], { extras: { zone: true } });
  assert.equal(at(outer - 1, 0.2), th.id, 'within its danger zone while that stands');
  cmd.setDisasterLooks(world, [th.id], { extras: { zone: false }, style: { stays: 7 } });
  assert.equal(at(3, 0.2, { day: t.day + 3, ms: 0 }), th.id);
  assert.equal(at(3, 0.2, { day: t.day + 30, ms: 0 }), null, 'its ground is not found once its look has gone');
  assert.equal(at(0, 2, { day: t.day + 30, ms: 0 }), th.id, 'its place still is, as any disaster\'s');
});

test('the seconds of the Realistic look and each strike\'s lot: the same whenever asked, each part in its turn, only what stays at the end', () => {
  const lot = strikeLot(4321);
  assert.deepEqual(strikeLot(4321), lot, 'the same lot twice');
  assert.deepEqual(JSON.stringify(strikeMoment(2.4, lot)), JSON.stringify(strikeMoment(2.4, strikeLot(4321))), 'the same moment twice: a frame of a film is the same whenever it is made');
  const lots = Array.from({ length: 200 }, (_, i) => strikeLot(1000 + i));
  assert.ok(new Set(lots.map((l) => `${l.cloud}|${l.burn}|${l.turn.toFixed(2)}`)).size > 190, 'neighbours are not alike');
  assert.equal(new Set(lots.map((l) => l.cloud)).size, 8);
  for (const l of lots) assert.ok(l.pace >= 0.8 && l.pace <= 1.2 && l.scale >= 0.88 && l.scale <= 1.14 && l.fires >= 10 && l.fires <= 23 && l.turn >= 0 && l.turn < 2 * Math.PI);
  const plain = { pace: 1, reach: 5, stretch: 0.5 }, at = (sec: number) => strikeMoment(sec, plain);
  assert.ok(at(0.1).flash && at(0.1).fireball && !at(0.1).shock && !at(0.1).cloud, 'first the flash and the fireball');
  assert.ok(!at(1).flash && at(1).fireball && at(1).shock, 'then the shock wave runs out');
  assert.ok(at(1).shock!.radius < at(3).shock!.radius && at(3).shock!.radius <= 14);
  assert.ok(!at(5).fireball && !at(5).shock && at(5).cloud, 'then the cloud from above');
  assert.ok(at(3).cloud!.radius < at(6).cloud!.radius && at(6).cloud!.alpha === 1 && at(15).cloud!.alpha < 0.6, 'it rises, then thins');
  assert.deepEqual([at(0.2).ground, at(5).ground, at(5).fires], [0, 1, 1], 'the burnt ground comes in under them');
  for (const end of [20, 200, Infinity]) assert.deepEqual(at(end), { flash: null, fireball: null, shock: null, cloud: null, ground: 1, fires: 1 }, 'at the end, and where no clock runs: only what stays');
  assert.deepEqual(strikeMoment(-1, plain).ground, 0);
  assert.ok(strikeMoment(STRIKE_SECONDS, { pace: 0.8, reach: 5, stretch: 0 }).cloud === null, 'over by then at the slowest pace');
  // Fires die down over days; a look stays as long as chosen.
  assert.deepEqual([firesAt(0), firesAt(0.2), firesAt(30)], [1, 1, 0]);
  assert.ok(firesAt(1) > firesAt(3) && firesAt(3) > 0);
  assert.deepEqual([staysAt(undefined, 1e6), staysAt({ stays: 7 }, 3), staysAt({ stays: 7 }, 7), staysAt({ stays: 7 }, -1)], [1, 1, 0, 0]);
  assert.ok(staysAt({ stays: 7 }, 6.5) > 0 && staysAt({ stays: 7 }, 6.5) < 1, 'fading out at the end of its stay');
  // The sign: a megaton at the size chosen, larger for a larger yield within bounds, or all one size; arriving in a second.
  assert.equal(signSize(undefined, 1000), SIGN_SIZE);
  assert.ok(signSize(undefined, 15) < signSize(undefined, 1000) && signSize(undefined, 50000) > SIGN_SIZE && signSize(undefined, 50000) <= 2.1 * SIGN_SIZE);
  assert.equal(signSize({ size: 40, byYield: false }, 15), 40);
  assert.deepEqual(signArrival(Infinity), { scale: 1, glow: 1, ring: null });
  assert.ok(signArrival(0.05).scale < 1 && signArrival(0.3).ring && signArrival(2).ring === null);
  assert.deepEqual([yieldText(15), yieldText(1000), yieldText(1500), yieldText(50000), yieldText(0.01)], ['15 kt', '1 Mt', '1.5 Mt', '50 Mt', '0.01 kt']);
});
