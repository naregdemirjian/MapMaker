// Step 1 of the border overhaul (D9002, docs/research/borders/PLAN.md): the plan's pictures 1, 2 and 3 made again,
// the timing before beside the planner's timing, on the same dates and frames. The software's own drawing, no mocks.
// "Before" is what was made before the step (no mark on the change, the film's box unticked); "after" is what is
// made from now on. To make the pictures again: build (node scripts/build.mjs), copy this file to
// e2e/_borders-step1.e2e.ts, then
//   node --disable-warning=ExperimentalWarning e2e/_borders-step1.e2e.ts
// The pictures are written to e2e/output/_borders-step1/.
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';

const h = new Harness('_borders-step1', 4463);

try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Borders step 1');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
  });

  const sheets = await page.evaluate(async () => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench;
    const D = (year: number, month = 1, day = 1) => B.gregorian.fromCivil({ year, month, day });
    const START = { day: -Infinity, ms: 0 };
    let LAT0 = 54, LAT1 = 62;
    const rect = (w: number, e: number) => {
      const pts: Array<[number, number]> = [];
      for (let x = w; x < e; x += 0.5) pts.push([x, LAT0]);
      for (let y = LAT0; y < LAT1; y += 0.5) pts.push([e, y]);
      for (let x = e; x > w; x -= 0.5) pts.push([x, LAT1]);
      for (let y = LAT1; y > LAT0; y -= 0.5) pts.push([w, y]);
      return pts.map(([x, y]) => B.lonLatToVec(x, y));
    };
    const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
    const country = (name: string, color: string) => s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
    const paint = (ring: unknown, owner: string, mode: unknown, transition: unknown = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value: id(owner), snap: 1e-7, mode, transition }));
    const paintOn = (layerId: string, ring: unknown, owner: string, mode: unknown, transition: unknown = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId, ring, value: id(owner), snap: 1e-7, mode, transition }));
    const event = (name: string, start: unknown, end: unknown) => s.execute((w: any) => B.commands.createEvent(w, { name, start, end }));
    /** A theatre: West, Middle (four strips wide) and East, side by side from `lon0`, each strip `dl` degrees wide. */
    const theatre = (tag: string, lon0: number, dl: number, lat0 = 54) => {
      LAT0 = lat0; LAT1 = lat0 + 8;
      country(`West ${tag}`, '#3b6fb5'); country(`Middle ${tag}`, '#9aa08a'); country(`East ${tag}`, '#b5483b');
      paint(rect(lon0, lon0 + 2 * dl), `West ${tag}`, { kind: 'correct', t: START });
      paint(rect(lon0 + 2 * dl, lon0 + 6 * dl), `Middle ${tag}`, { kind: 'correct', t: START });
      paint(rect(lon0 + 6 * dl, lon0 + 8 * dl), `East ${tag}`, { kind: 'correct', t: START });
      return {
        tag, strip: (a: number, b = a) => { LAT0 = lat0; LAT1 = lat0 + 8; return rect(lon0 + (1 + a) * dl, lon0 + (2 + b) * dl); },
        span: (w: number, e: number) => { LAT0 = lat0; LAT1 = lat0 + 8; return rect(lon0 + w * dl, lon0 + e * dl); },
        camera: { lon: lon0 + 4 * dl, lat: lat0 + 4, zoom: Math.log2(360 / (9.4 * dl)), rotation: 0, projection: 'equirectangular' },
      };
    };

    const OLD = { inTurn: false }, NEW = { inTurn: true };
    // A. One event; each change drawn into it as "an advancing front", with no length of its own. Twice: as before, and in turn.
    const A0 = theatre('A0', 35, 5), A1 = theatre('A1', 80, 5);
    for (const [T, mark] of [[A0, OLD], [A1, NEW]] as Array<[any, any]>) {
      const ev = event(`West conquers Middle ${T.tag}`, D(1940, 3, 1), D(1940, 7, 1));
      for (let k = 1; k <= 4; k++) paint(T.strip(k), `West ${T.tag}`, { kind: 'new', eventId: ev, at: D(1940, 2 + k, 1) }, { style: 'border', easing: 'smooth', ...mark });
    }
    // B. The same four steps with no animation of their own (four plain events), shown by a film that animates every change.
    const Bt = theatre('B', -128, 5);
    for (let k = 1; k <= 4; k++) { const ev = event(`Step ${k}`, D(1940, 2 + k, 1), null); paint(Bt.strip(k), 'West B', { kind: 'new', eventId: ev }); }
    // C. Two fronts at once, one slower by hand; then a third change takes part of the slower one's land before it is done. Twice.
    const C0 = theatre('C0', -8, 4, 10), C1 = theatre('C1', -70, 4, -18);
    for (const [T, mark] of [[C0, OLD], [C1, NEW]] as Array<[any, any]>) {
      const ev = event(`Partition of Middle ${T.tag}`, D(1940, 3, 1), D(1940, 9, 1));
      paint(T.strip(1, 2), `West ${T.tag}`, { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'smooth', for: { n: 1, unit: 'month' }, ...mark });
      paint(T.strip(3, 4), `East ${T.tag}`, { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'smooth', for: { n: 4, unit: 'month' }, ...mark });
      paint(T.strip(3), `West ${T.tag}`, { kind: 'new', eventId: ev, at: D(1940, 5, 1) }, { style: 'border', easing: 'smooth', for: { n: 1, unit: 'month' }, ...mark });
    }
    await s.flush();

    const W = 560, H = 250;
    const layers = [s.layerId];
    const passes = new Set(['background', 'land', 'fills', 'borders']);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const say = (t: any) => { const c = B.gregorian.toCivil(t); return `${c.day} ${months[c.month - 1]} ${c.year}`; };
    type Cell = { label: string; draw: (c: OffscreenCanvasRenderingContext2D) => void };
    /** A sheet of frames in columns (each with a heading), every frame with a line under it. */
    const sheet = async (title: string, heads: string[], rows: Cell[][]) => {
      const cols = heads.length, pad = 10, cap = 22, head = 34, colHead = heads.some(Boolean) ? 24 : 0;
      const out = new OffscreenCanvas(cols * (W + pad) + pad, head + colHead + rows.length * (H + cap + pad) + pad);
      const o = out.getContext('2d') as OffscreenCanvasRenderingContext2D;
      o.fillStyle = '#ffffff'; o.fillRect(0, 0, out.width, out.height);
      o.fillStyle = '#111'; o.font = '600 17px sans-serif'; o.textBaseline = 'middle'; o.fillText(title, pad, head / 2 + 2);
      heads.forEach((hd, i) => { o.font = '600 14px sans-serif'; o.fillStyle = '#333'; o.fillText(hd, pad + i * (W + pad) + 2, head + colHead / 2); });
      rows.forEach((row, j) => row.forEach((f, i) => {
        const c = new OffscreenCanvas(W, H), ctx = c.getContext('2d') as OffscreenCanvasRenderingContext2D;
        f.draw(ctx);
        const x = pad + i * (W + pad), y = head + colHead + j * (H + cap + pad);
        o.drawImage(c, x, y);
        o.strokeStyle = '#888'; o.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1);
        o.fillStyle = '#111'; o.font = '13px sans-serif'; o.fillText(f.label, x + 2, y + H + cap / 2 + 1);
      }));
      const bytes = new Uint8Array(await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return { title, png: btoa(bin) };
    };
    const out: Array<{ name: string; title: string; png: string }> = [];
    const working = (cam: unknown, layerIds: string[] = layers) => {
      const r = new B.MapRenderer(); r.caching = 'off';
      const view = B.makeView(cam, W, H);
      return (t: unknown) => (c: OffscreenCanvasRenderingContext2D) => r.render(c, view, s.world, s.engine, s.spaceId, t, { passes, transparent: false, layerIds, basemap: s.basemap });
    };

    const HEADS = ['Before', 'After (step 1: each change arrives before the next one sets off)'];
    // 1. Stages of one event, on the same dates.
    {
      const a = working(A0.camera), d = working(A1.camera);
      const dates = [D(1940, 3, 16), D(1940, 4, 16), D(1940, 5, 1), D(1940, 5, 16), D(1940, 6, 16)];
      out.push({ name: '1-steps-before-and-after', ...(await sheet('One country takes another in four steps (1 March, 1 April, 1 May, 1 June), each as an advancing front', HEADS, dates.map((t) => [{ label: say(t), draw: a(t) }, { label: say(t), draw: d(t) }]))) });
    }
    // 2. A film that animates every change, at two paces: the same frames.
    for (const [name, title, from, to, step] of [['2-every-change-fast-before-and-after', '"Animate every change" in a film of 40 years in 10 seconds (each step is half a frame apart)', D(1920), D(1960), 6], ['2-every-change-slow-before-and-after', '"Animate every change" in a film of one year in 10 seconds (the steps are 0.85 seconds apart)', D(1940), D(1941), 12]] as Array<[string, string, any, any, number]>) {
      const film = (turn: boolean) => {
        const shot = B.defaultShot(s.spaceId, Bt.camera, from, to, 24, 10);
        shot.width = W; shot.height = H;
        shot.overlays = [];
        shot.transitions = { mode: 'all', style: 'border', angle: 0, timing: 'seconds', seconds: 1.5, easing: 'smooth', restyleRecorded: false, front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 }, look: 'clean', roughness: 0, soft: 0, wake: 0, terrain: 0, inTurn: turn };
        const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
        const def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all'), passes: [...passes], overlays: false };
        return (f: number) => (c: OffscreenCanvasRenderingContext2D) => B.renderFrame(c, r, s.world, s.engine, shot, f, def, W, H, s.basemap);
      };
      const frames0 = B.defaultShot(s.spaceId, Bt.camera, from, to, 24, 10).frames;
      const f0 = Math.ceil(((D(1940, 3, 1).day - from.day) / (to.day - from.day)) * (frames0 - 1));
      const frames = Array.from({ length: 4 }, (_, i) => Math.min(frames0 - 1, f0 + 8 + i * step));
      const before = film(false), after = film(true);
      out.push({ name, ...(await sheet(title, HEADS, frames.map((f) => { const label = `${((f - f0) / 24).toFixed(2)} seconds after the first step`; return [{ label, draw: before(f) }, { label, draw: after(f) }]; }))) });
    }
    // 3. A slower change (its length set by hand) cut into by a later one.
    {
      const c0 = working(C0.camera), c1 = working(C1.camera);
      const dates = [D(1940, 4, 30), D(1940, 5, 1), D(1940, 5, 16), D(1940, 6, 1)];
      out.push({ name: '3-next-starts-too-soon-before-and-after', ...(await sheet('Red is given 4 months for its half by hand; on 1 May blue takes a strip red has not reached (lengths by hand are left as set)', HEADS, dates.map((t) => [{ label: say(t), draw: c0(t) }, { label: say(t), draw: c1(t) }]))) });
    }
    return out;
  });
  for (const sh of sheets) {
    const file = join(h.out, `${sh.name}.png`);
    writeFileSync(file, Buffer.from(sh.png, 'base64'));
    console.log(`${sh.title}\n  -> ${file}`);
  }
  await h.finish();
} catch (e) {
  await h.finish(e);
}
