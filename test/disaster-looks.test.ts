// The ready-made looks of a nuclear strike (D13001, the disasters overhaul's step 1): Symbol, Realistic, Rings. A new
// strike has no smoke and no fallout; its look changes in one command and one undo, for one, for all on a map or for
// some; a strike kept from before is planned and stored as before until it is given a look; the seconds of the
// Realistic look and each strike's lot are plain arithmetic, the same whenever asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { planDisaster, DISASTERS, defaultLook, lookBefore, oldLook, lookChecked, strikeLook, strikeLookAfter, styleAfter, nuclearRings, type DisasterLook } from '../src/domain/disasters.ts';
import { signWords, appearanceChecked, KIND_LOOKS, sizeAsYield, sizeText, sizeSpan, signsOf, extrasOf, signSize, staysAt, firesAt, strikeLot, strikeMoment, signArrival, arrivalSeconds, playLength, yieldText, SIGN_SIZE, STRIKE_SECONDS, type LookStyle } from '../src/domain/disaster-looks.ts';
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
  // (D13005: `lookBefore` is the look the tool gave until then, which those kept have.)
  for (const d of DISASTERS) cases.push([d.id, d.size.value, 60, lookBefore(d.id)], [d.id, d.size.value, 60, undefined], [d.id, d.size.max, 200, oldLook(d.id)]);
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
  assert.throws(() => cmd.setDisasterLooks(world, ['nothing'], { appearance: 'symbol' }), /No disaster/);
  // Another kind takes its own Symbol (D13004; its test is below), and "all on the map" stays of one kind.
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 500, at: [20, 40], t });
  const drought = [...disasterThings(world).values()].at(-1)!;
  assert.deepEqual(strikesOn(world, spaceId).map((th) => th.id).sort(), [a, b, c].sort());
  assert.deepEqual(strikesOn(world, spaceId, 'drought').map((th) => th.id), [drought.id]);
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
  assert.deepEqual(signArrival(Infinity), { scale: 1, glow: 1, ring: null, alpha: 1, lift: 0, shift: null, waves: null, flash: null });
  assert.ok(signArrival(0.05).scale < 1 && signArrival(0.3).ring && signArrival(2).ring === null);
  assert.deepEqual([yieldText(15), yieldText(1000), yieldText(1500), yieldText(50000), yieldText(0.01)], ['15 kt', '1 Mt', '1.5 Mt', '50 Mt', '0.01 kt']);
});

// ---- D13003: the settings of how a look plays.

