// Finer heights where the user works (step 9, D8017): a small brush used from near, at 8 wheel notches in. The same
// strokes twice: as they came out before (on the map's cells: `sculptGround`, the routine unchanged) and drawn with the
// mouse now. Then from 4 notches, from afar, in Light terrain, after Undo and Redo, and kept and opened again.
// Usage: node docs/research/flat-maps/landscape-quality/kit/tour13.mjs <out folder> [I500,L500,L40,L4,city]
import { open, wait } from './lib.mjs';
const MAPS = { L4: ['Landscape', 4, 3], L40: ['Landscape', 40, 30], L500: ['Landscape', 500, 350], I500: ['Island', 500, 350], city: [null, 0, 0] };
const which = (process.argv[3] ?? 'I500,L4').split(',');
let port = 4640;
for (const k of which) for (const mode of ['before', 'now']) {
  const [start, w0, h0] = MAPS[k];
  const T = await open(port++, `lq13-${k}-${mode}`, process.argv[2], start, null, k === 'city' ? null : [w0, h0], k === 'city' ? 'city' : 'region');
  const { page } = T;
  const view = async (id) => { await page.evaluate((v) => window.__mapmaker.store.chooseView(v), id); await wait(page, 400); };
  const hash = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, hs = m.bench.flat.heightsOf(s.world, s.spaceId, null); let a = 0, b = 0, n = 0; for (let i = 0; i < hs.h.length; i++) a = (a * 31 + Math.round(hs.h[i] * 1000)) | 0; for (const [, d] of [...(hs.fine?.tiles ?? [])].sort((x, y) => (x[0] < y[0] ? -1 : 1))) { n++; for (let i = 0; i < d.length; i++) b = (b * 31 + Math.round(d[i] * 1000)) | 0; } return `${a}/${b}/${n}`; });
  try {
    const f = await page.evaluate(([recipe, city]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, f = F.flatOf(s.world.get('map_space', s.spaceId)); s.execute((w) => F.applyRecipe(w, s.spaceId, recipe, 7, city ? 40 : s.flatTool.ground.relief)); const hs = F.heightsOf(s.world, s.spaceId); return { w: f.width, h: f.height, cell: hs.cell }; }, [start === 'Island' ? 'island' : k === 'city' ? 'hills' : 'mountains', k === 'city']);
    await wait(page, 1500);
    const c = f.cell, km = c / 1000, P = [(f.w * 0.1) / 1000, (f.h * 0.06) / 1000], key = `${Math.round(f.w)}x${Math.round(f.h)}`;
    // Three strokes, sized by the map's cells: a ring, a zigzag cut, a short row of hills.
    const ring = []; for (let q = 0; q <= 24; q++) ring.push([P[0] - 6 * km + 3.2 * km * Math.cos((q * Math.PI) / 12), P[1] + 3.2 * km * Math.sin((q * Math.PI) / 12)]);
    const strokes = [
      { brush: 'raise', radius: 0.8 * c, strength: 0.25 * c, pts: ring },
      { brush: 'lower', radius: 0.5 * c, strength: 0.3 * c, pts: [[4, 4], [6, 2], [8, 3.2], [10, 1], [12, 2]].map(([x, y]) => [P[0] + x * km, P[1] + y * km]) },
      { brush: 'hills', radius: 1.8 * c, strength: 0.3 * c, pts: [[-2, -6], [4, -7], [10, -5]].map(([x, y]) => [P[0] + x * km, P[1] + y * km]) },
    ];
    await T.zoom(P[0], P[1], 8); await wait(page, 1000);
    if (mode === 'before') {
      await page.evaluate((ss) => { const m = window.__mapmaker, s = m.store; for (const o of ss) s.execute((w) => m.bench.flat.sculptGround(w, s.spaceId, { brush: o.brush, radius: o.radius, strength: o.strength, seed: 7, points: o.pts.map(([x, y]) => [x * 1000, y * 1000]) })); }, strokes);
      await T.off(); await T.map(`${k}-before-n8`);
      continue;
    }
    await T.step('ground'); await page.getByTestId('ground-mode-brush').click();
    const times = [];
    for (const o of strokes) {
      await T.tool({ ground: { brush: o.brush, radius: o.radius, strength: o.strength, seed: 7, sizedFor: key } });
      const ps = []; for (const [x, y] of o.pts) ps.push(await T.at(x * 1000, y * 1000));
      await page.mouse.move(ps[0][0], ps[0][1]); await page.mouse.down(); for (const p of ps.slice(1)) await page.mouse.move(p[0], p[1], { steps: 4 });
      const t = Date.now(); await page.mouse.up(); times.push(Date.now() - t); await wait(page, 500);
    }
    console.log(k, 'cell', c, 'let go (ms)', times.join(', '));
    await T.off(); await T.map(`${k}-now-n8`);
    const kept = await hash();
    for (let q = 0; q < 3; q++) await page.keyboard.press('Control+z');
    await T.off(); await T.map(`${k}-undone-n8`);
    for (let q = 0; q < 3; q++) await page.keyboard.press('Control+Shift+z');
    await wait(page, 800);
    console.log(k, 'after Undo and Redo the same:', (await hash()) === kept);
    await view('light'); await T.off(); await T.map(`${k}-now-n8-light`); await view('terrain');
    await T.zoom(P[0], P[1], -4); await T.off(); await T.map(`${k}-now-n4`);
    await T.zoom(P[0], P[1], -4); await T.off(); await T.map(`${k}-now-n0`);
    await page.reload(); await page.waitForFunction(() => !!window.__mapmaker); await wait(page, 800);
    const t0 = Date.now(); await page.keyboard.press('Enter'); await page.getByTestId('map-canvas').waitFor({ timeout: 60000 });
    await page.waitForFunction(() => !!window.__mapmaker.store.world && !!window.__mapmaker.store.spaceId); const ms = Date.now() - t0; await wait(page, 2500);
    console.log(k, 'kept and opened again the same:', (await hash()) === kept, 'opened in (ms)', ms);
    await T.zoom(P[0], P[1], 8); await T.off(); await T.map(`${k}-opened-n8`);
  } finally { await T.close().catch(() => {}); }
}
