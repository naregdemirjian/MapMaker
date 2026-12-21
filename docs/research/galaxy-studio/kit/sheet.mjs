// The gap sheet's two pages photographed (D903): node sheet.mjs <out folder of run.py>
// Each page 1,916 px wide (the user's map width) at twice the pixels, as its own height; saved as JPEG.
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../../..');
const { chromium } = createRequire(join(root, 'package.json'))('playwright');
const dir = join(resolve(process.argv[2]), 'sheet');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1916, height: 1000 }, deviceScaleFactor: 2 });
for (const name of ['pictures', 'measures']) {
  await page.goto('file://' + join(dir, `${name}.html`));
  await page.waitForLoadState('load');
  const h = await page.evaluate(() => Math.ceil(document.querySelector('.page').getBoundingClientRect().height));
  await page.setViewportSize({ width: 1916, height: h });
  await page.screenshot({ path: join(dir, `${name}.jpg`), type: 'jpeg', quality: 80, fullPage: false });
  console.log(join(dir, `${name}.jpg`), `1916 × ${h}`);
}
await browser.close();
