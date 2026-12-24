// The Realistic look of every kind of disaster but the nuclear strike (D13007, the overhaul's step 5, part B): what it
// is made of and its true sizes, its seconds and its days; how a plan shows it; that a set's members keep to the sizes
// chosen; what a slow one is on the screen when it is placed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDisaster, defaultLook, strikeLook, DISASTERS, type DisasterId, type DisasterLook } from '../src/domain/disasters.ts';
import { appearanceChecked, appearancesOf, coloursOf, extrasOf, partsOf, type LookStyle } from '../src/domain/disaster-looks.ts';
import {
  accidentKm, accidentLeft, accidentMoment, eruptionKm, eruptionLeft, eruptionMoment, fullAfter, impactKm, impactLeft, impactMoment, isSlow, lifeAge, plumeDays,
  playTime, quakeKm, quakeLeft, quakeMoment, realReachKm, slowNow, EXTRA_CONDITIONS, IMPACT_HITS, LIFE_SECONDS, SLOW, SUDDEN,
} from '../src/domain/disaster-real.ts';
import { aliveAt, armsAt, dryShare, fieldSourceOf, livesAt, placeLife, sourcesShown, sourceValue, tonguesAt, DEFAULT_SOURCES, type FieldSource, type FieldType } from '../src/domain/fields.ts';
import { compare, gregorian } from '../src/core-time/index.ts';

/** The kinds that have the look (a strike's own is tested in disaster-looks). */
const KINDS = DISASTERS.map((d) => d.id).filter((id) => id !== 'nuclear' && id !== 'bombardment') as Array<Exclude<DisasterId, 'nuclear' | 'bombardment'>>;
const sizeOf = (id: DisasterId) => DISASTERS.find((d) => d.id === id)!.size;
/** The look as the tool gives it. */
const real = (id: DisasterId, more: Partial<DisasterLook> = {}): DisasterLook => ({ ...strikeLook(defaultLook(id), 'realistic', undefined, undefined, undefined, id), ...more });
/** A plan's condition by its name, whole. */
const condition = (id: DisasterId, size: number, name: string, look = real(id)): FieldSource => { const p = planDisaster(id, size, 90, look).sources.find((x) => x.name === name)!; return fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed: 11 }, p.type); };
async function project() {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const world = new World();
  return { world, cmd, spaceId: cmd.seedProject(world, 'Realistic').result.spaceId, t: gregorian.fromCivil({ year: 2031, month: 3, day: 14 }) };
}

test('a set\'s least and largest take their sizes from the same condition, though a great one has more of them (a wave round the world)', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  for (const [kind, least, most] of [['volcano', 3, 6], ['volcano', 5, 8], ['meteor', 500, 2000], ['earthquake', 5.5, 8.5], ['wildfire', 5, 80], ['flood', 2, 40], ['accident', 500, 9000]] as const) for (const appearance of ['symbol', 'realistic'] as const) {
    const id = cmd.addDisasterScatter(world, { spaceId, disaster: kind, least, most, path: [[20, 45]], widthKm: 500, count: 40, spreadDays: 0, t, seed: 3, look: { ...real(kind), appearance } }).result;
    const th = [...disasterThings(world).values()].find((x) => x.eventId === id)!, hi = planDisaster(kind, most, 90, { ...real(kind), appearance }), lo = planDisaster(kind, least, 90, { ...real(kind), appearance });
    assert.ok(th.parts.length > 0, `${kind}: its conditions are there`);
    for (const p of th.parts) {
      const same = (plan: typeof hi) => plan.sources.find((s) => s.type === p.type && p.name.toLowerCase().endsWith(s.name.toLowerCase()))?.source.radiusKm, sc = p.source.scatter!;
      const largest = p.source.radiusKm * sc.reach[1], smallest = p.source.radiusKm * sc.reach[0];
      if (same(hi) !== undefined) assert.ok(Math.abs(largest / same(hi)! - 1) < 1e-3, `${kind}, ${p.name}: the largest reaches ${same(hi)} km, not ${largest}`);
      if (same(lo) !== undefined) assert.ok(Math.abs(smallest / same(lo)! - 1) < 1e-3, `${kind}, ${p.name}: the least reaches ${same(lo)} km, not ${smallest}`);
    }
  }
});

test('every kind but a bombardment has the look, with parts, colours and extras of its own; a setting is kept only where it is not the usual one', () => {
  assert.deepEqual([...SUDDEN, ...SLOW].sort(), [...KINDS].sort());
  assert.deepEqual(appearancesOf('bombardment').map((a) => a.id), ['symbol'], 'placed on flat maps alone');
  assert.equal(appearanceChecked({ appearance: 'realistic' }, 'bombardment').appearance, 'symbol');
  for (const id of KINDS) {
    assert.deepEqual(appearancesOf(id).map((a) => a.id), ['symbol', 'realistic'], id);
    const parts = partsOf(id), colours = coloursOf(id);
    assert.ok(parts.length >= 2 && colours.length >= 1, id);
    assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
    // The usual values are not stored; others are, within their bounds.
    const usual = { parts: Object.fromEntries(parts.map((p) => [p.id, 1])), ...Object.fromEntries(colours.map((c) => [c.key, c.usual.toUpperCase()])), playSeconds: 20, larger: 1 };
    assert.deepEqual(appearanceChecked({ appearance: 'realistic', style: usual }, id), { appearance: 'realistic' }, id);
    const own = { parts: Object.fromEntries(parts.map((p, i) => [p.id, i ? 0.5 : 0])), ...Object.fromEntries(colours.map((c) => [c.key, '#123456'])), playSeconds: 8, larger: 3 };
    assert.deepEqual(appearanceChecked({ appearance: 'realistic', style: own }, id).style, own, id);
    assert.deepEqual(appearanceChecked({ appearance: 'realistic', style: { parts: { [parts[0].id]: 9 }, larger: 1000 } }, id).style, { parts: { [parts[0].id]: 2 }, larger: 20 });
    // Another kind's parts, colours and extras are not taken over.
    const foreign = KINDS.flatMap((k) => partsOf(k).map((p) => p.id)).find((p) => !parts.some((q) => q.id === p))!;
    assert.equal(appearanceChecked({ appearance: 'realistic', style: { parts: { [foreign]: 0 } } }, id).style, undefined, `${id}: ${foreign}`);
    const all = { smoke: true, fallout: true, zone: true, name: true, aftershocks: true };
    assert.deepEqual(Object.keys(appearanceChecked({ appearance: 'realistic', extras: all }, id).extras ?? {}).sort(), extrasOf(id, 'realistic').map((x) => x.id).sort(), id);
  }
  // A strike has no colour for the ground.
  assert.equal(appearanceChecked({ appearance: 'realistic', style: { groundColour: '#123456' } }, 'nuclear').style, undefined);
});

