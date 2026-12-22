// By hand, as the user would (D8000): an Empty region; hills and mountains with the brushes, a sea, a lake drawn, a
// lake filled, a river, a wood; whole and near.  node .../tour2.mjs <out>
import { open, wait } from './lib.mjs';
const T = await open(4572, 'lq2', process.argv[2], 'Empty');
const { page } = T;
try {
  await T.shot('a01-empty');
  await T.step('ground');
  await page.getByTestId('ground-mode-brush').click();
  await T.shot('a02-brush-panel');
  console.log('brush defaults', JSON.stringify(await page.evaluate(() => window.__mapmaker.store.flatTool.ground)));
  // The defaults first: what a first stroke does on a region.
  await T.stroke([[-150, 80], [-60, 100], [20, 60]]);
  await T.shot('a03-first-stroke-defaults');
  // A user's sizes: a range of mountains, hills beside, a sea dug in the south-east.
  await T.tool({ ground: { brush: 'raise', radius: 30000, strength: 900 } });
  await T.stroke([[-180, 90], [-120, 110], [-50, 100], [10, 70], [60, 20]]);
  await T.tool({ ground: { brush: 'raise', radius: 18000, strength: 500 } });
  await T.stroke([[-140, 60], [-80, 80], [-20, 60]]);
  await T.stroke([[40, 60], [80, 30]]);
  await T.tool({ ground: { brush: 'raise', radius: 25000, strength: 150 } });
  await T.stroke([[-200, -40], [-120, -20], [-60, -60], [-100, -120]]);
  await T.shot('a04-mountains');
  await T.tool({ ground: { brush: 'lower', radius: 45000, strength: 120 } });
  await T.stroke([[240, -160], [160, -150], [120, -90], [180, -30], [240, 30]]);
  await T.stroke([[240, -100], [200, -120]]);
  await T.shot('a05-sea');
  await T.tool({ ground: { brush: 'lower', radius: 12000, strength: 40 } });
  await T.stroke([[-40, -10], [-20, -20]]);
  await T.step('water');
  await page.getByTestId('water-lake').click();
  await T.clicks([[-30, -15]], false);
  await T.shot('a06-lake-filled');
  await page.getByTestId('water-draw-lake').click();
  await T.clicks([[40, -60], [60, -50], [75, -62], [70, -80], [52, -88], [38, -76]]);
  await T.shot('a07-lake-drawn');
  await page.getByTestId('water-river').click();
  await T.clicks([[-50, 95]], false);
  await T.shot('a08-river-downhill');
  await T.tool({ water: { follow: 'line' } });
  await T.clicks([[20, 60], [40, 20], [30, -20], [55, -52]]);
  await T.clicks([[66, -84], [90, -110], [130, -120]]);
  await T.step('land');
  await T.clicks([[-180, 0], [-150, 20], [-110, 10], [-100, -15], [-140, -30], [-175, -20]]);
  await T.step('ground'); await T.off();
  await T.shot('a09-whole');
  await T.map('a09-whole-map');
  await T.zoom(55, -65, 5); await T.off();
  await T.map('a10-near-lake');
  await T.zoom(55, -65, 4); await T.off();
  await T.map('a11-nearer-lake');
  await T.zoom(55, -65, -9);
  await T.zoom(150, -110, 5); await T.off();
  await T.map('a12-near-coast');
  await T.zoom(150, -110, -5);
  await T.zoom(-60, 95, 5); await T.off();
  await T.map('a13-near-mountains');
  await T.zoom(-60, 95, -5);
  await page.getByTestId('view-button').click(); await wait(page, 400);
  await T.shot('a14-view-menu');
  await page.keyboard.press('Escape');
} finally { await T.close(); }