test('with no setting of how it plays chosen, a sign comes and a strike plays exactly as before them (the arithmetic of D13001, copied here)', () => {
  const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); }, lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  // (The two functions as they stood before D13003.)
  const signBefore = (sec: number) => {
    if (!(sec >= 0) || !Number.isFinite(sec) || sec >= 1.2) return { scale: 1, glow: 1, ring: null };
    const k = smooth(sec / 0.32), f = sec / 0.9;
    return { scale: 0.55 + 0.45 * k + 0.12 * Math.sin(Math.PI * clamp(sec / 0.5)) * (1 - clamp(sec / 0.5)), glow: 1 + 1.6 * (1 - smooth(sec / 1.2)), ring: f < 1 ? { radius: lerp(0.6, 3.2, Math.sqrt(f)), alpha: 0.8 * (1 - f) ** 1.6 } : null };
  };
  const momentBefore = (sec: number, lot: { pace: number; reach: number; stretch: number }) => {
    if (!(sec >= 0)) return { flash: null, fireball: null, shock: null, cloud: null, ground: 0, fires: 0 };
    const t = sec * lot.pace;
    if (!Number.isFinite(t) || t >= 20) return { flash: null, fireball: null, shock: null, cloud: null, ground: 1, fires: 1 };
    let cloud: unknown = null;
    if (t > 1.5) {
      const grow = smooth((t - 1.5) / 4.5), fade = 1 - smooth((t - 10) / 10);
      if (fade > 0.01) cloud = { alpha: fade * clamp(grow * 1.6), radius: lerp(1.1, lot.reach, grow), drift: 0.25 * Math.max(0, t - 6), stretch: 1 + 0.45 * lot.stretch * clamp((t - 4) / 8), shadow: 0.4 * fade * grow };
    }
    const shockF = (t - 0.3) / 3.7;
    return {
      flash: t < 0.5 ? { alpha: (1 - t / 0.5) ** 1.3, radius: lerp(6, 15, t / 0.5) } : null,
      fireball: t < 3.2 ? { alpha: (1 - t / 3.2) ** 0.8, radius: lerp(0.5, 1.25, Math.sqrt(t / 3.2)) } : null,
      shock: t > 0.3 && t < 4 ? { alpha: 0.75 * (1 - shockF) ** 1.5, radius: lerp(1.2, 14, Math.sqrt(shockF)), width: 0.22 * (1 - 0.5 * shockF) } : null,
      cloud, ground: clamp((t - 0.4) / 2), fires: clamp((t - 1.2) / 2),
    };
  };
  const secs = [-1, 0, NaN, Infinity];
  for (let i = 1; i <= 600; i++) secs.push(i * 0.0471);
  // A look with only the settings of before is one with none of the new ones.
  for (const style of [undefined, {}, { sign: 'cloud', size: 40, colour: '#ff0000', stays: 7, byYield: false, yieldText: false, trueSize: true, ringNames: false }] as LookStyle[]) {
    for (const sec of secs) {
      const now = signArrival(sec, style, 0.37), was = signBefore(sec);
      assert.deepEqual([now.scale, now.glow, now.ring], [was.scale, was.glow, was.ring], `a sign at ${sec} s`);
      assert.deepEqual([now.alpha, now.lift, now.shift, now.flash, now.waves?.length ?? (was.ring ? -1 : 0)], [1, 0, null, null, was.ring ? 1 : 0]);
      for (const seed of [1, 77, 4242]) { const lot = strikeLot(seed); assert.deepEqual(strikeMoment(sec, lot, style), momentBefore(sec, lot), `a strike at ${sec} s`); }
    }
    assert.equal(playLength(style), STRIKE_SECONDS);
    assert.equal(arrivalSeconds(style), 1.2);
  }
  // And such a look is stored as before: not one key more.
  assert.deepEqual(Object.keys(appearanceChecked({ appearance: 'symbol', style: { arrive: 'grow', arriveSeconds: 0.32, shake: 0, waves: 1, waveReach: 1.6, flash: 0, glow: 1, disc: true, faint: 1, playSeconds: 20, parts: { flash: 1, cloud: 1 }, fireColour: '#FF8219', cloudColour: '#ffffff', larger: 1, ringsShown: { light: true }, ringColours: { light: '#7FB5E6', fireball: '#f5d547' }, ringWidth: 1.5, ringTint: 1, ringSeconds: 0.5 } })), ['appearance'], 'every setting at its usual value: nothing stored');
});