test('what is sudden plays some twenty seconds: nothing before it, no jump on the way, every share within its bounds, and only what stays at the end', () => {
  const numbers = (o: unknown, at = ''): Array<[string, number]> => (o === null || o === undefined ? [] : typeof o === 'number' ? [[at, o]] : Object.entries(o as object).flatMap(([k, v]) => numbers(v, at ? `${at}.${k}` : k)));
  const moments: Array<[string, (t: number) => object, string[]]> = [
    ['earthquake', quakeMoment, ['open', 'ground']], ['volcano', eruptionMoment, ['plume', 'ground']], ['meteor', impactMoment, ['ground', 'fires']], ['accident', accidentMoment, ['glow', 'trail', 'ground']],
  ];
  for (const [kind, moment, stay] of moments) {
    assert.ok(numbers(moment(-0.01)).every(([, v]) => v === 0), `${kind}: nothing before`);
    for (const end of [20, 60, Infinity]) assert.deepEqual(Object.fromEntries(numbers(moment(end)).filter(([, v]) => v !== 0)), Object.fromEntries(stay.map((k) => [k, 1])), `${kind}: at ${end} s only what stays`);
    let last = new Map<string, number>(), seen = 0;
    for (let t = 0; t < 20; t += 0.02) {
      const now = new Map(numbers(moment(t)));
      for (const [k, v] of now) {
        assert.ok(Number.isFinite(v) && v >= 0 && (/drift$/.test(k) || v <= 1.1), `${kind} at ${t.toFixed(2)} s: ${k} is ${v}`);
        // (A flash is there at once, and a trail pales as it strikes; what follows comes and goes without a jump.)
        const was = last.get(k);
        if (was !== undefined && !/flash|streak/.test(k) && Math.abs(v - was) > 0.12) assert.fail(`${kind}: ${k} jumps from ${was} to ${v} at ${t.toFixed(2)} s`);
        if (was === undefined && /alpha$/.test(k) && last.size && v > 0.75 && !/streak|fireball|shock/.test(k)) assert.fail(`${kind}: ${k} is there at once (${v}) at ${t.toFixed(2)} s`);
      }
      for (const [k, v] of last) if (/alpha$/.test(k) && !now.has(k) && v > 0.12) assert.fail(`${kind}: ${k} is gone at once (${v}) at ${t.toFixed(2)} s`);
      if ([...now].some(([k, v]) => !stay.includes(k) && v > 0)) seen = t;
      last = now;
    }
    assert.ok(seen > 12, `${kind}: something plays until ${seen.toFixed(1)} s`);
  }
  // In their order: the fault tears before the dust is thick, the trail comes in before it strikes and the ground flies after.
  assert.ok(quakeMoment(1.4).open > 0.45 && quakeMoment(1.4).dust!.alpha < 0.5 && quakeMoment(2.8).open === 1);
  assert.ok(impactMoment(0.3).streak!.come < 1 && impactMoment(0.3).flash === 0 && !impactMoment(0.3).thrown);
  assert.ok(impactMoment(IMPACT_HITS + 0.01).flash > 0.9 && impactMoment(IMPACT_HITS + 0.01).ground === 0 && impactMoment(5).ground === 1);
  // An eruption's cloud grows without falling back, its plume stands once it thins.
  const cloud = Array.from({ length: 190 }, (_, i) => eruptionMoment(0.2 + i / 10).cloud?.size ?? 1.08);
  assert.ok(cloud.every((v, i) => i === 0 || v >= cloud[i - 1] - 1e-9) && eruptionMoment(13).plume === 1);
  // However long it is chosen to last, the same play; each at a pace of its own.
  assert.deepEqual([playTime(8, 1, 8), playTime(20, 1, 20), playTime(90, 1, 90), playTime(10, 1.1, 20)], [20, 20, 20, 11]);
});

test('true sizes on the ground, larger for a larger one, all within what is looked at for a frame', () => {
  // (Rough rules, as published: a fault of some 50 km at magnitude 7 and 350 to 450 at 8.5; a crater twenty times as wide as what fell.)
  assert.ok(quakeKm(7).fault > 35 && quakeKm(7).fault < 70 && quakeKm(8.5).fault > 300 && quakeKm(8.5).fault < 500);
  assert.deepEqual([impactKm(500).crater, impactKm(50).crater], [5, 0.5]);
  assert.ok(accidentKm(5200).forest > 5 && accidentKm(5200).forest < 15, "Chernobyl's red forest and what died beyond it");
  assert.ok(eruptionKm(5).slopes === 10 && eruptionKm(6).cloud > eruptionKm(5).cloud * 1.5);
  const km: Record<string, (x: number) => object> = { earthquake: quakeKm, volcano: eruptionKm, meteor: impactKm, accident: accidentKm };
  for (const id of SUDDEN) {
    const { min, max } = sizeOf(id);
    let last: Record<string, number> | null = null;
    for (let i = 0; i <= 20; i++) {
      const x = min + ((max - min) * i) / 20, now = km[id](x) as Record<string, number>;
      for (const [k, v] of Object.entries(now)) assert.ok(v > 0 && Number.isFinite(v) && (!last || v >= last[k]), `${id} of ${x}: ${k} ${v}`);
      last = now;
    }
    const reach = realReachKm(id, max), all = Object.values(km[id](max) as Record<string, number>);
    assert.ok(all.every((v) => v <= reach), `${id}: ${Math.max(...all)} km within ${reach}`);
  }
});

test('what is left fades and never comes back; a crater and a broken fault leave a trace for good', () => {
  const lefts: Array<[string, (age: number) => Record<string, number>, string[], string[]]> = [
    ['earthquake', quakeLeft, ['crack', 'ground'], []], ['volcano', (a) => eruptionLeft(a, 5), ['slopes'], []], ['meteor', impactLeft, ['crater', 'burnt'], []], ['accident', accidentLeft, ['site'], ['forest']],
  ];
  for (const [kind, left, good, comes] of lefts) {
    let last: Record<string, number> | null = null;
    for (const age of [0, 0.5, 1, 3, 7, 12, 30, 90, 365, 1000, 3650, 20000, 200000, 2e6]) {
      const now = left(age);
      for (const [k, v] of Object.entries(now)) {
        assert.ok(v >= 0 && v <= 1, `${kind}: ${k} ${v}`);
        if (!comes.includes(k)) assert.ok(age > 0 || v === 1, `${kind}: ${k} whole at first`);
        if (last && !comes.includes(k)) assert.ok(v <= last[k], `${kind}: ${k} comes back after ${age} days`);
      }
      last = now;
    }
    for (const [k, v] of Object.entries(last!)) assert.equal(v > 0, good.includes(k), `${kind}: ${k} in the end (${v})`);
  }
  // An eruption's plume stands as long as its explosivity says; the forest by an accident dies within weeks, not at once.
  assert.deepEqual([eruptionLeft(plumeDays(5), 5).plume, eruptionLeft(plumeDays(5) + 30, 5).plume], [1, 0]);
  assert.ok(accidentLeft(1).forest === 0 && accidentLeft(30).forest === 1 && accidentLeft(3650).forest < 0.6);
});

