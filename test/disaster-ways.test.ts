// Land and sea, and how things spread (D13005, the disasters overhaul's step 4): each part of a new disaster lies where
// its nature puts it; a circle, a line and a plume come and go place by place, never as a balloon from the middle; what
// was placed before is planned as before; a flat map takes none of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDisaster, DISASTERS, defaultLook, lookBefore, lookChecked, strikeLook, natureOf, groundBefore } from '../src/domain/disasters.ts';
import { dries, dryShare, fieldSourceOf, sourceValue, sourceReach, placeAt, waysAt, waysDrawn, comeShare, stayShare, stayEdge, blobAt, type FieldSource } from '../src/domain/fields.ts';

const drought = () => fieldSourceOf(planDisaster('drought', 1500, 0, defaultLook('drought')).sources[0].source, 'drought');
const at = (s: FieldSource, x: number, y: number, age: number) => sourceValue(s, Math.hypot(x, y), Math.atan2(x, y), age);
/** Places over a source's square, in km from its middle. */
function* places(r: number, n = 40): Generator<[number, number]> {
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) yield [(-1 + (2 * (i + 0.5)) / n) * r, (-1 + (2 * (j + 0.5)) / n) * r];
}

test('each part of a new disaster lies where its nature puts it: ground things on land, waves at sea, what is in the air over both', () => {
  assert.equal(natureOf('drought', 'Drought'), 'land');
  assert.equal(natureOf('wave', 'Tsunami'), 'sea');
  assert.equal(natureOf('smoke', 'Smoke'), null);
  assert.equal(natureOf('smoke', 'Ash on the ground'), 'land');
  for (const d of DISASTERS) {
    const look = defaultLook(d.id);
    assert.deepEqual(look, { ...lookBefore(d.id), ground: 'nature', ways: 4 });
    for (const p of planDisaster(d.id, d.size.value, 60, look).sources) {
      assert.equal(p.source.ways, 4, `${d.id}: ${p.name} by the new ways`);
      assert.equal(p.source.ground ?? null, natureOf(p.type, p.name), `${d.id}: ${p.name}`);
    }
  }
  // Chosen by hand: what lies on the ground where that says; everywhere, when that is chosen.
  const strike = (ground: 'all' | 'sea') => planDisaster('nuclear', 100, 60, { ...defaultLook('nuclear'), ground }).sources;
  assert.ok(strike('all').every((p) => p.source.ground === undefined || p.type === 'wave'));
  assert.equal(strike('sea').find((p) => p.type === 'damage')!.source.ground, 'sea');
});

test('what was placed before is planned as before; a flat map takes none of the new ways; a look given moves a kept one to them', () => {
  for (const d of DISASTERS) for (const p of planDisaster(d.id, d.size.value, 60, lookBefore(d.id)).sources) {
    assert.equal(p.source.ways, undefined, `${d.id}: ${p.name}`);
    assert.equal(p.source.patches, undefined);
  }
  // Read back from a file: the ways kept; on a flat map the ground its kind had before and no ways.
  assert.deepEqual(lookChecked(defaultLook('drought'), 'drought'), { wind: 'none', ground: 'nature', ways: 4 });
  assert.deepEqual(lookChecked({ ...defaultLook('drought'), flat: true }, 'drought'), { wind: 'none', ground: groundBefore('drought'), flat: true });
  assert.equal(lookChecked({ wind: 'none', ground: 'land' }, 'drought')!.ways, undefined, 'a kept look stays a kept look');
  for (const p of planDisaster('drought', 800, 0, { ...defaultLook('drought'), flat: true }).sources) assert.equal(p.source.ways, undefined);
  // A kept drought (it could lie on the sea: ground 'all') given the new look: on land, by the new ways.
  const mended = strikeLook({ wind: 'none', ground: 'all' }, 'symbol', undefined, undefined, undefined, 'drought');
  assert.equal(mended.ground, 'nature');
  assert.equal(mended.ways, 4);
  assert.equal(planDisaster('drought', 800, 0, mended).sources[0].source.ground, 'land');
  // A flat map's stays as it was.
  assert.equal(strikeLook({ wind: 'none', ground: 'all', flat: true }, 'symbol', undefined, undefined, undefined, 'drought').ways, undefined);
});