test('the settings of how a look plays are checked, kept only where they differ, and changed name by name', () => {
  const st = appearanceChecked({ appearance: 'symbol', style: { arrive: 'drop', arriveSeconds: 99, shake: 2, waves: 3.4, waveReach: 0.1, waveColour: '#00FF00', flash: 0.5, glow: 5, disc: false, faint: 0.01, image: 'sign.png', playSeconds: 1, parts: { flash: 0, cloud: 9, nothing: 1 }, fireColour: '#3366ff', cloudColour: 'grey', larger: 50, ringsShown: { burns: false, heavy: 'no' }, ringColours: { light: '#112233', burns: 'red' }, ringWidth: 40, ringTint: 9, ringSeconds: 99 } }).style!;
  assert.deepEqual(st, { arrive: 'drop', arriveSeconds: 5, shake: 1, waves: 3, waveReach: 0.5, waveColour: '#00ff00', flash: 0.5, glow: 2, disc: false, faint: 0.15, image: 'sign.png', playSeconds: 4, parts: { flash: 0, cloud: 2 }, fireColour: '#3366ff', larger: 20, ringsShown: { burns: false }, ringColours: { light: '#112233' }, ringWidth: 5, ringTint: 3, ringSeconds: 10 });
  for (const bad of ['../secret.png', 'a/b.png', 'data:image/png;base64,xx', '', 7]) assert.equal(appearanceChecked({ appearance: 'symbol', style: { image: bad } }).style, undefined, `not a picture of the project: ${bad}`);
  assert.equal(appearanceChecked({ appearance: 'symbol', style: { arrive: 'explode' } }).style, undefined);
  // Changed name by name: one part switched off leaves the others; back to usual drops it; the last one gone drops the list.
  const a = strikeLookAfter({ kind: 'nuclear', look: strikeLook(staged, 'realistic', undefined, { parts: { flash: 0, cloud: 0.5 }, larger: 3 }) }, { style: { parts: { fires: 0 } } });
  assert.deepEqual(a.style, { parts: { flash: 0, cloud: 0.5, fires: 0 }, larger: 3 });
  const b = strikeLookAfter({ kind: 'nuclear', look: a }, { style: { parts: { flash: undefined, cloud: undefined, fires: undefined }, larger: undefined } });
  assert.equal(b.style, undefined);
  const c = strikeLookAfter({ kind: 'nuclear', look: strikeLook(staged, 'rings', undefined, { ringColours: { light: '#112233' } }) }, { style: { ringColours: { heavy: '#445566' }, ringsShown: { burns: false } } });
  assert.deepEqual(c.style, { ringsShown: { burns: false }, ringColours: { light: '#112233', heavy: '#445566' } });
  assert.deepEqual(styleAfter({ size: 40, parts: { flash: 0 } }, { size: undefined, parts: { cloud: 0 } }), { size: undefined, parts: { flash: 0, cloud: 0 } });
});

test('a sign comes as chosen: growing slower, at once, dropping in, fading in, flashing; with waves, a flash, trembling; fainter once it has come', () => {
  // Slower: the same growth, stretched.
  assert.equal(signArrival(1, { arriveSeconds: 3.2 }).scale, signArrival(0.1).scale);
  assert.equal(signArrival(0, { arrive: 'once' }).scale, 1);
  // Dropping in: above its place, falling ever faster, landed after its seconds; its wave goes out when it lands.
  const drop = (sec: number) => signArrival(sec, { arrive: 'drop', arriveSeconds: 1 });
  assert.ok(Math.abs(drop(0).lift - 1.8) < 1e-9 && drop(0).alpha === 0 && drop(0.5).lift > 1.2 && drop(0.9).lift < 0.5 && drop(1).lift === 0);
  assert.equal(drop(0.9).waves, null);
  assert.equal(drop(1.2).waves!.length, 1);
  assert.deepEqual([signArrival(0, { arrive: 'fade', arriveSeconds: 2 }).alpha, signArrival(2, { arrive: 'fade', arriveSeconds: 2 }).alpha], [0, 1]);
  const blink = [0, 0.16, 0.32].map((sec) => signArrival(sec, { arrive: 'flash' }).glow);
  assert.ok(blink[0] > 3 && blink[1] < blink[0] && blink[2] > blink[1], 'a blinking glow');
  // Waves: as many as chosen, one after another, as far as chosen; none.
  assert.equal(signArrival(0.7, { waves: 3 }).waves!.length, 3);
  assert.equal(signArrival(0.2, { waves: 3 }).waves!.length, 1);
  assert.equal(signArrival(0.2, { waves: 0 }).waves, null);
  assert.equal(signArrival(0.2, { waves: 0 }).ring, null);
  assert.ok(signArrival(0.89, { waveReach: 4 }).ring!.radius > 7.9, 'a wave runs out to its reach (in half sign widths)');
  // A flash first; trembling that dies away, each sign its own, the same whenever asked.
  assert.ok(Math.abs(signArrival(0, { flash: 0.5 }).flash!.alpha - 0.5) < 1e-9);
  assert.equal(signArrival(0.5, { flash: 0.5 }).flash, null);
  const sh = signArrival(0.1, { shake: 1 }, 0.2).shift!, sh2 = signArrival(0.1, { shake: 1 }, 0.7).shift!;
  assert.ok(Math.hypot(...sh) > 0.01 && Math.hypot(...sh) <= 0.16 && (sh[0] !== sh2[0] || sh[1] !== sh2[1]));
  assert.deepEqual(signArrival(0.1, { shake: 1 }, 0.2).shift, sh);
  assert.equal(signArrival(0.8, { shake: 1 }).shift, null);
  // Fainter once it has come: whole while it comes, then what is left of it, also where no clock runs.
  const faint = { faint: 0.4 };
  assert.equal(signArrival(0.5, faint).alpha, 1);
  assert.ok(Math.abs(signArrival(arrivalSeconds(faint), faint).alpha - 0.4) < 1e-9 && signArrival(Infinity, faint).alpha === 0.4 && arrivalSeconds(faint) === 2);
  // A look that comes for longer plays for longer.
  assert.ok(arrivalSeconds({ arrive: 'drop', arriveSeconds: 5, waves: 5 }) > 7);
});

