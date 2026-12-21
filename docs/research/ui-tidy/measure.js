// Runs inside the page: measures what is on the screen now (D654, the tidy-up plan). Returns counts and examples:
// text sizes, button looks, clickable things that are not buttons, text too near a line, words off-centre in their
// buttons, cut off, over other words, faint; the left edges of text per panel; boxes inside boxes. Nothing is changed.
(() => {
  const W = innerWidth, H = innerHeight;
  const vis = (el) => {
    if (!(el instanceof Element)) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  const parseColor = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parseColor(getComputedStyle(e).backgroundColor); if (c && c.a > 0.9) return c; } return { r: 29, g: 29, b: 29, a: 1 }; };
  const short = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 40);
  const R = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  const label = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;

  // Text pieces on screen: each text node's box (one per line it takes).
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || !vis(el) || el.closest('svg,canvas,script,style,noscript')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue;
      texts.push({ el, r, s: short(n.nodeValue) });
    }
  }
  const sizes = {}, weights = {}, colours = {};
  for (const t of texts) {
    const cs = getComputedStyle(t.el);
    sizes[cs.fontSize] = (sizes[cs.fontSize] ?? 0) + 1;
    weights[cs.fontWeight] = (weights[cs.fontWeight] ?? 0) + 1;
    colours[cs.color] = (colours[cs.color] ?? 0) + 1;
  }

  // Things that can be clicked: real controls, and boxes that only look or act clickable.
  const all = [...document.querySelectorAll('body *')].filter(vis);
  const REAL = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'SUMMARY', 'LABEL', 'OPTION', 'TEXTAREA']);
  const roleOk = (el) => /^(button|tab|menuitem|menuitemcheckbox|menuitemradio|checkbox|radio|option|link|switch|slider|treeitem|row)$/.test(el.getAttribute('role') ?? '') && el.tabIndex >= 0;
  const clickable = all.filter((el) => getComputedStyle(el).cursor === 'pointer' && !(el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer' && !REAL.has(el.tagName)));
  const fake = clickable.filter((el) => !REAL.has(el.tagName) && !roleOk(el) && !el.closest('button,a,label,summary,[role=button],[role=tab],[role=menuitem],[role=option]'));
  const smallHit = clickable.filter((el) => { const r = el.getBoundingClientRect(); return (r.width < 20 || r.height < 20) && !(el.tagName === 'A' && getComputedStyle(el).display === 'inline'); });

  // Button looks: each a set of size, type, edge, corners, fill.
  const buttons = all.filter((el) => el.tagName === 'BUTTON' || el.getAttribute('role') === 'button' || el.getAttribute('role') === 'tab');
  const looks = {};
  for (const b of buttons) {
    const cs = getComputedStyle(b), r = b.getBoundingClientRect();
    const k = [Math.round(r.height) + 'px high', cs.fontSize, 'w' + cs.fontWeight, cs.borderTopWidth + ' ' + (cs.borderTopStyle === 'none' ? 'no edge' : cs.borderTopColor), 'r' + cs.borderTopLeftRadius, cs.backgroundColor].join(' | ');
    (looks[k] ??= []).push(short(b.innerText || b.getAttribute('aria-label') || ''));
  }

  // Text too near a line: a text's distance to the visible edges of the box it sits in.
  const edged = new Map();
  const edgesOf = (el) => {
    if (edged.has(el)) return edged.get(el);
    const cs = getComputedStyle(el), bg = bgOf(el.parentElement ?? el);
    const side = (w, st, c) => { const col = parseColor(c); return parseFloat(w) >= 1 && st !== 'none' && col && col.a > 0.25 && Math.abs(lum(col) - lum(bg)) > 0.01; };
    const e = { t: side(cs.borderTopWidth, cs.borderTopStyle, cs.borderTopColor), b: side(cs.borderBottomWidth, cs.borderBottomStyle, cs.borderBottomColor), l: side(cs.borderLeftWidth, cs.borderLeftStyle, cs.borderLeftColor), r: side(cs.borderRightWidth, cs.borderRightStyle, cs.borderRightColor) };
    const any = e.t || e.b || e.l || e.r ? e : null; edged.set(el, any); return any;
  };
  const cramped = [];
  for (const t of texts) {
    let box = null;
    for (let e = t.el; e && e !== document.body; e = e.parentElement) { if (edgesOf(e)) { box = e; break; } }
    if (!box) continue;
    const e = edgesOf(box), br = box.getBoundingClientRect(), cs = getComputedStyle(box);
    const inner = { l: br.left + parseFloat(cs.borderLeftWidth), r: br.right - parseFloat(cs.borderRightWidth), t: br.top + parseFloat(cs.borderTopWidth), b: br.bottom - parseFloat(cs.borderBottomWidth) };
    const d = [];
    if (e.l) d.push(t.r.left - inner.l); if (e.r) d.push(inner.r - t.r.right); if (e.t) d.push(t.r.top - inner.t); if (e.b) d.push(inner.b - t.r.bottom);
    const near = Math.min(...d);
    if (near < 3) cramped.push({ s: t.s, near: Math.round(near * 10) / 10, box: label(box), rect: R(br), text: R(t.r) });
  }

  // Off-centre words in buttons, tabs and boxes of one line: room above against room below.
  const offCentre = [];
  for (const b of buttons) {
    const ts = texts.filter((t) => b.contains(t.el));
    if (ts.length !== 1) continue;
    const br = b.getBoundingClientRect(), t = ts[0].r;
    if (br.height > 48) continue;
    const above = t.top - br.top, below = br.bottom - t.bottom;
    if (Math.abs(above - below) >= 2) offCentre.push({ s: ts[0].s, above: Math.round(above * 10) / 10, below: Math.round(below * 10) / 10, rect: R(br) });
  }

  // Words cut off at a box's edge with no "…", and words over other words.
  const clipped = all.filter((el) => { const cs = getComputedStyle(el); return (cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== 'ellipsis' && el.innerText && el.innerText.trim() && el.children.length === 0; })
    .map((el) => ({ s: short(el.innerText), box: label(el), rect: R(el.getBoundingClientRect()) }));
  const overlaps = [];
  const cell = 64, grid = new Map();
  texts.forEach((t, i) => { for (let gx = Math.floor(t.r.left / cell); gx <= Math.floor(t.r.right / cell); gx++) for (let gy = Math.floor(t.r.top / cell); gy <= Math.floor(t.r.bottom / cell); gy++) { const k = gx + ',' + gy; (grid.get(k) ?? grid.set(k, []).get(k)).push(i); } });
  const seen = new Set();
  for (const ids of grid.values()) for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const p = texts[ids[a]], q = texts[ids[b]];
    if (p.el === q.el || p.el.contains(q.el) || q.el.contains(p.el)) continue;
    const ox = Math.min(p.r.right, q.r.right) - Math.max(p.r.left, q.r.left), oy = Math.min(p.r.bottom, q.r.bottom) - Math.max(p.r.top, q.r.top);
    if (ox > 2 && oy > 3) { const k = ids[a] + '-' + ids[b]; if (!seen.has(k)) { seen.add(k); overlaps.push({ a: p.s, b: q.s, rect: R({ left: Math.min(p.r.left, q.r.left), top: Math.min(p.r.top, q.r.top), width: Math.max(p.r.right, q.r.right) - Math.min(p.r.left, q.r.left), height: Math.max(p.r.bottom, q.r.bottom) - Math.min(p.r.top, q.r.top) }) }); } }
  }

  // Faint words: contrast against what is behind them below 4.5 : 1 (small text).
  const faint = [];
  for (const t of texts) {
    const cs = getComputedStyle(t.el), c = parseColor(cs.color); if (!c) continue;
    const bg = bgOf(t.el), fg = { r: c.r * c.a + bg.r * (1 - c.a), g: c.g * c.a + bg.g * (1 - c.a), b: c.b * c.a + bg.b * (1 - c.a) };
    const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 4.5 && parseFloat(cs.fontSize) < 18 && !t.el.closest('button:disabled,[aria-disabled=true]')) faint.push({ s: t.s, ratio: Math.round(ratio * 10) / 10, rect: R(t.r) });
  }

  // Left edges of text in each side panel: a tidy panel has a few.
  const panels = [...document.querySelectorAll('[data-testid^="dock-stack-"]')].filter(vis).map((p) => {
    const xs = {};
    for (const t of texts) if (p.contains(t.el)) { const x = Math.round(t.r.left - p.getBoundingClientRect().left); xs[x] = (xs[x] ?? 0) + 1; }
    const keys = Object.keys(xs);
    return { panel: p.getAttribute('data-testid'), leftEdges: keys.length, once: keys.filter((k) => xs[k] === 1).length, lines: Object.values(xs).reduce((a, b) => a + b, 0) };
  });

  // Boxes inside boxes: how deep the drawn frames go.
  let deepest = 0; const deep = [];
  for (const el of all) { if (!edgesOf(el)) continue; let d = 0; for (let e = el; e; e = e.parentElement) if (edgesOf(e)) d++; if (d > deepest) deepest = d; if (d >= 4) deep.push({ box: label(el), depth: d, rect: R(el.getBoundingClientRect()) }); }
  const lines = all.filter((el) => edgesOf(el)).length;

  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return {
    size: [W, H], textPieces: texts.length,
    textSizes: top(sizes), textWeights: top(weights), textColours: top(colours).length,
    clickable: clickable.length, fakeButtons: fake.length, fakeExamples: fake.slice(0, 40).map((el) => ({ s: short(el.innerText || el.getAttribute('title') || ''), box: label(el), rect: R(el.getBoundingClientRect()) })),
    smallHit: smallHit.length,
    buttonLooks: Object.keys(looks).length, looks: Object.entries(looks).sort((a, b) => b[1].length - a[1].length).slice(0, 30).map(([k, v]) => [k, v.length, v.slice(0, 4)]),
    cramped: cramped.length, crampedExamples: cramped.slice(0, 60),
    offCentre: offCentre.length, offCentreExamples: offCentre.slice(0, 40),
    clipped: clipped.length, clippedExamples: clipped.slice(0, 20),
    overlaps: overlaps.length, overlapExamples: overlaps.slice(0, 20),
    faint: faint.length, faintExamples: faint.slice(0, 30),
    panels, framed: lines, framesDeepest: deepest, deepExamples: deep.slice(0, 10),
  };
})()
