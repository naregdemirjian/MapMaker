// (D3030) What a galaxy costs, seen from outside: put into the page before the software is (measure.ts). It stands between
// the software and the graphics card: how long the card draws with each program (its own clock, where the browser gives it:
// EXT_disjoint_timer_query_webgl2), at which stage of the making; how long each program takes to be made; what the page
// itself waits for the card (reading back, laying numbers there); how long it stands still, and for how long the workers
// work on what; what the card's pictures take. `__b8.take()` gives all of it as plain numbers and starts again.
(() => {
  const P = WebGL2RenderingContext.prototype, own = {}; for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (typeof d.value === 'function') own[k] = d.value; }
  const now = () => performance.now(), cards = new WeakMap(), sources = new WeakMap(), parts = new WeakMap(), programs = [], byProgram = new WeakMap();
  const fresh = () => ({ t0: now(), draws: new Map(), page: new Map(), long: [], tasks: [], gaps: [], frames: 0, marks: [], held: 0 });
  let T = fresh(), textures = new WeakMap(), bytes = 0, most = 0, waiting = 0, timed = true;
  const cardOf = (gl) => { let c = cards.get(gl); if (!c) { cards.set(gl, (c = { gl, now: null, ext: gl.getExtension('EXT_disjoint_timer_query_webgl2'), beside: gl.getExtension('KHR_parallel_shader_compile'), left: [] })); all.push(c); } return c; }, all = [];
  /** Where the software is with its galaxy: the picture in hand, or the stage of the making. (Asked only once its 3D is there: the asking would make one, and that ask again.) */
  let there = false; const at = () => { if (!there) return 'the start'; let s = null; try { s = window.__mapmaker?.look6State?.(); } catch { /* not yet */ } if (!s) return 'none'; if (s.job) return `picture: ${s.job.split(' ')[0]}`; const w = s.waits, goal = /; (soft|draft|whole)/.exec(w)?.[1] ?? '', m = /making ([^;]*); /.exec(w)?.[1]; return m && !/ready \d/.test(w) ? `${goal}: ${m}` : /ready \d/.test(w) ? `${goal}: got ready` : 'other'; };
  const add = (map, key, ms, n = 1) => { const x = map.get(key); if (x) { x.ms += ms; x.n += n; x.most = Math.max(x.most, ms); } else map.set(key, { ms, n, most: ms }); };
  /** A drawing, timed by the card's own clock. */
  const drawn = (gl, name, units, f) => {
    if (!there && gl.canvas instanceof OffscreenCanvas) setTimeout(() => { there = true; }, 0);
    const c = cardOf(gl), t = now(), q = timed && c.ext ? own.createQuery.call(gl) : null; if (q) own.beginQuery.call(gl, c.ext.TIME_ELAPSED_EXT, q);
    f(); if (q) { own.endQuery.call(gl, c.ext.TIME_ELAPSED_EXT); const p = c.now, first = p && !p.used; if (p) p.used = true; c.left.push({ q, into: T, key: `${at()}|${name ?? (p ? p.id : '?')}`, units, first: first ? p : null }); waiting++; }
    add(T.page, 'drawing sent', now() - t);
  };
  const poll = () => {
    for (const c of all) {
      if (own.isContextLost.call(c.gl)) { waiting -= c.left.length; c.left = []; continue; }
      while (c.left.length) { const x = c.left[0]; if (!own.getQueryParameter.call(c.gl, x.q, c.gl.QUERY_RESULT_AVAILABLE)) break; const ms = own.getQueryParameter.call(c.gl, x.q, c.gl.QUERY_RESULT) / 1e6; own.deleteQuery.call(c.gl, x.q); c.left.shift(); waiting--; const m = x.into.draws, d = m.get(x.key); if (d) { d.ms += ms; d.n++; d.units += x.units; d.most = Math.max(d.most, ms); } else m.set(x.key, { ms, n: 1, units: x.units, most: ms }); if (x.first) x.first.first = ms; }
    }
    for (const p of programs) if (p.begun && !p.ready) { const c = p.card; if (own.isContextLost.call(c.gl)) p.ready = -1; else if (!c.beside || own.getProgramParameter.call(c.gl, p.p, c.beside.COMPLETION_STATUS_KHR)) p.ready = now() - p.begun; }
  };
  setInterval(poll, 50);
  P.shaderSource = function (s, src) { sources.set(s, src); return own.shaderSource.call(this, s, src); };
  P.attachShader = function (p, s) { const l = parts.get(p) ?? []; l.push(sources.get(s) ?? ''); parts.set(p, l); return own.attachShader.call(this, p, s); };
  P.linkProgram = function (p) { const t = now(); own.linkProgram.call(this, p); const l = parts.get(p) ?? [], x = { id: programs.length, p, card: cardOf(this), begun: t, link: now() - t, ready: 0, asked: 0, used: false, first: 0, sources: l }; programs.push(x); byProgram.set(p, x); add(T.page, 'program begun', now() - t); };
  P.getProgramParameter = function (p, what) { const t = now(), v = own.getProgramParameter.call(this, p, what), ms = now() - t; if (what === this.LINK_STATUS) { const x = byProgram.get(p); if (x) x.asked += ms; add(T.page, 'program waited for', ms); } return v; };
  P.useProgram = function (p) { cardOf(this).now = p ? byProgram.get(p) ?? null : null; return own.useProgram.call(this, p); };
  P.drawArrays = function (mode, first, n) { drawn(this, null, n, () => own.drawArrays.call(this, mode, first, n)); };
  P.drawArraysInstanced = function (mode, first, n, many) { drawn(this, null, n * many, () => own.drawArraysInstanced.call(this, mode, first, n, many)); };
  P.generateMipmap = function (t) { drawn(this, 'means of a body', 1, () => own.generateMipmap.call(this, t)); };
  for (const [k, name] of [['getBufferSubData', 'read back'], ['readPixels', 'reading asked'], ['texSubImage2D', 'numbers laid'], ['texSubImage3D', 'numbers laid'], ['bufferData', 'numbers laid'], ['texStorage2D', 'room asked'], ['texStorage3D', 'room asked'], ['getError', 'errors asked'], ['checkFramebufferStatus', 'frames asked'], ['compileShader', 'program begun'], ['clientWaitSync', 'fence asked'], ['getSyncParameter', 'fence asked'], ['finish', 'waited for all']]) { const f = own[k]; P[k] = function (...a) { const t = now(), v = f.apply(this, a); add(T.page, name, now() - t); return v; }; }
  // what the pictures take
  const cell = (gl, f) => new Map([[gl.R8, 1], [gl.RG8, 2], [gl.R16F, 2], [gl.RG16F, 4], [gl.RGBA16F, 8], [gl.R32F, 4], [gl.RGBA32F, 16], [gl.RG32UI, 8], [gl.RGBA16UI, 8], [gl.RGBA32UI, 16], [gl.R11F_G11F_B10F, 4]]).get(f) ?? 4, bound = new WeakMap(), hold = (gl, target, n) => { const t = bound.get(gl)?.get(target); if (!t) return; bytes += n - (textures.get(t) ?? 0); textures.set(t, n); most = Math.max(most, bytes); };
  P.bindTexture = function (target, t) { let m = bound.get(this); if (!m) bound.set(this, (m = new Map())); m.set(target, t); return own.bindTexture.call(this, target, t); };
  { const f = P.texStorage2D; P.texStorage2D = function (target, levels, format, w, h) { hold(this, target, w * h * cell(this, format)); return f.call(this, target, levels, format, w, h); }; }
  { const f = P.texStorage3D; P.texStorage3D = function (target, levels, format, w, h, d) { hold(this, target, w * h * d * cell(this, format) * (levels > 1 ? 1.15 : 1)); return f.call(this, target, levels, format, w, h, d); }; }
  P.deleteTexture = function (t) { if (t) { bytes -= textures.get(t) ?? 0; textures.delete(t); } return own.deleteTexture.call(this, t); };
  // the workers
  const Plain = window.Worker; window.Worker = class extends Plain {
    constructor(...a) { super(...a); this.addEventListener('message', (e) => { const d = e.data, x = this.b8; if (x && d?.id === x.id && (d.type === 'done' || d.type === 'error')) { x.into.tasks.push([x.task, Math.round(x.t - x.into.t0), Math.round(now() - x.t)]); this.b8 = null; } }); }
    postMessage(m, ...a) { const t = now(); super.postMessage(m, ...a); if (m?.type === 'run') this.b8 = { id: m.id, task: m.task, t, into: T }; add(T.page, 'work handed to workers', now() - t); }
  };
  // how long the page stands still
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.long.push([Math.round(e.startTime - T.t0), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: false }); } catch { /* not told here */ }
  let last = 0; const frame = (t) => { if (last) { const g = t - last; T.frames++; if (g > 50) T.gaps.push([Math.round(last - T.t0), Math.round(g)]); } last = t; requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  // how many pictures a program reads (Direct3D gives sixteen at most)
  const READS = new Set([0x8b5e, 0x8b5f, 0x8b60, 0x8b62, 0x8dc1, 0x8dc4, 0x8dca, 0x8dcb, 0x8dcf, 0x8dd2, 0x8dd3, 0x8dd7]), reads = (x) => { const gl = x.card.gl; let n = 0; if (own.isContextLost.call(gl) || !own.getProgramParameter.call(gl, x.p, gl.LINK_STATUS)) return -1; for (let i = own.getProgramParameter.call(gl, x.p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = own.getActiveUniform.call(gl, x.p, i); if (u && READS.has(u.type)) n += u.size; } return n; };
  window.__b8 = {
    /** Starts again; how many timings are still on their way. */
    start() { T = fresh(); most = bytes; }, waiting: () => waiting, mark(name) { T.marks.push([name, Math.round(now() - T.t0)]); }, timing(v) { timed = v; }, timers: () => all.map((c) => !!c.ext),
    take() {
      poll(); const m = performance.memory;
      return { ms: now() - T.t0, draws: [...T.draws].map(([k, v]) => [k, v.ms, v.n, v.units, v.most]), page: [...T.page].map(([k, v]) => [k, v.ms, v.n, v.most]), long: T.long, gaps: T.gaps, frames: T.frames, tasks: T.tasks, marks: T.marks, card: { now: bytes / 1e6, most: most / 1e6 }, page_mb: m ? m.usedJSHeapSize / 1e6 : 0, at: at() };
    },
    programs() { return programs.map((p) => ({ id: p.id, begun: p.begun - T.t0, link: p.link, ready: p.ready, asked: p.asked, first: p.first, used: p.used, sources: p.sources, reads: reads(p) })); },
    renderer() { const c = all[0]; if (!c) return ''; const i = c.gl.getExtension('WEBGL_debug_renderer_info'); return String(own.getParameter.call(c.gl, i ? i.UNMASKED_RENDERER_WEBGL : c.gl.RENDERER)); },
  };
})();