test('the Realistic look plays as long as chosen, each part as strong as chosen; off is not there', () => {
  const lot = strikeLot(9);
  // Twice as long: the same picture at twice the seconds.
  assert.deepEqual(strikeMoment(8, lot, { playSeconds: 40 }), strikeMoment(4, lot));
  assert.equal(playLength({ playSeconds: 40 }), 2 * STRIKE_SECONDS);
  assert.equal(strikeMoment(20 / lot.pace + 0.1, lot, { playSeconds: 40 }).cloud !== null, true, 'still playing where the usual one has ended');
  // Parts off: not there, while it plays and after; the others as they were.
  const off = { parts: { flash: 0, fireball: 0, shock: 0, cloud: 0, ground: 0, fires: 0 } };
  for (const sec of [0.1, 1, 3, 8, Infinity]) assert.deepEqual(strikeMoment(sec, lot, off), { flash: null, fireball: null, shock: null, cloud: null, ground: 0, fires: 0 });
  const some = strikeMoment(0.2, lot, { parts: { flash: 0 } }), usual = strikeMoment(0.2, lot);
  assert.deepEqual([some.flash, some.fireball], [null, usual.fireball]);
  // Stronger: brighter and a little larger; weaker: fainter, the same size.
  const strong = strikeMoment(1, lot, { parts: { fireball: 2, cloud: 0.5 } }), u1 = strikeMoment(1, lot);
  assert.ok(Math.abs(strong.fireball!.alpha - 2 * u1.fireball!.alpha) < 1e-9 && Math.abs(strong.fireball!.radius - 1.3 * u1.fireball!.radius) < 1e-9);
  const weak = strikeMoment(8, lot, { parts: { cloud: 0.5 } }), u8 = strikeMoment(8, lot);
  assert.ok(Math.abs(weak.cloud!.alpha - 0.5 * u8.cloud!.alpha) < 1e-9 && weak.cloud!.radius === u8.cloud!.radius);
  assert.deepEqual([strikeMoment(Infinity, lot, { parts: { ground: 0.5, fires: 2 } }).ground, strikeMoment(Infinity, lot, { parts: { ground: 0.5, fires: 2 } }).fires], [0.5, 2]);
});

