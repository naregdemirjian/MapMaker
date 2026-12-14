// A proof with the engine's own ice sheets (ice.ts), finer than the app runs them: what ice sheets' carving does
// to a world's coasts, tried on the Earth's land through our relief under the last ice age's ice (rough boxes for
// its reach, north of 36 degrees: cold with snow inside them, warm outside). Wear: K * the ice's mean speed
// (its flow over its thickness, by the shallow-ice law), in rounds, the sheet grown again on the worn ground after
// each, so that a trough deepening draws more ice. The crust rises again by 0.8 of the wear, smoothed.
//   node ice-engine.ts <heights .i16, 4096 x 2048> <out: lowering .f32, 4096 x 2048> [level: 7] [K * years: 1.5] [rounds: 6]
import { readFileSync, writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { iceSheets, ICE } = await import(`${R0}/src/planet/water/ice.ts`);
const [src, out] = process.argv.slice(2), LEVEL = Number(process.argv[4] ?? 7), KT = Number(process.argv[5] ?? 1.5), ROUNDS = Number(process.argv[6] ?? 6);
const W = 4096, H = 2048, buf = readFileSync(src), g = new Int16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
const mesh = meshAt(LEVEL), n = mesh.n, { xyz, nbrStart, nbr, edgeDist } = mesh, RAD = 6371e3;
const sum = new Float64Array(n), cnt = new Float64Array(n), cellOf = new Int32Array(W * H);
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    cellOf[j * W + i] = cell; sum[cell] += g[j * W + i] * cl; cnt[cell] += cl;
  }
}
const bed = new Float64Array(n), temp = new Float64Array(12 * n), precip = new Float64Array(12 * n), box = new Uint8Array(n);
const iced = (lo: number, la: number) => (lo > -140 && lo < -50 && la >= 40.5) || (lo > -170 && lo <= -140 && la >= 54 && la <= 62) || (lo >= -75 && lo < -10 && la >= 59) || (lo >= -12 && lo < 40 && la >= 52) || (lo >= 40 && lo < 110 && la >= 66);
for (let c = 0; c < n; c++) {
  bed[c] = cnt[c] > 0 ? sum[c] / cnt[c] : 0;
  const la = (Math.asin(xyz[3 * c + 2]) * 180) / Math.PI, lo = (Math.atan2(xyz[3 * c + 1], xyz[3 * c]) * 180) / Math.PI;
  box[c] = iced(lo, la) && la > 36 ? 1 : 0;
  for (let m = 0; m < 12; m++) { temp[m * n + c] = box[c] ? -15 : 25; precip[m * n + c] = box[c] ? 25 : 0; }
}
const Gamma = (2 * ICE.A * (ICE.rho * 9.81) ** 3) / 5, worn = new Float64Array(n);
let last: any = null;
for (let round = 0; round <= ROUNDS; round++) {
  const t0 = Date.now();
  const r = iceSheets({ mesh, radiusKm: 6371, gravity: 9.81, bed, temp, precip, yearDays: 365.25, lapse: 6.5, years: 40_000, dt: 500 });
  last = r;
  const speed = new Float64Array(n); let iceCells = 0;
  for (let i = 0; i < n; i++) {
    if (r.thickness[i] < 50) continue;
    iceCells++;
    let best = 0;
    for (let k = nbrStart[i]; k < nbrStart[i + 1]; k++) {
      const j = nbr[k], ds = r.surface[i] - r.surface[j];
      if (ds <= 0) continue;
      const h = r.thickness[j] > 0 ? 0.5 * (r.thickness[i] + r.thickness[j]) : r.thickness[i], slope = ds / (edgeDist[k] * RAD), u = Gamma * h ** 4 * slope ** 3;
      if (u > best) best = u;
    }
    speed[i] = Math.min(best, 3000);
  }
  const v = Array.from(speed).filter((x) => x > 0).sort((a, b) => a - b), wv = Array.from(worn).filter((x) => x > 0).sort((a, b) => a - b);
  console.log(`round ${round}: ice over ${(r.area / 1e12).toFixed(1)} million km2, thickest ${r.thickness.reduce((a: number, b: number) => Math.max(a, b), 0).toFixed(0)} m, ${r.years} years, ${((Date.now() - t0) / 1000).toFixed(0)} s; speed: the middle ${v[v.length >> 1]?.toFixed(0)} m a year, highest hundredth ${v[Math.floor(v.length * 0.99)]?.toFixed(0)}; worn so far: the middle ${wv[wv.length >> 1]?.toFixed(0) ?? 0} m, highest hundredth ${wv[Math.floor(wv.length * 0.99)]?.toFixed(0) ?? 0}, most ${wv[wv.length - 1]?.toFixed(0) ?? 0}`);
  if (round === ROUNDS) break;
  for (let i = 0; i < n; i++) { const dz = (KT / ROUNDS) * speed[i]; bed[i] -= dz; worn[i] += dz; }
}
// The crust's rise: 0.8 of the wear smoothed over the neighbours, a few times (about 200 km at level 7).
let sm = Float64Array.from(worn);
for (let pass = 0; pass < Math.round(6 * 2 ** (LEVEL - 7)); pass++) {
  const next = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = sm[i], k0 = nbrStart[i], k1 = nbrStart[i + 1]; for (let k = k0; k < k1; k++) s += sm[nbr[k]]; next[i] = s / (k1 - k0 + 1); }
  sm = next;
}
const res = new Float32Array(W * H), ice = new Float32Array(W * H);
for (let p = 0; p < W * H; p++) { const c = cellOf[p]; res[p] = worn[c] - 0.8 * sm[c]; ice[p] = last.thickness[c]; }
writeFileSync(out, Buffer.from(res.buffer)); writeFileSync(out + '.ice.f32', Buffer.from(ice.buffer));
