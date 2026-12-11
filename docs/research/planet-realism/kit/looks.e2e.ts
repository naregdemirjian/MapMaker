// A planet made properly in the app (its whole history, its land in detail without the test's shortcut), photographed
// in the looks a user sees: from space, the atlas' colours, and the plain map (land, sea, coast, rivers, lakes), each at
// the whole world, about 5,000 km and about 1,000 km at its two busiest coasts and at its greatest lake (D338), every
// close-up finished, where its kinds of land meet inland (D341) and at its most rugged land (D343); then the Earth's own map at the same sizes (D337),
// the Great Lakes among its places, and the Earth from space as photographed (D341). Copy to e2e/_looks.e2e.ts (ignored
// by git), then after `npm run build`:
//   SEED=3 node --disable-warning=ExperimentalWarning e2e/_looks.e2e.ts        (about 10 minutes; pictures in e2e/output/looks<seed>)
// With ONLY=space the look from space alone and no Earth; with PLACES='[[lon, lat], ...]' more places, with FIXED='[[lon, lat], ...]'
// those places and no others; PORT another port. (D346) With DUMP=<folder> the planet's whole pictures as the map has them are
// written there (planet-base-heights.i16, planet-base-colour.rgba: 4,096 x 2,048, for scripts/stage3/appear.py); CLOSE=4.3 the closer size
// at another zoom (4.3: about 2,000 km).
import { Harness } from './harness.ts';
import { writeFileSync } from 'node:fs';

const SEED = Number(process.env.SEED ?? 3);
const h = new Harness(`looks${SEED}${process.env.ONLY ?? ''}`, Number(process.env.PORT ?? 4398));