test('a slow one placed or played shows its life: from its first moment to its full extent, a while there, and back to the date', () => {
  for (const [id, size] of [['flood', 8], ['wildfire', 60], ['drought', 500]] as const) {
    assert.ok(isSlow(id));
    const main = planDisaster(id, size, 90, real(id)).sources[0], s = fieldSourceOf({ ...DEFAULT_SOURCES[main.type], ...main.source }, main.type), full = fullAfter(s);
    assert.ok(full > 0.5 && aliveAt(s, full) > 0.3, `${id}: at its full extent after ${full} days`);
    for (const now of [0, 3, 4000]) {
      assert.equal(lifeAge(0, LIFE_SECONDS, full, now), 0);
      assert.ok(Math.abs(lifeAge(0.72 * LIFE_SECONDS, LIFE_SECONDS, full, now) - full) < 1e-6 && lifeAge(0.8 * LIFE_SECONDS, LIFE_SECONDS, full, now) === full);
      assert.equal(lifeAge(LIFE_SECONDS, LIFE_SECONDS, full, now), now, 'the date holds again');
      let last = 0;
      for (let t = 0; t <= LIFE_SECONDS; t += 0.02) { const a = lifeAge(t, LIFE_SECONDS, full, now); assert.ok(Math.abs(a - last) < 0.03 * (full + now), `${id}: no jump at ${t} s`); if (t < 0.72 * LIFE_SECONDS) assert.ok(a >= last); last = a; }
    }
    // Seen from far as a point while it is small: it grows from nothing, runs, and is gone when it has gone.
    const reach = (age: number) => slowNow(id, s, age);
    assert.deepEqual(reach(-1), { reach: 0, runs: 0, left: 0 });
    assert.ok(reach(0).reach === 0 && reach(full).reach > reach(full / 3).reach && reach(full / 2).runs > 0.9 && reach(1e6).left === 0, id);
    // (A drought is a point until its heart is to be seen: not a day with neither.)
    if (id === 'drought') for (let age = 0; age <= full; age += 1) {
      const heart = Math.max(...[0, 1, 2, 3].map((q) => sourceValue(s, 0.02 * s.radiusKm, q * 1.6, age))) / sourceValue(s, 0.02 * s.radiusKm, 0, full), far = reach(age).reach;
      assert.ok(far < 0.01 * size || heart > 0.2, `after ${age} days: ${far} km, its heart at ${heart}`);
      // (D13008: an area once well over half of its drying has come.)
      if (dryShare(s, age) > 0.6) assert.ok(far > 0.2 * size, `after ${age} days it is an area`);
    }
  }
});

test('a plan as the look shows it: the same conditions, those that play in seconds not drawn, those that spread dressed and on the land, nothing chosen shown unasked', () => {
  const shows: Record<string, Array<[string, string]>> = {
    earthquake: [], volcano: [['Lava', 'lava'], ['Ash on the ground', 'ash'], ['Cooled lava', 'crust']], flood: [['Floodwater', 'water'], ['Mud it left', 'mud']],
    wildfire: [['Fire', 'fire'], ['Burnt land', 'burnt']], meteor: [], drought: [['Drought', 'dry']], accident: [],
  };
  // (Told to come in its stages or not, as a brushed set is not: the look has its ash on the ground and its burnt land all the same.)
  for (const id of KINDS) for (const stages of [false, true]) {
    const needs = id === 'volcano' || id === 'wildfire' || id === 'flood', { stages: _s, ...plain } = defaultLook(id), base = { ...plain, ...(stages && !['drought', 'accident'].includes(id) ? { stages: true } : {}) } as DisasterLook, look: DisasterLook = { ...base, appearance: 'realistic' };
    const { min, max, value } = sizeOf(id);
    for (const size of [min, value, max]) {
      const plan = planDisaster(id, size, 60, look), before = planDisaster(id, size, 60, needs ? { ...base, stages: true } : base);
      assert.deepEqual(plan.sources.slice(0, before.sources.length).map((p) => [p.type, p.name]), before.sources.map((p) => [p.type, p.name]), `${id}: the same conditions, first`);
      assert.equal(plan.crater, null, 'its crater is drawn, not cut into the heights');
      const shown = plan.sources.filter((p) => !p.source.hidden && p.type !== 'wave');
      assert.deepEqual(shown.map((p) => [p.name, p.source.dress]), shows[id], `${id} of ${size}${stages ? ', in stages' : ''}`);
      for (const p of shown) assert.deepEqual([p.source.ground, p.source.outline, p.source.tint, p.source.much], ['land', undefined, undefined, undefined], `${id}: ${p.name}`);
      assert.ok(!plan.sources.some((p) => EXTRA_CONDITIONS.includes(p.name)), 'no smoke, no fallout unless chosen');
      // A wave at sea stays what it was.
      for (const w of before.sources.filter((p) => p.type === 'wave')) assert.deepEqual(plan.sources.find((p) => p.name === w.name)!.source, w.source);
    }
    // Chosen, they are there, whole; the danger zone, the name and the aftershocks add no condition.
    for (const x of extrasOf(id, 'realistic')) {
      const more = planDisaster(id, value, 60, { ...look, extras: { [x.id]: true } }).sources.filter((p) => EXTRA_CONDITIONS.includes(p.name));
      assert.equal(more.length > 0, x.id === 'smoke' || x.id === 'fallout', `${id}: ${x.id}`);
      assert.ok(more.every((p) => !p.source.hidden));
    }
  }
});

