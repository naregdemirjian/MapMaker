// How much of the card's memory a world's pictures take, and in how large pieces they are sent: every texture made while a world is made, by size and kind. args { body }
export default async ({ page, log, save, args }) => {
  const a = { body: 1004, ...args };
  const r = await page.evaluate(async (a) => {
    const s = window.__system, v = window.__globe, gl = v.renderer.gl, was = {}, tex = new Map(), sent = [];
    const bytes = { [gl.RGBA8]: 4, [gl.SRGB8_ALPHA8]: 4, [gl.RGBA]: 4, [gl.RGB8]: 4, [gl.RGB]: 4, [gl.SRGB8]: 4, [gl.R8]: 1, [gl.RG8]: 2, [gl.RED]: 1, [gl.LUMINANCE]: 1, [gl.R16F]: 2, [gl.RG16F]: 4, [gl.RGBA16F]: 8, [gl.R32F]: 4, [gl.RG32F]: 8, [gl.RGBA32F]: 16, [gl.R11F_G11F_B10F]: 4, [gl.RGB10_A2]: 4 };
    const name = (k) => Object.keys(Object.getPrototypeOf(gl)).find((n) => gl[n] === k && /^(R|RG|RGB|RGBA|SRGB|LUM|RED)/.test(n)) ?? k;
    const bound = (t) => gl.getParameter(t === gl.TEXTURE_2D ? gl.TEXTURE_BINDING_2D : t === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D : t === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_CUBE_MAP);
    const put = (t, what) => { const b = bound(t); if (b) tex.set(b, { ...(tex.get(b) ?? {}), ...what }); };
    const wrap = (n, f) => { was[n] = gl[n]; gl[n] = function (...x) { const t0 = performance.now(), out = was[n].apply(gl, x), ms = performance.now() - t0; f(x, ms); return out; }; };
    wrap('texImage2D', (x, ms) => { const src = x.length === 6 ? x[5] : null, w = src ? src.width ?? src.videoWidth : x[3], h = src ? src.height : x[4]; if (x[1] === 0) put(x[0], { w, h, d: 1, f: x[2] }); sent.push({ how: 'texImage2D', w, h, f: name(x[2]), ms }); });
    wrap('texImage3D', (x, ms) => { if (x[1] === 0) put(x[0], { w: x[3], h: x[4], d: x[5], f: x[2] }); sent.push({ how: 'texImage3D', w: x[3], h: x[4], d: x[5], f: name(x[2]), ms }); });
    wrap('texStorage2D', (x) => put(x[0], { w: x[3], h: x[4], d: 1, f: x[2], levels: x[1] }));
    wrap('texStorage3D', (x) => put(x[0], { w: x[3], h: x[4], d: x[5], f: x[2], levels: x[1] }));
    wrap('texSubImage2D', (x, ms) => { const src = x.length === 7 ? x[6] : null; sent.push({ how: 'texSubImage2D', w: src ? src.width : x[4], h: src ? src.height : x[5], ms }); });
    wrap('texSubImage3D', (x, ms) => sent.push({ how: 'texSubImage3D', w: x[5], h: x[6], d: x[7], ms }));
    wrap('generateMipmap', (x, ms) => { put(x[0], { mips: true }); sent.push({ how: 'mips', ms }); });
    // (And a picture drawn of it: its clouds and its warmth are laid on the card only then.)
    let made; try { made = await s.make(a.body); s.open(s.map, 'true'); const time = Date.parse('2026-03-20T12:00:00Z'), cam = s.arrive(a.body, s.outside(time, 1.7).eye, time, 1.7); s.shot({ cam, time, eyeS: s.lightAt(a.body, time), focus: { from: a.body, to: a.body, share: 1 }, q: 'still' }, 480, 280); } finally { for (const n of Object.keys(was)) delete gl[n]; }
    v.trialWear(1002); const kept = v.wardrobe.get(a.body)?.pictures ?? {}, all = [...tex].filter(([t, x]) => gl.isTexture(t) && x.w).map(([t, x]) => ({ name: Object.keys(kept).find((k) => kept[k] === t) ?? null, w: x.w, h: x.h, d: x.d, f: name(x.f), mips: !!x.mips || (x.levels ?? 1) > 1, bytes: x.w * x.h * x.d * (bytes[x.f] ?? 4) * (x.mips || (x.levels ?? 1) > 1 ? 4 / 3 : 1) }));
    return { made, names: Object.keys(kept), all, sent: sent.sort((p, q) => q.ms - p.ms).slice(0, 14) };
  }, a);
  const mb = (x) => (x / 2 ** 20).toFixed(1), own = r.all.filter((x) => x.name), rest = r.all.filter((x) => !x.name);
  log('memory', a.body, `the world's own ${mb(own.reduce((m, x) => m + x.bytes, 0))} MB, others touched ${mb(rest.reduce((m, x) => m + x.bytes, 0))} MB`);
  for (const x of own) log('memory own', x.name, `${x.w} x ${x.h}${x.d > 1 ? ` x ${x.d}` : ''}`, x.f, x.mips ? 'with mips' : '', mb(x.bytes), 'MB');
  for (const x of rest) log('memory other', `${x.w} x ${x.h}${x.d > 1 ? ` x ${x.d}` : ''}`, x.f, x.mips ? 'with mips' : '', mb(x.bytes), 'MB');
  for (const x of r.sent) log('memory sent', JSON.stringify({ ...x, ms: +x.ms.toFixed(1) }));
  log('memory made', JSON.stringify(r.made));
};
