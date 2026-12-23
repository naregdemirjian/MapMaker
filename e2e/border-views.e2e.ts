// What is clicked is what is seen, also while borders move, and the three ways to see a map show the same moves (step 7b
// of the overhaul of border transitions, docs/research/borders/PLAN.md; D9018, D9019). With the real pointer at the
// user's window size, on the plain map, in the terrain view and on the globe: the picture (its colours) says whose land
// shows at a place; a click there must choose that country, and a border on its way must open its box. Then on a date
// and in the middle of History's Play (its real button): the land each view shows as taken is what a drawing of that
// very moment by itself has.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning e2e/border-views.e2e.ts
//   ... --part=flat | --part=globe     the plain map and the terrain view; the globe (both can run at once, a minute or two)
// Pictures are written to e2e/output/border-views/ (of one part: border-views-<part>/).
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Harness, decodePNG } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7), PARTS = ['flat', 'globe'];
if (part && !PARTS.includes(part)) throw new Error(`--part= is one of ${PARTS.join(', ')}`);
const h = new Harness(part ? `border-views-${part}` : 'border-views', 4475 + Math.max(0, PARTS.indexOf(part ?? '')));
type P = [number, number];
type Way = 'map' | 'terrain' | 'globe';
const WAYS = (['map', 'terrain', 'globe'] as Way[]).filter((w) => !part || (part === 'globe') === (w === 'globe'));
const NAME: Record<Way, string> = { map: 'the plain map', terrain: 'the terrain view', globe: 'the globe' };

