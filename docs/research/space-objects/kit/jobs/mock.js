// What the mock-ups lay over the page: a clear canvas over the map, the app's own lettering, its rows and panels made anew.
window.mock = (() => {
  const over = (el, below) => { const r = el.getBoundingClientRect(), c = document.createElement('canvas'); c.className = 'mock-over'; c.width = Math.round(r.width); c.height = Math.round(r.height);
    Object.assign(c.style, { position: 'absolute', left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none' }); el.after(c); const g = c.getContext('2d'); g.translate(-r.left, -r.top); return g; };   // (drawn in the page's own points)
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const name = (g, text, x, y, o = {}) => { g.save(); g.font = `${o.weight ?? 500} ${o.size ?? 11}px Inter, "Segoe UI", sans-serif`; g.textAlign = o.align ?? 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = o.ring ?? 'rgba(4,8,14,0.92)'; g.lineWidth = o.wide ?? 3; g.strokeText(text, x, y); g.fillStyle = o.ink ?? '#e6ecf4'; g.fillText(text, x, y); g.restore(); };
  const html = (s) => { const d = document.createElement('div'); d.innerHTML = s.trim(); return d.firstElementChild; };
  const calm = () => { for (const e of document.querySelectorAll('header *, .topbar *, nav *, button *, button')) if (!e.childElementCount && e.textContent.trim() === 'Objects') e.textContent = 'My project'; };
  const clean = () => document.querySelectorAll('.mock-over,.mock-add').forEach((e) => e.remove());
  const dot = (kind) => ({ hole: 'background:#000;box-shadow:0 0 0 1.5px #a9c0ff', quasar: 'background:#fff;box-shadow:0 0 0 2px #6f95ff', pulsar: 'background:#cfe0ff;box-shadow:0 0 0 1.5px #4f7fd6' }[kind] ?? `background:${kind}`);
  calm(); return { over, img, name, html, clean, dot };
})();
