// Screenshot an HTML file: node shot.mjs page.html out.png W H [scale]
import { createRequire } from 'module';
const require = createRequire('/home/user/MapMaker/package.json');
const { chromium } = require('playwright');
const [page, out, W, H, scale] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: +(scale ?? 1) });
await p.goto('file://' + page);
await p.waitForTimeout(400);
await p.screenshot({ path: out, fullPage: false });
await b.close();
