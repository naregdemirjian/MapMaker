import { createRequire } from 'module';
const require = createRequire('/home/user/MapMaker/package.json');
const { chromium } = require('playwright');
import fs from 'fs';
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const outDir = process.argv[3] ?? 'out';
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto('file://' + process.cwd() + '/index.html');
await page.waitForFunction(() => window.ready);
for (const j of jobs) {
  const t0 = Date.now();
  const r = await page.evaluate((o) => window.run(o), j);
  if (r.png) { fs.writeFileSync(`${outDir}/${j.name}.png`, Buffer.from(r.png, 'base64')); delete r.png; }
  console.log(j.name, JSON.stringify(r), 'wall', Date.now() - t0, 'ms');
}
await browser.close();
