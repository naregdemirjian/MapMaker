// (D389) Standard's joins (the 384 tiles' bakes) on one thread with the code of two copies of the tree in turn, on the same
// made-up kept heights: the time of each, and every baked tile compared byte for byte.
//   MM_A=<root before> MM_B=<root after> node --disable-warning=ExperimentalWarning bake.ts [rounds] [level]
const RA = process.env.MM_A!, RB = process.env.MM_B!;
const A = await import(`${RA}/src/planet/detail/relief.ts`), B = await import(`${RB}/src/planet/detail/relief.ts`);
const rounds = Number(process.argv[2] ?? 3), level = Number(process.argv[3] ?? A.RELIEF);
const k = 2 ** level, all: { face: number; x: number; y: number }[] = [];
for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
const KK = A.KEPT * A.KEPT, key = (t: { face: number; x: number; y: number }) => `${t.face}/${t.x}/${t.y}`;
let s = 12345;
const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
const raw = new Map(all.map((t) => { const h = new Float32Array(KK); for (let i = 0; i < KK; i++) h[i] = rnd() * 5000 - 1500; return [key(t), h]; }));
function run(M: any) {
  const t0 = performance.now(), out: Float32Array[] = [];
  for (const t of all) out.push(M.bakeTile(t.face, t.x, t.y, (q: any) => raw.get(key(q)), level));
  return { s: (performance.now() - t0) / 1000, out };
}
let same = true;
for (let r = 0; r < rounds; r++) {
  const a = run(A), b = run(B);
  for (let i = 0; i < all.length; i++) {
    const x = new Uint8Array(a.out[i].buffer), y = new Uint8Array(b.out[i].buffer);
    if (x.length !== y.length || x.some((v, j) => v !== y[j])) { same = false; console.log(`tile ${key(all[i])} differs`); break; }
  }
  console.log(`round ${r + 1}: A ${a.s.toFixed(2)} s, B ${b.s.toFixed(2)} s (${all.length} tiles at level ${level})`);
}
console.log(same ? 'every baked tile the same to the bit' : 'DIFFERENT');