test('a part switched off is not there, one made stronger or of another colour says so in its condition; a look that stays a month is gone after it', () => {
  const plan = (id: DisasterId, style: LookStyle, extras?: DisasterLook['extras']) => planDisaster(id, sizeOf(id).value, 60, { ...real(id, { style, ...(extras ? { extras } : {}) }), ...(id === 'drought' ? {} : { stages: true }) }).sources;
  const named = (list: ReturnType<typeof plan>, name: string) => list.find((p) => p.name === name)!.source;
  assert.deepEqual(plan('flood', { parts: { mud: 0 } }).map((p) => [p.name, !!p.source.hidden]).filter(([n]) => n === 'Floodwater' || n === 'Mud it left'), [['Floodwater', false], ['Mud it left', true]]);
  assert.equal(named(plan('flood', { parts: { water: 0 } }), 'Floodwater').hidden, true);
  // Lava and the rock it cools to are one part; a fire's edge and its embers are two of one condition.
  const cold = plan('volcano', { parts: { lava: 0 } });
  assert.deepEqual([named(cold, 'Lava').hidden, named(cold, 'Cooled lava').hidden, named(cold, 'Ash on the ground').hidden], [true, true, undefined]);
  assert.deepEqual([named(plan('wildfire', { parts: { embers: 0 } }), 'Fire').much, named(plan('wildfire', { parts: { embers: 0 } }), 'Fire').hidden, named(plan('wildfire', { parts: { fires: 0, embers: 0 } }), 'Fire').hidden], [[1, 0], undefined, true]);
  assert.deepEqual(named(plan('drought', { parts: { dry: 1.5 } }), 'Drought').much, [1.5, 1]);
  // Colours: each on its own condition.
  const tinted = plan('volcano', { fireColour: '#00ff00', groundColour: '#0000ff', cloudColour: '#ff0000' });
  assert.deepEqual([named(tinted, 'Lava').tint, named(tinted, 'Ash on the ground').tint, named(tinted, 'Cooled lava').tint], ['#00ff00', '#0000ff', undefined]);
  // All of it read back from a file as it was.
  for (const id of KINDS) for (const p of plan(id, { parts: Object.fromEntries(partsOf(id).map((x) => [x.id, 0.7])), ...Object.fromEntries(coloursOf(id).map((c) => [c.key, '#345678'])) })) { const s = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed: 3 }, p.type); assert.deepEqual(fieldSourceOf(JSON.parse(JSON.stringify(s)), p.type), s, `${id}: ${p.name}`); }
  // Gone after a month, whatever its own life; there in the middle of it.
  for (const id of ['flood', 'wildfire', 'drought', 'volcano'] as const) {
    const extras = id === 'wildfire' ? { smoke: true as const } : undefined;
    for (const p of plan(id, { stays: 30 }, extras).filter((q) => !q.source.hidden && q.type !== 'wave')) {
      const s = fieldSourceOf({ ...DEFAULT_SOURCES[p.type], ...p.source, seed: 3 }, p.type);
      assert.ok(aliveAt(s, 30.5) < 0.06 * Math.max(1, s.intensity), `${id}: ${p.name} gone after its month (${aliveAt(s, 30.5)})`);
      assert.ok(Math.max(...Array.from({ length: 29 }, (_, d) => aliveAt(s, d))) > 0, `${id}: ${p.name} was there`);
    }
  }
});

test('from its Symbol to how it looks from above and back: one step, one undo, the conditions its look has of its own made once', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  const thing = (id: string) => disasterThings(world).get(id)!, state = (id: string) => JSON.stringify([thing(id).look, thing(id).parts.map((p) => [p.name, p.source]).sort()]);
  const shown = (id: string) => thing(id).parts.filter((p) => !p.source.hidden).map((p) => p.name).sort();
  for (const id of KINDS) for (const many of [false, true]) {
    const look = { ...strikeLook(defaultLook(id), 'symbol', undefined, undefined, undefined, id), ...(['drought', 'accident'].includes(id) ? {} : { stages: true }) }, { min, max, value } = sizeOf(id);
    if (many) cmd.addDisasterScatter(world, { spaceId, disaster: id, least: min + 0.2 * (value - min), most: value + 0.2 * (max - value), path: [[20, 45]], widthKm: 300, count: 25, spreadDays: 2, t, seed: 7, look });
    else cmd.addDisaster(world, { spaceId, disaster: id, size: value, windDeg: 60, at: [15, 42], t, seed: 5, look });
    const th = [...disasterThings(world).values()].at(-1)!, what = `${id}${many ? ', a set' : ''}`, before = state(th.id), symbol = shown(th.id);
    const step = cmd.setDisasterLooks(world, [th.id], { appearance: 'realistic' });
    const plan = planDisaster(id, thing(th.id).size, 60, thing(th.id).look!);
    assert.equal(thing(th.id).look!.appearance, 'realistic');
    // (A condition is called by its own name, a set's by the set's and its own.)
    const own = (n: string) => n.toLowerCase().split(': ').at(-1)!, wanted = plan.sources.filter((p) => !p.source.hidden).map((p) => own(p.name)).sort();
    assert.deepEqual(shown(th.id).map(own).sort(), wanted, `${what}: shown as its look plans`);
    for (const p of thing(th.id).parts) { const q = plan.sources.find((x) => own(p.name) === own(x.name)); if (q && !q.source.hidden) assert.deepEqual([p.source.dress, p.source.tint, p.source.much], [q.source.dress, q.source.tint, q.source.much], `${what}: ${p.name}`); }
    if (many) assert.equal(new Set(thing(th.id).parts.map((p) => JSON.stringify([p.source.scatter!.seed, p.source.scatter!.count, p.source.scatter!.path]))).size, 1, `${what}: all its conditions at the same places`);
    const after = state(th.id), n = thing(th.id).parts.length;
    // Given again: nothing more is made. Back to its sign: what only the other look has is not drawn. And the look again: as it was.
    cmd.setDisasterLooks(world, [th.id], { appearance: 'realistic' });
    assert.equal(state(th.id), after, `${what}: the same look again changes nothing`);
    cmd.setDisasterLooks(world, [th.id], { appearance: 'symbol' });
    assert.deepEqual(shown(th.id), symbol, `${what}: its sign and outline as they were`);
    cmd.setDisasterLooks(world, [th.id], { appearance: 'realistic' });
    assert.deepEqual([state(th.id), thing(th.id).parts.length], [after, n], `${what}: there and back`);
    // One undo of the first step, from the state right after it.
    world.applyDiffs(invertDiffs(step.diffs));
    assert.equal(state(th.id), before, `${what}: one undo, as before`);
    cmd.removeDisaster(world, th.id);
  }
});

test('its stages in time name what the look leaves: when it has truly gone, only of the parts shown, nothing after the day all of it goes', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings, disasterStages } = await import('../src/domain/disaster-things.ts');
  const rows = (id: DisasterId, style?: LookStyle, appearance: 'realistic' | 'symbol' = 'realistic') => {
    cmd.addDisaster(world, { spaceId, disaster: id, size: sizeOf(id).value, windDeg: 60, at: [15, 42], t, seed: 5, look: { ...real(id, style ? { style } : {}), appearance } });
    const th = [...disasterThings(world).values()].at(-1)!, all = disasterStages(th);
    cmd.removeDisaster(world, th.id);
    assert.deepEqual(all.map((r) => r.days), [...all.map((r) => r.days)].sort((a, b) => a - b), id);
    return all;
  };
  const names = (list: ReturnType<typeof rows>) => list.map((r) => r.name), day = (list: ReturnType<typeof rows>, name: string) => list.find((r) => r.name === name)!.days;
  assert.deepEqual(names(rows('meteor')), ['It strikes', 'Fires out', 'Burnt land green again']);
  assert.deepEqual(names(rows('earthquake')), ['It strikes', 'Broken ground grown over']);
  assert.deepEqual(names(rows('accident')), ['It strikes', 'Core burnt out', 'Forest downwind dead', 'Forest green again']);
  for (const n of ['Lava gone', 'Column of ash gone', 'Slopes green again']) assert.ok(names(rows('volcano')).includes(n), n);
  assert.deepEqual(names(rows('nuclear')), ['It strikes', 'Fires out']);
  assert.deepEqual(names(rows('drought')).filter((n) => /green|out$/.test(n)), [], 'a slow one: its conditions say it');
  // (What greens over by degrees has gone when it is green to the eye: as the app's pictures show it.)
  const gone = (id: DisasterId, name: string, from: number, to: number) => { const d = day(rows(id), name); assert.ok(d > from && d < to, `${name}: ${d.toFixed(0)} days`); };
  gone('wildfire', 'Burnt land gone', 1500, 2200); gone('flood', 'Mud it left gone', 260, 420); gone('volcano', 'Cooled lava gone', 15_000, 22_000);
  // On the day itself it is gone, the day before the fires still glow.
  const out = day(rows('meteor'), 'Fires out');
  assert.ok(out > 3 && out < 9 && impactLeft(out + 0.1).fires <= 0.05 && impactLeft(out - 1).fires > 0.05);
  assert.ok(accidentLeft(day(rows('accident'), 'Forest downwind dead')).forest === 1 && accidentLeft(day(rows('accident'), 'Forest green again')).forest < 0.11);
  // A part switched off has no row; a look that stays a month has one for its end and none after; a sign has none of them.
  assert.deepEqual(names(rows('meteor', { parts: { fires: 0 } })), ['It strikes', 'Burnt land green again']);
  assert.deepEqual(rows('meteor', { stays: 30 }).slice(-1), [{ name: 'All of it gone', days: 30 }]);
  assert.deepEqual(names(rows('meteor', { stays: 30 })), ['It strikes', 'Fires out', 'All of it gone']);
  assert.deepEqual(names(rows('accident', undefined, 'symbol')).filter((n) => /Forest|Core/.test(n)), []);
});

