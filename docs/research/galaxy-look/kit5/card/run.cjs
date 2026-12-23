const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const dir = __dirname, srv = http.createServer((q, r) => { const f = path.join(dir, q.url === '/' ? 'page.html' : q.url.slice(1)); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200); fs.createReadStream(f).pipe(r); }).listen(0);
  const port = srv.address().port, b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('console', (m) => console.log('page:', m.text())); await p.goto(`http://127.0.0.1:${port}/`);
  for (const half of process.argv[2] === 'both' ? [false, true] : [process.argv[2] === 'half']) {
    const r = await p.evaluate((h) => go({ half: h }), half); console.log(JSON.stringify(r));
    const chunks = [], n = r.parcels / 4; for (let i = 0; i < n; i += 1 << 20) chunks.push(Buffer.from(await p.evaluate(([a, e]) => { const u = new Uint8Array(window.result.buffer, a * 4, (e - a) * 4); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); }, [i, Math.min(n, i + (1 << 20))]), 'base64'));
    fs.writeFileSync(path.join(dir, half ? 'card-half.bin' : 'card.bin'), Buffer.concat(chunks)); if (process.argv[2] === 'both') await p.reload();
  }
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
