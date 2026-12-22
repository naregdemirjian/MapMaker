// The brush as paint (D8013): on an Empty region a single pass, and beside it a place circled three times in one
// stroke; photographed while the button is still held, then after; one Undo takes the whole stroke back. Timed.
// node .../tour9.mjs <out>
import { open, wait } from './lib.mjs';
const T = await open(4581, 'lq9', process.argv[2], 'Empty');
const { page } = T;
const info = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, hs = m.bench.flat.heightsOf(s.world, s.spaceId); return { max: Math.round(hs.max), live: !!hs.live }; });
try {
  await T.step('ground');
  await page.getByTestId('ground-mode-brush').click();
  await T.tool({ ground: { brush: 'raise' } });
  // A single pass.
  await T.stroke([[-200, 60], [-60, 60]]);
  console.log('single pass', JSON.stringify(await info()));
  // A place circled three times, in one stroke, slowly counted.
  const ring = []; for (let k = 0; k <= 3 * 24; k++) { const a = (k / 24) * Math.PI * 2; ring.push([100 + 35 * Math.cos(a), 40 + 35 * Math.sin(a)]); }
  const ps = []; for (const [x, y] of ring) ps.push(await T.at(x * 1000, y * 1000));
  await page.mouse.move(ps[0][0], ps[0][1]); await page.mouse.down();
  const t0 = Date.now(); let moves = 0;
  for (const p of ps.slice(1)) { await page.mouse.move(p[0], p[1], { steps: 4 }); moves += 4; if (moves === 96) { await wait(page, 300); await page.getByTestId('map-canvas').screenshot({ path: `${process.argv[2]}/p1-held-after-one-round.png` }); } }
  const ms = Date.now() - t0 - 300;
  const frame = await page.evaluate(() => new Promise((ok) => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => ok(Math.round(performance.now() - t)))); }));
  await wait(page, 300); await page.getByTestId('map-canvas').screenshot({ path: `${process.argv[2]}/p2-held-after-three.png` });
  console.log('held', JSON.stringify(await info()), 'moves', moves, 'ms', ms, 'two frames ms', frame);
  await page.mouse.up(); await wait(page, 900);
  console.log('let go', JSON.stringify(await info()));
  await T.off(); await T.map('p3-kept');
  await page.keyboard.press('Control+z'); await wait(page, 900);
  console.log('one undo', JSON.stringify(await info()));
  // A fast hand over the same single pass: the same land?
  await page.keyboard.press('Control+z'); await wait(page, 900);
  const a = await T.at(-200000, 60000), b = await T.at(-60000, 60000);
  await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 3 }); await page.mouse.up(); await wait(page, 900);
  console.log('fast single pass', JSON.stringify(await info()));
} finally { await T.close(); }
