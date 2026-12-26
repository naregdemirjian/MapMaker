// The card's memory while one world after the other is flown to, live: every picture the globe makes on the card and has not let go
// of, by the size it was made in. args { map, worlds: [names] (all with a map, by default), then: [maps opened after], names: true }.
export default async ({ page, args, open, still, fly, log, wait }) => {
  // (Before the page's own code: a project that opens by itself may open a globe at once.)
  if (!page.counted) { page.counted = true; await page.addInitScript(() => {
    const was = HTMLCanvasElement.prototype.getContext, W = window; W.__cards = [];
    HTMLCanvasElement.prototype.getContext = function (kind, ...o) {
      const gl = was.call(this, kind, ...o); if (!gl || kind !== 'webgl2' || gl.__counted) return gl; gl.__counted = true;
      const card = { gl, tex: new Map(), buf: new Map(), canvas: this }; W.__cards.push(card);
      const BYTES = { [gl.RGBA8]: 4, [gl.SRGB8_ALPHA8]: 4, [gl.RGBA]: 4, [gl.RGB8]: 4, [gl.RGB]: 4, [gl.SRGB8]: 4, [gl.R8]: 1, [gl.RG8]: 2, [gl.RED]: 1, [gl.R16F]: 2, [gl.RG16F]: 4, [gl.RGBA16F]: 8, [gl.R32F]: 4, [gl.RG32F]: 8, [gl.RGBA32F]: 16, [gl.R11F_G11F_B10F]: 4, [gl.DEPTH_COMPONENT24]: 4, [gl.DEPTH_COMPONENT16]: 2 };
      const ON = { [gl.TEXTURE_2D]: gl.TEXTURE_BINDING_2D, [gl.TEXTURE_3D]: gl.TEXTURE_BINDING_3D, [gl.TEXTURE_2D_ARRAY]: gl.TEXTURE_BINDING_2D_ARRAY, [gl.TEXTURE_CUBE_MAP]: gl.TEXTURE_BINDING_CUBE_MAP };
      const put = (t, w, h, d, f, mips) => { const b = gl.getParameter(ON[t] ?? gl.TEXTURE_BINDING_CUBE_MAP); if (b) card.tex.set(b, { w, h, d, f, mips, n: Math.round(w * h * d * (BYTES[f] ?? 4) * (mips ? 4 / 3 : 1)) }); };
      const wrap = (n, f) => { const own = gl[n].bind(gl); gl[n] = (...x) => { const r = own(...x); f(x); return r; }; };
      wrap('texImage2D', (x) => { if (x[1]) return; const s = x.length === 6 ? x[5] : null; put(x[0], s ? s.width : x[3], s ? s.height : x[4], ON[x[0]] ? 1 : 6, x[2], false); });
      wrap('texImage3D', (x) => { if (!x[1]) put(x[0], x[3], x[4], x[5], x[2], false); });
      wrap('texStorage2D', (x) => put(x[0], x[3], x[4], 1, x[2], x[1] > 1)); wrap('texStorage3D', (x) => put(x[0], x[3], x[4], x[5], x[2], x[1] > 1));
      wrap('generateMipmap', (x) => { const b = gl.getParameter(ON[x[0]]), e = b && card.tex.get(b); if (e && !e.mips) { e.mips = true; e.n = Math.round(e.n * 4 / 3); } });
      wrap('deleteTexture', (x) => card.tex.delete(x[0]));
      return gl;
    };
  }); }
  await page.reload(); await page.waitForFunction(() => !!window.__mapmaker); await wait(500);
  if (await page.locator('.project-row').first().isVisible().catch(() => false)) { await page.locator('.project-row').first().dblclick(); await wait(1500); if (await page.getByTestId('home-continue').isVisible().catch(() => false)) await page.getByTestId('home-continue').evaluate((b) => b.click()); }
  const count = () => page.evaluate(() => {
    const v = window.__globe, c = window.__cards.find((x) => x.gl === v?.renderer.gl); if (!c) return null;
    const own = new Map(Object.entries(v.renderer.tex).map(([k, t]) => [t, k])), all = [...c.tex].map(([t, x]) => ({ ...x, name: own.get(t) ?? '' })), mb = (l) => +(l.reduce((s, x) => s + x.n, 0) / 2 ** 20).toFixed(1);
    const worlds = all.filter((x) => /invented|coming|height/.test(x.name)), nameless = all.filter((x) => !x.name);
    return { at: v.at, worlds: v.bags ? [...v.bags.keys()] : [], pictures: all.length, mb: mb(all), ofWorlds: mb(worlds), nameless: nameless.length, namelessMb: mb(nameless), faces: v.faces?.size, names: worlds.map((x) => `${x.name} ${x.w}x${x.h}${x.d > 1 ? 'x' + x.d : ''} ${(x.n / 2 ** 20).toFixed(1)}`) };
  });
  const said = [], say = async (what) => { const c = await count(); const t = c ? `${what}: ${c.pictures} pictures, ${c.mb} MB; the worlds' ${c.ofWorlds} MB (${c.worlds.join(', ')}); nameless ${c.nameless}, ${c.namelessMb} MB; ${c.faces} faces` : `${what}: no globe`; said.push(t); log(t); if (args.names) for (const n of c?.names ?? []) said.push('   ' + n); };
  const t0 = Date.now();
  await open(args.map); await still(); await say('opened');
  const worlds = args.worlds ?? await page.evaluate(() => { const s = window.__mapmaker.store, own = JSON.parse(s.world.get('map_space', s.spaceId).settings || '{}').space.own; return own.bodies.filter((b) => b.kind !== 'star').map((b) => b.name); });
  for (const w of worlds) { await fly(w); await say(`${((Date.now() - t0) / 1000).toFixed(0)} s, at ${w}`); }
  await fly(null); await say('outside');
  // (Other maps' globes, one after the other: nothing of the system's stays, nor of a place's sky.)
  for (const m of [args.then ?? []].flat()) { await open(m); await still(); await page.waitForFunction(() => { const s = window.__globeSky?.(); return !s || ['there', 'failed'].includes(s.stage); }, null, { timeout: 100000 }).catch(() => 0); await wait(1500); await say(`then ${m}`); }
  return said.join('\n');
};