test("a named look's mark is let through where a look is checked, and handed on when a look is changed", async () => {
  assert.equal(appearanceChecked({ appearance: 'symbol', wears: 'look:abc' }).wears, 'look:abc');
  assert.equal(appearanceChecked({ wears: 'look:abc' }).wears, undefined, 'no look named: nothing');
  assert.equal(appearanceChecked({ appearance: 'symbol', wears: 7 }).wears, undefined);
  assert.equal(lookChecked({ ...staged, appearance: 'rings', wears: 'look:abc' })!.wears, 'look:abc');
  assert.equal(strikeLook(staged, 'symbol', undefined, undefined, 'look:abc').wears, 'look:abc');
  const { world, cmd, invertDiffs, spaceId, t } = await project();
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, at: [5, 45], t, seed: 3, look: strikeLook(staged) });
  const id = [...disasterThings(world).values()].at(-1)!.id, look = () => disasterThings(world).get(id)!.look!;
  assert.equal(look().wears, undefined);
  const worn = cmd.setDisasterLooks(world, [id], { appearance: 'realistic', style: { larger: 4, parts: { cloud: 0 } }, wears: 'look:abc' });
  assert.deepEqual([look().appearance, look().style, look().wears], ['realistic', { parts: { cloud: 0 }, larger: 4 }, 'look:abc']);
  // Another change keeps the mark (the Looks page's store says whether it still fits); its size changed keeps it; null takes it off.
  cmd.setDisasterLooks(world, [id], { style: { larger: 2 } });
  cmd.updateDisaster(world, id, { size: 300 });
  assert.deepEqual([look().style, look().wears], [{ parts: { cloud: 0 }, larger: 2 }, 'look:abc']);
  cmd.setDisasterLooks(world, [id], { wears: null });
  assert.equal(look().wears, undefined);
  cmd.setDisasterLooks(world, [id], { wears: 'look:def' });
  assert.equal(look().wears, 'look:def');
  world.applyDiffs(invertDiffs(worn.diffs));
});

