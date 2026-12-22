// Checks of the sketchbook's try-out page by using it. From a scratch folder that holds try-it.html (pictures are written there):
//   NODE_PATH=<the project>/node_modules node <this file>
// The last details: Tab in words, arrow keys turn pages, Delete takes a held loop, a letter typed before the pointer has moved.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1916, height: 1118 } })).newPage(); let errors = 0, bad = 0;
  p.on('pageerror', (e) => { errors++; console.log('ERROR', e.message); });
  const ok = (n, v) => { if (!v) bad++; console.log(v ? 'c ok   ' : 'c NOT  ', n); }, S = (f, a) => p.evaluate(f, a), wait = (ms) => p.waitForTimeout(ms);
  const pg = () => S(() => { const q = SKETCH.page(); return { n: SKETCH.S.cur, words: q.words.map((w) => w.t), lines: q.lines.length }; });
  await p.goto('file://' + process.cwd() + '/try-it.html'); await wait(600);
  await p.keyboard.press('j'); await wait(400); await p.keyboard.type('ash'); await p.keyboard.press('Tab'); await p.keyboard.type('thorn'); await wait(100);
  let g = await pg(); ok('Tab makes a gap inside the words', g.words.some((t) => /^ash\s{2,}thorn$/.test(t.replace(/\u00a0/g, ' '))));
  const at = g.n; await p.mouse.move(1300, 500); await p.mouse.down(); await p.mouse.move(1500, 560, { steps: 8 }); await p.mouse.up(); await wait(100);
  await p.keyboard.press('ArrowLeft'); await wait(300); const left = (await pg()).n; await p.keyboard.press('ArrowRight'); await wait(300); ok('the arrow keys turn the pages', left === at - 1 && (await pg()).n === at);
  g = await pg(); await p.keyboard.down('Shift'); await p.mouse.move(1200, 420); await p.mouse.down(); for (const [x, y] of [[1620, 420], [1620, 640], [1200, 640], [1200, 424]]) await p.mouse.move(x, y, { steps: 8 }); await p.mouse.up(); await p.keyboard.up('Shift'); await wait(200);
  await p.keyboard.press('Delete'); await wait(200); const h = await pg(); ok('Delete takes what a loop holds', g.lines > 0 && h.lines === 0 && h.words.length === g.words.length);
  await p.keyboard.press('Control+z'); await wait(200); ok('and undo brings it back', (await pg()).lines === g.lines);
  console.log('c', bad, 'not as promised; errors:', errors); await b.close();
})();