test("an impact's crater: under its sign a hole in the heights, dry where there was land; seen from above it is drawn and the heights are left alone", async () => {
  const { world, cmd, spaceId, t } = await project();
  const { sculptOf } = await import('../src/world-model/world-settings.ts');
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  const { applyStamps, cleanStamps } = await import('../src/terrain/sculpt.ts');
  const stamps = () => sculptOf(world.get('map_space', spaceId));
  const sign = strikeLook(defaultLook('meteor'), 'symbol', undefined, undefined, undefined, 'meteor');
  cmd.addDisaster(world, { spaceId, disaster: 'meteor', size: 8000, at: [20.1, 45.1], t, look: sign });
  const [th] = disasterThings(world).values(), cut = stamps();
  assert.deepEqual([cut.length, cut[0].id, cut[0].dry], [1, th.crater, true]);
  // Low land to the east of the place, the sea to the west: the hole is as deep as it is, and no lake.
  const W = 3600, H = 1800, data = new Int16Array(W * H), at = (lon: number, lat: number) => Math.floor((90 - lat) * 10) * W + Math.floor((lon + 180) * 10);
  for (let k = 0; k < data.length; k++) data[k] = (k % W) >= 2000 ? 140 : -60;
  const grid = { width: W, height: H, step: 1, data }, now = applyStamps(grid, cut, 6371).grid.data, kept = applyStamps(grid, cleanStamps(cut.map(({ dry: _d, ...s }) => s)), 6371).grid.data;
  assert.equal(now[at(20.15, 45.15)], 10, 'its floor on the land: dry');
  assert.ok(now[at(19.85, 45.15)] < -500, 'at sea: a hollow of the sea floor');
  assert.ok(kept[at(20.15, 45.15)] < -500, 'one kept from before: as deep as it was cut');
  assert.ok(now[at(21.12, 45.15)] > 300 && now[at(21.12, 45.15)] === kept[at(21.12, 45.15)], 'its rim, the same for both');
  // Another size keeps it dry; seen from above the heights are as they were; its sign again: the hole again.
  cmd.updateDisaster(world, th.id, { size: 4000 });
  assert.deepEqual([stamps()[0].radiusKm, stamps()[0].dry], [40, true]);
  cmd.setDisasterLooks(world, [th.id], { appearance: 'realistic' });
  assert.deepEqual([stamps().length, disasterThings(world).get(th.id)!.crater], [0, null]);
  cmd.setDisasterLooks(world, [th.id], { appearance: 'symbol' });
  assert.deepEqual([stamps().length, stamps()[0].dry, stamps()[0].radiusKm], [1, true, 40]);
  assert.equal(disasterThings(world).get(th.id)!.crater, stamps()[0].id);
});

test('its settings changed: smoke chosen is there and gone again, a part off is off in every condition of a set too', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  for (const many of [false, true]) {
    if (many) cmd.addDisasterScatter(world, { spaceId, disaster: 'wildfire', least: 10, most: 60, path: [[20, 45]], widthKm: 300, count: 25, spreadDays: 0, t, seed: 7, look: real('wildfire', { stages: undefined }) });
    else cmd.addDisaster(world, { spaceId, disaster: 'wildfire', size: 40, windDeg: 60, at: [15, 42], t, seed: 5, look: real('wildfire', { stages: true }) });
    const id = [...disasterThings(world).values()].at(-1)!.id, thing = () => disasterThings(world).get(id)!, haze = () => thing().parts.filter((p) => p.type === 'haze' && !p.source.hidden).length;
    assert.equal(haze(), 0);
    cmd.setDisasterLooks(world, [id], { extras: { smoke: true } });
    assert.equal(haze(), 1, 'smoke chosen');
    cmd.setDisasterLooks(world, [id], { extras: { smoke: false } });
    assert.equal(haze(), 0, 'and not');
    cmd.setDisasterLooks(world, [id], { style: { parts: { ground: 0 }, fireColour: '#33ccff' } });
    const burnt = thing().parts.find((p) => /burnt land$/i.test(p.name))!.source, fire = thing().parts.find((p) => /fire$/i.test(p.name) && p.type === 'fire')!.source;
    assert.deepEqual([burnt.hidden, fire.hidden, fire.tint], [true, undefined, '#33ccff']);
    cmd.setDisasterLooks(world, [id], { style: { parts: { ground: undefined }, fireColour: undefined } });
    assert.deepEqual([thing().parts.find((p) => /burnt land$/i.test(p.name))!.source.hidden, thing().parts.find((p) => p.type === 'fire')!.source.tint, thing().look!.style], [undefined, undefined, undefined]);
    cmd.removeDisaster(world, id);
  }
});