test('a source keeps its ways through a file; patches only with them', () => {
  const s = drought();
  assert.equal(s.ways, 4);
  // (D13007: a new one is one area from its middle, its edge ragged; those of before in patches of their own, below.)
  assert.ok(s.patches! > 0 && s.patches! < 0.5, 'a drought is one area');
  assert.deepEqual(fieldSourceOf(JSON.parse(JSON.stringify(s)), 'drought'), s);
  assert.equal(fieldSourceOf({ ...s, ways: undefined }, 'drought').patches, undefined);
  assert.equal(waysDrawn(fieldSourceOf({ ...s, ways: undefined }, 'drought'), 10), null, 'one of before is drawn as before');
});

test('a drought of before (D13005) comes in patches that join: it lies at its full size, and far places come before near ones', () => {
  const s = { ...drought(), patches: 0.85, rise: 90, grow: 365 }, r = s.radiusKm;
  const full = s.rise + s.grow;
  assert.equal(sourceReach(s, 1), sourceReach(s, full), 'at its full size from the start');
  // Grown: each place as the shape of D362 has it.
  for (const [x, y] of places(r, 12)) assert.ok(Math.abs(at(s, x, y, full + 1) - s.intensity * blobAt(s, x, y, r)) < 1e-9);
  // Through its growing: never over its grown value, never less than before (no flicker), and more of it week by week.
  let before = new Map<string, number>(), covered = -1;
  const shares: number[] = [];
  for (let k = 1; k <= 12; k++) {
    const age = (full * k) / 12, now = new Map<string, number>();
    let n = 0, all = 0;
    for (const [x, y] of places(r)) {
      const v = at(s, x, y, age), key = `${x},${y}`, end = at(s, x, y, full + 1);
      assert.ok(v <= end + 1e-9 && v >= (before.get(key) ?? 0) - 1e-9);
      now.set(key, v);
      if (end > 0.05) { all++; if (v > 0.5 * end) n++; }
    }
    assert.ok(n >= covered);
    covered = n; before = now; shares.push(n / all);
  }
  assert.ok(shares[11] > 0.99 && shares[2] > 0.02 && shares[2] < 0.6, `grows over its whole time (${shares.map((v) => v.toFixed(2)).join(' ')})`);
  // In patches: half-way, many places far from the middle have come while nearer ones have not.
  const w = waysAt(s, full / 2);
  let farCome = 0, nearNot = 0;
  for (const [x, y] of places(r)) {
    const p = placeAt(s, x, y), d = Math.hypot(x, y) / r;
    if (p.f <= 0.02) continue;
    if (d > 0.6 && comeShare(w, p.a) > 0.9) farCome++;
    if (d < 0.4 && comeShare(w, p.a) < 0.1) nearNot++;
  }
  assert.ok(farCome > 20 && nearNot > 20, `patches all over (${farCome} far ones come, ${nearNot} near ones not)`);
  // Without patches (a strike's damage): a front from the middle, the nearer the sooner.
  const plain = { ...s, patches: undefined };
  for (const d of [0.2, 0.5, 0.8]) assert.ok(placeAt(plain, d * r, 0).a < placeAt(plain, (d + 0.15) * r, 0).a + 0.25);
});

