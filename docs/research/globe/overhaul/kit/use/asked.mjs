// (Step 10) Who has the globe drawn again: the Windows check's way out (e2e/globe-outward-card.ts: the real Earth in a system of one's own, the sky of its place, the star map, the galaxy, home),
// here in the test browser in two minutes, each drawing kept in <out>/drawn.json with what the eye does and who asked for it; its end says who asked how often while nothing moved.
//   node --disable-warning=ExperimentalWarning asked.mjs <root of a built copy> <out> <port>
import { join, resolve } from 'node:path'; import { mkdirSync, writeFileSync } from 'node:fs';
const [ROOT, OUT, PORT] = process.argv.slice(2), root = resolve(ROOT); mkdirSync(OUT, { recursive: true });
const { startServer, launch, newPage, newProjectWithMap, wait } = await import(join(root, 'scripts/ui-shots/lib.mjs'));
const { outwardOnCard } = await import(join(root, 'e2e/globe-outward-card.ts'));
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s]`, ...a);
const srv = await startServer(Number(PORT), `asked-${PORT}`), browser = await launch(), page = await newPage(browser);
await page.setViewportSize({ width: 1024, height: 768 });
page.on('pageerror', (e) => log('PAGE ERROR', String(e).slice(0, 300)));
await newProjectWithMap(page, srv.base, 'Out', 'earth'); await wait(page, 1500);
await page.evaluate(() => {
  const W = window; W.__drawn = [];
  setInterval(() => {
    const v = W.__globe; if (!v || v.__heard) return; v.__heard = true;
    const by = new Map(), was = v.invalidate.bind(v), R = v.renderer, draw = R.render;
    v.invalidate = () => { const who = (new Error().stack ?? '').split('\n').slice(2, 7).map((x) => /at (?:async )?(?:_?GlobeView2?\.)?([^\s(]+)/.exec(x)?.[1]?.replace(/^http.*\/(\w+\.js:\d+).*/, '$1') ?? '?').join(' < '); by.set(who, (by.get(who) ?? 0) + 1); return was(); };
    R.render = (...a) => { const o = draw.apply(R, a), e = v.eye; W.__drawn.push({ t: Math.round(performance.now()), was: v.kind, stops: +e.stops.toFixed(3), target: +e.target.toFixed(3), sky: R.sky ? +R.sky.share.toFixed(2) : null, by: R.drawnBy, flies: !!v.flying, asked: [...by].map(([k, n]) => `${n} × ${k}`) }); by.clear(); return o; };
  }, 50);
});
await outwardOnCard(page, OUT, log, (why) => log('FAIL', why)).catch((e) => log('ENDED', String(e).slice(0, 300)));
const drawn = await page.evaluate(() => window.__drawn), many = new Map(); writeFileSync(join(OUT, 'drawn.json'), JSON.stringify(drawn));
for (const d of drawn) if (!d.flies) for (const a of d.asked) { const [n, who] = a.split(' × '); many.set(who, (many.get(who) ?? 0) + Number(n)); }
log(drawn.length, 'drawings; asked for while no flight was under way:'); for (const [who, n] of [...many].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`   ${n} × ${who}`);
await browser.close(); await new Promise((r) => setTimeout(r, 1500)); try { srv.stop?.(); } catch { /* (the server was still writing a copy) */ } process.exit(0);