test('pressed where it is seen from above: on its broken fault from end to end, its slopes, its burnt land; not beyond', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings, disasterAt, realPressKm } = await import('../src/domain/disaster-things.ts');
  const deg = (km: number) => km / 111.195;
  const at = (lon: number, lat: number, day = 0) => disasterAt(world, spaceId, { day: t.day + day, ms: t.ms } as typeof t, lon, lat, 1, 6371, compare);
  for (const id of ['earthquake', 'volcano', 'meteor', 'accident'] as const) {
    const size = id === 'earthquake' ? 7.8 : sizeOf(id).value;
    cmd.addDisaster(world, { spaceId, disaster: id, size, windDeg: 90, at: [10, 0], t, seed: 5, look: real(id, id === 'accident' ? {} : { stages: true }) });
    const thing = [...disasterThings(world).values()].at(-1)!, r = realPressKm(id, size);
    assert.ok(r > 0.5);
    assert.equal(at(10, 0), thing.id, id);
    assert.equal(at(10, deg(0.9 * r)), thing.id, `${id}: ${(0.9 * r).toFixed(1)} km off`);
    assert.equal(at(10, deg(1.2 * r)), null, `${id}: not ${(1.2 * r).toFixed(1)} km off`);
    if (id === 'earthquake') { const half = quakeKm(size).fault / 2; assert.ok(half > 1.3 * r); assert.equal(at(10 + deg(0.95 * half), 0), thing.id, 'at the far end of its fault'); assert.equal(at(10 + deg(0.95 * half), deg(4)), null, 'not beside it'); }
    assert.equal(at(10, 0, -1), null, 'not before it struck');
    // One of its layers hidden: still seen, still pressed; all of them: nothing there to press.
    const layers = [...new Set(thing.parts.map((p) => p.layerId))];
    layers.forEach((l, i) => { cmd.updateLayer(world, l, { visible: 0 }); assert.equal(at(10, 0), i < layers.length - 1 ? thing.id : null, `${id}: ${i + 1} of ${layers.length} layers hidden`); });
    for (const l of layers) cmd.updateLayer(world, l, { visible: 1 });
    assert.equal(at(10, 0), thing.id);
    cmd.removeDisaster(world, thing.id);
  }
});

test('in a set each place of a fire, of lava and of a flood lives its own life: from the middle out, for as long as one place lasts', () => {
  const fire: FieldSource = { ...condition('wildfire', 40, 'Fire'), shape: 'circle', radiusKm: 20, lives: true } as FieldSource;
  let first = Infinity, last = 0, inside = 0, n = 0;
  for (let y = -20; y <= 20; y += 0.5) for (let x = -20; x <= 20; x += 0.5) {
    const p = livesAt(fire, x, y); n++;
    assert.ok(p.f >= 0 && p.f <= 1 && p.a >= 0 && p.a <= 1 && p.g >= 0 && p.g <= 1);
    if (p.f > 0.5) { inside++; if (Math.hypot(x, y) < 1.5) first = Math.min(first, p.a); last = Math.max(last, p.a); }
  }
  assert.ok(first < 0.25 && last > 0.85, `from its middle (${first.toFixed(2)}) to its rim (${last.toFixed(2)})`);
  assert.ok(inside / n > 0.3 && inside / n < 0.8);
  // One place: nothing before the fire comes, then its whole strength, then ever less, and gone.
  const life = { rise: 0.2, hold: 0.4, decay: 1 };
  assert.deepEqual([placeLife(life, -1, 0.5), placeLife(life, 0, 0.5), placeLife(life, 0.3, 0.5), placeLife(life, 60, 0.5)], [0, 0, 1, 0]);
  const ages = Array.from({ length: 80 }, (_, i) => placeLife(life, 0.6 + i / 10, 0.5));
  assert.ok(ages.every((v, i) => i === 0 || v <= ages[i - 1] + 1e-9));
  // Burnt land and cooled lava green over by degrees, everywhere at once: while a fire's places go one after the other, no place of theirs is bare before all have begun.
  const years = Array.from({ length: 90 }, (_, i) => 0.6 + i / 10), at = (dress: FieldSource['dress'], g: number, la: number) => placeLife({ ...life, dress }, la, g);
  for (const d of ['burnt', 'crust'] as const) assert.ok(years.every((la) => at(d, 0, la) > 0.02 || at(d, 1, la) < 0.75), d);
  assert.ok(years.some((la) => at('fire', 0, la) < 0.02 && at('fire', 1, la) > 0.75));
  // Lava: narrow tongues from the vent, one of them the whole way, coming to their ends last; no two of a set alike.
  const wide: number[] = [];
  for (const seed of [3, 4, 5, 6]) {
    let far = 0, cells = 0, all = 0, wrong = 0;
    for (let y = -1; y <= 1; y += 0.01) for (let x = -1; x <= 1; x += 0.01) { const r = Math.hypot(x, y); if (r > 1) continue; all++; const p = tonguesAt(seed, x, y); if (p.inside <= 0) continue; cells++; far = Math.max(far, r); if (r > 0.6 && p.a < 0.3) wrong++; }
    assert.ok(tonguesAt(seed, 0, 0).inside > 0.05 && far > 0.85 && cells / all > 0.03 && cells / all < 0.3 && wrong === 0, `tongues ${seed}: to ${far.toFixed(2)}, ${(100 * cells / all).toFixed(0)} % of the circle`);
    wide.push(cells);
  }
  assert.ok(new Set(wide).size > 1);
  // A flood: full about its middle, out along its valleys alone, nothing at its rim.
  let near = 0, mid = 0, rim = 0;
  for (let i = 0; i < 360; i++) { const c = Math.cos((i * Math.PI) / 180), s = Math.sin((i * Math.PI) / 180); near += armsAt(9, 0.15 * c, 0.15 * s, 0.15) / 360; mid += armsAt(9, 0.6 * c, 0.6 * s, 0.6) / 360; rim += armsAt(9, c, s, 1) / 360; }
  assert.ok(near > 0.75 && mid > 0.1 && mid < 0.7 && rim < 0.35 && rim < mid, `${near.toFixed(2)} ${mid.toFixed(2)} ${rim.toFixed(2)}`);
});

test("a set's life on the screen: each member as old as it is shown, those yet to come not there", async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  cmd.addDisasterScatter(world, { spaceId, disaster: 'flood', least: 3, most: 12, path: [[20, 45]], widthKm: 500, count: 60, spreadDays: 10, t, seed: 3, look: real('flood') });
  const th = [...disasterThings(world).values()].at(-1)!, p = th.parts.find((x) => x.type === 'flood')!;
  const list = (age: number, shown: (a: number) => number) => sourcesShown(p.featureId, p.name, p.type, p.source, 20, 45, age, 1000, shown);
  const as = list(10, (a) => a), at4 = list(4, (a) => a);
  assert.ok(as.length === 60 && at4.length > 10 && at4.length < 45, `${at4.length} have begun after four days`);
  assert.ok(new Set(as.map((a) => a.age.toFixed(6))).size > 50, 'each at a moment of its own');
  const all = list(10, () => 2.5);
  assert.ok(all.length === 60 && all.every((a) => a.age === 2.5), 'shown as old as it is told');
  assert.equal(list(10, () => -1).length, 0);
});