test('a new drought is one area from first to last (D13007): it grows from its middle, whole, and leaves from its edge', () => {
  for (const seed of [1, 5, 7, 12, 23, 46, 104, 211]) {
    const s = { ...drought(), seed }, r = 2 * s.radiusKm, N = 60, step = (2 * r) / N; // (With room round it: what is free outside it hangs together.)
    // The places where it lies at an age (over what its outline goes by), and how many separate areas and holes they make.
    const pieces = (age: number) => {
      const on = Array.from({ length: N * N }, (_, k) => at(s, -r + ((k % N) + 0.5) * step, -r + (Math.floor(k / N) + 0.5) * step, age) > 0.02 * s.intensity);
      const parts = (want: boolean) => {
        const seen = new Uint8Array(N * N), sizes: number[] = [];
        for (let k = 0; k < N * N; k++) {
          if (seen[k] || on[k] !== want) continue;
          let n = 0; const todo = [k]; seen[k] = 1;
          while (todo.length) { const q = todo.pop()!, x = q % N, y = Math.floor(q / N); n++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], ...(want ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [])]) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < N && b < N && !seen[b * N + a] && on[b * N + a] === want) { seen[b * N + a] = 1; todo.push(b * N + a); } } }
          sizes.push(n);
        }
        return sizes.sort((a, b) => b - a);
      };
      return { lies: parts(true), free: parts(false) };
    };
    let was = 0;
    for (const age of [30, 60, 120, 180, 270, 365, 550, 800]) {
      const { lies, free } = pieces(age), all = lies.reduce((a, b) => a + b, 0);
      assert.ok(lies.length === 1, `${seed}: one area ${age} days in (${lies.join(' ')})`);
      assert.ok(free.length === 1, `${seed}: no holes ${age} days in (${free.join(' ')})`);
      assert.ok(all >= was); was = all;
    }
    // Nearly nothing after three months; about its middle after half a year; full after two years.
    assert.ok(at(s, 0, 0, 90) < 0.5 * at(s, 0, 0, 800), `${seed}: hardly begun after three months`);
    assert.ok(at(s, 0, 0, 200) > 0.7 * at(s, 0, 0, 800), `${seed}: its middle dry after half a year`);
    // (D13008: seen from above it comes everywhere within it by one share, the land deciding where first: a first tenth
    // within the month and a half.)
    const seen = { ...s, dress: 'dry' as const }, share = at(seen, 0, 0, 45) / at(seen, 0, 0, s.grow + s.rise);
    assert.ok(dries(seen) && !dries(s) && Math.abs(share - dryShare(seen, 45)) < 1e-9 && share > 0.1 && share < 0.4, `${seed}: a first share after six weeks (${share.toFixed(2)})`);
    for (const back of [1, 2, 3]) { const { lies } = pieces(s.rise + s.hold + back * s.decay), all = lies.reduce((a, b) => a + b, 0); assert.ok(lies.length <= 1, `${seed}: still one area as it leaves (${lies.join(' ')})`); assert.ok(all <= was); was = all; }
  }
});

test('fading is place by place too: the edges and thin places first, the whole a little paler, all gone when it has faded', () => {
  const s = drought(), r = s.radiusKm, end = s.rise + s.hold;
  assert.equal(waysAt(s, end).gone, 0);
  assert.equal(waysAt(s, end + 40 * s.decay).gone, 1);
  let last = 0;
  for (let k = 1; k <= 20; k++) { const g = waysAt(s, end + (k * s.decay) / 2).gone; assert.ok(g >= last && g <= 1); last = g; }
  // A place of little staying power goes before one of much; each only ever fades.
  for (const g of [0, 0.3, 0.7, 1]) {
    let was = 1;
    for (let k = 0; k <= 50; k++) { const v = stayShare(k / 50, g); assert.ok(v <= was + 1e-12 && v >= 0); was = v; }
    assert.equal(stayShare(1, g), 0);
    assert.equal(stayEdge(1, g), 0);
  }
  assert.ok(stayShare(0.4, 0.1) < 0.05 && stayShare(0.4, 0.9) > 0.7);
  // On the map: half gone, the middle still lies there and most of the rim has left.
  const half = end + 2.2 * s.decay;
  let rim = 0, rimLeft = 0, mid = 0, midLeft = 0;
  for (const [x, y] of places(r)) {
    const d = Math.hypot(x, y) / r, full = at(s, x, y, end), v = at(s, x, y, half);
    if (full <= 0.02 * s.intensity) continue;
    if (d > 0.75) { rim++; if (v > 0.1 * full) rimLeft++; } else if (d < 0.35) { mid++; if (v > 0.1 * full) midLeft++; }
  }
  assert.ok(midLeft / mid > rimLeft / rim + 0.3, `the rim first (${(rimLeft / rim).toFixed(2)} of the rim left, ${(midLeft / mid).toFixed(2)} of the middle)`);
});

