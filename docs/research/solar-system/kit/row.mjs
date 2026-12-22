// The solar system side by side, in a test browser (D5000). Copy it to e2e/_row.mjs, build, then
//   node e2e/_row.mjs <out folder> docs/research/solar-system/kit/states.mjs [port] [w x h] [scale]
// ROW_SEED=1: the same random numbers each time; ROW_DIST: another build's `dist`, to hold beside; ROW_SIZES (states.mjs): poster,true,styled,equal,compressed.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(process.argv[2]), SCEN = resolve(process.argv[3]), PORT = Number(process.argv[4] ?? 5560);
const [VW, VH] = (process.argv[5] ?? '1916x1118').split('x').map(Number), DPR = Number(process.argv[6] ?? 1);
const DIST = process.env.ROW_DIST ? resolve(process.env.ROW_DIST) : join(ROOT, 'dist');
mkdirSync(OUT, { recursive: true });
const projects = join(ROOT, '.tmp', `row-projects-${PORT}`);
rmSync(projects, { recursive: true, force: true });
mkdirSync(projects, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(DIST, 'server.mjs'), '--port', String(PORT), '--projects', projects, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((res, rej) => {
  let out = '';
  const t = setTimeout(() => rej(new Error(`server did not start: ${out}`)), 60000);
  server.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) { clearTimeout(t); res(m[1]); } });
  server.stderr.on('data', (d) => { out += d; });
  server.on('exit', () => rej(new Error(out)));
});
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR });
if (process.env.ROW_SEED) await context.addInitScript(() => { let a = 12345; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
const wait = (ms) => page.waitForTimeout(ms);
const hook = (name, ...args) => page.evaluate(([n, a]) => window.__mapmaker[n](...a), [name, args]);
const NAMES = { 0: 'Sun', 1: 'Mercury', 2: 'Venus', 3: 'Earth', 4: 'Mars', 5: 'Jupiter', 6: 'Saturn', 7: 'Uranus', 8: 'Neptune', 9: 'Pluto', 101: 'Ceres', 102: 'Eris', 31: 'Moon', 41: 'Phobos', 42: 'Deimos', 51: 'Io', 52: 'Europa', 53: 'Ganymede', 54: 'Callisto', 61: 'Titan', 62: 'Enceladus', 63: 'Rhea', 71: 'Titania', 72: 'Oberon', 81: 'Triton', 91: 'Charon' };
/** What stands on what: each pair of bodies whose discs, as drawn (Saturn with its rings), overlap. ROW_PHOTO: how much larger a photographed one is drawn (1.25 before D5000). */
const overlaps = async (room = 0) => {
  const ids = Object.keys(NAMES).map(Number);
  const got = await page.evaluate(({ ids }) => {
    const m = window.__mapmaker, s = m.store, look = s.seenSpace(s.world.get('map_space', s.spaceId))?.look ?? {};
    return { photo: !!look.photo, turn: ((s.camera.rotation ?? 0) * Math.PI) / 180, at: ids.map((id) => ({ id, p: m.starToPage(id), r: m.starRadius(id) })).filter((x) => x.p) };
  }, { ids });
  const PHOTO = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 31]);
  const discs = got.at.map((x) => ({ ...x, R: x.r * (got.photo && PHOTO.has(x.id) ? Number(process.env.ROW_PHOTO ?? 1) : 1), ring: x.id === 6 && got.photo ? 2.3 : 1 }));
  const out = [];
  for (let i = 0; i < discs.length; i++) for (let j = i + 1; j < discs.length; j++) {
    const a = discs[i], b = discs[j], d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), over = a.R + b.R + room - d;
    // (Saturn's rings: an ellipse 2.3 by 0.74 of its radius.)
    const c = Math.cos(got.turn), n = Math.sin(got.turn);
    const ring = (s, o) => { if (s.ring <= 1) return false; const x = o.p[0] - s.p[0], y = o.p[1] - s.p[1], p = x * c + y * n, q = y * c - x * n, A = s.R * s.ring, B = A * 0.32; for (let i = 0; i < 180; i++) { const t = (i * Math.PI) / 90; if (Math.hypot(A * Math.cos(t) - p, B * Math.sin(t) - q) < o.R + room) return true; } return (p * p) / (A * A) + (q * q) / (B * B) < 1; };
    if (over > 0) out.push(`${NAMES[a.id]}/${NAMES[b.id]} ${over.toFixed(1)}px`);
    else if (ring(a, b) || ring(b, a)) out.push(`${NAMES[a.id]}/${NAMES[b.id]} rings`);
  }
  return out;
};
const list = async () => (await page.evaluate((ids) => { const m = window.__mapmaker; return ids.map((id) => { const p = m.starToPage(id), r = m.starRadius(id); return p ? [id, Math.round(p[0]), Math.round(p[1]), Math.round(r * 10) / 10] : null; }).filter(Boolean); }, Object.keys(NAMES).map(Number))).map(([id, x, y, r]) => `${NAMES[id]} ${x},${y} r${r}`).join(' | ');
let n = 0;
const shot = async (name, clip) => { await wait(120); await page.screenshot({ path: join(OUT, `${String(++n).padStart(2, '0')}-${name}.png`), ...(clip ? { clip } : {}) }); };
const canvasBox = () => page.getByTestId('map-canvas').first().boundingBox();
const row = (patch) => page.evaluate((patch) => { const m = window.__mapmaker, s = m.store, sp = s.world.get('map_space', s.spaceId), st = JSON.parse(sp.settings), now = st.space.row ?? {}; const next = { ...st, space: { ...st.space, row: { ...now, ...patch } } }; s.execute((w) => m.rowCommand ? m.rowCommand(w, sp.id, next.space.row) : { label: 'x', diffs: [], result: null }); }, patch);
/** A map of our solar system, seen side by side, in Map Studio. */
const makeSolar = async () => {
  await page.goto(base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await wait(1200);
};
const T = { page, base, wait, hook, overlaps, list, shot, canvasBox, row, NAMES, errors, OUT, VW, VH, DPR, makeSolar };
const t0 = Date.now();
try { await (await import(SCEN)).default(T); } catch (e) { console.log('FAILED', e?.stack ?? e); await page.screenshot({ path: join(OUT, 'FAILED.png') }).catch(() => undefined); process.exitCode = 1; }
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`, errors.length ? `Browser errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
server.kill('SIGTERM');