test('every other kind has a Symbol look: a sign, its area as an outline kept to the land, and its conditions again (D13004)', async () => {
  const { world, cmd, invertDiffs, spaceId, t, shown } = await project();
  // As planned: the same conditions in the same order, none drawn as colours; a kind that covers ground keeps one, as an outline on the land.
  for (const d of DISASTERS) {
    if (d.id === 'nuclear') continue;
    const base = defaultLook(d.id), look = strikeLook(base, 'symbol', undefined, undefined, undefined, d.id), K = KIND_LOOKS[d.id];
    assert.equal(look.appearance, 'symbol');
    assert.equal(look.zones ?? false, false, 'no danger zone unless chosen');
    const plan = planDisaster(d.id, d.size.value, 60, look), before = planDisaster(d.id, d.size.value, 60, base);
    assert.deepEqual(plan.sources.map((p) => [p.type, p.name]), before.sources.map((p) => [p.type, p.name]), d.id);
    // (D13006: a wildfire shows where it burns now too, as a soft band inside its outline; its test is in disaster-ways.)
    const lined = plan.sources.filter((p) => p.source.outline && !p.source.dress);
    assert.deepEqual(plan.sources.filter((p) => p.source.dress).map((p) => p.name), d.id === 'wildfire' ? ['Fire'] : [], d.id);
    assert.equal(lined.length, K.area ? 1 : 0, d.id);
    for (const p of lined) assert.deepEqual([p.source.outline, p.source.ground, p.source.hidden], [K.colour, 'land', undefined]);
    for (const p of plan.sources) if (!p.source.outline) assert.equal(p.source.hidden, true, `${d.id}: ${p.name}`);
    // Its settings: its own sign and colour are the usual ones, so not stored; another kind's are.
    assert.equal(appearanceChecked({ appearance: 'symbol', style: { sign: K.sign, colour: K.colour } }, d.id).style, undefined);
    assert.deepEqual(appearanceChecked({ appearance: 'rings', style: { sign: 'dot', colour: '#ffd23c', area: false } }, d.id), { appearance: 'symbol', style: { sign: 'dot', ...(d.id === 'accident' ? {} : { colour: '#ffd23c' }), ...(K.area ? { area: false as const } : {}) } });
    assert.equal(signsOf(d.id)[0].id, K.sign);
    // (D13007: smoke, an accident's fallout; an earthquake's aftershocks with the look that marks them.)
    assert.deepEqual(extrasOf(d.id).map((x) => x.id), d.id === 'accident' ? ['zone', 'fallout', 'smoke', 'name'] : d.id === 'wildfire' || d.id === 'meteor' ? ['smoke', 'name'] : ['name']);
    assert.equal(extrasOf(d.id, 'realistic').some((x) => x.id === 'aftershocks'), d.id === 'earthquake');
    // Sizes: a larger one's sign is larger, between the strikes' least and most.
    assert.ok(sizeAsYield(d.id, d.size.min) >= 5 && sizeAsYield(d.id, d.size.max) <= 20000.001 && sizeAsYield(d.id, d.size.value) > sizeAsYield(d.id, d.size.min));
    assert.ok(signSize(undefined, sizeAsYield(d.id, d.size.max)) > signSize(undefined, sizeAsYield(d.id, d.size.min)));
  }
  assert.deepEqual([sizeText('earthquake', 7.5), sizeText('volcano', 5), sizeText('flood', 8), sizeText('wildfire', 60), sizeText('meteor', 500), sizeText('meteor', 1500), sizeText('drought', 500), sizeText('accident', 5200), sizeText('nuclear', 1000)],
    ['Magnitude 7.5', 'Explosivity 5', 'Water up 8 m', 'Spreads 60 km', '500 m across', '1.5 km across', 'Reaches 500 km', '5,200 PBq', '1 Mt']);
  // (D13007) A brushed set's, from the least to the most.
  assert.deepEqual([sizeSpan('wildfire', 10, 40), sizeSpan('earthquake', 6, 7.5), sizeSpan('meteor', 300, 1500), sizeSpan('meteor', 300, 700), sizeSpan('flood', 2, 8), sizeSpan('nuclear', 100, 5000), sizeSpan('nuclear', 100, 300), sizeSpan('accident', 100, 5200), sizeSpan('drought', 300, 300)],
    ['Spreads 10 to 40 km', 'Magnitude 6.0 to 7.5', '300 m to 1.5 km across', '300 to 700 m across', 'Water up 2 to 8 m', '100 kt to 5 Mt', '100 to 300 kt', '100 to 5,200 PBq', 'Reaches 300 km']);
  // A drought kept from before is drawn by its conditions; given the look in one step, it is a sign and an outline.
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 500, at: [20, 40], t, look: defaultLook('drought') });
  const id = [...disasterThings(world).values()].at(-1)!.id, thing = () => disasterThings(world).get(id)!;
  const kept = JSON.stringify(thing().parts.map((p) => p.source));
  assert.equal(thing().look!.appearance, undefined);
  const step = cmd.setDisasterLooks(world, [id], { appearance: 'symbol' });
  assert.deepEqual([thing().look!.appearance, thing().parts[0].source.outline, thing().parts[0].source.hidden, shown(id)], ['symbol', '#f0d98c', undefined, ['drought']]);
  world.applyDiffs(invertDiffs(step.diffs));
  assert.equal(JSON.stringify(thing().parts.map((p) => p.source)), kept, 'one undo: as before');
  cmd.setDisasterLooks(world, [id], { appearance: 'symbol', style: { colour: '#ff0000' } });
  assert.equal(thing().parts[0].source.outline, '#ff0000', 'the outline takes the sign\'s colour');
  cmd.setDisasterLooks(world, [id], { style: { area: false } });
  assert.deepEqual(shown(id), [], 'its area not outlined: a sign alone');
  cmd.setDisasterLooks(world, [id], { style: { area: undefined, colour: undefined } });
  assert.deepEqual([shown(id), thing().parts[0].source.outline, thing().look!.style], [['drought'], '#f0d98c', undefined]);
  // Pressed on its sign; its size changed keeps the look.
  assert.equal(disasterAt(world, spaceId, t, 20, 40, 30, 6371, compare), id);
  cmd.updateDisaster(world, id, { size: 800 });
  assert.deepEqual([thing().size, thing().look!.appearance, thing().parts[0].source.outline], [800, 'symbol', '#f0d98c']);
  // Its conditions again: stored as one placed without a look.
  cmd.updateDisaster(world, id, { size: 500 });
  cmd.setDisasterLooks(world, [id], { appearance: null });
  assert.equal(thing().look!.appearance, undefined);
  assert.equal(JSON.stringify(thing().parts.map((p) => p.source)), kept);
  // An earthquake placed with its Symbol: nothing drawn as colours; an accident's danger zone only when chosen.
  cmd.addDisaster(world, { spaceId, disaster: 'earthquake', size: 7.5, at: [10, 45], t, look: strikeLook(defaultLook('earthquake'), 'symbol', undefined, undefined, undefined, 'earthquake') });
  const quake = [...disasterThings(world).values()].at(-1)!;
  assert.deepEqual([quake.look!.appearance, shown(quake.id)], ['symbol', []]);
  cmd.addDisaster(world, { spaceId, disaster: 'accident', size: 5200, at: [30, 51], t, look: strikeLook(defaultLook('accident'), 'symbol', { zone: true }, undefined, undefined, 'accident') });
  const acc = [...disasterThings(world).values()].at(-1)!;
  assert.deepEqual([acc.look!.zones, acc.look!.extras, shown(acc.id)], [false, { zone: true }, []]);
  // Many of a kind brushed at once with the look: one thing, its outline's places those of its signs.
  cmd.addDisasterScatter(world, { spaceId, disaster: 'wildfire', least: 20, most: 200, windDeg: 60, path: [[0, 45], [8, 47]], widthKm: 200, count: 300, spreadDays: 2, t, seed: 5, look: { ...defaultLook('wildfire'), appearance: 'symbol' } });
  const fires = [...disasterThings(world).values()].at(-1)!;
  assert.deepEqual([fires.kind, fires.set?.count, fires.set?.least, fires.set?.most, fires.look?.appearance], ['wildfire', 300, 20, 200, 'symbol']);
  assert.equal(new Set(fires.parts.map((p) => p.source.scatter!.seed)).size, 1, 'its conditions lie at the same places');
  assert.deepEqual(fires.parts.filter((p) => !p.source.hidden).map((p) => [!!p.source.outline, p.source.dress]), [[true, 'front'], [true, undefined]], 'its burning front and its outline (D13006)');
  const all = cmd.setDisasterLooks(world, [fires.id], { appearance: null });
  assert.equal(all.result, 1);
  assert.ok(disasterThings(world).get(fires.id)!.parts.every((p) => !p.source.outline && !p.source.dress));
  const plain = planDisaster('wildfire', 60, 60, defaultLook('wildfire')).sources[0].source, back = disasterThings(world).get(fires.id)!.parts[0].source;
  assert.deepEqual([back.rise, back.hold, back.decay], [plain.rise, plain.hold, plain.decay], 'its colours burn as long as they did');
});