test('a plume of the new ways leaves from its far end', () => {
  const p = planDisaster('volcano', 300, 90, { ...defaultLook('volcano'), wind: 'steady' }).sources.find((q) => q.source.shape === 'plume')!;
  const s = fieldSourceOf(p.source, p.type);
  assert.equal(s.ways, 4);
  const end = s.rise + s.hold, L = s.windKmPerDay * Math.min(end, s.most ?? end);
  const near = (age: number) => at(s, 0.15 * L, 0, age), far = (age: number) => at(s, 0.8 * L, 0, age);
  assert.ok(near(end) > 0 && far(end) > 0, 'it reaches out along the wind');
  const later = end + 3 * s.decay;
  assert.ok(far(later) / far(end) < 0.5 * (near(later) / near(end)), 'the far end goes first');
});

test('a fire of the new ways: it comes to each place once, sooner downwind, one cell into water and no farther; it lives as long as it spreads', async () => {
  const { spreadWays, WAYS_CELLS } = await import('../src/domain/spread-ways.ts');
  const { NEVER } = await import('../src/domain/spread.ts');
  const { aliveAt, lifespan, strengthAt } = await import('../src/domain/fields.ts');
  const p = planDisaster('wildfire', 100, 90, { ...defaultLook('wildfire'), wind: 'steady' }).sources.find((q) => q.type === 'fire')!;
  const s = fieldSourceOf(p.source, 'fire');
  // Even land, with a sea east of 1.2° (a straight coast).
  const g = spreadWays('fire', s, [0, 0], (lon) => (lon > 1.2 ? -50 : 100), 'test', 6371);
  assert.equal(g.ways, 4);
  assert.equal(g.width, WAYS_CELLS);
  const at = (lon: number, lat: number) => g.data[2 * (Math.floor((g.north - lat) / g.dLat) * g.width + Math.floor((lon - g.west) / g.dLon))];
  assert.ok(at(0, 0) === 0 && at(0.3, 0) > 0 && at(0.6, 0) > at(0.3, 0), 'later the farther');
  assert.ok(at(0.5, 0) < at(-0.5, 0), 'sooner downwind (the wind blows east)');
  assert.ok(at(1.2 + 0.5 * g.dLon, 0) < NEVER / 2, 'into the first cell of water, for the map\'s own coast to cut');
  assert.equal(at(1.2 + 2.5 * g.dLon, 0), NEVER, 'and no farther');
  // The whole lasts while it spreads, though one place burns a day or so.
  assert.equal(strengthAt(s, s.grow * 0.9), 0);
  assert.ok(aliveAt(s, s.grow * 0.9) > 0 && aliveAt(s, lifespan(s) + 0.01) === 0 && aliveAt(s, lifespan(s) - 0.5) > 0);
  // The same whenever asked.
  assert.deepEqual(spreadWays('fire', s, [0, 0], (lon) => (lon > 1.2 ? -50 : 100), 'test', 6371).data, g.data);
});

