// Step 5B, part A (D4071): the trenches that read from afar, on the Earth and on a planet. On cells of some 20 km:
// a trench is sea floor more than `DEEP` m below the deep floor round it (the mean within some 300 km of the floor
// deeper than `FLOOR` m: so the foot of a shelf's slope is none, which sea.mts's measure counted);
// such cells that touch (a gap of one cell closed) are one trench. Of each: how long it is (km, the longest way along
// it), how far below its surroundings its floor lies, and where it lies: by a great land (within `BY_KM` of a land of
// 100,000 km² or more), by islands only (within `BY_KM` of smaller land), or in the open sea. A trench reads from afar
// from `READS_KM` on (15 dots of the whole planet's picture at the user's map size).
//   node trenches.mts <name>=<heights.i16 (4096 × 2048)>[=<a build's folder>] …      (EARTH=1: the shipped Earth first; PNG=<folder>: a picture each; LIST=1: each trench; with a build's folder: what each was laid from)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { lonLatCells } from '../../../../../../src/planet/real-land/lay.ts';
import { gashCells } from '../../../../../../src/planet/real-land/seafloor.ts';
import { earthGrid, readerOf } from '../step1/common.mts';
import { coarse } from '../step4a/form.mts';
import { worldPicture, png } from '../step4a/common.mts';

