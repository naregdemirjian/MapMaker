// The quality drop (D8000): a made land (the Island start), photographed whole and near; then parts of it changed
// with the brushes as a user would (a mountain raised, a bay dug, a rough place smoothed), and the same views again.
// node .../tour3.mjs <out> [start]
import { open, wait } from './lib.mjs';
const start = process.argv[3] ?? 'Island';
const T = await open(4573, 'lq3', process.argv[2], start);
const { page } = T;
const info = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId), g = F.flatOf(s.world.get('map_space', s.spaceId)).ground; return { min: hs.min, max: hs.max, cell: hs.cell, cols: hs.cols, rows: hs.rows, interval: F.contourIntervalOf(g, hs, 1) }; });
const views = async (tag) => {
  await T.off(); await T.map(`${tag}-whole`);
  await T.zoom(-40, 30, 4); await T.off(); await T.map(`${tag}-near`);
  await T.zoom(-40, 30, 4); await T.off(); await T.map(`${tag}-nearer`);
  await T.zoom(-40, 30, -8);
};
try {
  console.log('before', JSON.stringify(await info()));
  await T.shot('b00-first');
  await views('b1-before');
  await T.step('ground');
  await page.getByTestId('ground-mode-brush').click();
  // One change, far from the place looked at: a mountain in the east.
  await T.tool({ ground: { brush: 'raise', radius: 25000, strength: 1500 } });
  await T.stroke([[120, -40], [150, 0], [140, 50]]);
  console.log('after a far mountain', JSON.stringify(await info()));
  await views('b2-far-mountain');
  // Changes at the place itself: a hill raised, a bay dug, a stretch smoothed.
  await T.tool({ ground: { brush: 'raise', radius: 15000, strength: 300 } });
  await T.stroke([[-60, 40], [-30, 45]]);
  await T.tool({ ground: { brush: 'lower', radius: 12000, strength: 250 } });
  await T.stroke([[-45, 5], [-25, 15]]);
  await T.tool({ ground: { brush: 'smooth', radius: 15000, strength: 10 } });
  await T.stroke([[-70, 20], [-50, 25], [-60, 10]]);
  console.log('after changes here', JSON.stringify(await info()));
  await views('b3-changed-here');
  await T.shot('b9-last');
} finally { await T.close(); }
