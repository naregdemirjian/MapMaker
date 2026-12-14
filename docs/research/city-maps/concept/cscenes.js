'use strict';
/* global makeCity, drawCity, LOOKS, viewAround, View */
const Q = new URLSearchParams(location.search);
const DPR = Number(Q.get('dpr') ?? 1);
const root = () => document.getElementById('root');
function canvas(w, h, parent, extra = '') { const c = document.createElement('canvas'); c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); c.style.width = w + 'px'; c.style.height = h + 'px'; if (extra) c.style.cssText += extra; (parent ?? root()).appendChild(c); const ctx = c.getContext('2d'); ctx.scale(DPR, DPR); return { c, ctx }; }
const el = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const scene = (id, cls, w, h) => { const s = el('div', 'scene ' + cls); s.id = id; s.style.width = w + 'px'; if (h) s.style.height = h + 'px'; root().appendChild(s); return s; };
const SCENES = {};
SCENES.t1 = (C) => { const s = scene('t1', '', 1440, 900); const { ctx } = canvas(1440, 900, s); drawCity(ctx, C, View(0, 0, 1440, 900, 1440 / 24000), LOOKS.atlas, { profile: true }); };
SCENES.t2 = (C) => { const s = scene('t2', '', 1440, 900); const { ctx } = canvas(1440, 900, s); drawCity(ctx, C, viewAround([12300, 10000], 6000, 1440, 900), LOOKS.atlas); };
SCENES.t3 = (C) => { const s = scene('t3', '', 1440, 900); const { ctx } = canvas(1440, 900, s); drawCity(ctx, C, viewAround([12000, 10500], 1300, 1440, 900), LOOKS.atlas); };
SCENES.t5 = (C) => { const s = scene('t5', '', 1440, 900); const { ctx } = canvas(1440, 900, s); drawCity(ctx, C, viewAround([20500, 5200], 2400, 1440, 900), LOOKS.atlas, { profile: true }); };
SCENES.t6 = (C) => { const s = scene('t6', '', 1440, 900); const { ctx } = canvas(1440, 900, s); drawCity(ctx, C, viewAround([3200, 9300], 2400, 1440, 900), LOOKS.atlas); };
SCENES.t7 = (C) => { const s = scene('t7', '', 1440, 900); s.style.display = 'grid'; s.style.gridTemplateColumns = '1fr 1fr'; for (const y of [1920, 1970, 2026, 2080]) { const { ctx } = canvas(720, 450, s); drawCity(ctx, C, View(0, 0, 720, 450, 720 / 24000), LOOKS.atlas, { year: y, profile: true }); } };
SCENES.t8 = (C) => { const s = scene('t8', '', 1440, 1350); s.style.display = 'grid'; s.style.gridTemplateColumns = '1fr 1fr 1fr'; for (const k of ['clean', 'night', 'heights', 'zoning', 'figure', 'transit', 'neon', 'blueprint', 'atlas']) { const { ctx } = canvas(480, 450, s); drawCity(ctx, C, viewAround([12600, 10300], 2600, 480, 450), LOOKS[k], { profile: true }); } };
SCENES.t4 = (C) => { const s = scene('t4', '', 1440, 900); const { ctx } = canvas(1440, 900, s); drawCity(ctx, C, viewAround([7200, 6800], 2400, 1440, 900), LOOKS.atlas); };
(async () => {
  await new Promise((r) => (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', r) : r()));
  try {
    const t = performance.now();
    const C = makeCity(7); window.CITY = C;
    console.log('city made in', ((performance.now() - t) / 1000).toFixed(1), 's', JSON.stringify(C.stats));
    for (const n of (Q.get('scene') ?? 't1').split(',')) { const t2 = performance.now(); SCENES[n](C); console.log('scene', n, ((performance.now() - t2) / 1000).toFixed(1), 's'); }
    await document.fonts.ready;
    window.READY = true;
  } catch (e) { console.log('ERROR', e.stack); window.READY = false; }
})();
