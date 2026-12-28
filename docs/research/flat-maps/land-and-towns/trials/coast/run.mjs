// node run.mjs <A|B> <out> <versions: before,today03,today10,nat03,nat07,nat10>
import { open, wait } from '/home/user/MapMaker/docs/research/flat-maps/landscape-quality/kit/lib.mjs';
import { writeFileSync, readFileSync } from 'node:fs';
import { scene } from './scenes.mjs';
const [k, out, list, dp = '0'] = process.argv.slice(2), S = scene(k), W = S.size[0], views = {}, log = {};
const src = readFileSync(new URL('./natural.mjs', import.meta.url), 'utf8').replace('export function', 'function');
const T = await open(S.port + Number(dp), `coast-${k}${dp}`, out, 'Empty', 7, S.size), { page } = T;
const mid = (p) => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
const place = async () => { const b = await page.getByTestId('map-canvas').boundingBox(), o = {}; for (const [n, e] of Object.entries(S.edits)) { o[n] = []; for (const p of e.pts) { const q = await T.at(p[0] * 1000, p[1] * 1000); o[n].push([q[0] - b.x, q[1] - b.y]); } } const a = await T.at(0, 0), c = await T.at(W * 100, 0), l = await T.at(-W * 500, S.size[1] * 500), r = await T.at(W * 500, -S.size[1] * 500); return { px: o, perKm: (c[0] - a[0]) / (W * 0.1), map: [l[0] - b.x, l[1] - b.y, r[0] - b.x, r[1] - b.y], R: Object.fromEntries(Object.entries(S.edits).map(([n, e]) => [n, e.R / 1000])) }; };
const home = async () => { await page.locator('button[title="Whole map"]').click(); await wait(page, 900); };
try {
  await page.evaluate((s) => { window.__natural = new Function(`${s}; return makeNatural;`)()(window.__mapmaker.bench.flat); }, src);
  // Heights put in exactly: heightsFromPicture smooths over 3 by 3 of the PICTURE's points, so the picture is made
  // three times finer, each height a block of 3 by 3: the smoothing then stays inside a block.
  await page.evaluate(() => { window.__put = (h) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId), { cols, rows } = hs;
    let lo = Infinity, hi = -Infinity; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const w = 3 * (cols - 1) + 1, ht = 3 * (rows - 1) + 1, g = new Float32Array(w * ht);
    for (let y = 0; y < ht; y++) { const r = Math.round(y / 3); for (let x = 0; x < w; x++) g[y * w + x] = (h[r * cols + Math.round(x / 3)] - lo) / (hi - lo); }
    s.execute((wd) => F.heightsFromPicture(wd, s.spaceId, g, w, ht, lo, hi));
    const b = F.heightsOf(s.world, s.spaceId).h; let e = 0, flips = 0; for (let i = 0; i < h.length; i++) { e = Math.max(e, Math.abs(b[i] - h[i])); if ((b[i] >= 0) !== (h[i] >= 0)) flips++; } return { worst: e, flips, lo, hi }; }; });
  await T.step('ground'); await page.getByTestId('ground-mode-brush').click(); if (list.includes('new')) await T.tool({ ground: { mode: 'make' } });
  for (const v of list.split(',')) {
    await page.evaluate(([rel, recipe]) => { const m = window.__mapmaker, s = m.store; s.execute((w) => m.bench.flat.applyRecipe(w, s.spaceId, recipe, 7, rel)); }, [S.relief, S.recipe]);
    await wait(page, 1500);
    if (v.startsWith('today')) {
      for (const e of Object.values(S.edits)) {
        await page.evaluate(({ mode, R, rough, key }) => { const s = window.__mapmaker.store, g = s.flatTool.ground; const st = window.__str ??= (() => { return null; })(); s.set({ flatTool: { ...s.flatTool, ground: { ...g, mode: 'brush', brush: mode, radius: R, strength: key.st, rough, sizedFor: key.k } } }); }, { mode: e.mode, R: e.R, rough: v === 'today10' ? 1 : 0.3, key: { k: `${S.size[0] * 1000}x${S.size[1] * 1000}`, st: k === 'A' ? 200 : 20 } });
        await wait(page, 200); await T.stroke(e.pts);
      }
      log[v] = await page.evaluate(() => { const s = window.__mapmaker.store, g = s.flatTool.ground; return { brush: g.brush, radius: g.radius, strength: g.strength, rough: g.rough, sizedFor: g.sizedFor }; });
    } else if (v.startsWith('new')) {
      log[v] = await page.evaluate(({ edits, rough, relief, more, arms, recipe }) => {
        const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId), sea = F.flatOf(s.world.get('map_space', s.spaceId)).ground.sea; let h = hs.h; const ms = {}, out0 = {};
        for (const [n, e] of Object.entries(edits)) { const was = h, t = performance.now(), p = e.pts.map(([x, y]) => [(x * 1000 - hs.x0) / hs.cell - 0.5, (hs.y0 - y * 1000) / hs.cell - 0.5]); h = window.__natural(h, hs.cols, hs.rows, hs.cell, sea, p, e.R / hs.cell, e.mode, rough, e.seed + more, relief, { mapSeed: 7, recipe, base: 20, arms }); ms[n] = Math.round(performance.now() - t); const C = window.__natural.coverage; let bad = 0, c0 = 0; for (let i = 0; i < h.length; i++) if (C[i] === 0) { c0++; if (h[i] !== was[i]) bad++; } if (bad) throw new Error(`${bad} cells moved outside the brush`); out0[n] = c0; }
        return { ms, unmovedOutside: out0, put: window.__put(h) };
      }, { arms: v.endsWith('a') ? 0.9 : 0.5, recipe: k === 'C' ? 'mountains' : 'coast', edits: v.endsWith('c') ? { coast: S.edits.coast } : S.edits, rough: Number(v.slice(3, 5)) / 10, more: v.endsWith('b') ? 1000 : 0, relief: S.relief });
    }
    await wait(page, 1500);
    const b64 = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, u = new Uint8Array(m.bench.flat.heightsOf(s.world, s.spaceId).h.slice().buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); });
    writeFileSync(`${out}/${k}-${v}.f32`, Buffer.from(b64, 'base64'));
    await T.tool({ ground: { mode: 'make' } }); await home(); await T.off(); await T.map(`${k}-${v}-whole`); views.whole = await place();
    if (v === 'new07' && k !== 'C') { for (const w of ['flat', 'light']) { await page.evaluate((x) => window.__mapmaker.store.chooseView(x), w); await wait(page, 800); await T.off(); await T.map(`${k}-${v}-whole-${w}`); } await page.evaluate(() => window.__mapmaker.store.chooseView('terrain')); await wait(page, 800); }
    for (const [n, c] of S.looks ? Object.entries(S.looks) : Object.entries(S.edits).map(([n, e]) => [n, mid(e.pts)])) { await T.zoom(c[0], c[1], 3); await T.off(); await T.map(`${k}-${v}-${n}`); views[n] = await place(); if (k !== 'C' && (v === 'new07' || v === 'today03')) { await page.evaluate(() => window.__mapmaker.store.chooseView('flat')); await wait(page, 700); await T.map(`${k}-${v}-${n}-flat`); await page.evaluate(() => window.__mapmaker.store.chooseView('terrain')); await wait(page, 500); } await home(); }
    console.log(k, v, JSON.stringify(log[v] ?? ''));
  }
  writeFileSync(`${out}/${k}-views.json`, JSON.stringify(views)); writeFileSync(`${out}/${k}-log-${dp}.json`, JSON.stringify(log));
} finally { await T.close(); }
