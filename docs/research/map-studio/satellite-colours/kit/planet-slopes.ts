// A kept planet's land in detail above its snow line: how rugged it is, to set beside the Earth's thinned heights.
import { readFileSync, readdirSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
const ROOT = new URL('../../../../../src/', import.meta.url).pathname;
const { decodeFoundation, adoptFoundation } = await import(ROOT + 'planet/foundation.ts');
const { Pipeline } = await import(ROOT + 'planet/pipeline/scheduler.ts');
const { LocalExecutor } = await import(ROOT + 'planet/worker/pool.ts');
const { groundSourceOf } = await import(ROOT + 'planet/detail/source.ts');
const { decodeRelief, reliefDetail } = await import(ROOT + 'planet/detail/relief-map.ts');
const { climatePictureOf } = await import(ROOT + 'ui/mapcolour-source.ts');
const [KEEP, OUT, REGION] = process.argv.slice(2);
const inflate = async (b: Uint8Array) => new Uint8Array(inflateSync(b));
const project = join(KEEP, readdirSync(KEEP).find((f) => f.endsWith('.mapmaker'))!);
const copy = join(OUT, 'db'); mkdirSync(copy, { recursive: true });
for (const f of ['project.db', 'project.db-wal']) if (existsSync(join(project, f))) copyFileSync(join(project, f), join(copy, f));
const db = new DatabaseSync(join(copy, 'project.db'));
const find = (v: any): any => { if (!v || typeof v !== 'object') return null; if (v.engine === 2 && v.body && v.life) return v; for (const x of Object.values(v)) { const d = find(x); if (d) return d; } return null; };
const def = db.prepare('select settings from map_space').all().map((r: any) => find(JSON.parse(String(r.settings ?? '{}')))).find(Boolean)!;
db.close();
const file = (dir: string) => new Uint8Array(readFileSync(join(project, dir, readdirSync(join(project, dir)).find((f) => /\.mm[fr]$/.test(f))!)));
const f = await decodeFoundation(file('foundations'), inflate), relief = (await decodeRelief(file('reliefs'), inflate))!;
const params = { level: f.level, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const p = new Pipeline(new LocalExecutor());
adoptFoundation(p, def, params, f);
const src = await groundSourceOf(p, def, params), pic = climatePictureOf(src);
const [west, east, south, north] = JSON.parse(REGION), g = reliefDetail(relief, { west, east, south, north }, 'x'), DEG = Math.PI / 180, R = src.radiusKm * 1000, dy = g.dLat * DEG * R;
const at = (a: Float32Array, lon: number, lat: number) => a[Math.min(pic.height - 1, Math.floor(((90 - lat) / 180) * pic.height)) * pic.width + Math.min(pic.width - 1, Math.floor(((lon + 180) / 360) * pic.width))];
const W = g.width, H = g.height, sl = new Float32Array(W * H), own = new Float32Array(W * H);
for (let y = 1; y < H - 1; y++) { const lat = g.north - (y + 0.5) * g.dLat, dx = g.dLon * DEG * R * Math.cos(lat * DEG); for (let x = 1; x < W - 1; x++) { const i = y * W + x; own[i] = Math.atan(Math.hypot((g.data[i + 1] - g.data[i - 1]) / (2 * dx), (g.data[i - W] - g.data[i + W]) / (2 * dy))) / DEG; sl[i] = at(pic.snow, g.west + (x + 0.5) * g.dLon, lat); } }
const bins = [0, 1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 90], n = new Float64Array(bins.length), no = new Float64Array(bins.length); let all = 0, sumR = 0, sumO = 0;
for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; if (g.data[i] < sl[i]) continue; let r = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) r += own[i + b * W + a] / 25; all++; sumR += r; sumO += own[i]; n[bins.findIndex((v, k) => r >= v && r < bins[k + 1])]++; no[bins.findIndex((v, k) => own[i] >= v && own[i] < bins[k + 1])]++; }
console.log(`cells of ${(dy / 1000).toFixed(2)} km, ${W} x ${H}; above the snow line: ${all} cells, mean slope ${(sumO / all).toFixed(1)} deg, rugged around ${(sumR / all).toFixed(1)}`);
console.log('rugged around, %:', bins.slice(0, -1).map((b, k) => `${b}-${bins[k + 1]}: ${((100 * n[k]) / all).toFixed(0)}`).join('; '));
console.log('own slope, %:', bins.slice(0, -1).map((b, k) => `${b}-${bins[k + 1]}: ${((100 * no[k]) / all).toFixed(0)}`).join('; '));
