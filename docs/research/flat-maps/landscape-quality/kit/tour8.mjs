// Steps 10 to 12 looked at (D8010 to D8012): the starts remade (Landscape, Island) in Terrain; a lake dragged on a
// slope is marked, and Fit the ground settles it.
// node .../tour8.mjs <out>
import { open, wait } from './lib.mjs';
for (const [start, port] of [['Landscape', 4578], ['Island', 4579]]) {
  const T = await open(port, `lq8${start}`, process.argv[2], start);
  const { page } = T;
  try {
    await T.off(); await T.map(`s-${start}-whole`);
    if (start === 'Landscape') {
      await T.zoom(0, 0, 4); await T.off(); await T.map('s-Landscape-near'); await T.zoom(0, 0, -4);
      await T.step('water');
      await page.getByTestId('water-draw-lake').click();
      await T.stroke([[-40, 20], [0, 40], [40, 20], [30, -20], [-20, -30], [-40, 18]]);
      await T.shot('w1-lake-marked');
      console.log('misfit shown', await page.getByTestId('water-misfits').count());
      await page.getByTestId('water-fit').click(); await wait(page, 1200);
      console.log('after fit', await page.getByTestId('water-misfits').count());
      await T.shot('w2-lake-fitted');
    }
  } finally { await T.close(); }
}
