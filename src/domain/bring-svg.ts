// Bringing in an SVG drawing (the flat maps' later list, step 2): its shapes as map things. Our own small reader, no
// library, so that the same code runs in the page and in Node's tests: an XML reader, paths with every command
// (curves and arcs cut into short straight pieces), rectangles, circles, ellipses, lines, polylines and polygons,
// text, embedded pictures and `use`; transforms, inherited styles and the simple class rules Illustrator writes.
// Layers are Inkscape's layers, else the drawing's top groups (as Illustrator writes its layers).
import type { Brought, BroughtLayer, BroughtShape } from './flat-bring.ts';

// ------------------------------------------------------------------------------------------------ XML

export interface XNode { tag: string; attrs: Record<string, string>; kids: XNode[]; /** For a text node ('#text'): its words. */ text?: string }

const ENT: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: '\u00a0' };
export function unEntity(s: string): string {
  if (!s.includes('&')) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
    return ENT[e] ?? m;
  });
}

/** An XML document as a tree (a forgiving reader: what it cannot make sense of it passes over). */
export function parseXml(s: string): XNode {
  const root: XNode = { tag: '#root', attrs: {}, kids: [] };
  const stack: XNode[] = [root];
  let i = 0;
  const top = () => stack[stack.length - 1];
  const ATTR = /([^\s=/>]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) { addText(top(), s.slice(i)); break; }
    if (lt > i) addText(top(), s.slice(i, lt));
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt + 4); i = e < 0 ? s.length : e + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt + 9); const body = s.slice(lt + 9, e < 0 ? s.length : e); top().kids.push({ tag: '#text', attrs: {}, kids: [], text: body }); i = e < 0 ? s.length : e + 3; continue; }
    if (s.startsWith('<?', lt)) { const e = s.indexOf('?>', lt + 2); i = e < 0 ? s.length : e + 2; continue; }
    if (s.startsWith('<!', lt)) {
      // (A DOCTYPE, perhaps with its own list in brackets.)
      let j = lt + 2, depth = 0;
      for (; j < s.length; j++) { const ch = s[j]; if (ch === '[') depth++; else if (ch === ']') depth--; else if (ch === '>' && depth <= 0) break; }
      i = j + 1; continue;
    }
    // A tag: its end is the first '>' outside quotes.
    let j = lt + 1, q = '';
    for (; j < s.length; j++) { const ch = s[j]; if (q) { if (ch === q) q = ''; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '>') break; }
    const body = s.slice(lt + 1, j);
    i = j + 1;
    if (body[0] === '/') {
      const name = body.slice(1).trim();
      // (Closes the nearest open element of that name; a stray end tag is passed over.)
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; }
      continue;
    }
    const self = body.endsWith('/');
    const inner = self ? body.slice(0, -1) : body;
    const m = /^\s*([^\s/>]+)/.exec(inner);
    if (!m) continue;
    const node: XNode = { tag: m[1], attrs: {}, kids: [] };
    ATTR.lastIndex = m[0].length;
    for (let a = ATTR.exec(inner); a; a = ATTR.exec(inner)) node.attrs[a[1]] = unEntity(a[2] ?? a[3] ?? a[4] ?? '');
    top().kids.push(node);
    if (!self) stack.push(node);
  }
  return root;
}
function addText(n: XNode, t: string): void { if (t) n.kids.push({ tag: '#text', attrs: {}, kids: [], text: unEntity(t) }); }

/** An element's name without its namespace ("svg:path" is "path"). */
const local = (tag: string) => { const k = tag.indexOf(':'); return k < 0 ? tag : tag.slice(k + 1); };

// ------------------------------------------------------------------------------------------------ transforms