test('a flood of the new ways runs down the valley and stops by the lie of the land: never on a circle, never deeper than its strength', async () => {
  const { spreadWays, FLOOD_RUN } = await import('../src/domain/spread-ways.ts');
  const { NEVER } = await import('../src/domain/spread.ts');
  const p = planDisaster('flood', 5, 0, defaultLook('flood')).sources[0];
  const s = fieldSourceOf(p.source, 'flood'), r = s.radiusKm, kmDeg = (6371 * Math.PI) / 180;
  // A valley running south, falling 1 m a km, its sides rising 20 m a km; the source in it.
  const ground = (lon: number, lat: number) => 500 + lat * kmDeg + 20 * Math.abs(lon) * kmDeg;
  const g = spreadWays('flood', s, [0, 0], ground, 'valley', 6371);
  const cell = (lon: number, lat: number) => 2 * (Math.floor((g.north - lat) / g.dLat) * g.width + Math.floor((lon - g.west) / g.dLon));
  const depth = (lon: number, lat: number, level = s.intensity) => { const k = cell(lon, lat); return g.data[k] <= level ? Math.max(0, level - g.data[k + 1]) : 0; };
  const south = (km: number) => -km / kmDeg;
  assert.ok(depth(0, south(0.3 * r)) > 0, 'down the valley');
  assert.ok(depth(0, south(0.3 * r)) <= s.intensity, 'never deeper than its strength, however far the ground falls');
  assert.equal(depth(0, -south(0.1 * r)), 0, 'not up the valley (5 m of water, the ground 15 m higher)');
  assert.equal(depth(2 / kmDeg, south(0.3 * r)), 0, 'not up its sides');
  // It loses its height on the way: gone well before the edge of what is followed.
  assert.equal(depth(0, south(0.97 * r)), 0);
  assert.ok(depth(0, south(0.5 * FLOOD_RUN * r)) < depth(0, south(0.1 * FLOOD_RUN * r)), 'shallower the farther');
  // As it rises the nearer places first; draining is the same backwards (the same numbers read at a lower level).
  assert.ok(depth(0, south(0.1 * r), 0.3 * s.intensity) > 0 && depth(0, south(0.5 * r), 0.3 * s.intensity) === 0);
  // On even ground: about its run, a little more here and less there by lot (no circle).
  const even = spreadWays('flood', s, [0, 0], () => 100, 'even', 6371);
  const reach = (bearing: number) => { let d = 0; for (let km = 2; km < r; km += 2) { const k = 2 * (Math.floor((even.north - (km * Math.cos(bearing)) / kmDeg) / even.dLat) * even.width + Math.floor(((km * Math.sin(bearing)) / kmDeg - even.west) / even.dLon)); if (even.data[k] < NEVER / 2 && even.data[k] <= s.intensity) d = km; } return d; };
  const reaches = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => reach((i * Math.PI) / 4));
  assert.ok(Math.max(...reaches) < r && Math.min(...reaches) > 0.4 * r, `within what is followed (${reaches.join(' ')} of ${r} km)`);
  assert.ok(Math.max(...reaches) - Math.min(...reaches) > 0.08 * r, 'ragged by lot');
});