test('a look taken off a strike is off in every one of its conditions, the two only a look has among them (D13006)', async () => {
  const { world, cmd, invertDiffs, spaceId, t, shown } = await project();
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [5, 45], t, seed: 3, look: strikeLook(defaultLook('nuclear'), 'realistic', { fallout: true, smoke: true }) });
  const id = [...disasterThings(world).values()].at(-1)!.id;
  const { disasterTagOf } = await import('../src/domain/disaster-things.ts');
  const tags = () => disasterThings(world).get(id)!.parts.map((p) => disasterTagOf(world.get('feature', p.featureId)!.style)!);
  assert.equal(tags().length, 12);
  assert.deepEqual(shown(id), ['fallout', 'haze']);
  const off = cmd.setDisasterLooks(world, [id], { appearance: null });
  assert.deepEqual(tags().map((g) => g.look?.appearance), new Array(12).fill(undefined), 'no condition still names the look');
  assert.equal(disasterThings(world).get(id)!.look!.appearance, undefined);
  // (The fallout and thin smoke that only a look has are not left on the map without it.)
  assert.ok(!shown(id).includes('fallout') && !shown(id).includes('haze'));
  // (In whatever order its conditions are read, the thing has no look.)
  for (const p of disasterThings(world).get(id)!.parts) assert.equal(disasterTagOf(world.get('feature', p.featureId)!.style)!.look!.extras, undefined);
  world.applyDiffs(invertDiffs(off.diffs));
  assert.equal(disasterThings(world).get(id)!.look!.appearance, 'realistic');
  assert.deepEqual(shown(id), ['fallout', 'haze'], 'one undo brings the look and what was shown with it back');
  // Given a look again: the two are found again, shown as chosen.
  cmd.setDisasterLooks(world, [id], { appearance: null });
  cmd.setDisasterLooks(world, [id], { appearance: 'symbol', extras: { fallout: true } });
  assert.equal(tags().length, 12, 'no condition twice');
  assert.deepEqual(shown(id), ['fallout']);
});