/** [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f. */
export type Mat = [number, number, number, number, number, number];
export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];
/** m after n: n applied first. */
export const mul = (m: Mat, n: Mat): Mat => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
const nums = (s: string) => (s.match(NUM) ?? []).map(Number);
/** An SVG transform list as one matrix. */
export function parseTransform(s: string | undefined): Mat {
  let m: Mat = IDENTITY;
  if (!s) return m;
  for (const t of s.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const v = nums(t[2]);
    let n: Mat = IDENTITY;
    switch (t[1]) {
      case 'matrix': if (v.length >= 6) n = [v[0], v[1], v[2], v[3], v[4], v[5]]; break;
      case 'translate': n = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0]; break;
      case 'scale': n = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0]; break;
      case 'rotate': {
        const a = ((v[0] ?? 0) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
        n = [c, sn, -sn, c, 0, 0];
        if (v.length >= 3) n = mul(mul([1, 0, 0, 1, v[1], v[2]], n), [1, 0, 0, 1, -v[1], -v[2]]);
        break;
      }
      case 'skewX': n = [1, 0, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 1, 0, 0]; break;
      case 'skewY': n = [1, Math.tan(((v[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0]; break;
    }
    m = mul(m, n);
  }
  return m;
}
const scaleOf = (m: Mat) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;

// ------------------------------------------------------------------------------------------------ path data

export interface SubPath { pts: number[]; closed: boolean }
/** Path data as straight pieces: curves cut into 16 (quadratics 12), arcs into pieces of 10° at most. */
export function parsePath(d: string): SubPath[] {
  const out: SubPath[] = [];
  let i = 0, cmd = '', cur = null as SubPath | null;
  let x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, last = '';
  const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
  const num = (): number | null => {
    skip();
    NUM.lastIndex = i;
    const m = NUM.exec(d);
    if (!m || m.index !== i) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  const flag = (): number | null => { skip(); const ch = d[i]; if (ch === '0' || ch === '1') { i++; return Number(ch); } return null; };
  const start = (px: number, py: number) => { cur = { pts: [px, py], closed: false }; out.push(cur); };
  const to = (px: number, py: number) => { if (!cur) start(x, y); cur!.pts.push(px, py); };
  while (i < d.length) {
    skip();
    if (i >= d.length) break;
    if (/[a-zA-Z]/.test(d[i])) cmd = d[i++];
    else if (!cmd) { i++; continue; }
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') {
      if (cur) { cur.closed = true; x = sx; y = sy; cur = null; }
      last = 'Z'; cmd = ''; continue;
    }
    if (C === 'M') {
      const a = num(), b = num();
      if (a === null || b === null) { cmd = ''; continue; }
      x = ox + a; y = oy + b; sx = x; sy = y; start(x, y);
      cmd = rel ? 'l' : 'L'; last = 'M'; continue;
    }
    if (C === 'L') { const a = num(), b = num(); if (a === null || b === null) { cmd = ''; continue; } x = ox + a; y = oy + b; to(x, y); last = 'L'; continue; }
    if (C === 'H') { const a = num(); if (a === null) { cmd = ''; continue; } x = ox + a; to(x, y); last = 'L'; continue; }
    if (C === 'V') { const a = num(); if (a === null) { cmd = ''; continue; } y = oy + a; to(x, y); last = 'L'; continue; }
    if (C === 'C' || C === 'S') {
      let x1: number, y1: number;
      if (C === 'C') { const a = num(), b = num(); if (a === null || b === null) { cmd = ''; continue; } x1 = ox + a; y1 = oy + b; } else { x1 = last === 'C' ? 2 * x - cx : x; y1 = last === 'C' ? 2 * y - cy : y; }
      const a2 = num(), b2 = num(), a3 = num(), b3 = num();
      if (a2 === null || b2 === null || a3 === null || b3 === null) { cmd = ''; continue; }
      const x2 = ox + a2, y2 = oy + b2, x3 = ox + a3, y3 = oy + b3;
      if (!cur) start(x, y);
      for (let k = 1; k <= 16; k++) { const t = k / 16, u = 1 - t; cur!.pts.push(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3); }
      cx = x2; cy = y2; x = x3; y = y3; last = 'C'; continue;
    }
    if (C === 'Q' || C === 'T') {
      let x1: number, y1: number;
      if (C === 'Q') { const a = num(), b = num(); if (a === null || b === null) { cmd = ''; continue; } x1 = ox + a; y1 = oy + b; } else { x1 = last === 'Q' ? 2 * x - qx : x; y1 = last === 'Q' ? 2 * y - qy : y; }
      const a2 = num(), b2 = num();
      if (a2 === null || b2 === null) { cmd = ''; continue; }
      const x2 = ox + a2, y2 = oy + b2;
      if (!cur) start(x, y);
      for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; cur!.pts.push(u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2); }
      qx = x1; qy = y1; x = x2; y = y2; last = 'Q'; continue;
    }
    if (C === 'A') {
      const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag(), a = num(), b = num();
      if (rx === null || ry === null || rot === null || large === null || sweep === null || a === null || b === null) { cmd = ''; continue; }
      const x2 = ox + a, y2 = oy + b;
      if (!cur) start(x, y);
      arcPoints(x, y, rx, ry, rot, !!large, !!sweep, x2, y2, cur!.pts);
      x = x2; y = y2; last = 'A'; continue;
    }
    // (A command nobody knows: the rest of the path is passed over.)
    break;
  }
  return out.filter((p) => p.pts.length >= 4 || p.closed);
}

/** An elliptical arc from (x1, y1) to (x2, y2), as SVG gives it (the endpoints' form), pushed onto `out` as points. */
function arcPoints(x1: number, y1: number, rx: number, ry: number, rotDeg: number, large: boolean, sweep: boolean, x2: number, y2: number, out: number[]): void {
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!rx || !ry || (x1 === x2 && y1 === y2)) { out.push(x2, y2); return; }
  const phi = (rotDeg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const k = Math.sqrt(lam); rx *= k; ry *= k; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) co = -co;
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(dt) / (Math.PI / 18)));
  for (let k = 1; k <= n; k++) {
    const t = t1 + (dt * k) / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    out.push(k === n ? x2 : cp * ex - sp * ey + cx, k === n ? y2 : sp * ex + cp * ey + cy);
  }
}