try {
  await h.open();
  const { page } = h;
  page.setDefaultTimeout(8000);
  const shot = (name: string) => page.screenshot({ path: join(h.out, `${name}.png`) });

  await h.step('A map in History: West, Middle and East; West takes the south of Middle in two months, the north in a day', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Three views');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
  });
  const made = await page.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = (mo: number, d: number) => B.gregorian.fromCivil({ year: 1940, month: mo, day: d }), START = { day: -Infinity, ms: 0 };
    const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
    const ring = ([w, a, e, b]: number[]) => { const pts: Array<[number, number]> = []; for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]); return pts.map(([x, y]) => B.lonLatToVec(x, y)); };
    const paint = (box: number[], owner: string, mode: unknown, transition: unknown = null) => { const before = new Set(s.world.all('effect').map((f: any) => f.id)); s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: id(owner), snap: 1e-7, mode, transition })); return s.world.all('effect').find((f: any) => !before.has(f.id))?.id as string; };
    for (const [n, c] of [['West', '#3b6fb5'], ['Middle', '#c9a13b'], ['East', '#b5483b']]) s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name: n, color: c }));
    // (In Siberia: plain land, no sea to cut the boxes.)
    paint([84, 56, 90, 68], 'West', { kind: 'correct', t: START });
    paint([90, 56, 114, 68], 'Middle', { kind: 'correct', t: START });
    paint([114, 56, 120, 68], 'East', { kind: 'correct', t: START });
    const ev = s.execute((w: any) => B.commands.createEvent(w, { name: 'West takes Middle', start: D(3, 1), end: null }));
    const slow = paint([90, 56, 114, 62], 'West', { kind: 'new', eventId: ev, at: D(3, 1) }, { style: 'border', easing: 'smooth', inTurn: true, for: { n: 2, unit: 'month' } });
    const quick = paint([90, 62, 114, 68], 'West', { kind: 'new', eventId: ev, at: D(3, 1) });
    // A later change, so that the history does not end with the first: East takes the north back in the summer.
    const back = s.execute((w: any) => B.commands.createEvent(w, { name: 'East comes back', start: D(7, 1), end: null }));
    const again = paint([102, 62, 114, 68], 'East', { kind: 'new', eventId: back, at: D(7, 1) });
    s.set({ selection: null, multi: null });
    s.setCamera({ ...s.camera, lon: 102, lat: 62, zoom: Math.log2(360 / 60), rotation: 0, projection: 'equirectangular' });
    s.setTime(D(4, 1));
    return { ev, slow, quick, again };
  });
  await page.waitForTimeout(600);

  const now = (): Promise<Way> => page.evaluate(() => (window as any).__mapmaker.store.viewNow());
  /** A place on the map as it is seen now, as a point of the window. */
  const at = (lon: number, lat: number): Promise<P> => page.evaluate(([lo, la]) => {
    const m = (window as any).__mapmaker, s = m.store;
    if (s.viewNow() === 'globe') { const c = document.querySelector('[data-testid=globe-canvas]')!.getBoundingClientRect(), [on, W] = (window as any).__globe.projectorNow(), q = on(lo, la), k = W / c.width; return [c.left + q[0] / k, c.top + q[1] / k] as [number, number]; }
    const c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect(), v = m.bench.makeView(s.camera, c.width, c.height), p = v.projection([lo, la]);
    return [c.left + p[0], c.top + p[1]] as [number, number];
  }, [lon, lat]);
  const day = (mo: number, d: number) => page.evaluate(([mm, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: 1940, month: mm, day: dd })); }, [mo, d]);
  const see = async (way: Way) => {
    if ((await now()) !== way) {
      await page.getByTestId('view-button').click();
      await page.getByTestId('view-menu').getByRole('menuitemradio', { name: way === 'map' ? /^Plain map/ : way === 'terrain' ? /^Terrain/ : /^Globe/ }).first().click();
      await page.waitForFunction((w) => (window as any).__mapmaker.store.viewNow() === w, way);
    }
    if (way === 'globe') { await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.getAttribute('data-ready') === 'yes' && !!(window as any).__globeMap?.().base, undefined, { timeout: 60000 }); await page.evaluate(() => { (window as any).__globe.set({ mapLook: 'map' }); }); }
    await page.waitForTimeout(way === 'globe' ? 2500 : 900);
  };
  /** Whose land the picture shows at these places: by its colours, beside those of land that never moves. */
  const shown = async (places: P[]): Promise<string[]> => {
    const img = decodePNG(await page.screenshot());
    const px = async ([lo, la]: P) => { const [x, y] = await at(lo, la); const s = [0, 0, 0]; let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (Math.round(y + j) * img.width + Math.round(x + i)) * 4; for (let k = 0; k < 3; k++) s[k] += img.data[q + k]; n++; } return s.map((v) => v / n); };
    // (Colours of the same picture: West's old land, East's; Middle's from the record before the war is not in it, so what is like neither.)
    const west = await px([86.5, 59]), east = await px([117, 59]), out: string[] = [];
    for (const p of places) { const c = await px(p), d = (q: number[]) => Math.hypot(...q.map((v, k) => v - c[k])); out.push(d(west) < 30 ? 'West' : d(east) < 30 ? 'East' : 'Middle'); }
    return out;
  };
  // (West comes from the west and, its north taken in a day, from the north: this latitude is far from both the northern front and the coast's edge.)
  const LAT = 57.3;
  /** Where West's front stands along a latitude: the first place of the picture that is not West's. */
  const front = async (lat: number = LAT): Promise<number> => { const lons = Array.from({ length: 49 }, (_, i) => 89.75 + i * 0.5), who = await shown(lons.map((l) => [l, lat] as P)), i = who.findIndex((w) => w !== 'West'); return i < 0 ? 114 : lons[i] - 0.25; };
  const panel = async () => ((await page.getByTestId('point-panel').count()) ? (await page.getByTestId('point-panel').innerText()).replace(/\s*\n\s*/g, ' ') : '');

  for (const way of WAYS) {
    await h.step(`A border on its way, clicked on ${NAME[way]}: lit, and its box`, async () => {
      await see(way);
      await day(4, 1);
      await page.waitForTimeout(way === 'globe' ? 2500 : 500);
      const f = await front();
      assert.ok(f > 94 && f < 110, `the front stands at ${f}`);
      const [x, y] = await at(f, LAT);
      await page.mouse.move(x - 50, y); await page.waitForTimeout(80);
      assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.borderMove.hover), null, 'nothing is lit beside it');
      await page.mouse.move(x, y, { steps: 6 });
      await page.waitForFunction((id) => (window as any).__mapmaker.store.borderMove.hover === id, made.slow, { timeout: 4000 });
      assert.equal(await page.evaluate((g) => (document.querySelector(g ? '[data-testid=globe-canvas]' : '[data-testid=map-canvas]') as HTMLElement).style.cursor, way === 'globe'), 'pointer');
      await page.waitForTimeout(200);
      await shot(`1-${way}-lit`);
      await page.mouse.click(x, y);
      await page.getByTestId('border-move-box').waitFor();
      assert.match(await page.getByTestId('move-heading').innerText(), /Sets off 1 March 1940/);
      await shot(`2-${way}-box`);
      // Told to take longer there: the record says so, and the picture shows it farther back.
      await page.getByTestId('move-for-n').fill('4');
      await page.getByTestId('move-for-n').press('Enter');
      await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('effect', id).transition).for?.n === 4, made.slow);
      await page.waitForTimeout(way === 'globe' ? 2500 : 400);
      const g = await front();
      assert.ok(g < f - 1, `told to take longer, it stands at ${g}, not ${f}`);
      await page.evaluate(() => (window as any).__mapmaker.store.undo());
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      assert.equal(await page.getByTestId('border-move-box').count(), 0);
    });
  }
  // (On the globe a click on a country does nothing; its borders alone can be clicked.)
  for (const way of WAYS.filter((w) => w !== 'globe')) {
    await h.step(`On ${NAME[way]} a click chooses the country seen: behind the front, before it, by its menu, by a box`, async () => {
      await see(way);
      await day(4, 1);
      await page.waitForTimeout(500);
      const f = await front();
      for (const [lon, who] of [[f - 2.5, 'West'], [f + 2.5, 'Middle'], [112, 'Middle']] as Array<[number, string]>) {
        assert.deepEqual(await shown([[lon, LAT]]), [who]);
        const [x, y] = await at(lon, LAT);
        await page.mouse.click(x, y);
        await page.getByTestId('point-panel').waitFor();
        await page.waitForFunction((w) => (document.querySelector('[data-testid=point-owner]')?.textContent ?? '').includes(`: ${w}`) || (document.querySelector('[data-testid=point-owner]')?.textContent ?? '').endsWith(w), who, { timeout: 3000 });
        assert.match(await panel(), who === 'West' ? /Since 1 March 1940/ : /West's from 1 March 1940 .*the border is still on its way here/, await panel());
        if (who === 'Middle' && lon < 112) await shot(`3-${way}-place`);
        assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.get('entity', s.paintValue)?.name; }), who, 'and it is the country in hand');
        // Its menu.
        await page.keyboard.press('Escape');
        await page.mouse.click(x, y, { button: 'right' });
        await page.waitForFunction((w) => { const s = (window as any).__mapmaker.store; return s.selection?.kind === 'entity' && s.world.get('entity', s.selection.id)?.name === w; }, who, { timeout: 3000 });
        await page.keyboard.press('Escape');
        await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
      }
      // A box drawn over land before the front: the country seen there, not the one it is on its way to.
      const [x0, y0] = await at(f + 2, 58), [x1, y1] = await at(112, 56.6);
      await page.keyboard.down('Shift');
      await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 5 }); await page.mouse.up();
      await page.keyboard.up('Shift');
      assert.deepEqual(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.chosen('entity').map((id: string) => s.world.get('entity', id).name); }), ['Middle']);
      await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    });
  }

  {
    // Every degree of the land taken, each read by its own colours: as on the last of February (all of it Middle's), and
    // as in June (all of it West's). A name or a river over it: not told.
    const PLACES: P[] = []; for (let la = 56.5; la < 68; la += 1) for (let lo = 90.5; lo < 114; lo += 1) PLACES.push([lo, la]);
    const read = async (): Promise<number[][]> => {
      const img = decodePNG(await page.screenshot()), out: number[][] = [];
      const spots = await page.evaluate((places) => {
        const m = (window as any).__mapmaker, s = m.store;
        if (s.viewNow() === 'globe') { const c = document.querySelector('[data-testid=globe-canvas]')!.getBoundingClientRect(), [on, W] = (window as any).__globe.projectorNow(), k = W / c.width; return places.map(([lo, la]) => { const q = on(lo, la); return [c.left + q[0] / k, c.top + q[1] / k]; }); }
        const c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect(), v = m.bench.makeView(s.camera, c.width, c.height);
        return places.map((q) => { const z = v.projection(q); return [c.left + z[0], c.top + z[1]]; });
      }, PLACES);
      for (const [x, y] of spots) { const t = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (Math.round(y + j) * img.width + Math.round(x + i)) * 4; for (let k = 0; k < 3; k++) t[k] += img.data[q + k] / 9; } out.push(t); }
      return out;
    };
    const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, k) => v - b[k]));
    /** Which moments are looked at: a date stood on, or one of History's Play, begun with its real button and held there. */
    const MOMENTS: Array<{ name: string; day?: [number, number]; play?: { from: [number, number]; to: [number, number, number]; speed: string; rate: number } }> = [
      { name: 'on 1 April', day: [4, 1] },
      { name: 'in Play at a day a second, half a second into 1 March', play: { from: [2, 29], to: [3, 1, 0.5], speed: '1 day a second', rate: 1 / 365.2425 } },
      { name: 'in Play at a week a second, on 6 March', play: { from: [2, 26], to: [3, 6, 0], speed: '1 week a second', rate: 7 / 365.2425 } },
    ];
    /** The same moment drawn beside the page by a renderer of its own: whose land shows at each place ('W': West's, 'M': Middle's). */
    const drawn = (play: { from: [number, number]; rate: number } | null) => page.evaluate(([places, pl]) => {
      const mm = (window as any).__mapmaker, s = mm.store, B = mm.bench, r = new B.MapRenderer(), c = new OffscreenCanvas(1250, 822);
      r.caching = 'off';
      const from = pl && B.gregorian.fromCivil({ year: 1940, month: pl.from[0], day: pl.from[1] });
      r.render(c.getContext('2d'), B.makeView(s.camera, 1250, 822), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['fills']), transparent: true, layerIds: [s.layerId], ...(pl ? { transitions: B.borderPlay(s.world, s.spaceId, s.time, pl.rate, from) } : {}) });
      const west = s.world.all('entity').find((e: any) => e.name === 'West').id;
      return { owner: places.map(([lo, la]) => { const o = r.ownerShown(s.engine, s.spaceId, s.layerId, lo, la); return (o !== undefined ? o : s.engine.valueAtPoint(s.spaceId, s.layerId, B.lonLatToVec(lo, la), s.time)) === west ? 'W' : 'M'; }).join(''), date: `${B.gregorian.toCivil(s.time).day}/${B.gregorian.toCivil(s.time).month} and ${(s.time.ms / 86400000).toFixed(2)}`, moves: r.lastMoves.filter((m: any) => m.progress > 0 && m.progress < 1).length };
    }, [PLACES, play] as const);
    for (const way of WAYS) {
      let before: number[][] = [], after: number[][] = [];
      const settled = async () => { await page.waitForTimeout(way === 'globe' ? 1200 : 350); if (way === 'globe') await page.waitForFunction(() => { const w = window as any, k = JSON.stringify(w.__globeMap().shown); w.__same = w.__sameKey === k ? (w.__same ?? 0) + 1 : 0; w.__sameKey = k; return w.__same >= 3; }, undefined, { polling: 200, timeout: 20000 }); };
      await h.step(`${NAME[way]}: the land before the war and after it`, async () => {
        await see(way);
        await day(2, 28); await settled(); before = await read();
        await day(6, 20); await settled(); after = await read();
      });
      for (const m of MOMENTS) await h.step(`${NAME[way]}, ${m.name}: the land taken is what a drawing of that very moment has`, async () => {
        if (m.day) await day(...m.day);
        else {
          const { from, to, speed } = m.play!;
          await day(...from); await page.waitForTimeout(300);
          await page.getByTestId('history-speed').selectOption({ label: speed });
          // (Held at the first picture from that moment on: the player's next frame is taken from it. Play is on, its clock stands with the date.)
          await page.evaluate(([mo, d, share]) => {
            const mm = (window as any).__mapmaker, s = mm.store, B = mm.bench, X = B.gregorian.fromCivil({ year: 1940, month: mo, day: d }), real = Object.getPrototypeOf(s).setTime, w = window as any;
            X.ms = Math.round(share * 86400000); w.__held = false;
            s.setTime = (t: any, live?: boolean) => { real.call(s, t, live); if (!live || w.__held || B.compare(t, X) < 0) return; w.__held = true; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => { window.requestAnimationFrame = raf; return 0; }; };
          }, to);
          await page.getByTestId('history-play').click();
          await page.waitForFunction(() => (window as any).__held, undefined, { timeout: 40000 });
        }
        await settled();
        const on = (await read()).map((c, i) => { const a = apart(c, before[i]), b = apart(c, after[i]), d = apart(before[i], after[i]); return d < 25 || Math.min(a, b) > 0.35 * d ? '?' : a < b ? 'M' : 'W'; }), want = await drawn(m.play ?? null);
        await shot(`4-${MOMENTS.indexOf(m) + 1}-${way}`);
        if (m.play) {
          assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on), true, 'Play is still on');
          await page.evaluate(() => { delete (window as any).__mapmaker.store.setTime; });
          await page.getByTestId('history-play').click();
        }
        const W = 24, told = on.filter((c) => c !== '?').length, taken = on.filter((c) => c === 'W').length, wanted = [...want.owner].filter((c, i) => c === 'W' && on[i] !== '?').length;
        console.log(`\n  ${want.date} of the day, ${want.moves} moves on their way: ${taken} of ${told} places taken, ${wanted} in the drawing`);
        assert.ok(want.moves >= (m.play ? 2 : 1), 'something is under way');
        assert.ok(told > 0.8 * PLACES.length, `most places are told: ${told}`);
        // (A place right at the front may fall either way: one beside which the drawing shows both.)
        const front = (i: number) => [i - 1, i + 1, i - W, i + W].some((j) => j >= 0 && j < want.owner.length && (Math.abs(j - i) > 1 || Math.floor(j / W) === Math.floor(i / W)) && want.owner[j] !== want.owner[i]);
        assert.deepEqual(PLACES.filter((_, i) => on[i] !== '?' && on[i] !== want.owner[i] && !front(i)), [], 'another country shows there');
      });
    }
  }
  assert.deepEqual(h.pageErrors, [], 'no errors in the page');
  console.log(`\n${h.results.filter((r) => r.ok).length} of ${h.results.length} steps passed. Pictures: ${h.out}`);
  if (h.results.some((r) => !r.ok)) process.exitCode = 1;
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await h.browser?.close().catch(() => undefined);
  await h.stopServer();
}
