// How many clusters a kept galaxy has where: ask <port> births <key begins so> <radius from> <radius to>: per ring of half a unit, all, those under 8 million years, and the densest tenth's share
const { K } = B, out = [];
for (const [key, g] of Object.entries(K)) {
  if (A[0] && !key.startsWith(A[0])) continue; const b = g.making.made.births, n = 160, cell = 0.25, map = new Float32Array(n * n), all = new Float64Array(48), few = new Float64Array(48);
  for (let i = 0; i < b.n; i++) { const x = b.list[i * 4], y = b.list[i * 4 + 1], a = new Float32Array(b.keys.buffer, b.keys.byteOffset + i * 8, 1)[0], r = Math.floor(2 * Math.hypot(x, y)); if (r < 48) { all[r]++; if (a < 8) few[r]++; } const u = Math.floor((x + 20) / cell), v = Math.floor((y + 20) / cell); if (u >= 0 && v >= 0 && u < n && v < n) map[v * n + u]++; }
  const rows = []; for (let r = 0; r < 40; r++) { const v = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.floor(2 * Math.hypot((i + 0.5) * cell - 20, (j + 0.5) * cell - 20)) === r) v.push(map[j * n + i] / cell ** 2); v.sort((a, b) => b - a); const area = Math.PI * ((r + 1) ** 2 - r ** 2) / 4; rows.push(`${r / 2}: ${Math.round(all[r] / area)} a unit squared, young ${Math.round(few[r] / area)}, densest twentieth ${Math.round(v[Math.floor(v.length / 20)])}`); }
  out.push(`${key}: ${b.n} clusters\n${rows.join('\n')}`);
}
return out.join('\n');
