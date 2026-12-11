// Scratch (stage 1b): the app's test planet (Earth-like preset, seed 4, named Aster) outside the app: its ground's
// source and its foundation's cover from the pipeline, kept on disk; its relief read from the file the app kept.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { serialize, deserialize } from 'node:v8';
const R = '/home/user/MapMaker/src';
const { newDefinition, definitionOf, canonicalDefinition } = await import(`${R}/planet/model/definition.ts`);
const { Pipeline } = await import(`${R}/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R}/planet/worker/pool.ts`);
const { groundSourceOf } = await import(`${R}/planet/detail/source.ts`);
const { foundationKey, decodeFoundation, adoptFoundation, gatherFoundation } = await import(`${R}/planet/foundation.ts`);
const { decodeRelief } = await import(`${R}/planet/detail/relief-map.ts`);
export const DIR = '/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/s1b/kept';
export function appDef() { return canonicalDefinition({ ...definitionOf(newDefinition('earthlike', 4)), name: 'Aster' }); }
export const paramsOf = (def: any) => ({ level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true });
export async function appSource(): Promise<{ src: any; rain: any; cover: { width: number; height: number; pixels: Uint8Array } }> {
  const file = `${DIR}/source.bin`;
  if (existsSync(file)) return deserialize(readFileSync(file));
  const def = appDef(), P = paramsOf(def), p = new Pipeline(new LocalExecutor());
  console.log('foundation key', foundationKey(def, P));
  const inflate = (b: Uint8Array) => new Uint8Array(inflateSync(b));
  const kept = await decodeFoundation(new Uint8Array(readFileSync(`${DIR}/app.mmf`)), inflate);
  if (process.env.COMPARE) {
    const made = await gatherFoundation(p, def, P);
    for (const st of Object.keys(kept.products ?? kept)) { const a = (kept.products ?? kept)[st]?.data ?? (kept.products ?? kept)[st], b = (made.products ?? made)[st]?.data ?? (made.products ?? made)[st]; if (!a || !b || typeof a !== 'object') continue; for (const k of Object.keys(a)) { const x = a[k], y = b[k]; if (x?.length && y?.length && typeof x !== 'string') { let d = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) d++; console.log(st, k, x.length, 'differ', (d / x.length).toFixed(4)); } } }
    process.exit(0);
  }
  adoptFoundation(p, def, P, kept);
  const src = await groundSourceOf(p, def, P);
  const r = await p.product('cover', def, { ...P, width: 1024, height: 512, ice: true });
  const { derive } = await import(`${R}/planet/model/physics.ts`);
  const ro = await p.product('raster', def, { ...P, width: 512, height: 256, layer: 'runoff', liquid: true });
  const rain = { width: 512, height: 256, data: ro.data.raster as Float32Array, radiusKm: def.body.radiusKm, yearSeconds: derive(def).yearDays * 86_400, key: ro.key };
  const out = { src, rain, cover: { width: r.data.width as number, height: r.data.height as number, pixels: r.data.pixels as Uint8Array } };
  writeFileSync(file, serialize(out));
  return out;
}
export async function appRelief(): Promise<any> { return decodeRelief(new Uint8Array(readFileSync(`${DIR}/app.mmr`)), (b: Uint8Array) => new Uint8Array(inflateSync(b))); }
if (process.argv[1]?.endsWith('app-src.ts')) { const t0 = performance.now(); const s = await appSource(); const m = await appRelief(); console.log(`source: mesh ${s.src.meshLevel}, cover ${s.cover.width}x${s.cover.height}, relief N ${m.N}, ${((performance.now() - t0) / 1000).toFixed(0)} s`); }
