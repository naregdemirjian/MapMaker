// The new tools (D8005 to D8008), by hand on an Empty region: a range and hills built along lines, a sea painted,
// a lake, a wood and a river dragged free hand. Then the three views.
// node .../tour7.mjs <out>
import { open, wait } from './lib.mjs';
const T = await open(4577, 'lq7', process.argv[2], 'Empty');
const { page } = T;
const view = async (id) => { await page.evaluate((v) => window.__mapmaker.store.chooseView(v), id); await wait(page, 500); };
const K = '500000x350000';
try {
  await T.step('ground');
  await page.getByTestId('ground-mode-brush').click();
  console.log('brush now', JSON.stringify(await page.evaluate(() => { const s = window.__mapmaker.store; return s.flatTool.ground; })));
  await T.shot('m0-brush-panel');
  await T.tool({ ground: { brush: 'ridge' } });
  let t0 = Date.now(); await T.stroke([[-190, 60], [-120, 110], [-40, 100], [30, 50], [70, -10]]); console.log('default ridge ms', Date.now() - t0);
  await T.off(); await T.map('m1-ridge-default');
  await page.keyboard.press('Control+z'); await wait(page, 800);
  await T.tool({ ground: { brush: 'ridge', radius: 45000, strength: 1900, sizedFor: K } });
  await T.stroke([[-190, 60], [-120, 110], [-40, 100], [30, 50], [70, -10]]);
  await T.tool({ ground: { brush: 'hills', radius: 40000, strength: 450, sizedFor: K } });
  await T.stroke([[-200, -60], [-120, -50], [-80, -110]]);
  await T.tool({ ground: { brush: 'sea', radius: 70000, strength: 300, sizedFor: K } });
  await T.stroke([[230, -20], [200, -90], [150, -160]]);
  await T.tool({ ground: { brush: 'land', radius: 12000, strength: 120, sizedFor: K } });
  await T.stroke([[215, -95], [200, -100]]);
  await T.off(); await T.map('m2-ground');
  await T.shot('m2-ground-screen');
  await T.step('water');
  await page.getByTestId('water-draw-lake').click();
  await T.stroke([[40, -60], [60, -50], [75, -62], [70, -80], [52, -88], [38, -76], [40, -62]]);
  await page.getByTestId('water-river').click();
  await page.getByTestId('water-follow').selectOption('line');
  await T.stroke([[-20, 80], [0, 40], [-10, 0], [30, -30], [50, -55]]);
  await T.stroke([[62, -86], [90, -110], [140, -120], [200, -130]]);
  await T.step('land');
  await T.stroke([[-170, 20], [-120, 30], [-100, -10], [-130, -30], [-175, -15], [-172, 15]]);
  await T.step('ground');
  for (const v of ['terrain', 'light', 'flat']) { await view(v); await T.off(); await T.map(`m3-all-${v}`); }
  await view('terrain');
  await T.zoom(25, 5, 5); await T.off(); await T.map('m4-near-terrain');
} finally { await T.close(); }
