// Step 3 of the border overhaul (D9004, docs/research/borders/PLAN.md section 4, points 4 and 5): no jumps when two
// changes are under way on the same land. Each case the way before (step 2: the later change wins outright) beside
// the new way, the same history on the same dates. The software's own drawing, no mocks. "Before" is drawn by the
// same build with the layers switched off (the renderer's `layering`), which is step 2's drawing.
// To make the pictures again: build (node scripts/build.mjs), copy this file to e2e/_borders-step3.e2e.ts, then
//   node --disable-warning=ExperimentalWarning e2e/_borders-step3.e2e.ts
// The pictures are written to e2e/output/_borders-step3/.
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';

const h = new Harness('_borders-step3', 4464);

try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Borders step 3');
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
    const D0 = B.gregorian.fromCivil({ year: 1940, month: 3, day: 1 });
    const D = (days: number) => ({ ...D0, day: D0.day + days });
    const START = { day: -Infinity, ms: 0 };
    const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
    const country = (name: string, color: string) => s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
    const paint = (ring: unknown, owner: string, mode: unknown, transition: unknown = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value: id(owner), snap: 1e-7, mode, transition }));
    const event = (name: string, start: unknown, end: unknown) => s.execute((w: any) => B.commands.createEvent(w, { name, start, end }));
    const COLORS: Record<string, string> = { W: '#3b6fb5', M: '#9aa08a', E: '#b5483b', N: '#5a9a54' };
    let slot = 0;
    /** A box of 12 by 5 units of its own on the map; land is given as [x0, y0, x1, y1] in the box. */
    const theatre = (tag: string, start: Array<[string, number[]]>) => {
      const u = 3, lon0 = -165 + (slot % 4) * 45, lat0 = slot < 4 ? 30 : -10; slot++;
      const ring = ([x0, y0, x1, y1]: number[]) => {
        const w = lon0 + x0 * u, e = lon0 + x1 * u, a = lat0 + y0 * u, b = lat0 + y1 * u, pts: Array<[number, number]> = [];
        for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]);
        for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]);
        for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]);
        for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]);
        return pts.map(([x, y]) => B.lonLatToVec(x, y));
      };
      const made = new Set<string>();
      for (const [o, land] of start) { if (!made.has(o)) { made.add(o); country(`${o} ${tag}`, COLORS[o]); } paint(ring(land), `${o} ${tag}`, { kind: 'correct', t: START }); }
      return {
        tag, ring,
        take: (ev: unknown, day: number, o: string, land: number[], tr: Record<string, unknown>) => paint(ring(land), `${o} ${tag}`, { kind: 'new', eventId: ev, at: D(day) }, tr),
        camera: { lon: lon0 + 6 * u, lat: lat0 + 2.5 * u, zoom: Math.log2(360 / (13 * u)), rotation: 0, projection: 'equirectangular' },
      };
    };
    const NEW = { style: 'border', easing: 'linear', inTurn: true };
    const days = (n: number) => ({ for: { n, unit: 'day' } });
    const ROW: Array<[string, number[]]> = [['W', [0, 0, 2, 5]], ['M', [2, 0, 10, 5]], ['E', [10, 0, 12, 5]]];
    const TOP: Array<[string, number[]]> = [['W', [0, 0, 2, 4]], ['M', [2, 0, 10, 4]], ['E', [10, 0, 12, 4]], ['N', [0, 4, 12, 5]]];
    // 1. The user's own example: two changes on one day, one set to take longer; then a change that comes sooner on the longer one's land.
    const own = (tag: string, keep: Record<string, unknown>) => {
      const T = theatre(tag, ROW), ev = event(`Conquest ${tag}`, D(0), D(120));
      T.take(ev, 0, 'W', [2, 2.5, 10, 5], { ...NEW, ...days(25) });
      T.take(ev, 0, 'W', [2, 0, 10, 2.5], { ...NEW, ...days(90), ...keep });
      T.take(ev, 40, 'E', [6.5, 0, 10, 2.5], { ...NEW, ...days(30) });
      return T;
    };
    const P1 = own('a', {});
    // 2. A slow change cut into by another owner (the plan's picture 4).
    const P2 = theatre('b', TOP);
    { const ev = event('Cut into', D(0), D(150)); P2.take(ev, 0, 'W', [2, 0, 10, 4], { ...NEW, ...days(120) }); P2.take(ev, 45, 'N', [5, 1.5, 8.5, 4], { ...NEW, ...days(40) }); }
    // 3. The next step drawn overlapping the one before (picture 5).
    const P3 = theatre('c', ROW);
    { const ev = event('Overlap', D(0), D(150)); P3.take(ev, 0, 'W', [2, 0, 6, 5], { ...NEW, ...days(60) }); P3.take(ev, 30, 'W', [4, 0, 9, 5], { ...NEW, ...days(60) }); }
    // 4. A next step that can only go on from the slow move's land, long before the slow front is there.
    const P4 = theatre('d', ROW);
    { const ev = event('Waiting', D(0), D(150)); P4.take(ev, 0, 'W', [2, 0, 7, 5], { ...NEW, ...days(100) }); P4.take(ev, 20, 'W', [7, 0, 10, 5], { ...NEW, ...days(30) }); }
    // 5. Three deep.
    const P5 = theatre('e', TOP);
    { const ev = event('Three deep', D(0), D(200)); P5.take(ev, 0, 'W', [2, 0, 10, 4], { ...NEW, ...days(150) }); P5.take(ev, 30, 'N', [4.5, 0, 10, 4], { ...NEW, ...days(100) }); P5.take(ev, 60, 'E', [7, 0, 10, 4], { ...NEW, ...days(50) }); }
    // 6. The switch off for the slow change of the user's example: it is sped up to be done when the next sets off.
    const P6 = own('f', { keep: false });
    await s.flush();

    const W = 560, H = 250;
    const layers = [s.layerId];
    const passes = new Set(['background', 'fills', 'borders']);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const say = (t: any) => { const c = B.gregorian.toCivil(t); return `${c.day} ${months[c.month - 1]} ${c.year}`; };
    type Cell = { label: string; draw: (c: OffscreenCanvasRenderingContext2D) => void };
    const sheet = async (title: string, heads: string[], rows: Cell[][]) => {
      const cols = heads.length, pad = 10, cap = 22, head = 34, colHead = 24;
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
    const notes: string[] = [];
    const working = (cam: unknown, layering: boolean) => {
      const r = new B.MapRenderer(); r.caching = 'off'; r.layering = layering;
      const view = B.makeView(cam, W, H);
      return (t: unknown) => (c: OffscreenCanvasRenderingContext2D) => { r.render(c, view, s.world, s.engine, s.spaceId, t, { passes, transparent: false, layerIds: layers }); if (layering) for (const n of r.lastMoveNotes) notes.push(`${say(t)}: ${n.note}`); };
    };
    const out: Array<{ name: string; title: string; png: string }> = [];
    const make = async (name: string, title: string, T: any, ds: number[], heads = ['Before', 'After (step 3)'], other: any = null) => {
      const a = working((other ?? T).camera, !!other), b = working(T.camera, true);
      notes.push(`-- ${name}`);
      out.push({ name, ...(await sheet(title, heads, ds.map((d) => [{ label: say(D(d)), draw: a(D(d)) }, { label: say(D(d)), draw: b(D(d)) }]))) });
    };
    await make('step3-1-your-example', 'Blue takes grey on 1 March: the north in 25 days, the south set to 90 days. On 10 April red takes the east of the south in 30 days', P1, [20, 39, 41, 50, 60, 69, 80]);
    await make('step3-2-cut-into', 'Blue is given 120 days for grey; on 15 April green takes a piece in the middle of it in 40 days', P2, [44, 46, 55, 70, 84, 100]);
    await make('step3-3-overlapping-step', 'Blue is given 60 days for the first half; on 31 March the next step is drawn overlapping it, 60 days too', P3, [29, 31, 45, 59, 61, 75, 89]);
    await make('step3-4-next-step-waits', 'Blue is given 100 days for the first part; on 21 March the next strip is recorded, 30 days', P4, [19, 21, 50, 80, 99, 105, 115]);
    await make('step3-5-three-deep', 'Blue is given 150 days for grey; on 31 March green takes most of it in 100 days; on 30 April red takes the east in 50', P5, [29, 31, 59, 61, 80, 100, 120]);
    await make('step3-6-switch-off', 'The first example with the switch "A length I set is never cut short": on, and off for the slow change', P6, [20, 39, 41, 50, 60, 69], ['On: the slow change keeps its 90 days', 'Off: it is sped up to be done when red sets off'], P1);
    // The time a picture takes while moves are under way, at the user's map size: layers off against on.
    const speed: string[] = [];
    for (const [name, T, d0, d1] of [['your example', P1, 2, 88], ['cut into', P2, 2, 118], ['next step waits', P4, 2, 118], ['three deep', P5, 2, 148]] as Array<[string, any, number, number]>) {
      const ms = [false, true].map((on) => {
        const r = new B.MapRenderer(), view = B.makeView(T.camera, 1916, 1118);
        r.layering = on;
        const cv = new OffscreenCanvas(1916, 1118), c = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
        const times: number[] = [];
        for (let k = 0; k < 40; k++) { const t0 = performance.now(); r.render(c, view, s.world, s.engine, s.spaceId, D(d0 + ((d1 - d0) * k) / 39), { passes, transparent: false, layerIds: layers }); c.getImageData(0, 0, 1, 1); times.push(performance.now() - t0); }
        const rest = times.slice(1);
        return `first ${Math.round(times[0])} ms, then ${Math.round(rest.reduce((x, y) => x + y, 0) / rest.length)} ms on average, ${Math.round(Math.max(...rest))} ms at most`;
      });
      speed.push(`${name}: before: ${ms[0]}; after: ${ms[1]}`);
    }
    return { out, speed, notes: [...new Set(notes)] };
  });
  for (const line of sheets.speed) console.log(line);
  console.log(sheets.notes.join('\n'));
  for (const sh of sheets.out) {
    const file = join(h.out, `${sh.name}.png`);
    writeFileSync(file, Buffer.from(sh.png, 'base64'));
    console.log(`${sh.title}\n  -> ${file}`);
  }
  await h.finish();
} catch (e) {
  await h.finish(e);
}
