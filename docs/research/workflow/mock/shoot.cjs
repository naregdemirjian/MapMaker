const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2], names = process.argv.slice(3), scale = Number(process.env.DSF ?? 1);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1916, height: 1118 }, deviceScaleFactor: scale });
  for (const n of names) { await p.goto(`file://${dir}/${n}.html`); await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/${n}.png` }); }
  await b.close();
})();
