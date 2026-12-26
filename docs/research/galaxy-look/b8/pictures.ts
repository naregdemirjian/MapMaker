// (D3030) The finished pictures of some galaxies by the code in this folder's repository, kept as plain numbers in a folder; or two such folders compared.
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b8/pictures.ts take <folder> [names, by commas] [tiny|whole] [1916x1118]
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b8/pictures.ts compare <folder> <folder>
// B8_FINAL=1: by the way of posters and renders, not the map's.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { type AddressInfo } from 'node:net';
import { join } from 'node:path';

/** Nine galaxies in three views each: as it opens (or stands on its start's picture), from the side, close in. */
export const NINE: Record<string, { of: unknown; views: string[] }> = {
  milkyway: { of: null, views: ['50,-60,0', '4,-60,0.3', '50,-60,2.4,14000,9000,0'] },
  m51: { of: { start: 'm51' }, views: ['68,-60,0.18', '4,-60,0.3', '60,-60,2.4,12000,6000,0'] },
  ngc1300: { of: { start: 'ngc1300' }, views: ['-42,-142.8,0.42,0,0,0,-20', '4,-60,0.3', '60,-60,2.2,17000,0,0'] },
  fleecy: { of: { start: 'fleecy' }, views: ['35,-60,0.45,0,0,0,-25', '4,-60,0.3', '50,-60,2.4,9000,5000,0'] },
  sombrero: { of: { start: 'sombrero' }, views: ['6,-60,0.37,0,0,0,-5', '50,-60,0', '12,-60,2.2,16000,0,0'] },
  ragged: { of: { start: 'ragged' }, views: ['50,-60,0.4', '3,-60,0.5', '50,-60,2.2,2000,1000,0'] },
  starburst: { of: { start: 'starburst' }, views: ['10,-60,0.5,0,0,0,25', '60,-60,0.2', '8,-60,2.2,2000,0,0'] },
  ngc891: { of: { start: 'ngc891' }, views: ['0.5,-60,0.36', '50,-60,0', '1,-60,2.4,12000,0,0'] },
  hand: { of: { rings: [{ where: 1 }], strokes: [{ what: 'birth', size: 3000, strength: 0.6, spiral: [14000, 40000, 0.6, 14] }] }, views: ['50,-60,0', '3,-60,0.3', '50,-60,2.4,20000,12000,0'] },
};
const [what, ...args] = process.argv.slice(2);
if (what === 'take') {
  const [into, names = '', size = 'tiny', px = '1916x1118'] = args, [W, H] = px.split('x').map(Number); mkdirSync(into, { recursive: true });
  const code = (await build({ entryPoints: [join(import.meta.dirname, 'pictures-page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' })).outputFiles[0].text;
  const web = createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end('<body>'); }).listen(0, '127.0.0.1'), b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const name of (names || Object.keys(NINE).join()).split(',').filter(Boolean)) {
      const p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log(`${name}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`${name}: ${m.text().slice(0, 300)}`); });
      await p.goto(`http://127.0.0.1:${(web.address() as AddressInfo).port}/`); await p.addScriptTag({ content: code }); const { of, views } = NINE[name];
      const got = await p.evaluate(([of, views, W, H, size, final]) => (window as any).pictures(of, views, W, H, size, final), [of, views, W, H, size === 'whole' ? true : 'tiny', !!process.env.B8_FINAL] as const) as Array<{ rgb: string; ms: number }>;
      got.forEach((g, i) => { const rgb = Buffer.from(g.rgb, 'base64'); writeFileSync(join(into, `${name}-${i + 1}-${W}x${H}.rgb`), rgb); console.log(`${name} ${i + 1}: ${(g.ms / 1000).toFixed(1)} s, ${createHash('sha256').update(rgb).digest('hex').slice(0, 16)}`); }); await p.close();
    }
  } finally { await b.close(); web.close(); }
} else if (what === 'compare') {
  const [a, b] = args; let same = 0, other = 0;
  for (const f of readdirSync(a).filter((x) => x.endsWith('.rgb')).sort()) {
    if (!existsSync(join(b, f))) { console.log(`${f}: only in the first`); continue; }
    const x = readFileSync(join(a, f)), y = readFileSync(join(b, f)); if (x.equals(y)) { same++; continue; }
    other++; const by = new Map<number, number>(); let most = 0; for (let i = 0; i < x.length; i += 3) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); by.set(d, (by.get(d) ?? 0) + 1); most = Math.max(most, d); }
    const n = x.length / 3, all = [...by].sort((p, q) => p[0] - q[0]), at = (s: number): number => { let k = 0; for (const [d, m] of all) if ((k += m) >= s * n) return d; return most; };
    console.log(`${f}: ${(100 * (1 - (by.get(0) ?? 0) / n)).toFixed(3)} % of the points differ, of 255: the middle one by ${at(0.5)}, one in a hundred by ${at(0.99)}, one in a thousand by ${at(0.999)}, at most ${most}`);
  }
  console.log(`${same} the same to the last byte, ${other} not`);
}
