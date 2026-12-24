// A kept planet's sea by latitude (Map Studio, D4024): its temperatures, the share of the year it lies frozen, and its frozen sea drawn three ways.
//   node --disable-warning=ExperimentalWarning planet-frozen.ts <kept folder> <out folder>
import { readFileSync, readdirSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
const ROOT = new URL('../../../../../src/', import.meta.url).pathname;
const { decodeFoundation, adoptFoundation } = await import(ROOT + 'planet/foundation.ts');
const { Pipeline } = await import(ROOT + 'planet/pipeline/scheduler.ts');
const { LocalExecutor } = await import(ROOT + 'planet/worker/pool.ts');
const { groundSourceOf } = await import(ROOT + 'planet/detail/source.ts');
const { meshAt } = await import(ROOT + 'planet/mesh/icosphere.ts');
const [KEEP, OUT] = process.argv.slice(2);
const inflate = async (b: Uint8Array) => new Uint8Array(inflateSync(b));
const project = join(KEEP, readdirSync(KEEP).find((f) => f.endsWith('.mapmaker'))!);
const copy = join(OUT, 'db'); mkdirSync(copy, { recursive: true });
for (const f of ['project.db', 'project.db-wal']) if (existsSync(join(project, f))) copyFileSync(join(project, f), join(copy, f));
const db = new DatabaseSync(join(copy, 'project.db'));
const find = (v: any): any => { if (!v || typeof v !== 'object') return null; if (v.engine === 2 && v.body && v.life) return v; for (const x of Object.values(v)) { const d = find(x); if (d) return d; } return null; };
const def = db.prepare('select settings from map_space').all().map((r: any) => find(JSON.parse(String(r.settings ?? '{}')))).find(Boolean)!;
db.close();
const file = (dir: string) => new Uint8Array(readFileSync(join(project, dir, readdirSync(join(project, dir)).find((f) => /\.mm[fr]$/.test(f))!)));
const f = await decodeFoundation(file('foundations'), inflate);
const params = { level: f.level, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const p = new Pipeline(new LocalExecutor());
adoptFoundation(p, def, params, f);
const src = await groundSourceOf(p, def, params), mesh = meshAt(src.meshLevel), n = mesh.n;
console.log('level', src.meshLevel, 'cells', n, 'keys', Object.keys(src).join(' '));
for (let lat = 50; lat <= 85; lat += 2.5) for (const sgn of [1, -1]) {
  let lo = 9, hi = -9, sum = 0, k = 0, tlo = 99, thi = -99, wlo = 99, whi = -99;
  for (let c = 0; c < n; c++) { const la = (mesh.lat[c] * 180) / Math.PI * sgn; if (Math.abs(la - lat) > 1.25 || src.height[c] > 0) continue; const fz = src.frozen[c]; lo = Math.min(lo, fz); hi = Math.max(hi, fz); sum += fz; k++; let t = 0, w = -99, cold = 99; for (let m = 0; m < 12; m++) { const v = src.temp[m * n + c]; t += v / 12; w = Math.max(w, v); cold = Math.min(cold, v); } tlo = Math.min(tlo, t); thi = Math.max(thi, t); wlo = Math.min(wlo, cold); whi = Math.max(whi, cold); }
  if (k) console.log(`${sgn > 0 ? 'N' : 'S'} ${lat}: sea cells ${k}; frozen share ${lo.toFixed(2)} to ${hi.toFixed(2)}, mean ${(sum / k).toFixed(2)}; year's mean ${tlo.toFixed(1)} to ${thi.toFixed(1)} °C; coldest month ${wlo.toFixed(1)} to ${whi.toFixed(1)}`);
}
{
  const { readerOf, readAt, read, WIDE } = await import(ROOT + 'planet/detail/ground.ts');
  const { encodePNG } = await import(ROOT + 'export/png.ts');
  const { writeFileSync } = await import('node:fs');
  const Wd = 920, Hd = 460, reader = readerOf(src.meshLevel, WIDE), pp = [0, 0, 0], ss = (x: number, lo: number, hi: number) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  for (const [name, lo, hi] of [['hard', 0.45, 0.55], ['band', 0.2, 0.62], ['band2', 0.15, 0.7]] as const) {
    const out = new Uint8Array(4 * Wd * Hd);
    for (let j = 0; j < Hd; j++) { const lat = ((90 - ((j + 0.5) * 180) / Hd) * Math.PI) / 180, c = Math.cos(lat); pp[2] = Math.sin(lat);
      for (let i = 0; i < Wd; i++) { const lon = ((-180 + ((i + 0.5) * 360) / Wd) * Math.PI) / 180; pp[0] = c * Math.cos(lon); pp[1] = c * Math.sin(lon); readAt(reader, pp);
        let sw = 0, sf = 0, land = 0; for (let k = 0; k < reader.count; k++) { const m = reader.idx[k]; if (src.height[m] <= 0) { sw += reader.w[k]; sf += reader.w[k] * src.frozen[m]; } else land += reader.w[k]; }
        const share = sw > 1e-3 ? sf / sw : 0, a = ss(share, lo, hi), o = 4 * (j * Wd + i), sea = [22, 40, 70], ice = [224, 233, 240];
        for (let q = 0; q < 3; q++) out[o + q] = land > 0.5 ? 120 : sea[q] + (ice[q] - sea[q]) * a; out[o + 3] = 255; } }
    writeFileSync(join(OUT, `frozen-${name}.png`), await encodePNG(Wd, Hd, out));
  }
}