test('the one button mends a kept drought that lay on the sea: its look given, it keeps to the land by the new ways, in one undo', async () => {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  const { gregorian } = await import('../src/core-time/index.ts');
  const { oldLook } = await import('../src/domain/disasters.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Ways').result;
  const t = gregorian.fromCivil({ year: 2031, month: 3, day: 14 });
  const one = () => [...disasterThings(world).values()].at(-1)!;
  // Kept from before D362 (no look at all), from before D13005 (land only chosen then), and one of step 3 (a Symbol, the ways before).
  for (const look of [undefined, oldLook('drought'), lookBefore('drought'), { ...lookBefore('drought'), appearance: 'symbol' as const }]) {
    cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 3000, windDeg: 0, at: [15, 38], t, seed: 5, ...(look ? { look } : {}) });
    const th = one(), was = th.parts[0].source;
    assert.equal(was.ways, undefined, 'placed as before, it is as before');
    const done = cmd.setDisasterLooks(world, [th.id], { appearance: 'symbol' });
    const now = one();
    assert.equal(now.look!.ways, 4);
    assert.equal(now.look!.ground, 'nature');
    assert.equal(now.parts[0].source.ground, 'land');
    assert.equal(now.parts[0].source.ways, 4);
    assert.ok(now.parts[0].source.patches! > 0);
    world.applyDiffs(invertDiffs(done.diffs));
    assert.deepEqual(one().parts[0].source, was, 'one undo: as it was');
    cmd.removeDisaster(world, th.id);
  }
  // A new one, placed as the tool places it, is of the new ways from the start; "land and sea" chosen stays chosen.
  cmd.addDisaster(world, { spaceId, disaster: 'drought', size: 500, windDeg: 0, at: [15, 38], t, seed: 6, look: defaultLook('drought') });
  const id = one().id;
  assert.equal(one().parts[0].source.ways, 4);
  cmd.updateDisaster(world, id, { ground: 'all' });
  assert.equal(one().parts[0].source.ground, undefined);
  assert.equal(one().look!.ways, 4, 'still of the new ways');
  cmd.updateDisaster(world, id, { ground: 'nature' });
  assert.equal(one().parts[0].source.ground, 'land');
});

test('a fire and lava cross no water wider than a river, whatever the coarse heights say (D13006)', async () => {
  const { spreadWays, RIVER_KM } = await import('../src/domain/spread-ways.ts');
  const { NEVER } = await import('../src/domain/spread.ts');
  // Even ground 50 m high everywhere: heights that do not know of the water. A channel runs north to south 12 km east.
  const km = 1 / 111.2, fire = fieldSourceOf({ ...planDisaster('wildfire', 60, 90, defaultLook('wildfire')).sources[0].source, windKmPerDay: 0 }, 'fire');
  const run = (wide: number | null) => spreadWays('fire', fire, [0, 0], () => 50, 'even', 6371, undefined, wide === null ? null : (lon) => lon > 12 * km && lon < (12 + wide) * km);
  const burnt = (r: ReturnType<typeof run>, from: number) => { let n = 0; for (let k = 0; k < r.width * r.height; k++) if (r.data[2 * k] < NEVER / 2 && r.west + ((k % r.width) + 0.5) * r.dLon > from * km) n++; return n; };
  assert.ok(burnt(run(null), 18) > 500, 'without the coast it burns on eastward');
  assert.equal(burnt(run(5), 18), 0, 'a gulf of 5 km stops it');
  assert.equal(burnt(run(RIVER_KM + 0.6), 15), 0, 'so does a strait narrower than the grid can tell by its cells alone');
  assert.ok(burnt(run(0.5), 18) > 500, 'a river does not');
  // Land the heights put under the sea (a polder) burns where the map draws land.
  const low = spreadWays('fire', fire, [0, 0], () => -3, 'low', 6371, undefined, () => false);
  assert.ok(burnt(low, 5) > 500);
});

test('a wildfire as a Symbol shows where it burns now, quietly; its outline switched off takes both away (D13006)', () => {
  const plan = (style?: object) => planDisaster('wildfire', 60, 90, strikeLook(defaultLook('wildfire'), 'symbol', undefined, style, undefined, 'wildfire')).sources;
  const fire = plan().find((p) => p.type === 'fire')!, burnt = plan().find((p) => p.name === 'Burnt land')!;
  assert.deepEqual([fire.source.dress, fire.source.hidden, fire.source.ground], ['front', undefined, 'land']);
  assert.deepEqual([burnt.source.dress, burnt.source.outline], [undefined, fire.source.outline]);
  assert.equal(fieldSourceOf(fire.source, 'fire').dress, 'front', 'kept through a file');
  assert.ok(plan({ area: false }).every((p) => p.source.hidden));
});
