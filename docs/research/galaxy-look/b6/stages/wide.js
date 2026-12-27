// (D3030) The pieces of a whole view with their gas laid at once, and each for itself: how long each way takes, and how far apart they are: ask <port> wide [<key of a galaxy kept: see `Object.keys(B.K)`>] [latitude,longitude,zoom]
const [key = Object.keys(B.K).find((k) => k.startsWith('whole')), view = '50,-60,0'] = A, g = B.K[key]; if (!g) return `none of that name; there are: ${Object.keys(B.K).map((k) => JSON.stringify(k)).join(', ')}`;
const { card, gl } = B, s = g.plan.s, m = g.making.made, maps = B.foundation6(s, g.plan.courses, 1024), [lat, lon, zoom] = view.split(',').map(Number), e = B.PHOTO.longLens(lat, lon, zoom, 1916, 1118, [0, 0, 0]);
const make = async (apiece) => {
  const n = new B.Near6(card, s, m, () => maps, 32, true), t0 = performance.now(), times = []; n.apiece = apiece;
  for (let l = n.next(e); l; l = n.next(e)) { const t = performance.now(); await B.run(l.list); gl.finish(); times.push(performance.now() - t); }
  return { n, ms: performance.now() - t0, times };
};
const layer = (p, k) => { const fb = gl.createFramebuffer(), a = new Float32Array(4 * p.w * p.h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, p.tex, 0, k); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); return a; };
const once = await make(false), each = await make(true), out = [`at once ${(once.ms / 1000).toFixed(1)} s (${once.times.slice(0, 3).map((t) => (t / 1000).toFixed(1)).join(', ')} ...), each for itself ${(each.ms / 1000).toFixed(1)} s (${each.times.slice(0, 3).map((t) => (t / 1000).toFixed(1)).join(', ')} ...)`];
for (const what of ['half', 'quarter', 'stands']) {
  let cells = 0, other = 0, most = 0, sum = 0, all = 0, high = 0; const by = [];
  for (let k = 0; k < 32; k++) { const a = layer(once.n.wide[what], k), b = layer(each.n.wide[what], k); for (let i = 0; i < a.length; i++) if ((i & 3) < 2) { const d = Math.abs(a[i] - b[i]); cells++; all += Math.abs(b[i]); high = Math.max(high, Math.abs(b[i])); if (d) { other++; sum += d; most = Math.max(most, d); if ((i & 63) < 2) by.push(d); } } }
  by.sort((x, y) => x - y); out.push(`${what}: ${(100 * other / cells).toFixed(2)} % of the numbers differ; their mean ${(all / cells).toExponential(2)}, the largest number ${high.toFixed(3)}; the differences: mean ${(sum / cells).toExponential(2)}, the middle one ${(by[by.length >> 1] ?? 0).toExponential(2)}, one in a hundred over ${(by[Math.floor(0.99 * by.length)] ?? 0).toExponential(2)}, the largest ${most.toExponential(2)}`);
}
once.n.free(); each.n.free(); return out.join('\n');
