// The last check of the overhaul (step 7b, D9023): the scenes that step 0 photographed (`photos.e2e.ts`, pictures 1 to 6
// of this folder), once as before the overhaul and once as made now, on the same land, dates and frames of film. The
// software's own drawing, no mocks. "Before" is what lacks the marker of new work, which is drawn as it always was (the
// kept test `e2e/border-moves.e2e.ts --old`).
//   node --disable-warning=ExperimentalWarning docs/research/borders/photos-last.e2e.ts     (after a build, a minute)
// To e2e/output/borders-last/: `sheet.png`, and every picture by itself at step 0's size (`before-A-0.png` ...).
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';

const h = new Harness('borders-last', 4535);
interface Scene { key: string; title: string; cells: Array<{ says: string; png: string }> }

try {
  await h.open();
  const { page } = h;
  const drawn: Scene[][] = [];
  for (const now of [false, true]) await h.step(now ? 'The scenes of step 0, made now' : 'The scenes of step 0, as before the overhaul', async () => {
    if (now) await page.reload();
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(now ? 'Now' : 'Before');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    drawn.push(await page.evaluate(async (inTurn) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = (year: number, month = 1, day = 1) => B.gregorian.fromCivil({ year, month, day }), START = { day: -Infinity, ms: 0 };
      const rect = (w: number, e: number, lat0: number, lat1: number) => {
        const p: Array<[number, number]> = [];
        for (let x = w; x < e; x += 0.5) p.push([x, lat0]);
        for (let y = lat0; y < lat1; y += 0.5) p.push([e, y]);
        for (let x = e; x > w; x -= 0.5) p.push([x, lat1]);
        for (let y = lat1; y > lat0; y -= 0.5) p.push([w, y]);
        return p.map(([x, y]) => B.lonLatToVec(x, y));
      };
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
      const country = (name: string, color: string) => s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
      const paint = (ring: unknown, owner: string, mode: unknown, move: object | null = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value: id(owner), snap: 1e-7, mode, transition: move && { ...move, inTurn } }));
      const event = (name: string, start: unknown, end: unknown = null) => s.execute((w: any) => B.commands.createEvent(w, { name, start, end }));
      /** West, Middle (four strips wide) and East, side by side from `lon0`, each strip `dl` degrees wide. */
      const theatre = (tag: string, lon0: number, dl: number, lat = 54) => {
        for (const [n, c, a, b] of [['West', '#3b6fb5', 0, 2], ['Middle', '#9aa08a', 2, 6], ['East', '#b5483b', 6, 8]] as Array<[string, string, number, number]>) { country(`${n} ${tag}`, c); paint(rect(lon0 + a * dl, lon0 + b * dl, lat, lat + 8), `${n} ${tag}`, { kind: 'correct', t: START }); }
        return { strip: (a: number, b = a) => rect(lon0 + (1 + a) * dl, lon0 + (2 + b) * dl, lat, lat + 8), camera: { lon: lon0 + 4 * dl, lat: lat + 4, zoom: Math.log2(360 / (9.4 * dl)), rotation: 0, projection: 'equirectangular' } };
      };
      const months = (n: number) => ({ style: 'border', for: { n, unit: 'month' } });
      const A = theatre('A', 35, 5), evA = event('West conquers Middle', D(1940, 3, 1), D(1940, 7, 1));
      for (let k = 1; k <= 4; k++) paint(A.strip(k), 'West A', { kind: 'new', eventId: evA, at: D(1940, 2 + k, 1) }, { style: 'border', easing: 'smooth' });
      const Bt = theatre('B', 80, 5);
      for (let k = 1; k <= 4; k++) paint(Bt.strip(k), 'West B', { kind: 'new', eventId: event(`Step ${k}`, D(1940, 2 + k, 1)) });
      const C = theatre('C', -128, 4), evC = event('Partition of Middle', D(1940, 3, 1), D(1940, 9, 1));
      paint(C.strip(1, 2), 'West C', { kind: 'new', eventId: evC, at: D(1940, 3, 1) }, { ...months(1), easing: 'smooth' });
      paint(C.strip(3, 4), 'East C', { kind: 'new', eventId: evC, at: D(1940, 3, 1) }, { ...months(4), easing: 'smooth' });
      paint(C.strip(3), 'West C', { kind: 'new', eventId: evC, at: D(1940, 5, 1) }, { ...months(1), easing: 'smooth' });
      const F = theatre('F', 116, 4, -32), evF = event('West advances', D(1940, 3, 1), D(1940, 9, 1));
      paint(F.strip(1, 2), 'West F', { kind: 'new', eventId: evF, at: D(1940, 3, 1) }, { ...months(2), easing: 'linear' });
      paint(F.strip(2, 3), 'West F', { kind: 'new', eventId: evF, at: D(1940, 4, 1) }, { ...months(2), easing: 'linear' });
      const G = theatre('G', 84, 4, 30), evG = event('West takes Middle', D(1940, 3, 1), D(1940, 9, 1));
      paint(rect(92, 108, 34, 38), 'West G', { kind: 'new', eventId: evG, at: D(1940, 3, 1) }, { ...months(1), easing: 'linear' });
      paint(rect(92, 108, 30, 34), 'West G', { kind: 'new', eventId: evG, at: D(1940, 3, 1) }, { ...months(3), easing: 'linear' });
      await s.flush();

      const W = 560, H = 250, passes = new Set(['background', 'land', 'fills', 'borders']), out: any[] = [];
      const say = (t: any) => { const c = B.gregorian.toCivil(t); return `${c.day} ${['January', 'February', 'March', 'April', 'May', 'June', 'July'][c.month - 1]}`; };
      const picture = async (draw: (x: OffscreenCanvasRenderingContext2D) => void) => {
        const c = new OffscreenCanvas(W, H); draw(c.getContext('2d') as OffscreenCanvasRenderingContext2D);
        const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = '';
        for (let i = 0; i < b.length; i += 8192) bin += String.fromCharCode(...b.subarray(i, i + 8192));
        return btoa(bin);
      };
      const onDates = async (key: string, title: string, camera: any, dates: any[]) => {
        const r = new B.MapRenderer(), view = B.makeView(camera, W, H), cells: any[] = [];
        r.caching = 'off';
        for (const t of dates) cells.push({ says: say(t), png: await picture((x) => r.render(x, view, s.world, s.engine, s.spaceId, t, { passes, transparent: false, layerIds: [s.layerId], basemap: s.basemap })) });
        out.push({ key, title, cells });
      };
      const inFilm = async (key: string, title: string, from: any, to: any, step: number) => {
        const shot = B.defaultShot(s.spaceId, Bt.camera, from, to, 24, 10), r = new B.MapRenderer(), cells: any[] = [];
        shot.width = W; shot.height = H; shot.overlays = [];
        shot.transitions = { mode: 'all', style: 'border', angle: 0, timing: 'seconds', seconds: 1.5, easing: 'smooth', restyleRecorded: false, front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 }, look: 'clean', roughness: 0, soft: 0, wake: 0, terrain: 0, inTurn };
        r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
        const def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all'), passes: [...passes], overlays: false }, f0 = Math.ceil(((D(1940, 3, 1).day - from.day) / (to.day - from.day)) * (shot.frames - 1));
        for (let i = 0; i < 5; i++) { const f = Math.min(shot.frames - 1, f0 + 8 + i * step); cells.push({ says: `${((f - f0) / 24).toFixed(1)} s after the first step`, png: await picture((x) => B.renderFrame(x, r, s.world, s.engine, shot, f, def, W, H, s.basemap)) }); }
        out.push({ key, title, cells });
      };
      await onDates('A', 'One country takes another in four steps, on 1 March, 1 April, 1 May and 1 June (step 0, picture 1)', A.camera, [D(1940, 3, 16), D(1940, 4, 16), D(1940, 5, 1), D(1940, 5, 16), D(1940, 6, 16)]);
      await inFilm('B', 'The same four steps, recorded plainly, in a fast film: 40 years in 10 seconds (picture 2)', D(1920), D(1960), 6);
      await inFilm('S', 'The same in a slow film: a year in 10 seconds (picture 3)', D(1940), D(1941), 12);
      await onDates('C', 'Red is given four months for its half; on 1 May blue takes a strip of it that red has not finished (picture 4)', C.camera, [D(1940, 4, 30), D(1940, 5, 1), D(1940, 5, 11), D(1940, 5, 21), D(1940, 6, 1)]);
      await onDates('F', 'Blue has two months for two strips; on 1 April its next step is drawn overlapping the second (picture 5)', F.camera, [D(1940, 3, 16), D(1940, 3, 31), D(1940, 4, 1), D(1940, 4, 16), D(1940, 4, 30)]);
      await onDates('G', 'Two borders set off on one day; the southern one is told to take longer (picture 6)', G.camera, [D(1940, 3, 12), D(1940, 3, 22), D(1940, 4, 1), D(1940, 4, 20), D(1940, 5, 15)]);
      return out;
    }, now));
  });
  await h.step('One sheet: before the overhaul above, now below', async () => {
    const png = await page.evaluate(async ([before, now]) => {
      const W = 336, H = 150, L = 62, T = 26, cap = 17, one = T + 2 * (H + cap + 2) + 12, cv = new OffscreenCanvas(L + 5 * (W + 6), before.length * one), x = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
      x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.textBaseline = 'middle'; x.imageSmoothingQuality = 'high';
      for (const [i, sc] of before.entries()) {
        const y0 = i * one;
        x.fillStyle = '#111'; x.font = '600 15px sans-serif'; x.fillText(sc.title, 6, y0 + T / 2 + 2);
        for (const [j, way] of [sc, now[i]].entries()) {
          const y = y0 + T + j * (H + cap + 2);
          x.fillStyle = '#111'; x.font = '600 14px sans-serif'; x.fillText(j ? 'Now' : 'Before', 6, y + H / 2);
          for (const [k, c] of way.cells.entries()) {
            const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${c.png}`)).blob());
            x.drawImage(im, L + k * (W + 6), y, W, H); x.fillStyle = '#333'; x.font = '12px sans-serif'; x.fillText(c.says, L + k * (W + 6) + 2, y + H + cap / 2 + 1);
          }
        }
      }
      const b = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = '';
      for (let i = 0; i < b.length; i += 8192) bin += String.fromCharCode(...b.subarray(i, i + 8192));
      return btoa(bin);
    }, drawn);
    writeFileSync(join(h.out, 'sheet.png'), Buffer.from(png, 'base64'));
    for (const [j, way] of drawn.entries()) for (const sc of way) for (const [k, c] of sc.cells.entries()) writeFileSync(join(h.out, `${j ? 'now' : 'before'}-${sc.key}-${k}.png`), Buffer.from(c.png, 'base64'));
  });
  await h.finish();
} catch (e) { await h.finish(e); }