test('the words under a sign say its size once: one with no name of its own is named by its size (D13006)', () => {
  const w = (o: Partial<Parameters<typeof signWords>[0]>) => signWords({ size: '1 Mt', sizeShown: true, nameShown: false, ownName: null, day: '14 March 2031', ...o });
  assert.deepEqual(w({}), ['1 Mt']);
  assert.deepEqual(w({ sizeShown: false }), []);
  assert.deepEqual(w({ nameShown: true }), ['1 Mt · 14 March 2031'], 'not "1 Mt" and under it "1 Mt · 14 March 2031"');
  assert.deepEqual(w({ nameShown: true, sizeShown: false }), ['1 Mt · 14 March 2031'], 'its name is its size, shown as its name');
  assert.deepEqual(w({ nameShown: true, ownName: 'The fall of Lyon' }), ['1 Mt', 'The fall of Lyon · 14 March 2031']);
  assert.deepEqual(w({ nameShown: true, ownName: 'The fall of Lyon', sizeShown: false, day: null }), ['The fall of Lyon']);
  assert.deepEqual(w({ nameShown: true, size: 'Magnitude 7.0' }), ['Magnitude 7.0 · 14 March 2031']);
});

test('a strike\'s look taken off: no condition keeps it in its tag, and the look\'s own smoke and fallout are not left drawn (D13005)', async () => {
  const { world, cmd, invertDiffs, spaceId, t, shown } = await project();
  const { disasterTagOf } = await import('../src/domain/disaster-things.ts');
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at: [5, 45], t, look: strikeLook(defaultLook('nuclear'), 'realistic', { smoke: true, fallout: true }) });
  const id = [...disasterThings(world).keys()].at(-1)!, thing = () => disasterThings(world).get(id)!;
  const tags = () => [...new Set(thing().parts.map((p) => disasterTagOf(world.get('feature', p.featureId)!.style)?.look?.appearance ?? 'none'))];
  const own = () => thing().parts.filter((p) => /fallout on the ground|thin smoke/i.test(p.name)).map((p) => !p.source.hidden);
  assert.deepEqual([thing().parts.length, tags(), own(), shown(id)], [12, ['realistic'], [true, true], ['fallout', 'haze']]);
  const step = cmd.setDisasterLooks(world, [id], { appearance: null });
  assert.equal(thing().look?.appearance, undefined, 'the thing says it has no look');
  assert.deepEqual(tags(), ['none'], 'and so does every one of its conditions');
  assert.deepEqual(own(), [false, false], 'the look\'s own two are not left drawn beside the strike\'s fallout and smoke');
  assert.equal(thing().parts.filter((p) => !p.source.hidden).length, 9, 'its conditions as one placed without a look');
  world.applyDiffs(invertDiffs(step.diffs));
  assert.deepEqual([tags(), own()], [['realistic'], [true, true]], 'one undo');
  // Off and on again: the look's own two are planned and shown again.
  cmd.setDisasterLooks(world, [id], { appearance: null });
  cmd.setDisasterLooks(world, [id], { appearance: 'realistic', extras: { smoke: true, fallout: true } });
  assert.deepEqual([tags(), own(), shown(id)], [['realistic'], [true, true], ['fallout', 'haze']]);
  // As a Symbol (nothing of it drawn as colours), taken off: the same.
  cmd.setDisasterLooks(world, [id], { appearance: 'symbol', extras: { smoke: false, fallout: false } });
  assert.deepEqual([tags(), shown(id)], [['symbol'], []]);
  cmd.setDisasterLooks(world, [id], { appearance: null });
  assert.deepEqual([thing().look?.appearance, tags(), own()], [undefined, ['none'], [false, false]]);
});