try {
  await h.open();
  const { page } = h;

  await h.step('A project', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Look');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
  });

  await h.step('A planet, its history and its land in detail', async () => {
    await page.evaluate((seed) => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', seed);
      (window as any).__lookDef = def;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, `Planet ${seed}`, def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, SEED);
    await h.saved();
    const t0 = Date.now();
    await page.getByTestId('relief-make').waitFor({ timeout: 3_600_000 });
    console.log(`history ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.getByTestId('relief-make').click();
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land in detail'), undefined, { timeout: 5_400_000 });
    console.log(`relief ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, undefined, { timeout: 3_600_000 });
    console.log(`ground ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  });

  await h.step('Its looks', async () => {
    // A busy coast: the place within 50° of the equator where land and sea are most evenly mixed in a window of
    // some 1,000 km, with rivers likely (land in the middle).
    const place = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, g = s.terrainOf(s.world.get('map_space', s.spaceId), s.time).grid;
      const W = g.width, H = g.height, step = 16, half = Math.round((4.5 / 180) * H);
      let best = { score: -1, lon: 0, lat: 0 };
      const places: Array<{ score: number; lon: number; lat: number }> = [];
      for (let y = Math.floor((40 / 180) * H); y < Math.floor((140 / 180) * H); y += step) for (let x = 0; x < W; x += step) {
        let land = 0, n = 0, change = 0;
        for (let dy = -half; dy <= half; dy += 4) for (let dx = -half; dx <= half; dx += 4) {
          const a = g.data[(y + dy) * W + ((x + dx + W) % W)] > 0, b = g.data[(y + dy) * W + ((x + dx + 4 + W) % W)] > 0;
          n++; if (a) land++; if (a !== b) change++;
        }
        const f = land / n, score = f > 0.45 && f < 0.75 ? change : -1;
        const p = { score, lon: -180 + (x + 0.5) * (360 / W), lat: 90 - (y + 0.5) * (180 / H) };
        places.push(p);
        if (score > best.score) best = p;
      }
      // A second place well away from the first.
      const far = places.filter((p) => Math.abs(p.lon - best.lon) > 60 || Math.abs(p.lat - best.lat) > 40).sort((a, b) => b.score - a.score)[0] ?? best;
      return [best, far];
    });
    // (D338) Its greatest lake: a place on its water (the middle of the widest stretch of it along its middle latitude).
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.lakesOf((window as any).__lookDef), undefined, { timeout: 600_000 });
    const lake = await page.evaluate(() => {
      const L = (window as any).__mapmaker.store.lakesOf((window as any).__lookDef);
      let big = 0;
      for (let i = 1; i < L.areaKm2.length; i++) if (L.areaKm2[i] > L.areaKm2[big]) big = i;
      const rings: number[] = [];
      for (let k = 0; k < L.lake.length; k++) if (L.lake[k] === big) rings.push(k);
      let lat = 0, n = 0;
      for (let i = L.start[rings[0]]; i < L.start[rings[0] + 1]; i++) { lat += L.lat[i]; n++; }
      lat /= n;
      const xs: number[] = [];
      for (const k of rings) for (let i = L.start[k], e = L.start[k + 1]; i < e; i++) {
        const j = i + 1 < e ? i + 1 : L.start[k], a = L.lat[i], b = L.lat[j];
        if ((a > lat) !== (b > lat)) xs.push(L.lon[i] + ((L.lon[j] - L.lon[i]) * (lat - a)) / (b - a));
      }
      xs.sort((a, b) => a - b);
      let lon = xs[0], wide = -1;
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > wide) { wide = xs[i + 1] - xs[i]; lon = (xs[i] + xs[i + 1]) / 2; }
      const sizes = Array.from(L.areaKm2 as Float32Array).sort((a, b) => b - a);
      return { lon, lat, km2: L.areaKm2[big], lakes: L.areaKm2.length, over1000: sizes.filter((a) => a >= 1000).length, over10000: sizes.filter((a) => a >= 10000).length };
    });
    console.log(`lakes ${lake.lakes} (over 1,000 km²: ${lake.over1000}; over 10,000: ${lake.over10000}); the greatest ${Math.round(lake.km2)} km² at ${lake.lon.toFixed(1)}, ${lake.lat.toFixed(1)}`);
    place.push({ score: 0, lon: lake.lon, lat: lake.lat });
    // (D341) Where kinds of land meet: the window of some 1,500 km within 55° of the equator, nearly all land, whose
    // ground from space differs most in colour from part to part.
    const inland = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = s.coverOf(sp, g);
      const W = c.width, H = c.height, px = c.pixels, G = g.grid, half = Math.round((7 / 180) * H), step = Math.max(2, Math.round(half / 8));
      let best = { score: -1, lon: 0, lat: 0 };
      for (let y = Math.floor((35 / 180) * H); y < Math.floor((145 / 180) * H); y += 2 * step) for (let x = 0; x < W; x += 2 * step) {
        let n = 0, land = 0; const sum = [0, 0, 0], sq = [0, 0, 0];
        for (let dy = -half; dy <= half; dy += step) for (let dx = -half; dx <= half; dx += step) {
          const yy = y + dy, xx = (x + dx + W) % W, gy = Math.min(G.height - 1, Math.floor((yy / H) * G.height)), gx = Math.min(G.width - 1, Math.floor((xx / W) * G.width));
          n++;
          if (G.data[gy * G.width + gx] <= 0) continue;
          land++;
          for (let k = 0; k < 3; k++) { const v = px[4 * (yy * W + xx) + k]; sum[k] += v; sq[k] += v * v; }
        }
        if (land < 0.92 * n) continue;
        let score = 0;
        for (let k = 0; k < 3; k++) score += sq[k] / land - (sum[k] / land) ** 2;
        if (score > best.score) best = { score, lon: -180 + (x + 0.5) * (360 / W), lat: 90 - (y + 0.5) * (180 / H) };
      }
      return best;
    });
    if (inland.score >= 0) place.push(inland);
    // (D343) Its most rugged land: the window of some 1,500 km within 55° of the equator, nearly all land, whose
    // heights differ most from one cell of the planet's map to the next.
    const rugged = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), G = s.terrainOf(sp, s.time).grid, W = G.width, H = G.height;
      const half = Math.round((7 / 180) * H), step = Math.max(2, Math.round(half / 8));
      let best = { score: -1, lon: 0, lat: 0 };
      for (let y = Math.floor((35 / 180) * H); y < Math.floor((145 / 180) * H); y += 2 * step) for (let x = 0; x < W; x += 2 * step) {
        let n = 0, land = 0, sum = 0;
        for (let dy = -half; dy <= half; dy += 2) for (let dx = -half; dx <= half; dx += 2) {
          const a = G.data[(y + dy) * W + ((x + dx + W) % W)], b = G.data[(y + dy) * W + ((x + dx + 1 + W) % W)];
          n++;
          if (a > 0 && b > 0) { land++; sum += Math.abs(a - b); }
        }
        if (land < 0.92 * n) continue;
        if (sum / land > best.score) best = { score: sum / land, lon: -180 + (x + 0.5) * (360 / W), lat: 90 - (y + 0.5) * (180 / H) };
      }
      return best;
    });
    if (rugged.score >= 0) place.push(rugged);
    // (The places given and no others, to photograph two versions of the app at the same ones: FIXED='[[lon, lat], ...]'.)
    if (process.env.FIXED) { place.length = 0; for (const [lon, lat] of JSON.parse(process.env.FIXED) as Array<[number, number]>) place.push({ score: 0, lon, lat }); }
    // (More places by hand, to photograph two versions of the app at the same ones: PLACES='[[lon, lat], ...]'.)
    for (const [lon, lat] of JSON.parse(process.env.PLACES ?? '[]') as Array<[number, number]>) place.push({ score: 0, lon, lat });
    console.log(JSON.stringify(place));
    if (process.env.DUMP) {
      const dump = await page.evaluate(() => {
        const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = s.coverOf(sp, g);
        const b64 = (u: Uint8Array) => { let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(o); };
        return { gw: g.grid.width, gh: g.grid.height, heights: b64(new Uint8Array(g.grid.data.buffer, g.grid.data.byteOffset, g.grid.data.byteLength)), cw: c.width, ch: c.height, pixels: b64(c.pixels) };
      });
      writeFileSync(`${process.env.DUMP}/planet-base-heights.i16`, Buffer.from(dump.heights, 'base64'));
      writeFileSync(`${process.env.DUMP}/planet-base-colour.rgba`, Buffer.from(dump.pixels, 'base64'));
      console.log(`base ${dump.gw} x ${dump.gh}, colours ${dump.cw} x ${dump.ch}`);
    }
    const CLOSE = Number(process.env.CLOSE ?? 5.3), closeName = process.env.CLOSE ? `zoom${CLOSE}` : '1000km';
    const look = (patch: any) => page.evaluate((patch) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, patch)); }, patch);
    const cam = async (lon: number, lat: number, zoom: number) => {
      await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom }); }, [lon, lat, zoom]);
      // Until the close-up of the place is made (its note gone for three seconds), ten minutes at most.
      const t0 = Date.now(); let quiet = 0;
      await page.waitForTimeout(2500);
      while (Date.now() - t0 < 600_000 && quiet < 3) { quiet = (await page.getByTestId('closeup-making').count()) ? 0 : quiet + 1; await page.waitForTimeout(1000); }
      console.log(`  close-up at zoom ${zoom}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    };
    const ALL: Array<[string, any]> = [['space', { palette: 'satellite', colours: true, relief: true }], ['atlas', { palette: 'atlas', colours: true, relief: true }], ['plain', null]];
    // (ONLY=space: that look alone, and no Earth.)
    const LOOKS = ALL.filter(([name]) => !process.env.ONLY || process.env.ONLY === name);
    for (const [name, patch] of LOOKS) {
      await look(patch);
      await cam(0, 0, 0);
      await h.screenshot(`${name}-world`);
      for (let k = 0; k < place.length; k++) {
        await cam(place[k].lon, place[k].lat, 3);
        await h.screenshot(`${name}-5000km-${k + 1}`);
        await cam(place[k].lon, place[k].lat, CLOSE);
        await h.screenshot(`${name}-${closeName}-${k + 1}`);
      }
      if (patch === null) {
        // (D338) The plain map with its lakes hidden in "What is shown", at the greatest lake: as it was drawn before.
        const show = (lakes: boolean) => page.evaluate((lakes) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldShow(w, s.spaceId, { working: { lakes } })); }, lakes);
        const at = place[place.length - 1];
        await show(false);
        await cam(at.lon, at.lat, 3); await h.screenshot('plain-nolakes-5000km');
        await cam(at.lon, at.lat, 5.3); await h.screenshot('plain-nolakes-1000km');
        await show(true);
        await look({ palette: 'satellite', colours: true, relief: true });
      }
    }
  });
  if (!process.env.ONLY) await h.step('The Earth, the same sizes', async () => {
    await page.evaluate(() => { const s = (window as any).__mapmaker.store, id = s.world.all('map_space').find((m: any) => m.name === 'Earth').id; s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null }); });
    const cam = async (lon: number, lat: number, zoom: number) => { await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom }); }, [lon, lat, zoom]); await page.waitForTimeout(5000); };
    // (D341) Last the Earth from space as photographed (Sentinel-2: what a planet's colours were measured from, D273),
    // also where its kinds of land meet inland: north India to Tibet, the American plains.
    const EARTH_LOOKS: Array<[string, any]> = [['plain', null], ['atlas', { palette: 'atlas', colours: true, relief: true, photo: false, detail: false }], ['space', { palette: 'satellite', colours: true, relief: true, photo: true, detail: true }]];
    for (const [name, patch] of EARTH_LOOKS) {
      await page.evaluate((patch) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, patch)); }, patch);
      await cam(0, 0, 0); await h.screenshot(`earth-${name}-world`);
      const places: Array<[number, number, number]> = [[1, 110, 5], [2, 15, 42], [3, -75, 0], [4, -84, 46]];
      if (name === 'space') places.push([5, 78, 28], [6, -100, 38]);
      // (D343) Rugged land: south-west China.
      if (name !== 'plain') places.push([7, 105, 28]);
      for (const [k, lon, lat] of places) {
        await cam(lon, lat, 3); await h.screenshot(`earth-${name}-5000km-${k}`);
        await cam(lon, lat, 5.3); await h.screenshot(`earth-${name}-1000km-${k}`);
      }
    }
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
