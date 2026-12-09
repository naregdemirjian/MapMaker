// (D363) The page that shows a zoomable picture: one file beside the picture's tiles, opened in any web browser, with
// nothing on it but the picture. It starts with the whole picture in the window; the wheel, a pinch, a double click or
// the + and − keys zoom (as far as four screen pixels to a pixel of the picture), dragging or the arrow keys move it,
// 0 shows it whole again. Only the tiles in view are loaded, at the scale the window shows; coarser ones are drawn
// under them while they come. A short note on how to zoom fades after a few seconds. Needs nothing from the internet.

export interface ZoomViewerOptions {
  title: string;
  width: number;
  height: number;
  tile: number;
  /** Scales: level 0 is one pixel, level `levels − 1` the picture's own. */
  levels: number;
  type: string;
  /** The tiles' folder, beside the page. */
  folder: string;
  credits: string[];
  software: string;
}

const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The page, as text. */
export function zoomViewerPage(o: ZoomViewerOptions): string {
  const config = JSON.stringify({ width: o.width, height: o.height, tile: o.tile, levels: o.levels, type: o.type, folder: o.folder }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<meta name="generator" content="${html(o.software)}">
${o.credits.length ? `<meta name="description" content="${html(`Map data: ${o.credits.join(' · ')}`)}">\n` : ''}<title>${html(o.title)}</title>
<style>
html, body { margin: 0; height: 100%; overflow: hidden; background: #15171a; }
canvas { display: block; width: 100vw; height: 100vh; touch-action: none; cursor: grab; }
canvas.moving { cursor: grabbing; }
#note { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 6px 14px; border-radius: 6px;
  background: rgba(0, 0, 0, 0.6); color: #eee; font: 14px "Segoe UI", system-ui, sans-serif; pointer-events: none;
  transition: opacity 1s; }
#note.gone { opacity: 0; }
</style>
</head>
<body>
<canvas id="view"></canvas>
<div id="note">Scroll or pinch to zoom · drag to move · 0 to see it whole</div>
<script>
(() => {
  const P = ${config};
  const top = P.levels - 1;
  const canvas = document.getElementById('view'), ctx = canvas.getContext('2d');
  let dpr = 1, W = 1, H = 1;
  // The view: the picture's pixel at the window's top left (x, y) and device pixels to a picture pixel (s).
  let x = 0, y = 0, s = 1, fit = 1;
  const levelSize = (l) => { const k = 2 ** (top - l); return [Math.ceil(P.width / k), Math.ceil(P.height / k)]; };
  // The coarsest scale loaded whole at the start (drawn under everything): at most about 1,024 pixels.
  let base = 0;
  while (base < top && Math.max(...levelSize(base + 1)) <= 1024) base++;
  const tiles = new Map();
  let loading = 0, wanted = [], drawn = false, clock = 0;
  const key = (l, c, r) => l + '/' + c + '_' + r;
  function tileOf(l, c, r) {
    const k = key(l, c, r);
    let t = tiles.get(k);
    if (!t) { t = { l, c, r, img: null, ready: false, used: 0, asked: false }; tiles.set(k, t); }
    t.used = ++clock;
    return t;
  }
  function load(t) {
    t.asked = true; loading++;
    const img = new Image();
    img.onload = () => { t.img = img; t.ready = true; loading--; pump(); ask(); };
    img.onerror = () => { loading--; pump(); };
    img.src = P.folder + '/' + t.l + '/' + t.c + '_' + t.r + '.' + P.type;
  }
  function pump() { while (loading < 8 && wanted.length) { const t = wanted.shift(); if (!t.asked) load(t); } }
  function trim() {
    if (tiles.size < 1200) return;
    const old = [...tiles.values()].filter((t) => t.l > base && t.ready).sort((a, b) => a.used - b.used);
    for (const t of old.slice(0, tiles.size - 900)) tiles.delete(key(t.l, t.c, t.r));
  }
  // The tiles of a scale in view (columns and rows), and where they go.
  function inView(l) {
    const f = 2 ** (top - l), [lw, lh] = levelSize(l), T = P.tile;
    const c0 = Math.max(0, Math.floor(x / f / T)), r0 = Math.max(0, Math.floor(y / f / T));
    const c1 = Math.min(Math.ceil(lw / T) - 1, Math.floor((x + W / s) / f / T)), r1 = Math.min(Math.ceil(lh / T) - 1, Math.floor((y + H / s) / f / T));
    return { f, lw, lh, c0, r0, c1, r1 };
  }
  // The scale the window shows: its pixels no smaller than the screen's.
  const shownLevel = () => Math.max(0, Math.min(top, top + Math.ceil(Math.log2(s) - 1e-9)));
  function draw() {
    drawn = false;
    ctx.fillStyle = '#15171a';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const want = shownLevel();
    for (let l = Math.min(base, want); l <= want; l++) {
      if (l < want && l !== base && l < want - 4) continue;
      const v = inView(l), T = P.tile;
      for (let r = v.r0; r <= v.r1; r++) for (let c = v.c0; c <= v.c1; c++) {
        const t = tiles.get(key(l, c, r));
        if (!t || !t.ready) continue;
        t.used = ++clock;
        const px0 = c * T * v.f, py0 = r * T * v.f, px1 = Math.min(P.width, (c * T + t.img.width) * v.f), py1 = Math.min(P.height, (r * T + t.img.height) * v.f);
        const X0 = Math.round((px0 - x) * s), Y0 = Math.round((py0 - y) * s), X1 = Math.round((px1 - x) * s), Y1 = Math.round((py1 - y) * s);
        if (X1 > X0 && Y1 > Y0) ctx.drawImage(t.img, X0, Y0, X1 - X0, Y1 - Y0);
      }
    }
  }
  function ask() {
    const want = shownLevel(), v = inView(want), T = P.tile, list = [];
    const cx = (x + W / s / 2) / v.f / T, cy = (y + H / s / 2) / v.f / T;
    for (let r = v.r0; r <= v.r1; r++) for (let c = v.c0; c <= v.c1; c++) { const t = tileOf(want, c, r); if (!t.asked) list.push([(c + 0.5 - cx) ** 2 + (r + 0.5 - cy) ** 2, t]); }
    list.sort((a, b) => a[0] - b[0]);
    wanted = list.map((e) => e[1]);
    pump(); trim(); later();
  }
  function later() { if (!drawn) { drawn = true; requestAnimationFrame(draw); } }
  // Kept in the window: the picture never leaves it wholly.
  function hold() {
    s = Math.min(Math.max(s, fit * 0.5), 4);
    const vw = W / s, vh = H / s;
    x = P.width <= vw ? (P.width - vw) / 2 : Math.min(Math.max(x, -vw * 0.25), P.width - vw * 0.75);
    y = P.height <= vh ? (P.height - vh) / 2 : Math.min(Math.max(y, -vh * 0.25), P.height - vh * 0.75);
  }
  function whole() { s = fit; x = (P.width - W / s) / 2; y = (P.height - H / s) / 2; hold(); ask(); }
  function resize(first) {
    const cx = x + W / s / 2, cy = y + H / s / 2;
    dpr = window.devicePixelRatio || 1;
    W = canvas.width = Math.round(innerWidth * dpr); H = canvas.height = Math.round(innerHeight * dpr);
    fit = Math.min(W / P.width, H / P.height);
    if (first) return whole();
    x = cx - W / s / 2; y = cy - H / s / 2; hold(); ask();
  }
  // Zoom by k about a point of the window (device pixels).
  function zoom(k, px, py) {
    const ax = x + px / s, ay = y + py / s;
    s *= k; hold();
    x = ax - px / s; y = ay - py / s; hold(); ask();
  }
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    zoom(Math.exp(-d * 0.0022), e.clientX * dpr, e.clientY * dpr);
  }, { passive: false });
  const pointers = new Map();
  let pinch = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); canvas.classList.add('moving'); pinch = null; });
  canvas.addEventListener('pointermove', (e) => {
    const was = pointers.get(e.pointerId);
    if (!was) return;
    const now = [e.clientX, e.clientY];
    if (pointers.size === 1) { x -= ((now[0] - was[0]) * dpr) / s; y -= ((now[1] - was[1]) * dpr) / s; hold(); ask(); }
    pointers.set(e.pointerId, now);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (pinch) { x -= ((m[0] - pinch.m[0]) * dpr) / s; y -= ((m[1] - pinch.m[1]) * dpr) / s; zoom(d / pinch.d, m[0] * dpr, m[1] * dpr); }
      pinch = { d, m };
    }
  });
  const up = (e) => { pointers.delete(e.pointerId); pinch = null; if (!pointers.size) canvas.classList.remove('moving'); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('dblclick', (e) => zoom(e.shiftKey ? 0.5 : 2, e.clientX * dpr, e.clientY * dpr));
  addEventListener('keydown', (e) => {
    const step = 0.2 * Math.min(W, H) / s;
    if (e.key === '+' || e.key === '=') zoom(1.5, W / 2, H / 2);
    else if (e.key === '-' || e.key === '_') zoom(1 / 1.5, W / 2, H / 2);
    else if (e.key === '0') whole();
    else if (e.key === 'ArrowLeft') { x -= step; hold(); ask(); }
    else if (e.key === 'ArrowRight') { x += step; hold(); ask(); }
    else if (e.key === 'ArrowUp') { y -= step; hold(); ask(); }
    else if (e.key === 'ArrowDown') { y += step; hold(); ask(); }
  });
  addEventListener('resize', () => resize(false));
  // The coarse scale first, whole.
  const [bw, bh] = levelSize(base);
  for (let r = 0; r * P.tile < bh; r++) for (let c = 0; c * P.tile < bw; c++) load(tileOf(base, c, r));
  resize(true);
  setTimeout(() => document.getElementById('note').classList.add('gone'), 4000);
  window.__zoom = { get view() { return { x, y, s, level: shownLevel(), W, H }; }, zoom, whole, tiles };
})();
</script>
</body>
</html>
`;
}