const W = 2048, H = 1024, KM = (Math.PI * 6371) / H, DEEP = Number(process.env.DEEP ?? 1200), FLOOR = 3000, BY_KM = 400, READS_KM = 300, MAXLAT = 70;
const latOf = (j: number) => 90 - ((j + 0.5) * 180) / H, lonOf = (i: number) => ((i + 0.5) * 360) / W - 180;
function meanWithin(z: Float32Array, ok: Uint8Array, km: number): Float32Array {
  const r = Math.max(1, Math.round(km / KM)), sum = new Float64Array(W * H), cnt = new Float64Array(W * H), out = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    const ri = Math.min(W / 4, Math.max(1, Math.round(r / Math.max(0.2, Math.cos((latOf(j) * Math.PI) / 180)))));
    let s = 0, c = 0;
    for (let i = -ri; i <= ri; i++) { const k = j * W + ((i + W) % W); if (ok[k]) { s += z[k]; c++; } }
    for (let i = 0; i < W; i++) {
      sum[j * W + i] = s; cnt[j * W + i] = c;
      const a = j * W + ((i - ri + W) % W), b = j * W + ((i + ri + 1) % W);
      if (ok[a]) { s -= z[a]; c--; } if (ok[b]) { s += z[b]; c++; }
    }
  }
  for (let i = 0; i < W; i++) {
    let s = 0, c = 0;
    for (let j = 0; j <= r && j < H; j++) { s += sum[j * W + i]; c += cnt[j * W + i]; }
    for (let j = 0; j < H; j++) {
      out[j * W + i] = c > 0 ? s / c : 0;
      const a = j - r, b = j + r + 1;
      if (a >= 0) { s -= sum[a * W + i]; c -= cnt[a * W + i]; } if (b < H) { s += sum[b * W + i]; c += cnt[b * W + i]; }
    }
  }
  return out;
}
const near8 = (k: number): number[] => { const i = k % W, j = (k / W) | 0, out: number[] = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const y = j + b; if (y < 0 || y >= H) continue; out.push(y * W + ((i + a + W) % W)); } return out; };
const kmOf = (a: number, b: number): number => { const R = Math.PI / 180, la = latOf((a / W) | 0) * R, lb = latOf((b / W) | 0) * R; let d = Math.abs(lonOf(a % W) - lonOf(b % W)); if (d > 180) d = 360 - d; const s = Math.sin((lb - la) / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin((d * R) / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s))); };
/** How far (km, `most` at the most) every cell lies from the cells for which `is` holds: rings of a cell at a time. */
function farFrom(is: Uint8Array, most: number): Float32Array {
  const out = new Float32Array(W * H).fill(Infinity), q: number[] = [];
  for (let k = 0; k < W * H; k++) if (is[k]) { out[k] = 0; q.push(k); }
  for (let head = 0; head < q.length; head++) { const k = q[head]; if (out[k] >= most) continue; for (const m of near8(k)) { const d = out[k] + kmOf(k, m); if (d < out[m] - 1) { out[m] = d; q.push(m); } } }
  return out;
}
export interface Trench { lon: number; lat: number; km: number; cells: number; below: number; deepest: number; where: 'land' | 'islands' | 'open'; landKm: number }
export function trenchesOf(z: Float32Array): { list: Trench[]; mark: Int32Array } {
  const sea = Uint8Array.from(z, (v) => (v < 0 ? 1 : 0)), floor = Uint8Array.from(z, (v) => (v < -FLOOR ? 1 : 0)), round = meanWithin(z, floor, 300), is = new Uint8Array(W * H);
  // (Where no deep floor lies near: the sea's own mean there, so that a hollow in a shallow sea is none.)
  { const all = meanWithin(z, sea, 300), has = meanWithin(Float32Array.from(floor), sea, 300); for (let k = 0; k < W * H; k++) if (!(has[k] > 0.1)) round[k] = Math.min(all[k], -FLOOR); }
  // (The cells themselves by the builder's own rule, seafloor.ts.)
  { const g = gashCells(z, W, H, KM, DEEP); for (let j = 0; j < H; j++) { if (Math.abs(latOf(j)) > MAXLAT) continue; for (let i = 0; i < W; i++) { const k = j * W + i; if (g[k]) is[k] = 1; } } }
  // Lands by size: the great ones, and all.
  const land = new Int32Array(W * H).fill(-1), great = new Uint8Array(W * H), any = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) {
    if (sea[k] || land[k] >= 0) continue;
    const q = [k]; land[k] = k; let area = 0;
    for (let head = 0; head < q.length; head++) { const c = q[head]; area += KM * KM * Math.cos((latOf((c / W) | 0) * Math.PI) / 180); for (const m of near8(c)) if (!sea[m] && land[m] < 0) { land[m] = k; q.push(m); } }
    for (const c of q) { any[c] = 1; if (area >= 100_000) great[c] = 1; }
  }
  const farGreat = farFrom(great, 2500), farAny = farFrom(any, 2500);
  // Trenches: the cells that touch, a gap of one cell closed.
  const wide = new Uint8Array(W * H);
  for (let k = 0; k < W * H; k++) if (is[k]) { wide[k] = 1; for (const m of near8(k)) if (sea[m]) wide[m] = 1; }
  const mark = new Int32Array(W * H).fill(-1), list: Trench[] = [];
  for (let k = 0; k < W * H; k++) {
    if (!wide[k] || mark[k] >= 0) continue;
    const q = [k]; mark[k] = list.length;
    for (let head = 0; head < q.length; head++) for (const m of near8(q[head])) if (wide[m] && mark[m] < 0) { mark[m] = list.length; q.push(m); }
    const own = q.filter((c) => is[c]);
    // Its length: the longest of the shortest ways along it (from any cell to the farthest, and from that one again).
    const walk = (from: number): { far: number; km: number } => {
      const d = new Map<number, number>([[from, 0]]), open = [from];
      let far = from, most = 0;
      while (open.length) { let bi = 0; for (let t = 1; t < open.length; t++) if (d.get(open[t])! < d.get(open[bi])!) bi = t; const c = open.splice(bi, 1)[0], dc = d.get(c)!; if (dc > most) { most = dc; far = c; } for (const m of near8(c)) if (mark[m] === list.length && wide[m]) { const v = dc + kmOf(c, m); if (v < (d.get(m) ?? Infinity) - 1e-6) { if (!d.has(m)) open.push(m); d.set(m, v); } } }
      return { far, km: most };
    };
    const a = walk(own[0] ?? q[0]), b = walk(a.far);
    let below = 0, deepest = 0, x = 0, y = 0, zz = 0, byGreat = Infinity, byAny = Infinity;
    for (const c of own) { below += round[c] - z[c]; deepest = Math.min(deepest, z[c]); const lo = (lonOf(c % W) * Math.PI) / 180, la = (latOf((c / W) | 0) * Math.PI) / 180; x += Math.cos(la) * Math.cos(lo); y += Math.cos(la) * Math.sin(lo); zz += Math.sin(la); byGreat = Math.min(byGreat, farGreat[c]); byAny = Math.min(byAny, farAny[c]); }
    list.push({ lon: (Math.atan2(y, x) * 180) / Math.PI, lat: (Math.atan2(zz, Math.hypot(x, y)) * 180) / Math.PI, km: b.km, cells: own.length, below: below / Math.max(1, own.length), deepest, where: byGreat <= BY_KM ? 'land' : byAny <= BY_KM ? 'islands' : 'open', landKm: byGreat });
  }
  return { list, mark };
}
export function saidTrenches(name: string, list: Trench[]): string {
  const reads = list.filter((t) => t.km >= READS_KM), by = (w: string) => reads.filter((t) => t.where === w), sum = (a: Trench[]) => Math.round(a.reduce((s, t) => s + t.km, 0)), mid = (a: Trench[]) => { const s = a.map((t) => t.km).sort((p, q) => p - q); return s.length ? Math.round(s[s.length >> 1]) : 0; };
  const long = (a: Trench[]) => a.filter((t) => t.km >= 1000).length;
  return `${name.padEnd(14)} trenches that read (${READS_KM} km and more): ${reads.length}, ${sum(reads).toLocaleString('en')} km, the middle one ${mid(reads)} km, ${long(reads)} of 1,000 km and more; by a great land ${by('land').length} (${sum(by('land')).toLocaleString('en')} km, middle ${mid(by('land'))}); by islands only ${by('islands').length} (${sum(by('islands')).toLocaleString('en')} km, middle ${mid(by('islands'))}); in the open sea ${by('open').length} (${sum(by('open')).toLocaleString('en')} km, middle ${mid(by('open'))}); shorter ones ${list.length - reads.length}`;
}
if (process.argv[1]?.endsWith('trenches.mts')) {
  const run = (name: string, z: Float32Array, full: ArrayLike<number> | null, built?: string) => {
    const { list, mark } = trenchesOf(z);
    console.log(saidTrenches(name, list));
    // (Of a built land: what kind of piece each trench's floor was laid from, and the real place of the piece with most of it.)
    const from: string[] = [];
    if (built) {
      const wb = readFileSync(join(built, 'which.i32')), which = new Int32Array(wb.buffer.slice(wb.byteOffset, wb.byteOffset + 4 * 4096 * 2048)), pieces = JSON.parse(readFileSync(join(built, 'pieces.json'), 'utf8')) as Array<{ from: [number, number]; kind?: string; range?: string }>;
      const per = list.map(() => new Map<number, number>());
      for (let k = 0; k < W * H; k++) if (mark[k] >= 0 && z[k] < 0) { const w = which[2 * ((k / W) | 0) * 4096 + 2 * (k % W)], m = per[mark[k]]; m.set(w, (m.get(w) ?? 0) + 1); }
      const kindOf = (w: number) => (w < 0 ? "the planet's own" : pieces[w].range ? 'a range' : pieces[w].kind ?? 'a place');
      const tally = new Map<string, number>();
      list.forEach((t, i) => {
        const kinds = new Map<string, number>(); let all = 0, best = -1, most = 0;
        for (const [w, c] of per[i]) { kinds.set(kindOf(w), (kinds.get(kindOf(w)) ?? 0) + c); all += c; if (c > most) { most = c; best = w; } }
        const top = [...kinds].sort((a, b) => b[1] - a[1]);
        from[i] = top.map(([k, c]) => `${k} ${Math.round((100 * c) / all)} %`).join(', ') + (best >= 0 ? `; most from the real ${pieces[best].from.map((v) => v.toFixed(0)).join(', ')}${pieces[best].range ? ` (${pieces[best].range})` : ''}` : '');
        if (t.km >= READS_KM && top.length) tally.set(top[0][0], (tally.get(top[0][0]) ?? 0) + 1);
      });
      console.log(`    laid mostly from: ${[...tally].sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} ${c}`).join(', ')}`);
    }
    if (process.env.LIST) for (const t of list.filter((t) => t.km >= READS_KM).sort((a, b) => b.km - a.km)) console.log(`    ${t.lon.toFixed(0).padStart(5)}, ${t.lat.toFixed(0).padStart(4)}: ${Math.round(t.km).toString().padStart(5)} km, ${Math.round(t.below)} m below its surroundings, deepest ${Math.round(t.deepest)} m${from[list.indexOf(t)] ? ` [${from[list.indexOf(t)]}]` : ''}, ${t.where}${t.where !== 'land' ? ` (a great land ${Math.round(t.landKm)} km off)` : ''}`);
    if (process.env.PNG && full) {
      const pic = worldPicture(full, 4096, 2048, W), COL = { land: [255, 170, 40], islands: [255, 240, 60], open: [255, 60, 220] } as const;
      for (let k = 0; k < W * H; k++) { const t = mark[k] >= 0 ? list[mark[k]] : null; if (!t || t.km < READS_KM || !(z[k] < 0)) continue; const c = COL[t.where]; pic.px[3 * k] = c[0]; pic.px[3 * k + 1] = c[1]; pic.px[3 * k + 2] = c[2]; }
      png(join(process.env.PNG, `trenches-${name.replace(/\W+/g, '-')}.png`), pic.px, pic.w, pic.h);
    }
  };
  if (process.env.EARTH) {
    const earth = await earthGrid(), read = readerOf(earth), z = new Float32Array(W * H), cells = lonLatCells(-180, 90, 360 / W, 180 / H, W, H, EARTH_KM), p = [0, 0, 0];
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { cells.dir(i, j, p); z[k] = read(p); }
    const full = new Float32Array(4096 * 2048), c2 = lonLatCells(-180, 90, 360 / 4096, 180 / 2048, 4096, 2048, EARTH_KM);
    if (process.env.PNG) for (let j = 0, k = 0; j < 2048; j++) for (let i = 0; i < 4096; i++, k++) { c2.dir(i, j, p); full[k] = read(p); }
    run('the Earth', z, process.env.PNG ? full : null);
  }
  for (const a of process.argv.slice(2)) {
    const [name, path, built] = a.split('='), b = readFileSync(path), g = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * 4096 * 2048));
    run(name, coarse(g, 4096, 2048), g, built);
  }
}