// ------------------------------------------------------------------------------------------------ styles

interface Style { fill: string; stroke: string; strokeWidth: number; fontSize: number; anchor: string; opacity: number; fillOpacity: number; hidden: boolean }
const BASE: Style = { fill: '#000', stroke: 'none', strokeWidth: 1, fontSize: 16, anchor: 'start', opacity: 1, fillOpacity: 1, hidden: false };
/** "a:b; c:d" as pairs. */
const declarations = (s: string): Array<[string, string]> => s.split(';').map((d) => { const k = d.indexOf(':'); return k < 0 ? null : [d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).trim()] as [string, string]; }).filter((x): x is [string, string] => !!x && !!x[0]);
/** The class rules of a drawing's <style> (".st0{fill:none;stroke:#000}", Illustrator's way): class → declarations. */
function classRules(css: string): Map<string, Array<[string, string]>> {
  const out = new Map<string, Array<[string, string]>>();
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const decl = declarations(m[2]);
    for (const sel of m[1].split(',')) { const c = /^\s*\.([\w-]+)\s*$/.exec(sel); if (c) out.set(c[1], [...(out.get(c[1]) ?? []), ...decl]); }
  }
  return out;
}
const sizeOf = (v: string, base: number): number => { const n = parseFloat(v); if (!Number.isFinite(n)) return base; if (/em$/.test(v)) return n * base; if (/%$/.test(v)) return (n / 100) * base; if (/pt$/.test(v)) return n * (4 / 3); return n; };
function styleOf(parent: Style, n: XNode, rules: Map<string, Array<[string, string]>>): Style {
  const st = { ...parent, opacity: 1 };
  const put = (k: string, v: string) => {
    switch (k) {
      case 'fill': st.fill = v; break;
      case 'stroke': st.stroke = v; break;
      case 'stroke-width': st.strokeWidth = sizeOf(v, st.strokeWidth); break;
      case 'font-size': st.fontSize = sizeOf(v, st.fontSize); break;
      case 'text-anchor': st.anchor = v; break;
      case 'opacity': st.opacity = Number(v); break;
      case 'fill-opacity': st.fillOpacity = Number(v); break;
      case 'display': if (v === 'none') st.hidden = true; break;
      case 'visibility': if (v === 'hidden' || v === 'collapse') st.hidden = true; break;
    }
  };
  for (const k of ['fill', 'stroke', 'stroke-width', 'font-size', 'text-anchor', 'opacity', 'fill-opacity', 'display', 'visibility']) if (n.attrs[k] !== undefined) put(k, n.attrs[k]);
  for (const c of (n.attrs.class ?? '').split(/\s+/)) for (const [k, v] of rules.get(c) ?? []) put(k, v);
  if (n.attrs.style) for (const [k, v] of declarations(n.attrs.style)) put(k, v);
  return st;
}
const isNone = (paint: string) => !paint || paint === 'none' || paint === 'transparent';

