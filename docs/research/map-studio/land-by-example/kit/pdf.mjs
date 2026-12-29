// Makes the plan's PDF from plan.html with the test browser, and (with a third argument) a picture of every page to look over.
//   node kit/pdf.mjs plan.html PLAN.pdf [folder for the pages' pictures]
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [, , src, out, shots] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1123, height: 794 }, deviceScaleFactor: 1.6 });
await page.goto('file://' + resolve(src), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => {
  const foot = p.querySelector('.foot').getBoundingClientRect().top, kids = [...p.children].filter((c) => !c.classList.contains('foot'));
  const low = Math.max(...kids.map((c) => c.getBoundingClientRect().bottom));
  return { page: i + 1, spare: Math.round(foot - low) };
}));
console.log(over.map((o) => `p${o.page}: ${o.spare} px spare`).join('   '));
await page.pdf({ path: resolve(out), format: 'A4', landscape: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
if (shots) { mkdirSync(resolve(shots), { recursive: true }); const pages = await page.$$('.page'); for (let i = 0; i < pages.length; i++) await pages[i].screenshot({ path: resolve(shots, `page-${String(i + 1).padStart(2, '0')}.png`) }); }
await browser.close();