test('lava runs over the ground in a few long tongues, downhill and never over the sea; a fire is not an eight-cornered shape', async () => {
  const { spreadWays, comeTo, inTongues } = await import('../src/domain/spread-ways.ts');
  const { NEVER } = await import('../src/domain/spread.ts');
  const lava = { ...condition('volcano', 5, 'Lava', real('volcano', { stages: true })) } as FieldSource, kmDeg = 111.195, r = lava.radiusKm;
  assert.equal(lava.shape, 'spread');
  assert.ok(inTongues(lava) && !inTongues(condition('wildfire', 40, 'Fire')));
  const cells = (g: ReturnType<typeof spreadWays>, by = NEVER / 2) => { const out: Array<[number, number]> = []; for (let j = 0; j < g.height; j++) for (let i = 0; i < g.width; i++) if (g.data[2 * (j * g.width + i)] <= by && g.data[2 * (j * g.width + i) + 1] > 0) out.push([(g.west + (i + 0.5) * g.dLon) * kmDeg, (g.north - (j + 0.5) * g.dLat) * kmDeg]); return out; };
  // On ground falling to the south, 30 m a km.
  const south = spreadWays('lava', lava, [0, 0], (_lon, lat) => 2000 + 30 * lat * kmDeg, 'south', 6371), run = cells(south);
  const area = run.length * (south.dLat * kmDeg) ** 2;
  assert.ok(south.sides && area < 0.2 * Math.PI * r * r, `narrow: ${area.toFixed(0)} of ${(Math.PI * r * r).toFixed(0)} km²`);
  assert.ok(Math.max(...run.map(([x, y]) => Math.hypot(x, y))) > 0.6 * r && Math.max(...run.map(([x, y]) => Math.hypot(x, y))) < 1.12 * r, 'the longest nearly its whole reach');
  assert.ok(run.filter(([, y]) => y < 0).length > 0.75 * run.length, 'downhill');
  assert.deepEqual(cells(spreadWays('lava', lava, [0, 0], (_lon, lat) => 2000 + 30 * lat * kmDeg, 'south', 6371)), run, 'the same whenever asked');
  assert.notDeepEqual(cells(spreadWays('lava', { ...lava, seed: 12 }, [0, 0], (_lon, lat) => 2000 + 30 * lat * kmDeg, 'south', 6371)), run, 'another has ways of its own');
  // A shore a third of its reach away: it stops there.
  const coast = cells(spreadWays('lava', lava, [0, 0], (_lon, lat) => 2000 + 30 * lat * kmDeg, 'coast', 6371, undefined, (_lon, lat) => lat * kmDeg < -0.33 * r));
  assert.ok(coast.length > 30 && Math.min(...coast.map(([, y]) => y)) > -0.45 * r, 'into the sea it does not run');
  // Where it has come to by an age: every cell of it within the boxes, fewer of them the younger it is.
  let boxes = 0;
  for (const age of [0, 0.1, 0.3, 1].map((x) => x * lava.grow)) {
    const list = comeTo(south, age, lava.intensity, lava.grow), here = cells(south, age);
    assert.ok(here.every(([x, y]) => list.some(([w, s, e, n]) => x / kmDeg >= w - 1e-9 && x / kmDeg <= e + 1e-9 && y / kmDeg >= s - 1e-9 && y / kmDeg <= n + 1e-9)), `after ${age} days`);
    assert.ok(list.length >= boxes); boxes = list.length;
  }
  assert.deepEqual(comeTo(south, -1, lava.intensity, lava.grow), []);
  // A fire on even ground without wind: as far between the eight ways of a grid as along them (a new one, by lot; one of
  // before keeps the shape it had).
  const fire = { ...condition('wildfire', 60, 'Fire'), windKmPerDay: 0 } as FieldSource;
  assert.equal(fire.lot, 2);
  const g = spreadWays('fire', fire, [0, 0], () => 100, 'even', 6371), mean = (from: number) => { let sum = 0; for (let k = 0; k < 8; k++) { const b = ((from + 45 * k) * Math.PI) / 180; let d = 0; for (let km = 0.5; km < 1.2 * fire.radiusKm; km += 0.25) { const i = Math.floor(((km * Math.sin(b)) / kmDeg - g.west) / g.dLon), j = Math.floor((g.north - (km * Math.cos(b)) / kmDeg) / g.dLat); if (i >= 0 && j >= 0 && i < g.width && j < g.height && g.data[2 * (j * g.width + i)] < NEVER / 2) d = km; } sum += d / 8; } return sum; };
  assert.ok(mean(22.5) / mean(0) > 0.93 && mean(22.5) / mean(0) < 1.07, `${mean(22.5).toFixed(1)} and ${mean(0).toFixed(1)} km`);
});

test('on the working map a slow one just placed lives its life; a film and a held clock keep to the dates; a hidden condition stays hidden', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  const draw = await import('../src/render-engine/disaster-draw.ts');
  cmd.addDisaster(world, { spaceId, disaster: 'flood', size: 8, windDeg: 60, at: [15, 42], t, seed: 5, look: real('flood', { stages: true }) });
  const th = [...disasterThings(world).values()].at(-1)!, water = th.parts.find((p) => p.type === 'flood')!, full = fullAfter(water.source);
  const active = sourcesShown(water.featureId, water.name, 'flood', water.source, 15, 42, 0, 100, (a) => a);
  const now = (film = false, layerId = water.layerId, type: FieldType = 'flood') => draw.conditionsShown(world, spaceId, layerId, type, t, 100, film, active).filter((a) => a.name === water.name);
  assert.deepEqual(now(), active, 'nothing playing: as the date says');
  const clock = performance.now();
  draw.playLooks([th.id], clock - 0.8 * LIFE_SECONDS * 1000);
  assert.ok(now().length === 1 && Math.abs(now()[0].age - full) < 0.02 * full, 'eight seconds in: at its full extent');
  assert.deepEqual(now(true), active, 'a film follows its dates');
  draw.holdLooksAt(3);
  assert.deepEqual(now(), active, 'held for a photograph: the date');
  draw.holdLooksAt(null);
  draw.playLooks([th.id], clock - 40_000);
  assert.deepEqual(now().map((a) => a.age), active.map((a) => a.age), 'over: the date again');
  // Its look goes with its layers: with any of them shown; in one layer's own pictures only with the topmost of its own.
  const layers = [...new Set(th.parts.map((p) => p.layerId))], order = (id: string) => world.get('layer', id)!.sort_order;
  assert.ok(layers.length > 1);
  assert.equal(draw.withLayers(th, { world, layers: [], alone: false }), false, 'all hidden');
  for (const l of layers) assert.equal(draw.withLayers(th, { world, layers: [l], alone: false }), true);
  const drawn = [...new Set(th.parts.filter((p) => !p.source.hidden).map((p) => p.layerId))].sort((a, b) => order(b) - order(a));
  assert.deepEqual(layers.filter((l) => draw.withLayers(th, { world, layers: [l], alone: true })), [drawn[0]]);
});

