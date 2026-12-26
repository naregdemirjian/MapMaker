// The Galaxy Studio's starting points and variations; star birth set by the kind (step 7b, D913).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, designSet, designLock, designOf, shapeKeyOf, galaxyKeys, armsPart, designValue, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { dialState, followKind, handOf, howCommon, kindOf, kindStop, twinOf, workedOut, birthAt, linked, KIND_DEFAULT, KIND_LINKS } from '../src/space/galaxy-links.ts';
import { galaxyOption, clampOption } from '../src/space/galaxy-options.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { volumeParams } from '../src/space/galaxy-content.ts';
import { SPIRAL_STARTS, SMOOTH_STARTS, SOMBRERO_START, FLEECY_START, LIVELY_STARTS, SIDE_STARTS, START_GROUPS, START_KEYS, applyStart, allWorkedOut, bringBack, fromDesign, ownChanges, rng, startValues, variations, HOW_DIFFERENT, leastStep, type StartKey } from '../src/space/galaxy-starts.ts';

const SIX = { seed: 4242, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const fresh = (): GalaxyDesign => newDesign(SIX, 7);
const worked = (d: GalaxyDesign, k: string, v: number) => designSet(d, k, v, false);
const opt = (k: string) => galaxyOption(k)!;
const onTracks = (d: GalaxyDesign) => { for (const k of START_KEYS) { if (k === 'kind') continue; const o = opt(k), v = designValue(d, o); assert.equal(clampOption(o, v), v, `${k} on its track`); } };

test('star birth follows the kind: less towards Sa, more towards Sd; at the default kind the galaxy is exactly as before (D913)', () => {
  assert.equal(workedOut('birth', KIND_DEFAULT), 1);
  assert.ok(birthAt(1) <= 0.4 && birthAt(7) >= 1.4, `Sa ${birthAt(1)}, Sd ${birthAt(7)}`);
  for (let t = 1; t < 7; t += 0.5) assert.ok(birthAt(t + 0.5) > birthAt(t));
  const d = fresh(), key = keyOf(d);
  // The kind moved away and back: the same key and numbers as before (star birth 1 is not kept in the key).
  const back = followKind(followKind(d, 1, worked), KIND_DEFAULT, worked);
  assert.equal(keyOf(back), key);
  assert.equal(volumeParams(studioShape(back), undefined, 4).birth, undefined, 'no factor at the default kind');
  // At Sa: the young stars and glowing gas dimmed, the key a new one.
  const sa = followKind(d, 1, worked);
  assert.equal(sa.dials.birth, birthAt(1));
  assert.equal(volumeParams(studioShape(sa), undefined, 4).birth, birthAt(1));
  // Set by hand, the kind leaves it.
  const hand = followKind(designSet(d, 'birth', 2), 1, worked);
  assert.equal(hand.dials.birth, 2);
});

test('a galaxy given a kind at step 7a, before star birth followed it, keeps its look: star birth counted as set by hand (D913)', () => {
  // (Made at 7a: the kind Sa kept, no star birth.)
  const d7a = { ...followKind(fresh(), 1, worked) };
  delete d7a.dials.birth;
  const kept = designOf(JSON.parse(JSON.stringify(d7a)), SIX);
  assert.equal(kept.dials.birth, undefined);
  assert.ok(handOf(kept).has('birth'));
  assert.equal(dialState(kept, opt('birth')).value, 1);
  assert.equal(volumeParams(studioShape(kept), undefined, 4).birth, undefined, 'drawn as before');
  // Moving the kind leaves it as it is.
  assert.equal(followKind(kept, 2, worked).dials.birth, undefined);
});

test('a starting point gives what its picture shows: the kind and what it sets worked out, nothing set by hand; locked dials and the Map step stay (D913)', () => {
  const d0 = designSet(designSet(fresh(), 'lie', 0.8), 'systems', 900);
  for (const st of SPIRAL_STARTS) {
    const d = applyStart(d0, st);
    assert.equal(d.start, st.id);
    assert.equal(kindOf(d), st.values.kind);
    assert.equal(d.dials.bar, st.values.bar);
    assert.equal(armsPart(d)!.values!.count, st.values.arms);
    assert.equal(d.dials.size, st.values.size);
    assert.equal(d.seeds.look, st.values.seed);
    // (D3025: M81's middle and where its arms begin are its own; of the others nothing is set by hand)
    const own = KIND_LINKS.filter((k) => (st.values as Record<string, number | undefined>)[k] !== undefined);
    assert.deepEqual(own, st.id === 'm81' ? ['middle', 'start'] : [], `${st.name}: what it sets itself`);
    assert.deepEqual(d.hand.filter((k) => (START_KEYS as readonly string[]).includes(k)).sort(), [...own].sort(), `${st.name}: nothing else set by hand`);
    assert.ok(allWorkedOut(d));
    assert.equal(d.map.systems, 900); assert.equal(d.map.lie, 0.8);
    assert.equal(d.seeds.names, d0.seeds.names, 'names stay');
    onTracks(d);
    // The same start on any design gives the same galaxy (the picture you click is what you get).
    assert.equal(keyOf(d), keyOf(applyStart(designSet(fresh(), 'winding', 33), st)));
  }
  // A locked dial is left alone; your own changes can be brought back.
  const mine = designLock(designSet(designSet(fresh(), 'arms', 7), 'size', 120000), 'size', true);
  const m51 = applyStart(mine, SPIRAL_STARTS.find((s) => s.id === 'm51')!);
  assert.equal(m51.dials.size, 120000, 'locked size kept');
  assert.equal(armsPart(m51)!.values!.count, 2);
  const own = ownChanges(mine, m51);
  assert.deepEqual(own.names, ['Arms']);
  const back = bringBack(mine, m51, own.keys);
  assert.equal(armsPart(back)!.values!.count, 7);
  assert.ok(back.hand.includes('arms'));
});

test('a start may give its bar a length of its own; a design without one is as before, and nothing else sets it (D3025)', () => {
  const long = SPIRAL_STARTS.find((s) => s.id === 'ngc1300')!, usual = SPIRAL_STARTS.find((s) => s.id === 'milky-way')!, plain = applyStart(fresh(), usual), d = applyStart(plain, long), R = d.dials.size;
  // Every other galaxy keeps no such number, and its bar is every bar's.
  assert.ok(!('barHalf' in plain.dials) && !('barHalf' in fresh().dials));
  assert.equal(studioShape(plain).bar!.half, plain.dials.size * 0.17); assert.equal(studioShape(plain).bar!.width, plain.dials.size * 0.05);
  assert.ok(!keyOf(plain).includes('barHalf'), 'nor does its key say so');
  // The long bar: the arms begin at its ends, the rings go by it, it is kept, and it has a key of its own.
  const m = studioShape(d), short = studioShape({ ...d, dials: { ...d.dials, barHalf: undefined } });
  assert.ok(Math.abs(m.bar!.half - R * long.barHalf!) < 1e-6 && m.bar!.width > short.bar!.width);
  assert.ok(m.ride!.arms.length === 2 && m.ride!.arms.every((a) => Math.abs(a.r0 - m.bar!.half) < 1e-6), 'arms from its ends');
  const ring = (x: GalaxyDesign): number => studioShape({ ...x, parts: [...x.parts, { id: 90, type: 'ring', values: { kind: 1 } }] }).rings![0].r;
  assert.ok(Math.abs(ring(d) / ring({ ...d, dials: { ...d.dials, barHalf: undefined } }) - long.barHalf! / 0.17) < 1e-6, 'rings with it');
  assert.deepEqual(designOf(JSON.parse(JSON.stringify(d)), SIX).dials, d.dials);
  assert.notEqual(keyOf(d), keyOf({ ...d, dials: { ...d.dials, barHalf: undefined } }));
  assert.equal(designOf({ ...d, dials: { ...d.dials, barHalf: 7 } }, SIX).dials.barHalf, 0.5, 'held within what can be drawn');
  // Another start gives every bar's again, unless the bar is locked; as a start itself it goes along; turned off and on it is as long as it was.
  assert.equal(applyStart(d, usual).dials.barHalf, undefined); assert.equal(keyOf(applyStart(d, usual)), keyOf(plain));
  assert.equal(applyStart(designLock(d, 'bar', true), usual).dials.barHalf, long.barHalf);
  assert.equal(keyOf(fromDesign(fresh(), d)), keyOf(d));
  assert.equal(keyOf(designSet(designSet(d, 'bar', 0), 'bar', 1)), keyOf({ ...d, parts: designSet(designSet(d, 'bar', 0), 'bar', 1).parts }));
  assert.ok(variations(d, 1, 'lot').every((v) => v.design.dials.barHalf === long.barHalf));
});

test('a start is of the class its own line names, as the studio reads it from the kind (D3025)', () => {
  // (Left out: "Like the Milky Way", the default kind, between Sb and Sbc; M82's class, no stop of the Kind dial; the starts whose lines name none.)
  for (const s of [...SPIRAL_STARTS.filter((x) => x.id !== 'milky-way'), SOMBRERO_START, ...SMOOTH_STARTS, FLEECY_START, LIVELY_STARTS[0], ...SIDE_STARTS]) {
    const named = /\(([SEI][^()]*?)1?\)$/.exec(s.about)?.[1], code = kindStop(kindOf(applyStart(fresh(), s))).code;
    assert.equal(s.values.bar ? code.replace(/^[SI]/, '$&B') : code, named, s.id);
  }
});

test('no start like a real galaxy is "not seen in nature", or its real twin is not shown beside it (D3025)', () => {
  // (The dials as the studio reckons with them, GalaxyStudio.tsx; where the arms begin counts only without a bar.)
  const counted = ['middle', 'size', 'arms', 'winding', 'start', 'angular', 'lop', 'where', 'thick', 'flare', 'warp', 'faint', 'halo', 'haloSize'];
  for (const s of START_GROUPS.flatMap((g) => g.starts)) {
    const d = applyStart(fresh(), s), what = howCommon(d, counted.filter((x) => x !== 'start' || !s.values.bar).map(opt));
    assert.equal(what.word === 'not seen in nature', s.id === 'square', `${s.id}: ${what.word}: ${what.past.join(', ')}`);
    // (No photograph of the Milky Way from outside, and none of NGC 5907 to show: the nearest kind beside them, as before.)
    if (!['milky-way', 'ngc5907', 'square'].includes(s.id)) assert.ok(s.like.startsWith(twinOf(d).name.split(',')[0]), `${s.id}, like ${s.like}: ${twinOf(d).name} beside it`);
  }
});

test('a galaxy kept with Surprise me as its start, which is gone, opens and reads as any other (D3027)', () => {
  const kept: GalaxyDesign = { ...followKind(designSet(designSet(fresh(), 'size', 30000), 'arms', 2), 5.05, worked), start: 'surprise' };
  const d = designOf(JSON.parse(JSON.stringify(kept)), SIX);
  assert.equal(d.start, 'surprise'); assert.deepEqual(d.dials, kept.dials); assert.equal(keyOf(d), keyOf(kept));
  assert.equal(keyOf(d), keyOf((({ start: _, ...rest }) => rest)(kept) as GalaxyDesign), 'its start is a word alone: nothing of the galaxy goes by it');
  assert.ok(twinOf(d).name && studioShape(d).ride && variations(d, 0).length === 6);
  // Another start from it, its own changes brought back, and itself taken as a start.
  const other = applyStart(d, SPIRAL_STARTS[1]), own = ownChanges(d, other);
  assert.equal(other.start, 'm51'); assert.ok(own.keys.includes('arms') || own.keys.includes('size'));
  assert.equal(bringBack(d, other, own.keys).dials.size, 30000);
  assert.equal(keyOf(fromDesign(fresh(), d)), keyOf(d));
});

test('every variation is one that is seen: far enough, true to its word, a galaxy of nature (D3026)', () => {
  const armsWord = /arms|wound/;
  for (const s of START_GROUPS.flatMap((g) => g.starts)) for (const h of HOW_DIFFERENT) for (let round = 0; round < 6; round++) {
    const d = applyStart(fresh(), s), at = (x: GalaxyDesign, k: StartKey) => (k === 'kind' ? kindOf(x) : designValue(x, opt(k))), v = variations(d, round, h.id), said = `${s.id}, ${h.id}, ${round}`;
    assert.equal(v.length, 6, said);
    assert.equal(new Set(v.map((x) => x.word)).size, 6, `${said}: ${v.map((x) => x.word).join('; ')}`);
    for (const x of v) {
      const t0 = kindOf(d), t1 = kindOf(x.design), words = x.word.split(', ');
      assert.equal(words.length, h.id === 'lot' ? 2 : 1, `${said}: ${x.word}`);
      // What moves one's own (not by the kind) moves by a step one sees, held in nature's band.
      const hand = handOf(x.design);
      for (const k of START_KEYS) {
        const a = at(d, k), b = at(x.design, k), least = leastStep(k, t0, b > a), o = opt(k), band = o.band ?? [o.min, o.max];
        if (a === b || !least || (linked(k) && !hand.has(k)) || (t1 !== t0 && linked(k))) continue;
        assert.ok((o.log ? Math.max(a / b, b / a) >= 0.98 * Math.pow(least, 0.9) : Math.abs(a - b) >= 0.88 * least), `${said}: ${x.word}: ${k} ${a} to ${b} is not seen`);
        assert.ok(b >= Math.min(a, band[0]) - 1e-9 && b <= Math.max(a, band[1]) + 1e-9, `${said}: ${x.word}: ${k} ${b} is not in nature`);
      }
      // A size twice or half yours at the most.
      assert.ok(Math.max(at(d, 'size') / at(x.design, 'size'), at(x.design, 'size') / at(d, 'size')) < 2.05, `${said}: ${x.word}`);
      // A spiral stays a spiral; a round galaxy of old stars gets no bar; no word of arms where none are seen.
      if (t0 >= 1 && t0 <= 7.5) assert.ok(t1 >= 1 && t1 <= 7, `${said}: ${x.word}: kind ${t1}`);
      if (t0 < -3.5 && t1 === t0) assert.equal(x.design.dials.bar, d.dials.bar, `${said}: ${x.word}`);
      if (t1 === t0 && (t0 < 0.5 || t0 > 8.5 || (t0 > 7.5 && at(d, 'where') < 0.3 && at(x.design, 'where') < 0.3))) assert.ok(!armsWord.test(x.word), `${said}: ${x.word}`);
    }
  }
});

test('six variations, each with its word, differing by "a little" to "a lot"; locked dials kept; after 1,000 random runs still six on their tracks (D913)', () => {
  const d = fresh();
  for (const h of HOW_DIFFERENT) {
    const v = variations(d, 0, h.id);
    assert.equal(v.length, 6, h.name);
    const keys = new Set(v.map((x) => keyOf(x.design)));
    assert.equal(keys.size, 6, 'six different galaxies');
    assert.ok(!keys.has(keyOf(d)), 'none is the galaxy itself');
    for (const x of v) assert.ok(x.word.length > 0);
    if (h.id === 'lot') assert.ok(v.filter((x) => x.word.includes(',')).length >= 3, 'a lot: a second dial moved too');
  }
  assert.deepEqual(variations(d, 3, 'some').map((x) => x.word), variations(d, 3, 'some').map((x) => x.word), 'the same six for the same round');
  // How far "a little" and "a lot" move the size.
  const sizeOf = (how: 'little' | 'lot') => { for (let r = 0; r < 40; r++) { const v = variations(d, r, how).find((x) => x.word.startsWith('larger')); if (v) return v.design.dials.size; } return 0; };
  assert.ok(sizeOf('lot') > sizeOf('little') && sizeOf('little') > d.dials.size);
  // 1,000 random runs of dials, locks, set-by-hand values, starts and variations.
  const r = rng(7);
  let x = fresh();
  for (let i = 0; i < 1000; i++) {
    const a = r();
    if (a < 0.2) { const all = START_GROUPS.flatMap((g) => g.starts); x = applyStart(x, all[Math.floor(r() * all.length)]); }
    else if (a < 0.35) { const k = START_KEYS[Math.floor(r() * START_KEYS.length)]; x = designLock(x, k, r() < 0.5); }
    else if (a < 0.55) { const k = START_KEYS[Math.floor(r() * START_KEYS.length)], o = opt(k); x = k === 'kind' ? followKind(x, -5 + r() * 12, worked) : designSet(x, k, o.min + r() * (o.max - o.min)); }
    else if (a < 0.65) { const all = [...SPIRAL_STARTS, SOMBRERO_START, ...SMOOTH_STARTS]; x = applyStart(x, all[Math.floor(r() * all.length)]); }
    else { const v = variations(x, i, HOW_DIFFERENT[Math.floor(r() * 3)].id); if (v.length) x = v[Math.floor(r() * v.length)].design; }
    const v = variations(x, i, 'some');
    // (D914: Roundness and the middle's light vary a spiral only once reshaped by hand; a galaxy without arms has none to vary.)
    // (D915: Branching, Arm shape and Corners per turn are not varied; Tidy or fleecy is, as the arms are.)
    // (D918: where stars are born and Lopsided vary a ragged galaxy, or one where they were set.)
    // (D919: the side view's dials are not varied; D920: nor those round the galaxy.)
    // (D3026: nor what one would not see: arms, a middle, a bar, how it lies, by the kind and where stars are born.)
    const burst = kindOf(x) > 7.5 && designValue(x, opt('where')) < 0.3;
    const free = START_KEYS.filter((k) => !['branch', 'angular', 'corners', 'boxy', 'thick', 'flare', 'warp', 'lifted', 'faint', 'halo', 'haloSize', 'clusters'].includes(k) && !x.locked.includes(k) && !((k === 'round' || k === 'sersic') && kindOf(x) >= 1 && x.dials[k] === undefined) && !((k === 'where' || k === 'lop') && kindOf(x) <= 7.5 && x.dials[k] === undefined) && !((kindOf(x) < 0.5 || kindOf(x) > 8.5 || burst) && ['arms', 'reach', 'winding', 'start', 'fleece'].includes(k)) && !(kindOf(x) < 0.5 && k === 'seed') && !((kindOf(x) > 8.5 || burst) && k === 'middle') && !(kindOf(x) > 8.5 && burst && k === 'lop') && !(burst && k === 'bar') && !(kindOf(x) < -3.5 && (k === 'bar' || k === 'birth'))).length;
    if (free >= 6) assert.ok(v.length >= 5, `${v.length} variations with ${free} dials free`);
    for (const y of v) { onTracks(y.design); for (const k of x.locked) assert.equal(k === 'kind' ? kindOf(y.design) : designValue(y.design, opt(k)), k === 'kind' ? kindOf(x) : designValue(x, opt(k)), `${k} locked`); }
    // The keys of a design held as kept are well formed.
    galaxyKeys({ kind: 'invented', ...startValuesSix(x), v: 2, design: x });
  }
});

test('My galaxies and this project\'s galaxies as starts: the design\'s shape exactly, its dials set by hand and random details too (D913)', () => {
  let src = applyStart(fresh(), SPIRAL_STARTS[2]);
  src = designSet(src, 'winding', 33);
  src = { ...src, parts: src.parts.map((p) => (p.type === 'disc' ? { ...p, values: { roll: 3 } } : p)) };
  const d = fromDesign(designSet(fresh(), 'systems', 1200), src);
  const key = keyOf;
  assert.equal(key(d), key(src));
  assert.ok(d.hand.includes('winding'));
  assert.equal(d.map.systems, 1200);
});

const startValuesSix = (d: GalaxyDesign) => { const v = startValues(d); return { seed: v.seed, systems: d.map.systems, arms: v.arms, pitch: v.winding, radiusLy: v.size, bar: v.bar > 0 }; };
const keyOf = (d: GalaxyDesign) => shapeKeyOf({ kind: 'invented', ...startValuesSix(d), v: 2, design: d });
