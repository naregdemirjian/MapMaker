// What border transitions do today, photographed for the overhaul's plan (docs/research/borders/PLAN.md, D9000),
// and two pictures of what is planned (mocks: today's drawing, arranged by hand; and a drawing over a frame).
// Small histories, each in its own place on the Earth, drawn by the app's own renderer in the test browser.
// To make the pictures again: build (node scripts/build.mjs), copy this file to e2e/_borders-now.e2e.ts, then
//   node --disable-warning=ExperimentalWarning e2e/_borders-now.e2e.ts
// The pictures are written to e2e/output/_borders-now/.
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';

const h = new Harness('_borders-now', 4461);

try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Borders now');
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

    // A. One event; each change drawn into it as "an advancing front", which lasts until the event ends.
    const A = theatre('A', 35, 5);
    const evA = event('West conquers Middle', D(1940, 3, 1), D(1940, 7, 1));
    for (let k = 1; k <= 4; k++) paint(A.strip(k), 'West A', { kind: 'new', eventId: evA, at: D(1940, 2 + k, 1) }, { style: 'border', easing: 'smooth' });

    // B. The same four steps with no animation of their own (four plain events), shown by a shot that animates every change.
    const Bt = theatre('B', 80, 5);
    for (let k = 1; k <= 4; k++) { const ev = event(`Step ${k}`, D(1940, 2 + k, 1), null); paint(Bt.strip(k), 'West B', { kind: 'new', eventId: ev }); }

    // C. Two fronts at once, one slower; then a third change takes part of the slower one's land before it is done.
    const C = theatre('C', -128, 4);
    const evC = event('Partition of Middle', D(1940, 3, 1), D(1940, 9, 1));
    paint(C.strip(1, 2), 'West C', { kind: 'new', eventId: evC, at: D(1940, 3, 1) }, { style: 'border', easing: 'smooth', for: { n: 1, unit: 'month' } });
    paint(C.strip(3, 4), 'East C', { kind: 'new', eventId: evC, at: D(1940, 3, 1) }, { style: 'border', easing: 'smooth', for: { n: 4, unit: 'month' } });
    paint(C.strip(3), 'West C', { kind: 'new', eventId: evC, at: D(1940, 5, 1) }, { style: 'border', easing: 'smooth', for: { n: 1, unit: 'month' } });
    await s.flush();

    // D. The same four steps as A, timed as the plan would time them by itself: each until the next begins, the last
    //    until the event ends, at a steady pace. (Drawn by today's drawing: a mock of the timing only.)
    const Dt = theatre('D', -8, 4.5, 10);
    {
      const ev = event('West conquers Middle (planned timing)', D(1940, 3, 1), D(1940, 7, 1));
      for (let k = 1; k <= 4; k++) {
        const until = k < 4 ? D(1940, 3 + k, 1) : D(1940, 7, 1);
        paint(Dt.strip(k), 'West D', { kind: 'new', eventId: ev, at: D(1940, 2 + k, 1) }, { style: 'border', easing: 'linear', until: [until.day, until.ms] });
      }
    }
    await s.flush();

    // E. C as the plan would show it (a mock: today's drawing, arranged by hand on two layers of countries): red keeps
    //    its four months; blue's later change is drawn above it, so each point shows whichever front has reached it.
    const E = theatre('E', -70, 4, -18);
    const upper = s.execute((w: any) => B.commands.createLayer(w, s.spaceId, 'Mock: the later change', 'partition'));
    {
      const ev = event('Partition of Middle (planned)', D(1940, 3, 1), D(1940, 9, 1));
      paint(E.strip(1, 2), 'West E', { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'smooth', for: { n: 1, unit: 'month' } });
      paint(E.strip(3, 4), 'East E', { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'smooth', for: { n: 4, unit: 'month' } });
      const quiet = event('Mock: blue as it stands on 1 April', D(1940, 4, 1), null);
      paintOn(upper, E.span(0, 4), 'West E', { kind: 'new', eventId: quiet });
      const later = event('Mock: blue takes strip 3', D(1940, 5, 1), null);
      paintOn(upper, E.strip(3), 'West E', { kind: 'new', eventId: later }, { style: 'border', easing: 'smooth', for: { n: 1, unit: 'month' } });
    }
    // F. Today: the next step is drawn overlapping the one before, while that one is still under way.
    const F = theatre('F', 116, 4, -32);
    {
      const ev = event('West advances', D(1940, 3, 1), D(1940, 9, 1));
      paint(F.strip(1, 2), 'West F', { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'linear', for: { n: 2, unit: 'month' } });
      paint(F.strip(2, 3), 'West F', { kind: 'new', eventId: ev, at: D(1940, 4, 1) }, { style: 'border', easing: 'linear', for: { n: 2, unit: 'month' } });
    }
    // G. The user's own example: two changes set off on the same day, the southern one takes longer.
    const G = theatre('G', 84, 4, 30);
    {
      const ev = event('West takes Middle', D(1940, 3, 1), D(1940, 9, 1));
      LAT0 = 34; LAT1 = 38;
      paint(rect(92, 108), 'West G', { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'linear', for: { n: 1, unit: 'month' } });
      LAT0 = 30; LAT1 = 34;
      paint(rect(92, 108), 'West G', { kind: 'new', eventId: ev, at: D(1940, 3, 1) }, { style: 'border', easing: 'linear', for: { n: 3, unit: 'month' } });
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
    const pairs = <T,>(l: T[]): T[][] => { const o: T[][] = []; for (let i = 0; i < l.length; i += 2) o.push(l.slice(i, i + 2)); return o; };
    const out: Array<{ name: string; title: string; png: string }> = [];
    const working = (cam: unknown, layerIds: string[] = layers) => {
      const r = new B.MapRenderer(); r.caching = 'off';
      const view = B.makeView(cam, W, H);
      return (t: unknown) => (c: OffscreenCanvasRenderingContext2D) => r.render(c, view, s.world, s.engine, s.spaceId, t, { passes, transparent: false, layerIds, basemap: s.basemap });
    };

    // 1. A beside D: today's timing and the planned timing, on the same dates.
    {
      const a = working(A.camera), d = working(Dt.camera);
      const dates = [D(1940, 3, 16), D(1940, 4, 16), D(1940, 5, 1), D(1940, 5, 16), D(1940, 6, 16)];
      out.push({ name: 'steps-today-and-planned', ...(await sheet('One country takes another in four steps (1 March, 1 April, 1 May, 1 June), each as an advancing front', ['Today', 'The planned timing (a mock: today\'s drawing, timed by hand)'], dates.map((t) => [{ label: say(t), draw: a(t) }, { label: say(t), draw: d(t) }]))) });
    }
    // 2. B: a shot that animates every change, at two paces.
    for (const [name, title, from, to, step] of [['every-change-fast', 'Today, "Animate every change" in a shot of 40 years in 10 seconds: the four steps all move at once', D(1920), D(1960), 6], ['every-change-slow', 'Today, "Animate every change" in a shot of one year in 10 seconds: each step starts before the one before it is done', D(1940), D(1941), 12]] as Array<[string, string, any, any, number]>) {
      const shot = B.defaultShot(s.spaceId, Bt.camera, from, to, 24, 10);
      shot.width = W; shot.height = H;
      shot.overlays = [];
      shot.transitions = { mode: 'all', style: 'border', angle: 0, timing: 'seconds', seconds: 1.5, easing: 'smooth', restyleRecorded: false, front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 }, look: 'clean', roughness: 0, soft: 0, wake: 0, terrain: 0 };
      const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all'), passes: [...passes], overlays: false };
      const f0 = Math.ceil(((D(1940, 3, 1).day - from.day) / (to.day - from.day)) * (shot.frames - 1));
      const frames = Array.from({ length: 4 }, (_, i) => Math.min(shot.frames - 1, f0 + 8 + i * step));
      out.push({ name, ...(await sheet(title, ['', ''], pairs(frames.map((f) => ({ label: `${((f - f0) / 24).toFixed(2)} seconds after the first step`, draw: (c: OffscreenCanvasRenderingContext2D) => B.renderFrame(c, r, s.world, s.engine, shot, f, def, W, H, s.basemap) }))))) });
    }
    // 3. C: a slower change cut into by a later one.
    {
      const c3 = working(C.camera);
      const dates = [D(1940, 4, 30), D(1940, 5, 1), D(1940, 5, 16), D(1940, 6, 1)];
      out.push({ name: 'cut-into', ...(await sheet('Today: red is given 4 months for its half; on 1 May blue takes a strip red has not reached: it jumps to red in a day', ['', ''], pairs(dates.map((t) => ({ label: say(t), draw: c3(t) }))))) });
    }
    // 4. C beside E: today's jump and the planned picture, on the same dates.
    {
      const c4 = working(C.camera);
      // The mock's picture: the ground, then the earlier changes with the later change's reached land cut out of
      // them, then the later change itself (fills are drawn see-through, so plain stacking would mix the colours).
      const e4 = (t: unknown) => (c: OffscreenCanvasRenderingContext2D) => {
        const r = new B.MapRenderer(); r.caching = 'off';
        const view = B.makeView(E.camera, W, H);
        const part = (passNames: string[], layerIds: string[], transparent: boolean) => {
          const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
          r.render(cx, view, s.world, s.engine, s.spaceId, t, { passes: new Set(passNames), transparent, layerIds, basemap: s.basemap });
          return cv;
        };
        const ground = part(['background', 'land'], [s.layerId], false);
        const below = part(['fills', 'borders'], [s.layerId], true);
        const above = part(['fills', 'borders'], [upper], true);
        const mask = new OffscreenCanvas(W, H), mx = mask.getContext('2d') as OffscreenCanvasRenderingContext2D;
        for (let i = 0; i < 10; i++) mx.drawImage(above, 0, 0);
        const bx = below.getContext('2d') as OffscreenCanvasRenderingContext2D;
        bx.globalCompositeOperation = 'destination-out'; bx.drawImage(mask, 0, 0); bx.globalCompositeOperation = 'source-over';
        c.drawImage(ground, 0, 0); c.drawImage(below, 0, 0); c.drawImage(above, 0, 0);
      };
      const dates = [D(1940, 4, 30), D(1940, 5, 1), D(1940, 5, 11), D(1940, 5, 21), D(1940, 6, 1)];
      out.push({ name: 'cut-into-today-and-planned', ...(await sheet('Red is given 4 months for its half; on 1 May blue takes a strip that red has not finished', ['Today: the strip jumps to red, and red\'s front starts again', 'Planned (a mock: today\'s drawing, arranged by hand): nothing jumps'], dates.map((t) => [{ label: say(t), draw: c4(t) }, { label: say(t), draw: e4(t) }]))) });
    }
    // 5. F: the next step drawn overlapping the one before.
    {
      const f5 = working(F.camera);
      const dates = [D(1940, 3, 16), D(1940, 3, 31), D(1940, 4, 1), D(1940, 4, 16)];
      out.push({ name: 'overlap-drawn', ...(await sheet('Today: blue has 2 months for two strips; on 1 April its next step is drawn overlapping the second strip', ['', ''], pairs(dates.map((t) => ({ label: say(t), draw: f5(t) }))))) });
    }
    // 6. G: one large frame, over which the planned way of working is drawn (below, in the page).
    {
      const GW = 1180, GH = 520;
      const r = new B.MapRenderer(); r.caching = 'off';
      const view = B.makeView(G.camera, GW, GH);
      const cv = new OffscreenCanvas(GW, GH), cx = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
      r.render(cx, view, s.world, s.engine, s.spaceId, D(1940, 3, 22), { passes, transparent: false, layerIds: layers, basemap: s.basemap });
      const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      out.push({ name: 'frame-two-at-once', title: 'G on 22 March 1940', png: btoa(bin) });
    }
    return out;
  });
  for (const sh of sheets) {
    const file = join(h.out, `${sh.name}.png`);
    writeFileSync(file, Buffer.from(sh.png, 'base64'));
    console.log(`${sh.title}\n  -> ${file}`);
  }
  await h.step('A drawing of the plan over the frame', async () => {
    const frame = sheets.find((x) => x.name === 'frame-two-at-once')!.png;
    await page.evaluate((png) => {
      const GW = 1180, GH = 520, lon0 = 84, dl = 4, lat0 = 30;
      const ppd = GW / (9.4 * dl), X = (lon: number) => GW / 2 + (lon - (lon0 + 4 * dl)) * ppd, Y = (lat: number) => GH / 2 - (lat - (lat0 + 4)) * ppd;
      const front = 92 + 16 * (21 / 92);       // where the southern front stands on 22 March
      const el = document.createElement('div');
      el.id = 'plan-drawing';
      el.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:var(--bg);padding:14px 16px 16px;width:' + (GW + 32) + 'px;color:var(--text);font-size:13px;';
      el.innerHTML = `
        <div style="font-size:16px;font-weight:600;margin-bottom:4px">A drawing of the plan (nothing built yet): two changes set off on 1 March; the southern one is told to take longer</div>
        <div class="muted" style="margin-bottom:10px">The map is the software's own, on 22 March 1940. Drawn over it: what is planned.</div>
        <div style="position:relative;width:${GW}px;height:${GH}px;border:1px solid var(--line)">
          <img src="data:image/png;base64,${png}" width="${GW}" height="${GH}" style="display:block">
          <div style="position:absolute;left:${X(front)}px;top:${Y(34)}px;width:${X(108) - X(front)}px;height:${Y(30) - Y(34)}px;box-sizing:border-box;border:1.5px dashed rgba(120,170,235,0.95);border-left:none;background:repeating-linear-gradient(135deg, rgba(90,140,215,0.20) 0 6px, transparent 6px 14px)"></div>
          <div style="position:absolute;left:${X(front) - 3}px;top:${Y(34)}px;width:6px;height:${Y(30) - Y(34)}px;background:#ffe9a6;box-shadow:0 0 10px 2px rgba(255,233,166,0.75);border-radius:3px"></div>
          <svg width="22" height="22" viewBox="0 0 16 16" style="position:absolute;left:${X(front) + 1}px;top:${Y(32.4)}px"><path d="M2 1l10 6.5-4.3.9 2.6 5-1.9 1-2.6-5L2.7 12z" fill="#fff" stroke="#000" stroke-width="1"/></svg>
          <div class="chip" style="position:absolute;left:${X(99.2)}px;top:${Y(31.1)}px;background:var(--over)">On its way: West's from 1 March, reached by 1 June</div>
          <div class="chip" style="position:absolute;left:${X(front) + 30}px;top:${Y(32.5)}px;background:var(--over)">1 · Click the border that takes longer</div>
          <div class="context-menu" style="position:absolute;left:${X(front) - 344}px;top:${Y(37.3)}px;width:318px;max-width:none">
            <div class="menu-title">West takes the south of Middle</div>
            <div class="menu-heading">SETS OFF 1 MARCH 1940 · ARRIVES</div>
            <button><span class="menu-check"></span>Automatic<span class="menu-key">1 April 1940</span></button>
            <button style="background:var(--sel-over)"><span class="menu-check">✓</span>Later by <span style="display:inline-block;border:1px solid var(--line-strong);background:var(--input-bg);border-radius:3px;padding:0 8px;margin:0 2px">2</span><span style="display:inline-block;border:1px solid var(--line-strong);background:var(--input-bg);border-radius:3px;padding:0 8px">months ▾</span><span class="menu-key">1 June 1940</span></button>
            <button><span class="menu-check"></span>On a date…</button>
            <button><span class="menu-check"></span>At once (it never moves)</button>
            <hr>
            <button><span class="menu-check">✓</span>A later change may not cut it short</button>
            <hr>
            <button><span class="menu-check"></span>Play this move<span class="menu-key">Space</span></button>
            <button><span class="menu-check"></span>How it moves, where it starts…</button>
          </div>
          <div class="chip" style="position:absolute;left:${X(front) - 344}px;top:${Y(37.3) - 32}px;background:var(--over)">2 · Say how much longer</div>
        </div>
        <div style="margin-top:10px;border:1px solid var(--line);background:var(--panel);padding:8px 12px 10px">
          <div style="display:flex;gap:16px;align-items:baseline;margin-bottom:6px"><b>Moving on 22 March 1940</b><span class="muted">each border under way, with the day it sets off and the day it arrives; drag an end to change it</span></div>
          <div style="display:grid;grid-template-columns:170px 1fr 330px;row-gap:6px;align-items:center">
            <span></span><div style="position:relative;height:16px;border-bottom:1px solid var(--line)">${['1 Mar', '1 Apr', '1 May', '1 Jun'].map((m, i) => `<span class="muted" style="position:absolute;left:${i * 30}%;font-size:11px">${m}</span>`).join('')}<span style="position:absolute;left:${(21 / 92) * 90}%;top:0;bottom:-58px;border-left:1px solid var(--now)"></span></div><span></span>
            <span>West takes the north</span><div style="position:relative;height:14px"><span style="position:absolute;left:0;width:30%;top:3px;height:8px;background:#3b6fb5;border-radius:2px"></span></div><span class="muted">arrives 1 April · automatic</span>
            <span style="color:var(--accent-text)">West takes the south</span><div style="position:relative;height:14px"><span style="position:absolute;left:0;width:90%;top:3px;height:8px;background:#3b6fb5;border-radius:2px;outline:1px solid var(--focus)"></span><span style="position:absolute;left:calc(90% - 3px);top:0;width:6px;height:14px;background:var(--text);border-radius:2px"></span></div><span class="muted">arrives 1 June · 2 months later, set by you</span>
          </div>
        </div>`;
      document.body.appendChild(el);
    }, frame);
    await page.locator('#plan-drawing').screenshot({ path: join(h.out, 'design-click-the-border.png') });
    await page.evaluate(() => document.getElementById('plan-drawing')?.remove());
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
