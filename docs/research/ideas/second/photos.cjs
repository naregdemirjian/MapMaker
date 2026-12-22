// The plan's pictures (D661), taken by using the try-out page as a person would.
//   node photos.cjs <page built with --sharp> <out folder> <part>
const { chromium } = require('playwright'), { readFileSync } = require('node:fs'), { dirname, join, resolve } = require('node:path');
(async () => {
  const [, , file, out, part] = process.argv, b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: 2 })).newPage();
  p.on('pageerror', (e) => console.log(part, 'ERROR', e.message)); await p.goto('file://' + resolve(file)); await p.waitForTimeout(700);
  const S = (f, a) => p.evaluate(f, a), wait = (ms) => p.waitForTimeout(ms), pen = (i) => p.click(`#pens button:nth-child(${i + 1})`), key = (k) => p.keyboard.press(k), type = (t) => p.keyboard.type(t);
  const shot = (n, clip) => p.screenshot({ path: join(out, n + '.png'), ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } } : {}) });
  const go = async (n) => { await key('j'); await wait(300); for (let i = 5; i > n; i--) await p.click('#prev'); await p.mouse.move(700, 1050); await wait(1700); };
  const quiet = () => S(() => { document.querySelector('#say').style.display = 'none'; document.querySelector('#tray').classList.remove('low'); });
  const drag = async (pts, o = {}) => { await p.mouse.move(...pts[0]); await p.mouse.down({ button: o.button ?? 'left' }); for (let i = 1; i < pts.length; i++) await p.mouse.move(...pts[i], { steps: o.steps ?? 6 }); if (!o.keep) await p.mouse.up({ button: o.button ?? 'left' }); };
  const xy = (lon, lat) => S(([lon, lat]) => { const m = SKETCH.page().maps[0], [x, y] = SKETCH.place(m)([lon, lat]); return SKETCH.at(m.x + x * m.s, m.y + y * m.s); }, [lon, lat]);
  const border = (A, B) => S(([A, B]) => { const ids = [A, B].map((n) => DATA.lands.findIndex((l) => l[0] === n)); const a = DATA.border.filter((q) => ids.includes(q[0]) && ids.includes(q[1])).sort((u, v) => v.length - u.length)[0]; let x = 0, y = 0; const o = []; for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x / 100, y / 100]); } return o; }, [A, B]);
  if (part === 'page') { await S(() => { document.querySelector('#try').classList.add('off'); }); await go(2); await quiet(); await shot('page-borders'); }
  if (part === 'words') { await go(1); await quiet(); await shot('page-words'); await key('Escape'); await wait(300); await S(() => night()); await key('j'); await wait(1700); await quiet(); await shot('page-words-night'); }
  if (part === 'next') { await go(3); await quiet(); await shot('page-next', [834, 8, 1074, 500]); await p.click('#prev').catch(() => {}); await p.click('#next'); await p.click('#next'); await wait(1700); await quiet(); await shot('page-invented', [834, 8, 1074, 760]); }
  if (part === 'before') { await S(() => document.querySelector('#try').classList.add('off')); await shot('map-real'); await key('Shift+J'); await wait(600); await quiet(); await shot('map-drawn'); }
  if (part === 'steps') {
    await key('Shift+J'); await wait(500); await quiet(); const box = [560, 262, 640, 500]; await p.mouse.move(1500, 300); await wait(60); await shot('step-1', box);
    const q = []; for (const c of (await border('Romania', 'Bulgaria')).filter((_, i, a) => i % 2 === 0 || i === a.length - 1)) q.push(await xy(...c)); if (q[0][0] > q.at(-1)[0]) q.reverse(); await drag(q.slice(0, Math.ceil(q.length * .62)), { button: 'right', keep: true }); await wait(60); await shot('step-2', box); for (const c of q.slice(Math.ceil(q.length * .62))) await p.mouse.move(...c, { steps: 4 }); await p.mouse.up({ button: 'right' }); await wait(60);
    await pen(5); await p.mouse.click(...(await xy(25.1, 44.75))); await type('the Lower Danube'); await wait(150); await quiet(); await shot('step-3', box);
    await pen(1); await drag([await xy(31.6, 41.9), await xy(31.2, 40.6), await xy(30.3, 39.4), await xy(30.5, 38.2), await xy(29.6, 36.0)], { steps: 9 }); await p.mouse.up(); await wait(80); await p.mouse.click(...(await xy(28.6, 39.0))); await type('Ionia'); await wait(200); await quiet(); await shot('step-4', box);
  }
  if (part === 'rooms') {
    const start = 'data:image/png;base64,' + readFileSync(join(dirname(resolve(file)), 'room-start@2.png')).toString('base64');
    await S((s) => { DATA.photo.start = s; ROOMS.start = 'Start'; document.querySelector('#try').classList.add('off'); SKETCH.S.width = 760; SKETCH.S.hints = 9; room = 'start'; rooms(); }, start); await p.mouse.move(600, 500); await wait(300); await shot('room-start');
    await key('j'); await wait(250); await type('a story where the maps are wrong on purpose'); await wait(1700); await quiet(); await shot('room-start-open'); await key('Escape'); await wait(300);
    for (const [id, words] of [['timeline', 'too slow here. cut 2033 to 2035?'], ['present', 'the camera should wait on the river']]) { await S((r) => { room = r; rooms(); SKETCH.S.last = 0; }, id); await key('j'); await wait(250); await type(words); await wait(1700); await quiet(); await shot(`room-${id}-open`); await key('Escape'); await wait(300); }
  }
  if (part === 'use') { // the way back into the project, only when asked
    await go(5); await type('they had no navy'); await wait(100); await p.mouse.move(960, 112); await p.mouse.move(962, 113); await wait(400); const h = await p.locator('#gmove').boundingBox(); await p.mouse.move(h.x + 9, h.y + 9); await p.mouse.down(); await p.mouse.move(560, 640, { steps: 6 }); await p.mouse.move(556, 652, { steps: 2 }); await p.mouse.up(); await wait(200); for (const n of [1, 1, 1]) await p.click('#prev'); await wait(1700); await quiet(); const c = await xy(18.2, 46.9); await p.mouse.click(c[0], c[1] + 40, { button: 'right' }); await wait(150); await shot('use'); }
  if (part === 'corner') { await S(() => document.querySelector('#try').classList.add('off')); await p.mouse.move(600, 400); await wait(200); await shot('corner-1', [1496, 978, 420, 140]); await p.mouse.move(1880, 1098); await wait(350); await shot('corner-2', [1496, 978, 420, 140]); }
  if (part === 'all') { await S(() => { for (let i = 0; i < 1; i++) SKETCH.S.width = 1120; }); await go(5); await p.click('#num'); await wait(700); await shot('all-pages', [796, 8, 1112, 700]); }
  await b.close(); console.log(part, 'done');
})();