test('clouds are heaped on a grid by their own size, and values read blurred lie on squares of the ground, finer than the screen in no picture', async () => {
  const { gridFor, bigFor } = await import('../src/render-engine/disaster-real-gl.ts');
  const { dressSums, DRESS } = await import('../src/render-engine/disaster-dress.ts');
  assert.deepEqual([gridFor(1), gridFor(16), gridFor(1e5)], [1, 1, 0.25]);
  let last = 1;
  for (let size = 1; size < 3000; size *= 1.1) { const g = gridFor(size); assert.ok(g <= last && g > 0); last = g; }
  // (Its light by the size of its heaps: as ever for small ones, wider for large ones, in few steps, so that many clouds of about one size are drawn as one.)
  const light = Array.from({ length: 90 }, (_, i) => bigFor(1.1 ** i));
  assert.ok(light.every((v, i) => (1.1 ** i <= 16 ? v === 1 : v >= light[i - 1])) && light.at(-1)! > 4 && bigFor(24) < 1.5 && new Set(light).size < 20);
  for (const dress of Object.keys(DRESS) as Array<keyof typeof DRESS>) for (const unit of [1, 1.5, 2, 3, 4, 6, 8, 12]) {
    const { beyond, step, res } = dressSums(dress, unit), { far = 0, push = 0 } = DRESS[dress];
    assert.ok(beyond >= (far + push) * unit, 'summed as far beyond the picture as is read');
    assert.ok(Number.isInteger(res) && Number.isInteger(step) && step % res === 0 && step >= far * unit * 0.999, `${dress} at ${unit}: ${step} by ${res}`);
    assert.ok(res <= Math.max(1, unit / 1.5) && (unit > 1.5 || res === 1), 'never coarser than the screen shows');
  }
});

test('from near an impact burns on as land on fire and an accident as embers in its ruin, from far as points of light', async () => {
  const { drawReal } = await import('../src/render-engine/disaster-real.ts'), { RealLayers, SPOT, LIGHT } = await import('../src/render-engine/disaster-real-gl.ts');
  const drawn = (kind: 'meteor' | 'accident', size: number, k: number, age: number) => {
    const L = new RealLayers();
    L.clear();
    drawReal(L, { kind, size, seed: 7, pace: 1, x: 900, y: 500, k, shape: [1.12, 0, 0, 0.89], round: [1, 0, 0, 1], age, sec: Infinity, wind: 1, stays: 1, thin: 1, share: 1, detail: 1, land: null, unit: 1 });
    let cores = 0;
    for (let i = 0; i < L.under.n; i++) if (L.under.data[i * L.under.width + 10] === LIGHT.core) cores++;
    return { fires: L.spots[SPOT.fire - 1].n, cores };
  };
  for (const [kind, size, far, near] of [['meteor', 700, 1.5, 38], ['accident', 5200, 3, 96]] as const) {
    const a = drawn(kind, size, far, 1), b = drawn(kind, size, near, 1);
    assert.ok(a.fires === 0 && a.cores > 0, `${kind} from far: ${a.fires} fires, ${a.cores} lights`);
    assert.ok(b.fires > 0 && b.cores === 0, `${kind} from near: ${b.fires} fires, ${b.cores} lights`);
  }
});

test('while one zooms no piece of a cloud jumps: those there stay where they are, new ones grow out of the others', async () => {
  const { drawReal } = await import('../src/render-engine/disaster-real.ts'), { RealLayers, SPOT, bigFor } = await import('../src/render-engine/disaster-real-gl.ts');
  // Each piece by its own number: where it is and how much of it there is, on the ground (those that share a number left out).
  const pieces = (kind: 'volcano' | 'meteor' | 'accident' | 'earthquake', size: number, k: number, sec: number) => {
    const L = new RealLayers(), out = new Map<number, { x: number; y: number; weight: number }>(), twice = new Set<number>();
    L.finely = true;
    drawReal(L, { kind, size, seed: 7, pace: 1, x: 0, y: 0, k, shape: [1.12, 0, 0, 0.89], round: [1, 0, 0, 1], age: 0, sec, wind: 1, stays: 1, thin: 1, share: 1, detail: 1, land: null, unit: 1 });
    for (const b of L.puffs.values()) for (let i = 0; i < b.rows.n; i++) { const o = i * b.rows.width, f = b.rows.data, id = f[o + 10]; if (out.has(id)) twice.add(id); out.set(id, { x: f[o] / k, y: f[o + 1] / k, weight: (f[o + 6] * f[o + 9]) / k }); }
    for (const id of twice) out.delete(id);
    return out;
  };
  for (const [kind, size, from, to, sec] of [['volcano', 5, 1.2, 12, 5], ['meteor', 700, 1.2, 8, 2.2], ['meteor', 700, 1.2, 8, 5], ['accident', 5200, 6, 40, 3], ['earthquake', 7.8, 1, 8, 6]] as const) {
    let before = pieces(kind, size, from, sec), came = 0;
    for (let k = from * 1.03; k < to; k *= 1.03) {
      const now = pieces(kind, size, k, sec), large = Math.max(...[...now.values()].map((p) => p.weight)), at = `${kind} at ${sec} s, ${k.toFixed(2)} points a km`;
      for (const [id, p] of now) {
        const q = before.get(id);
        if (!q) { came++; assert.ok(p.weight < 0.3 * large, `${at}: a piece comes ${(p.weight / large).toFixed(2)} of the largest`); continue; }
        assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 0.12 * large && Math.abs(p.weight - q.weight) < 0.2 * large, `${at}: a piece moves ${(Math.hypot(p.x - q.x, p.y - q.y) / large).toFixed(2)}, changes ${((p.weight - q.weight) / large).toFixed(2)}`);
      }
      for (const [id, q] of before) assert.ok(now.has(id) || q.weight < 0.3 * large, `${at}: a piece goes that was ${(q.weight / large).toFixed(2)} of the largest`);
      before = now;
    }
    assert.ok(came > 20, `${kind}: more pieces from nearer (${came})`);
  }
  // What marks it from far passes into the land it scarred by degrees, not at one step.
  const marks = (kind: 'meteor' | 'accident', size: number, k: number, age: number) => {
    const L = new RealLayers();
    drawReal(L, { kind, size, seed: 7, pace: 1, x: 0, y: 0, k, shape: [1.12, 0, 0, 0.89], round: [1, 0, 0, 1], age, sec: Infinity, wind: 1, stays: 1, thin: 1, share: 1, detail: 1, land: null, unit: 1 });
    return [SPOT.dot, kind === 'meteor' ? SPOT.burnt : SPOT.site].map((what) => { const r = L.spots[what - 1]; let v = 0; for (let i = 0; i < r.n; i++) v += r.data[i * r.width + 8]; return v; });
  };
  for (const [kind, size, from, to, age] of [['meteor', 700, 0.1, 1.5, 1], ['accident', 5200, 1, 14, 20]] as const) {
    let before = marks(kind, size, from, age);
    assert.ok(before[0] > 0.3 && before[1] === 0, `${kind} from far: a dark spot`);
    for (let k = from * 1.03; k < to; k *= 1.03) { const now = marks(kind, size, k, age); for (const i of [0, 1]) assert.ok(Math.abs(now[i] - before[i]) < 0.15, `${kind}, ${k.toFixed(2)} points a km: ${before[i].toFixed(2)} to ${now[i].toFixed(2)}`); before = now; }
    assert.ok(before[0] === 0 && before[1] > 0.3, `${kind} from nearer: the land itself (${before})`);
  }
  // Its light goes with its size: in steps too small to see where few are in view.
  for (let size = 17; size < 1500; size *= 1.03) assert.ok(bigFor(size * 1.03, true) / bigFor(size, true) < 1.03, `the light of puffs ${size.toFixed(0)} points wide`);
});
