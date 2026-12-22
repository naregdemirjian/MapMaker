// The pictures of the plan (D662), from the page to try: NODE_PATH=../../../../node_modules node shots.cjs <try-it.html> <out folder>
const { chromium } = require('playwright'), path = require('node:path');
(async () => {
  const [, , page, out] = process.argv, b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto('file://' + path.resolve(page)); await p.waitForFunction(() => window.__plan, null, { timeout: 30000 });
  const M = p.mouse, wait = (t) => p.waitForTimeout(t), shot = (n) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86, caret: 'initial' }), drag = async (pts, up = true) => { await M.move(...pts[0]); await M.down(); for (const q of pts.slice(1)) await M.move(q[0], q[1], { steps: 8 }); if (up) await M.up(); await wait(80); };
  await wait(300); await shot('third-1-work'); await p.keyboard.press('\\'); await p.locator('.note').nth(1).locator('textarea').click(); await M.move(1700, 900); await wait(200); await shot('third-2-plan');
  await p.locator('.note').nth(2).locator('textarea').click(); await p.keyboard.type('Batu never turns back in 1242. '); await drag([[700, 235], [712, 270], [706, 330], [722, 372]]); await wait(150); await p.keyboard.type('Batu'); await shot('third-3-border'); await p.keyboard.press('Enter'); await wait(80);
  await drag([[500, 330], [340, 330], [165, 370]]); await p.keyboard.type('The horde winters on the Danube.'); await M.click(120, 440); await p.keyboard.type('Pest burns, nobody rebuilds it'); await p.keyboard.press('Enter'); await wait(60);
  await M.click(590, 16); await M.click(804, 962); await p.keyboard.type('Batu stays in Hungary'); await p.keyboard.press('Enter'); await drag([[838, 982], [940, 982]]); await p.keyboard.type('Vienna pays tribute'); await p.keyboard.press('Enter'); await p.locator('.note').nth(1).locator('textarea').click(); await M.click(748, 942); await p.keyboard.type('Khwarazm in two'); await p.keyboard.press('Enter'); await p.locator('.note').nth(2).locator('textarea').click(); await M.move(1040, 1010); await wait(100); await shot('third-4-timeline'); console.log(await p.evaluate(() => JSON.stringify([__plan.map().cuts.length, __plan.map().ways.length, __plan.cur.ev])));
  await b.close();
})();
