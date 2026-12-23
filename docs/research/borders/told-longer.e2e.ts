// Whether a change told "Later by" really takes longer on the screen, in a film and in History's Play (found by the parent
// session in its check after step 7b, for step 8). Eight countries are taken on 1 January 1940, one by itself, the others told
// to arrive a month to four years later; with --follow each taker takes the country beside it a month later, with --before
// it took that country a year before (a run of steps). First the eight are recorded with nothing told and nothing else
// happening: what each takes by itself. Then as told. It prints both, three times: from its first land seen taken to its last
// (how long it is on the screen: what is judged beside its own time by itself), how long its move is under way (what is judged
// beside the others: their lands' shapes and how a move eases do not count in it), and from 5 % of its land to 95 % (which goes
// by the land's shape: one taken from two sides, with the neighbour taken the year before, is quicker through its middle).
//   node --disable-warning=ExperimentalWarning docs/research/borders/told-longer.e2e.ts --end=1960 --follow     (after a build)
//   --end=1960      the year of the last change: the film of "+ Whole history" is 13 seconds whatever it is (1946, 1960, 2010)
//   --play='1 year a second'   History's Play with the real button in place of the film; --dates: "Each exactly on its date"
//   --trace=Libya,Algeria   the film as told, picture by picture: how far these have come, and how far the borders are behind
//   --shots=1.6,2.2,3,3.9   the film as told at these seconds, as pictures (shot-1.png …, 1,520 by 840)
//   --port=4590     films side by side, a minute each; Play alone (it goes by the real clock, and a full machine drops pictures)
// What is wanted: nothing told longer is on the screen for less time than it takes by itself, the longer it is told the
// longer it is there, and what sets off on one day sets off together. It asserts nothing.
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const arg = (name: string, other: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? other;
type Pair = [by: string, from: string, n: number, unit: string, box: [west: number, south: number, east: number, north: number]];
const PAIRS: Pair[] = [
  ['Spain', 'Portugal', 0, '', [-9.6, 36.9, -6.1, 42.2]], ['France', 'Belgium', 1, 'month', [2.4, 49.4, 6.5, 51.6]], ['Germany', 'Poland', 2, 'month', [14, 49, 24.2, 54.9]],
  ['Italy', 'Switzerland', 3, 'month', [5.9, 45.8, 10.6, 47.8]], ['Sweden', 'Norway', 6, 'month', [4.5, 57.9, 12, 62.5]], ['Romania', 'Bulgaria', 1, 'year', [22.3, 41.2, 28.7, 44.3]],
  ['Turkey', 'Syria', 2, 'year', [35.6, 32.2, 42.4, 37.4]], ['Egypt', 'Libya', 4, 'year', [9.3, 29.8, 25.2, 33.2]],
];
const FOLLOWS = process.argv.includes('--follow'), BEFORE = process.argv.includes('--before');
const BESIDE: Array<[by: string, from: string]> = FOLLOWS || BEFORE ? [['France', 'Netherlands'], ['Germany', 'Czech Republic'], ['Italy', 'Austria'], ['Sweden', 'Finland'], ['Romania', 'Serbia'], ['Turkey', 'Iraq'], ['Egypt', 'Algeria']] : [];
const END = Number(arg('end', '1960')), SPEED = arg('play', ''), DATES = process.argv.includes('--dates'), TRACE = arg('trace', '').split(',').filter(Boolean), SHOTS = arg('shots', '').split(',').filter(Boolean).map(Number);
const COUNTRIES = [...new Set([...PAIRS.flatMap((p) => [p[0], p[1]]), ...BESIDE.map((q) => q[1]), 'Ireland', 'United Kingdom'])];
const h = new Harness(['told-longer', END, FOLLOWS ? 'follow' : '', BEFORE ? 'before' : '', DATES ? 'dates' : '', SPEED.replace(/\W+/g, '-')].filter(Boolean).join('-'), Number(arg('port', '4590')));
/** When a country is seen taken: 5 % of its land and 95 %, the first of it and all of it; and when its move sets off and arrives. */
type Seen = Record<string, number[]>;

try {
  await h.open();
  const { page } = h;
  await h.step('Real countries by the dialog', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Told longer');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'add-countries' }));
    await page.getByTestId('add-countries').waitFor();
    for (const n of COUNTRIES) {
      await page.getByTestId('country-search').fill(n);
      const box = page.getByTestId(`country-${n}`), tick = box.locator('input[type=checkbox]');
      await box.waitFor();
      if (await tick.count()) await tick.first().check(); else await box.check();
    }
    await page.getByTestId('country-search').fill('');
    await page.getByTestId('add-countries-go').click();
    await page.getByTestId('add-countries').waitFor({ state: 'detached', timeout: 60000 });
  });
  /** Everything recorded, as told or with nothing told. */
  const record = (told: boolean) => page.evaluate(({ pairs, end, before, follow }) => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = (year: number, month: number, day: number) => B.gregorian.fromCivil({ year, month, day });
    const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
    const event = (name: string, at: unknown) => { return s.execute((w: any) => B.commands.createEvent(w, { name, start: at, end: null })); };
    const take = (eventId: string, by: string, from: string, later: { n: number; unit: string } | null) => { s.execute((w: any, en: any) => B.commands.annex(w, en, { spaceId: s.spaceId, layerId: s.layerId, eventId, from: id(from), to: id(by), transition: later ? { style: 'border', easing: 'smooth', inTurn: true, later } : null })); };
    if (before.length) { const last = event('A year before', D(1939, 1, 1)); for (const [by, from] of before) take(last, by, from, null); }
    const day = event('All on one day', D(1940, 1, 1));
    for (const [by, from, k, unit] of pairs) take(day, by, from, k ? { n: k, unit } : null);
    if (follow.length) { const next = event('A month later', D(1940, 2, 1)); for (const [by, from] of follow) take(next, by, from, null); }
    take(event('The end', D(end, 1, 1)), 'United Kingdom', 'Ireland', null);
    s.set({ selection: null, multi: null });
    s.setCamera({ lon: 14, lat: 47, zoom: Math.log2(360 / 70), rotation: 0, projection: 'equirectangular' });
    s.setTime(D(1938, 1, 1));
  }, { pairs: PAIRS.map(([by, from, n, unit]) => [by, from, told ? n : 0, unit] as [string, string, number, string]), end: END, before: told && BEFORE ? BESIDE : [], follow: told && FOLLOWS ? BESIDE : [] });

  /** In the film: when (seconds) each country is seen taken, from 5 % of its land to 95 %. */
  const inFilm = async (): Promise<{ seen: Seen; year: number }> => {
    await page.getByTestId('studio-present').click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: '+ Whole history' }).first().click();
    await page.waitForTimeout(500);
    const got = await page.evaluate(async ({ pairs, dates }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings), W = 420, H = 312;
      if (dates) st.transitions = { ...st.transitions, fast: 'dates' };
      const cam = { lon: 14, lat: 47, zoom: Math.log2(360 / 70), rotation: 0, projection: 'equirectangular' }, f = { ...st, labels: false, overlays: [], width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) }, r = new B.MapRenderer();
      r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') };
      const at = (n: number) => { B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap); return x.getImageData(0, 0, W, H).data; };
      const first = new Uint8ClampedArray(at(0)), last = new Uint8ClampedArray(at(st.frames - 1)), k = W / 70, pts: Record<string, number[]> = {};
      const far = (d: Uint8ClampedArray, o: Uint8ClampedArray, i: number) => Math.abs(d[i] - o[i]) + Math.abs(d[i + 1] - o[i + 1]) + Math.abs(d[i + 2] - o[i + 2]);
      // (Its own land alone, as the map had it before anything happened: the country beside it lies in its box too.)
      s.setTime(B.gregorian.fromCivil({ year: 1938, month: 1, day: 1 })); await new Promise((ok) => setTimeout(ok, 800));
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
      for (const [, name, , , b] of pairs) { const list: number[] = [], of = id(name); for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) { const lon = 14 + (q + 0.5 - W / 2) / k, lat = 47 - (y + 0.5 - H / 2) / k; if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue; const i = (y * W + q) * 4; if (far(first, last, i) > 40 && s.ownerSeen(lon, lat) === of) list.push(i); }
        // (Without its very edge: a line of the country beside it is drawn there.)
        const has = new Set(list); pts[name] = list.filter((i) => [-4, 4, -4 * W, 4 * W].every((d) => has.has(i + d))); }
      const seen: Record<string, number[]> = {}, of: Record<string, string> = {};
      for (const e of s.world.all('effect')) for (const [, name] of pairs) if (JSON.parse(e.intent).from === id(name)) of[e.id] = name;
      for (let n = 0; n < st.frames; n++) {
        const d = at(n);
        for (const [, name] of pairs) { const l = pts[name], p = l.filter((i) => far(d, last, i) < far(d, first, i)).length / l.length; const on = (seen[name] ??= [-1, -1, -1, -1, -1, -1]); [p > 0.05, p > 0.95, p > 0.004, p > 0.996].forEach((ok, i) => { if (ok && on[i] < 0) on[i] = n / st.fps; }); }
        for (const q of r.lastMoves) if (of[q.effectId] && q.progress > 0 && q.progress < 1) { const on = seen[of[q.effectId]]; if (on[4] < 0) on[4] = (n - 1) / st.fps; on[5] = (n + 1) / st.fps; }
        if (Object.values(seen).every((q) => q[3] >= 0 && q[5] <= n / st.fps)) break;
      }
      const days = st.time.map((q: any) => Number(Array.isArray(q.at) ? q.at[0] : q.at.day)), on = st.time.map((q: any) => q.frame / st.fps);
      // (Seconds of film a year takes where the changes are: the steepest stretch of the film's time.)
      let year = Infinity; for (let i = 1; i < days.length; i++) if (days[i] > days[i - 1]) year = Math.min(year, ((on[i] - on[i - 1]) / (days[i] - days[i - 1])) * 365.25);
      return { seen, year };
    }, { pairs: PAIRS, dates: DATES });
    await page.getByTestId('studio-history').click();
    await page.waitForTimeout(500);
    return got;
  };
  /** The same in History's Play, asked in every picture of it who is seen to hold some hundred places of each country. */
  const inPlay = async (): Promise<{ seen: Seen; year: number }> => {
    const speed = page.getByTestId('history-speed'), names = await speed.locator('option').allTextContents(), name = names.find((x) => x.startsWith(SPEED));
    if (!name) throw new Error(`--play= one of ${names.join(' | ')}`);
    await speed.selectOption({ label: name });
    return page.evaluate(async ({ pairs, back }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id, rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
      s.setTime(B.gregorian.fromCivil({ year: 1938, month: 1, day: 1 })); await rest(800);
      const pts: Record<string, Array<[number, number]>> = {};
      for (const [, name, , , b] of pairs) { const out: Array<[number, number]> = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const lon = b[0] + ((i + 0.5) * (b[2] - b[0])) / 14, lat = b[1] + ((j + 0.5) * (b[3] - b[1])) / 14; if (s.ownerSeen(lon, lat) === id(name)) out.push([lon, lat]); } pts[name] = out; }
      s.setTime(B.gregorian.fromCivil(back)); await rest(800);
      const of: Record<string, string> = {};
      for (const e of s.world.all('effect')) for (const [, name] of pairs) if (JSON.parse(e.intent).from === id(name)) of[e.id] = name;
      const seen: Record<string, number[]> = {}, button = document.querySelector('[data-testid=history-play]') as HTMLElement, t0 = performance.now(), now = () => (performance.now() - t0) / 1000;
      button.click();
      while (now() < 16) {
        await new Promise((ok) => requestAnimationFrame(ok));
        for (const [by, name] of pairs) { const l = pts[name], p = l.filter(([x, y]) => s.ownerSeen(x, y) === id(by)).length / l.length; const on = (seen[name] ??= [-1, -1, -1, -1, -1, -1]); [p > 0.05, p > 0.95, p > 0, p >= 1].forEach((ok, i) => { if (ok && on[i] < 0) on[i] = now(); }); }
        for (const q of s.renderer.lastMoves) if (of[q.effectId] && q.progress > 0 && q.progress < 1) { const on = seen[of[q.effectId]]; if (on[4] < 0) on[4] = now(); on[5] = now(); }
        if (Object.values(seen).every((q) => q[3] >= 0 && q[5] < now() - 0.3)) break;
      }
      const year = 1 / s.historyPlay.yearsPerSecond;
      if (s.historyPlay.on) button.click();
      await rest(300);
      return { seen, year };
    }, { pairs: PAIRS, back: /year/.test(SPEED) ? { year: BEFORE ? 1938 : 1939, month: 1, day: 1 } : { year: 1939, month: 12, day: 1 } });
  };
  if (TRACE.length) await h.step(`How far they have come, picture by picture: ${TRACE.join(', ')}`, async () => {
    await record(true);
    await page.getByTestId('studio-present').click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: '+ Whole history' }).first().click();
    await page.waitForTimeout(500);
    const got = await page.evaluate((names) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings), W = 420, H = 312;
      const cam = { lon: 14, lat: 47, zoom: Math.log2(360 / 70), rotation: 0, projection: 'equirectangular' }, f = { ...st, labels: false, overlays: [], width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) }, r = new B.MapRenderer();
      r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const x = new OffscreenCanvas(W, H).getContext('2d') as OffscreenCanvasRenderingContext2D, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') };
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id, of: Record<string, string> = {}, rows: Record<string, string[]> = { 'seconds behind': [] };
      for (const n of names) rows[n] = [];
      for (const e of s.world.all('effect')) for (const n of names) if (JSON.parse(e.intent).from === id(n)) of[e.id] = n;
      for (let n = 0; n < Math.min(st.frames, 6 * st.fps); n += 4) {
        B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
        const on = (n / st.fps).toFixed(2), here = new Map<string, number>();
        if (r.lastBehind > 0) rows['seconds behind'].push(`${on}:${r.lastBehind.toFixed(2)}`);
        for (const q of r.lastMoves) if (of[q.effectId]) here.set(of[q.effectId], q.progress);
        for (const [name, p] of here) rows[name].push(`${on}:${p.toFixed(2)}`);
      }
      return { rows, seconds: st.transitions.seconds };
    }, TRACE);
    console.log(`\n  The film gives a change ${got.seconds} s. Second of the film: how far`);
    for (const [n, l] of Object.entries(got.rows)) console.log(`  ${n}: ${l.join(' ')}`);
    await h.finish();
    process.exit(0);
  });
  if (SHOTS.length) await h.step(`The film as told, at ${SHOTS.join(', ')} s`, async () => {
    await record(true);
    await page.getByTestId('studio-present').click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: '+ Whole history' }).first().click();
    await page.waitForTimeout(500);
    const got = await page.evaluate(async (at) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings), W = 1520, H = 840;
      const cam = { lon: 14, lat: 41, zoom: Math.log2(360 / 70), rotation: 0, projection: 'equirectangular' }, f = { ...st, width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) }, r = new B.MapRenderer();
      r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') }, out: string[] = [];
      for (const q of at) {
        B.renderFrame(x, r, s.world, s.engine, f, Math.round(q * st.fps), def, W, H, s.basemap);
        const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let k = 0; k < b.length; k += 8192) t += String.fromCharCode(...b.subarray(k, k + 8192));
        out.push(btoa(t));
      }
      return out;
    }, SHOTS);
    got.forEach((png, i) => writeFileSync(join(h.out, `shot-${i + 1}.png`), Buffer.from(png, 'base64')));
    await h.finish();
    process.exit(0);
  });
  const measure = SPEED ? inPlay : inFilm;
  let alone: Seen = {};
  await h.step('What each takes by itself: nothing told, nothing following', async () => {
    const had = await page.evaluate(() => (window as any).__mapmaker.store.world.all('event').length);
    await record(false);
    alone = (await measure()).seen;
    // (Taken back with Undo until the first event is gone again.)
    await page.evaluate(async (had) => { const s = (window as any).__mapmaker.store; for (let i = 0; i < 40 && s.world.all('event').length > had; i++) { s.undo(); await new Promise((ok) => setTimeout(ok, 80)); } }, had);
    await page.waitForTimeout(500);
  });
  await h.step(`As told${FOLLOWS ? ', the country beside each taken a month later' : ''}${BEFORE ? ', the country beside each taken a year before' : ''}`, async () => {
    await record(true);
    const { seen, year } = await measure();
    console.log(`\n  ${SPEED ? `Play, ${SPEED}` : `the film to ${END}${DATES ? ', each exactly on its date' : ''}`}: a year takes ${year.toFixed(2)} s${FOLLOWS ? '; the country beside each is taken a month later' : ''}${BEFORE ? '; the country beside each was taken a year before' : ''}`);
    console.log('                                    from its first land to its last   its move is under way     from 5 % of it to 95 %');
    console.log('  told                country       by itself    as told              by itself    as told      by itself    as told     told, at this pace   sets off');
    let most = 0;
    for (const [, name, n, unit] of PAIRS) {
      const s = seen[name], o = alone[name], long = (v: number[], i: number, j: number) => (v[j] < 0 ? Infinity : v[j] - v[i]), whole = [long(o, 2, 3), long(s, 2, 3)], middle = [long(o, 0, 1), long(s, 0, 1)], way = [long(o, 4, 5), long(s, 4, 5)], two = (l: number[]) => l.map((x) => `${x.toFixed(2)} s`.padEnd(13)).join('');
      console.log(`  ${(n ? `later by ${n} ${unit}${n > 1 ? 's' : ''}` : 'automatic').padEnd(18)}  ${name.padEnd(12)}  ${two(whole)}        ${two(way)}${two(middle)}${(n ? `${((unit === 'year' ? n : n / 12) * year).toFixed(2)} s` : '').padEnd(20)} ${s[4].toFixed(2)} s${whole[1] < whole[0] * 0.95 ? '   SHORTER than by itself' : ''}${way[1] < most - 0.09 ? '   SHORTER than one told less' : ''}`);
      most = Math.max(most, way[1]);
    }
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
