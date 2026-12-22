// Step 2 of the border overhaul (D9003, docs/research/borders/PLAN.md section 5): where a border move starts.
// Four cases, the way before beside the new way, on the same dates. The software's own drawing, no mocks.
// "Before" is what was made before the overhaul (no mark on the change); "after" is what is made from now on. To make the pictures again: build (node scripts/build.mjs), copy this file to
// e2e/_borders-step2.e2e.ts, then
//   node --disable-warning=ExperimentalWarning e2e/_borders-step2.e2e.ts
// The pictures are written to e2e/output/_borders-step2/.
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';

const h = new Harness('_borders-step2', 4464);

try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Borders step 2');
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
    const OLD = { inTurn: false }, NEW = { inTurn: true };
    const LIN = { style: 'border', easing: 'linear' };
    const ROW: Array<[string, number[]]> = [['W', [0, 0, 2, 5]], ['M', [2, 0, 10, 5]], ['E', [10, 0, 12, 5]]];
    const twice = (tag: string, start: Array<[string, number[]]>, record: (T: any, mark: any) => void) => {
      const pair = [theatre(`${tag}0`, start), theatre(`${tag}1`, start)];
      record(pair[0], OLD); record(pair[1], NEW);
      return pair;
    };
    // 1. Three countries divide a fourth on one day; green has no border on it (a strip of nobody's land lies between).
    const P1 = twice('a', [['W', [0, 0, 2, 3.5]], ['M', [2, 0, 10, 3.5]], ['E', [10, 0, 12, 3.5]], ['N', [0, 4.5, 12, 5]]], (T, mark) => {
      const ev = event(`Partition ${T.tag}`, D(0), D(60));
      T.take(ev, 0, 'W', [2, 0, 4.5, 3.5], { ...LIN, ...mark });
      T.take(ev, 0, 'N', [4.5, 0, 7.5, 3.5], { ...LIN, ...mark });
      T.take(ev, 0, 'E', [7.5, 0, 10, 3.5], { ...LIN, ...mark });
    });
    // 2. Overseas: the mainland and an island near it in one change; and a far colony whose nearest coast is a side.
    const P2 = twice('b', [['W', [0, 0, 2, 5]], ['M', [2, 0, 6, 5]], ['M', [6.5, 2.5, 8, 4.5]], ['M', [9.5, 0.5, 12, 2]]], (T, mark) => {
      const ev = event(`Overseas ${T.tag}`, D(0), D(60));
      T.take(ev, 0, 'W', [2, 0, 6, 5], { ...LIN, ...mark });
      T.take(ev, 0, 'W', [6.5, 2.5, 8, 4.5], { ...LIN, ...mark });
      T.take(ev, 0, 'W', [9.5, 0.5, 12, 2], { ...LIN, ...mark });
    });
    // 3. The next step is recorded while the first is still under way (both with a length by hand).
    const P3 = twice('c', ROW, (T, mark) => {
      const ev = event(`Advance ${T.tag}`, D(0), D(180));
      T.take(ev, 0, 'W', [2, 0, 6, 5], { ...LIN, for: { n: 60, unit: 'day' }, ...mark });
      T.take(ev, 30, 'W', [6, 0, 8, 5], { ...LIN, for: { n: 60, unit: 'day' }, ...mark });
    });
    // 4. A counter-attack while the advance is still under way.
    const P4 = twice('d', ROW, (T, mark) => {
      const ev = event(`War ${T.tag}`, D(0), D(180));
      T.take(ev, 0, 'W', [2, 0, 10, 5], { ...LIN, for: { n: 120, unit: 'day' }, ...mark });
      T.take(ev, 45, 'M', [4, 0, 10, 5], { ...LIN, for: { n: 40, unit: 'day' }, ...mark });
    });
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
    const working = (cam: unknown) => {
      const r = new B.MapRenderer(); r.caching = 'off';
      const view = B.makeView(cam, W, H);
      return (t: unknown) => (c: OffscreenCanvasRenderingContext2D) => r.render(c, view, s.world, s.engine, s.spaceId, t, { passes, transparent: false, layerIds: layers });
    };
    const HEADS = ['Before', 'After (step 2: a move leaves from where its owner stands)'];
    const out: Array<{ name: string; title: string; png: string }> = [];
    const make = async (name: string, title: string, P: any[], days: number[]) => {
      const a = working(P[0].camera), b = working(P[1].camera);
      out.push({ name, ...(await sheet(title, HEADS, days.map((d) => [{ label: say(D(d)), draw: a(D(d)) }, { label: say(D(d)), draw: b(D(d)) }]))) });
    };
    await make('step2-1-several-divide-one', 'Blue, green and red divide grey on 1 March (to 30 April); green has no border on grey', P1, [6, 15, 30, 45]);
    await make('step2-2-overseas', 'Blue takes grey on 1 March (to 30 April): the mainland, an island near it, an island far away', P2, [6, 15, 30, 45, 55]);
    await make('step2-3-next-step-during-a-move', 'Blue is given 60 days for the first half; on 31 March the next strip is recorded, 60 days too', P3, [29, 31, 40, 55, 61, 75]);
    await make('step2-4-counter-attack', 'Blue advances over 120 days; on 15 April grey takes back all but the first strip in 40 days', P4, [44, 46, 55, 65, 80]);
    // The time a picture takes while moves are under way, at the user's map size: the way before against the new way.
    const speed: string[] = [];
    for (const [name, P, d0, d1] of [['several divide one', P1, 2, 58], ['overseas', P2, 2, 58], ['next step', P3, 2, 88], ['counter-attack', P4, 2, 118]] as Array<[string, any[], number, number]>) {
      const ms = P.map((T: any) => {
        const r = new B.MapRenderer(), view = B.makeView(T.camera, 1916, 1118);
        const cv = new OffscreenCanvas(1916, 1118), c = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
        const times: number[] = [];
        for (let k = 0; k < 40; k++) { const t0 = performance.now(); r.render(c, view, s.world, s.engine, s.spaceId, D(d0 + ((d1 - d0) * k) / 39), { passes, transparent: false, layerIds: layers }); c.getImageData(0, 0, 1, 1); times.push(performance.now() - t0); }
        const rest = times.slice(1);
        return `first ${Math.round(times[0])} ms, then ${Math.round(rest.reduce((x, y) => x + y, 0) / rest.length)} ms on average, ${Math.round(Math.max(...rest))} ms at most`;
      });
      speed.push(`${name}: before: ${ms[0]}; after: ${ms[1]}`);
    }
    return { out, speed };
  });
  for (const line of sheets.speed) console.log(line);
  for (const sh of sheets.out) {
    const file = join(h.out, `${sh.name}.png`);
    writeFileSync(file, Buffer.from(sh.png, 'base64'));
    console.log(`${sh.title}\n  -> ${file}`);
  }
  await h.finish();
} catch (e) {
  await h.finish(e);
}