// ------------------------------------------------------------------------------------------------ the drawing

const SKIP = new Set(['defs', 'clipPath', 'mask', 'pattern', 'marker', 'symbol', 'style', 'metadata', 'title', 'desc', 'script', 'foreignObject', 'linearGradient', 'radialGradient', 'filter', 'namedview', 'sodipodi:namedview']);
/** Illustrator's ids: "_x5F_" is "_", "_x20_" a space; a number added to keep ids apart is dropped. */
export const decodeId = (id: string) => id.replace(/_x([0-9A-Fa-f]{2})_/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16))).replace(/_\d+_?$/, '').replace(/_/g, ' ').trim();

/**
 * An SVG drawing's shapes, layer by layer, in its own units with y turned to point up (so north is up as drawn).
 * `name` is the file's name, for a layer of what lies outside any layer.
 */
export function readSvg(text: string, name: string): Brought {
  const root = parseXml(text);
  const svg = findFirst(root, (n) => local(n.tag) === 'svg');
  if (!svg) throw new Error('This file is not an SVG drawing.');
  const notes = new Map<string, number>();
  const note = (s: string, n = 1) => notes.set(s, (notes.get(s) ?? 0) + n);
  // Class rules, ids (for `use`), and whether the drawing has Inkscape's layers.
  let css = '';
  const ids = new Map<string, XNode>();
  let inkLayers = false;
  walk(svg, (n) => {
    if (local(n.tag) === 'style') css += textOf(n);
    if (n.attrs.id) ids.set(n.attrs.id, n);
    if (n.attrs['inkscape:groupmode'] === 'layer') inkLayers = true;
  });
  const rules = classRules(css);
  const desc = findFirst(svg, (n) => local(n.tag) === 'desc'), title = findFirst(svg, (n) => local(n.tag) === 'title');
  const ours = /made with Map Maker/.test(desc ? textOf(desc) : '');
  const layers = new Map<string, BroughtLayer>();
  const layerOf = (path: string[], hidden: boolean) => {
    const key = path.join(' › ') || name;
    let l = layers.get(key);
    if (!l) layers.set(key, (l = { name: key, shapes: [], hidden }));
    return l;
  };
  // (y turned up: the drawing's top is the map's north.)
  const FLIP: Mat = [1, 0, 0, -1, 0, 0];
  const visit = (n: XNode, m: Mat, st: Style, path: string[], hiddenLayer: boolean, depth: number) => {
    if (depth > 64) return;
    const tag = local(n.tag);
    if (tag === '#text' || SKIP.has(tag) || SKIP.has(n.tag)) return;
    const s = styleOf(st, n, rules);
    const mm = mul(m, parseTransform(n.attrs.transform));
    if (tag === 'g' || tag === 'svg' || tag === 'a' || tag === 'switch') {
      let p = path, hid = hiddenLayer;
      const isLayer = inkLayers ? n.attrs['inkscape:groupmode'] === 'layer' : depth === 1 && tag === 'g';
      if (isLayer) {
        const label = n.attrs['inkscape:label'] || n.attrs['data-name'] || (n.attrs.id ? decodeId(n.attrs.id) : '') || `Group ${layers.size + 1}`;
        p = [...path, label];
        if (s.hidden) hid = true;
      } else if (s.hidden) return;
      // (A nested drawing sits at its x and y.)
      const at: Mat = tag === 'svg' && depth > 0 ? mul(mm, [1, 0, 0, 1, parseFloat(n.attrs.x ?? '0') || 0, parseFloat(n.attrs.y ?? '0') || 0]) : mm;
      for (const k of n.kids) visit(k, at, isLayer && s.hidden ? { ...s, hidden: false } : s, p, hid, depth + 1);
      return;
    }
    if (s.hidden) return;
    if (tag === 'use') {
      const ref = (n.attrs.href ?? n.attrs['xlink:href'] ?? '').replace(/^#/, ''), target = ids.get(ref);
      if (!target || depth > 32) return;
      const um = mul(mm, [1, 0, 0, 1, parseFloat(n.attrs.x ?? '0') || 0, parseFloat(n.attrs.y ?? '0') || 0]);
      if (local(target.tag) === 'symbol') { for (const k of target.kids) visit(k, um, s, path, hiddenLayer, depth + 1); }
      else visit(target, um, s, path, hiddenLayer, depth + 1);
      return;
    }
    const world = mul(FLIP, mm), layer = () => layerOf(path, hiddenLayer);
    if (tag === 'text') {
      const words = textOf(n).replace(/\s+/g, ' ').trim();
      if (!words) return;
      const first = findFirst(n, (k) => local(k.tag) === 'tspan' && (k.attrs.x !== undefined || k.attrs.y !== undefined));
      const tx = parseFloat(n.attrs.x ?? first?.attrs.x ?? '0') || 0, ty = parseFloat(n.attrs.y ?? first?.attrs.y ?? '0') || 0;
      // (The place a name stands for is its middle: moved from the start or end of the line, and up from its baseline.)
      const fs = s.fontSize, w = 0.55 * fs * words.length;
      const mx = s.anchor === 'middle' ? tx : s.anchor === 'end' ? tx - w / 2 : tx + w / 2, my = ty - 0.35 * fs;
      const [px, py] = apply(world, mx, my);
      layer().shapes.push({ type: 'text', pts: [px, py], name: words.slice(0, 200), size: fs * scaleOf(mm) });
      return;
    }
    if (tag === 'image') {
      const href = n.attrs.href ?? n.attrs['xlink:href'] ?? '';
      if (!/^data:image\//.test(href)) { note('pictures linked to files outside the drawing left out'); return; }
      const x = parseFloat(n.attrs.x ?? '0') || 0, y = parseFloat(n.attrs.y ?? '0') || 0, w = parseFloat(n.attrs.width ?? '0') || 0, h = parseFloat(n.attrs.height ?? '0') || 0;
      if (!(w > 0 && h > 0)) return;
      const [px, py] = apply(world, x + w / 2, y + h / 2);
      const sx = Math.hypot(mm[0], mm[1]), sy = Math.hypot(mm[2], mm[3]);
      layer().shapes.push({ type: 'picture', pts: [px, py], pic: { w: w * sx, h: h * sy, rot: (Math.atan2(mm[1], mm[0]) * 180) / Math.PI, href, opacity: s.opacity } });
      return;
    }
    let subs: SubPath[] = [], lineOnly = false;
    const f = (k: string) => parseFloat(n.attrs[k] ?? '0') || 0;
    switch (tag) {
      case 'path': subs = parsePath(n.attrs.d ?? ''); break;
      case 'rect': { const x = f('x'), y = f('y'), w = f('width'), h = f('height'); if (w > 0 && h > 0) subs = [{ pts: [x, y, x + w, y, x + w, y + h, x, y + h], closed: true }]; break; }
      case 'circle': case 'ellipse': {
        const cx = f('cx'), cy = f('cy'), rx = tag === 'circle' ? f('r') : f('rx'), ry = tag === 'circle' ? f('r') : f('ry');
        if (rx > 0 && ry > 0) { const pts: number[] = []; for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; pts.push(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); } subs = [{ pts, closed: true }]; }
        break;
      }
      case 'line': subs = [{ pts: [f('x1'), f('y1'), f('x2'), f('y2')], closed: false }]; lineOnly = true; break;
      case 'polyline': case 'polygon': { const v = nums(n.attrs.points ?? ''); if (v.length % 2) v.pop(); if (v.length >= 4) subs = [{ pts: v, closed: tag === 'polygon' }]; lineOnly = tag === 'polyline'; break; }
      default: return;
    }
    const filled = !isNone(s.fill) && s.fillOpacity > 0, stroked = !isNone(s.stroke);
    if (!filled && !stroked) return;
    const areas: BroughtShape[] = [];
    for (const sp of subs) {
      const pts = applyAll(world, sp.pts), n2 = pts.length / 2;
      const ends = n2 >= 3 && pts[0] === pts[pts.length - 2] && pts[1] === pts[pts.length - 1];
      if (ends) pts.length -= 2;
      const closed = sp.closed || ends;
      if (filled && !lineOnly && pts.length >= 6 && (closed || !stroked)) areas.push({ type: 'area', pts, ...(stroked ? { width: s.strokeWidth * scaleOf(mm) } : {}) });
      else if (pts.length >= 4) layer().shapes.push({ type: 'line', pts: closed ? [...pts, pts[0], pts[1]] : pts, width: s.strokeWidth * scaleOf(mm) });
    }
    // (A shape's rings that lie inside a larger ring of it are its holes: a map's areas have none, so they are left out.)
    if (areas.length > 1) {
      areas.sort((a, b) => ringArea(b.pts) - ringArea(a.pts));
      const kept: BroughtShape[] = [];
      for (const a of areas) { if (kept.some((k) => inRing(k.pts, a.pts[0], a.pts[1]))) note('holes in areas left out (a map\'s areas have none)'); else kept.push(a); }
      layer().shapes.push(...kept);
    } else layer().shapes.push(...areas);
  };
  visit(svg, IDENTITY, BASE, [], false, 0);
  return {
    format: 'svg', file: name, frame: 'units', layers: [...layers.values()].filter((l) => l.shapes.length),
    notes: [...notes].map(([s, n]) => `${n.toLocaleString('en')} ${s}`),
    ...(ours ? { ownMap: title ? textOf(title).replace(/\s+/g, ' ').trim() : '' } : {}),
    ...(parseFloat(svg.attrs.width ?? '') > 0 ? { pixels: [parseFloat(svg.attrs.width), parseFloat(svg.attrs.height ?? svg.attrs.width)] as [number, number] } : {}),
  };
}

// (+ 0: no minus zeros.)
const apply = (m: Mat, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4] + 0, m[1] * x + m[3] * y + m[5] + 0];
const applyAll = (m: Mat, g: number[]) => { const o = new Array<number>(g.length); for (let i = 0; i + 1 < g.length; i += 2) { o[i] = m[0] * g[i] + m[2] * g[i + 1] + m[4] + 0; o[i + 1] = m[1] * g[i] + m[3] * g[i + 1] + m[5] + 0; } return o; };
function ringArea(g: number[]): number { let a = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) a += g[j] * g[i + 1] - g[i] * g[j + 1]; return Math.abs(a) / 2; }
function inRing(g: number[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if ((g[i + 1] > y) !== (g[j + 1] > y) && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]) c = !c;
  return c;
}
function walk(n: XNode, fn: (n: XNode) => void): void { fn(n); for (const k of n.kids) walk(k, fn); }
function findFirst(n: XNode, ok: (n: XNode) => boolean): XNode | null { for (const k of n.kids) { if (ok(k)) return k; const f = findFirst(k, ok); if (f) return f; } return null; }
/** The words of an element and its children, in order; lines of their own (tspans placed anew) apart by a space. */
function textOf(n: XNode): string { return n.kids.map((k) => (k.tag === '#text' ? k.text ?? '' : (k.attrs.x !== undefined || k.attrs.y !== undefined || k.attrs.dy !== undefined ? ' ' : '') + textOf(k))).join(''); }
