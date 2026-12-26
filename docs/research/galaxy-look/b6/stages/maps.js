// The maps under a kept galaxy, seen from above (step 6s): its clusters by age, its gas, its glow, its two hazes, its old light and that of middle age, each by its own brightest places; printed: how unevenly each lies.
// ask <port> maps <tiny|draft|whole> <name of the try> '<the list as side has it>' [half the width shown, units; the middle's x, y]
const { K, card } = B, [fineness, name, list, half = '20', mx = '0', my = '0'] = A, S = 420, h = Number(half), X = Number(mx), Y = Number(my), out = [];
const fine = fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : fineness === 'draft' ? { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 } : B.WHOLE;
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), g = await B.kept(`${fineness} ${o.of ?? ''} ${o.start ?? ''} ${o.ground ?? ''}`, plan, fine), m = g.making.made, b = m.births, age = new Float32Array(b.keys.buffer, b.keys.byteOffset);
  const at = (x, y) => { const u = Math.floor(((x - X) / h / 2 + 0.5) * S), v = Math.floor((0.5 - (y - Y) / h / 2) * S); return u < 0 || v < 0 || u >= S || v >= S ? -1 : v * S + u; };
  const born = (from, to) => { const a = new Float32Array(S * S); for (let i = 0; i < b.n; i++) { if (age[i * 2] < from || age[i * 2] >= to) continue; const c = at(b.list[i * 4], b.list[i * 4 + 1]); if (c < 0) continue; for (let v = -2; v < 3; v++) for (let u = -2; u < 3; u++) { const q = c + v * S + u; if (q >= 0 && q < a.length) a[q] += b.list[i * 4 + 3] * Math.exp(-0.5 * (u * u + v * v)); } } return a; };
  // (a picture of the card's, number `k`, in the sheet's cells)
  const of = (p, ...ks) => { const a = B.read(p), n = p.w, r = new Float32Array(S * S); for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) { const x = X + ((u + 0.5) / S - 0.5) * 2 * h, y = Y + (0.5 - (v + 0.5) / S) * 2 * h, few = Math.max(Math.round((2 * h * n) / 40 / S), 1), i0 = Math.floor(((x + 20) / 40) * n - few / 2 + 0.5), j0 = Math.floor(((20 - y) / 40) * n - few / 2 + 0.5); let t = 0, c = 0; for (let j = 0; j < few; j++) for (let i = 0; i < few; i++) { const p0 = i0 + i, q0 = j0 + j; if (p0 < 0 || q0 < 0 || p0 >= n || q0 >= n) continue; for (const k of ks) t += a[(q0 * n + p0) * 4 + k]; c++; } r[v * S + u] = c ? t / c : 0; } return r; };
  const maps = { 'young 0-10': born(0, 10), '10-40': born(10, 40), '40-300': born(40, 1e4), dust: of(m.gas, 0), glow: of(m.gas, 3), 'haze young': of(m.haze, 0), 'haze thin': of(m.haze, 1), old: of(m.light, 0, 1) }, W = 4 * S, H = 2 * S, px = new Uint8Array(W * H * 3), said = [];
  Object.entries(maps).forEach(([what, a], k) => {
    const s = Float32Array.from(a).sort(); let sum = 0; for (const v of s) sum += v; let t = 0, i = s.length; while (i > 0 && t < 0.5 * sum) t += s[--i]; let lit = 0; for (const v of s) if (v > 0) lit++;
    const top = Math.max(s[Math.floor(s.length - 1 - 0.005 * lit)], 1e-12), ox = (k % 4) * S, oy = Math.floor(k / 4) * S; for (let c = 0; c < a.length; c++) { const v = Math.min(255, (255 * Math.asinh((6 * a[c]) / top)) / Math.asinh(6)); px.fill(v, ((oy + Math.floor(c / S)) * W + ox + (c % S)) * 3, ((oy + Math.floor(c / S)) * W + ox + (c % S)) * 3 + 3); }
    said.push(`${what} half in ${((100 * (s.length - i)) / Math.max(lit, 1)).toFixed(1)} % (top ${top.toPrecision(3)})`);
  });
  await B.png(`${name}-${id}-maps`, px, W, H); out.push(`${id}: ${b.n} clusters, ${b.young} young; ${said.join('; ')}`);
}
return out.join('\n');
