// Bringing in a DXF drawing (the flat maps' later list, step 2): CAD's exchange file, as map things, by our own small
// reader (no library). Text DXF only: a binary one is refused in plain words. Read: lines, polylines (with their
// bulges, the arcs between points), circles, arcs, ellipses, splines, points, text and multiline text, solids, the
// outlines of hatches, and blocks placed (INSERT), each on its layer; the drawing's unit from its header.
import type { Brought, BroughtLayer, BroughtShape } from './flat-bring.ts';

/** The first bytes of a binary DXF. */
const BINARY = 'AutoCAD Binary DXF';
export const isBinaryDxf = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes.subarray(0, 18)) === BINARY;
export const BINARY_REFUSED = 'This DXF is a binary one, which Map Maker does not read. In your CAD program, save it as a DXF in text (ASCII), then bring that in.';

/** Metres in one of the drawing's units, by the header's $INSUNITS (0: none said). */
const UNITS: Record<number, [string, number]> = {
  1: ['inches', 0.0254], 2: ['feet', 0.3048], 3: ['miles', 1609.344], 4: ['millimetres', 0.001], 5: ['centimetres', 0.01], 6: ['metres', 1], 7: ['kilometres', 1000],
  8: ['microinches', 2.54e-8], 9: ['mils', 2.54e-5], 10: ['yards', 0.9144], 11: ['ångströms', 1e-10], 12: ['nanometres', 1e-9], 13: ['microns', 1e-6], 14: ['decimetres', 0.1],
  15: ['decametres', 10], 16: ['hectometres', 100], 17: ['gigametres', 1e9], 18: ['astronomical units', 1.495978707e11], 19: ['light years', 9.4607e15], 20: ['parsecs', 3.0857e16],
  21: ['US survey feet', 1200 / 3937],
};

interface Pair { c: number; v: string }
interface Entity { type: string; pairs: Pair[]; /** A POLYLINE's vertices. */ verts?: Entity[] }

/** MTEXT's and TEXT's codes taken out: line breaks as spaces, formatting gone, \U+XXXX and %%-codes as letters. */
export function plainText(s: string): string {
  return s
    .replace(/\\U\+([0-9A-Fa-f]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\[Pp]/g, ' ').replace(/\\~/g, ' ')
    .replace(/\\[ACcFfHhQTtWw][^;]*;/g, '').replace(/\\S([^;]*);/g, (_m, t: string) => t.replace(/[\^#/]/g, '/'))
    .replace(/\\[LlOoKk]/g, '').replace(/[{}]/g, '').replace(/\\\\/g, '\\')
    .replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[cC]/g, 'Ø').replace(/%%%/g, '%').replace(/%%[uUoO]/g, '')
    .replace(/\s+/g, ' ').trim();
}

/** A DXF drawing (its text) as shapes layer by layer, in its own units (y up, as CAD has it). */
export function readDxf(text: string, name: string): Brought {
  if (text.startsWith(BINARY)) throw new Error(BINARY_REFUSED);
  const lines = text.split(/\r\n|\r|\n/);
  const pairs: Pair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const c = parseInt(lines[i].trim(), 10);
    if (!Number.isFinite(c)) { i--; continue; }
    pairs.push({ c, v: lines[i + 1] });
  }
  if (!pairs.some((p) => p.c === 0 && p.v.trim() === 'SECTION')) throw new Error('This file is not a DXF drawing (no sections in it).');
  // Sections: the header's unit, the blocks, the entities.
  let unit = 0;
  const blocks = new Map<string, { base: [number, number]; ents: Entity[] }>();
  const top: Entity[] = [];
  let i = 0;
  const readEntities = (into: Entity[], stop: (v: string) => boolean) => {
    while (i < pairs.length) {
      const p = pairs[i];
      if (p.c === 0 && stop(p.v.trim())) return;
      if (p.c !== 0) { i++; continue; }
      const e: Entity = { type: p.v.trim(), pairs: [] };
      i++;
      while (i < pairs.length && pairs[i].c !== 0) e.pairs.push(pairs[i++]);
      if (e.type === 'POLYLINE') {
        e.verts = [];
        while (i < pairs.length && pairs[i].c === 0 && pairs[i].v.trim() === 'VERTEX') {
          const vtx: Entity = { type: 'VERTEX', pairs: [] };
          i++;
          while (i < pairs.length && pairs[i].c !== 0) vtx.pairs.push(pairs[i++]);
          e.verts.push(vtx);
        }
        if (i < pairs.length && pairs[i].v.trim() === 'SEQEND') { i++; while (i < pairs.length && pairs[i].c !== 0) i++; }
      }
      into.push(e);
    }
  };
  while (i < pairs.length) {
    const p = pairs[i];
    if (p.c === 0 && p.v.trim() === 'SECTION') {
      const sec = pairs[i + 1]?.v.trim();
      i += 2;
      if (sec === 'HEADER') {
        while (i < pairs.length && !(pairs[i].c === 0 && pairs[i].v.trim() === 'ENDSEC')) {
          if (pairs[i].c === 9 && pairs[i].v.trim() === '$INSUNITS' && pairs[i + 1]?.c === 70) unit = parseInt(pairs[i + 1].v, 10) || 0;
          i++;
        }
      } else if (sec === 'BLOCKS') {
        while (i < pairs.length && !(pairs[i].c === 0 && pairs[i].v.trim() === 'ENDSEC')) {
          if (pairs[i].c === 0 && pairs[i].v.trim() === 'BLOCK') {
            const head: Pair[] = [];
            i++;
            while (i < pairs.length && pairs[i].c !== 0) head.push(pairs[i++]);
            const ents: Entity[] = [];
            readEntities(ents, (v) => v === 'ENDBLK' || v === 'ENDSEC');
            if (pairs[i]?.v.trim() === 'ENDBLK') { i++; while (i < pairs.length && pairs[i].c !== 0) i++; }
            const bname = head.find((h) => h.c === 2)?.v.trim() ?? '';
            if (bname) blocks.set(bname, { base: [num(head, 10), num(head, 20)], ents });
          } else i++;
        }
      } else if (sec === 'ENTITIES') {
        readEntities(top, (v) => v === 'ENDSEC');
      } else {
        while (i < pairs.length && !(pairs[i].c === 0 && pairs[i].v.trim() === 'ENDSEC')) i++;
      }
      continue;
    }
    i++;
  }

  const layers = new Map<string, BroughtLayer>();
  const notes = new Map<string, number>();
  const note = (s: string) => notes.set(s, (notes.get(s) ?? 0) + 1);
  const put = (layer: string, s: BroughtShape) => {
    let l = layers.get(layer);
    if (!l) layers.set(layer, (l = { name: layer, shapes: [] }));
    l.shapes.push(s);
  };
  // A block placed: its entities moved, turned and scaled (blocks inside blocks too, to a depth).
  type M = [number, number, number, number, number, number];
  const T = (m: M, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const TA = (m: M, g: number[]) => { const o: number[] = []; for (let k = 0; k + 1 < g.length; k += 2) o.push(...T(m, g[k], g[k + 1])); return o; };
  const mulM = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const scaleM = (m: M) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
  const draw = (e: Entity, m: M, inherited: string, depth: number) => {
    const P = e.pairs;
    let layer = (P.find((p) => p.c === 8)?.v ?? '0').trim() || '0';
    if (layer === '0' && inherited) layer = inherited;
    // (Entities drawn upside down, their extrusion pointing down, are mirrored left to right.)
    const flip = num(P, 230, 1) < 0;
    const ocs = (x: number, y: number): [number, number] => (flip ? [-x, y] : [x, y]);
    const line = (g: number[], closed: boolean) => {
      if (g.length < 4) return;
      const pts = TA(m, g);
      if (closed && pts.length >= 6) put(layer, { type: 'area', pts });
      else put(layer, { type: 'line', pts });
    };
    switch (e.type) {
      case 'LINE': line([num(P, 10), num(P, 20), num(P, 11), num(P, 21)], false); break;
      case 'LWPOLYLINE': {
        const closed = (num(P, 70) & 1) === 1, vs: Array<{ x: number; y: number; b: number }> = [];
        for (const p of P) {
          if (p.c === 10) vs.push({ x: Number(p.v), y: 0, b: 0 });
          else if (p.c === 20 && vs.length) vs[vs.length - 1].y = Number(p.v);
          else if (p.c === 42 && vs.length) vs[vs.length - 1].b = Number(p.v);
        }
        line(bulged(vs.map((v) => ({ ...v, ...xy(ocs(v.x, v.y)) })).map((v) => ({ ...v, b: flip ? -v.b : v.b })), closed), closed);
        break;
      }
      case 'POLYLINE': {
        const flags = num(P, 70);
        if (flags & (16 | 64)) { note('meshes left out'); break; }
        const closed = (flags & 1) === 1;
        const vs = (e.verts ?? []).filter((v) => !(num(v.pairs, 70) & (16 | 128))).map((v) => { const [x, y] = ocs(num(v.pairs, 10), num(v.pairs, 20)); return { x, y, b: (flip ? -1 : 1) * num(v.pairs, 42) }; });
        line(bulged(vs, closed), closed);
        break;
      }
      case 'CIRCLE': {
        const [cx, cy] = ocs(num(P, 10), num(P, 20)), r = num(P, 40);
        if (r > 0) { const g: number[] = []; for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2; g.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } line(g, true); }
        break;
      }
      case 'ARC': {
        const [cx, cy] = ocs(num(P, 10), num(P, 20)), r = num(P, 40);
        let a0 = num(P, 50), a1 = num(P, 51);
        if (flip) { const t = 180 - a1; a1 = 180 - a0; a0 = t; }
        if (!(r > 0)) break;
        while (a1 <= a0) a1 += 360;
        const n = Math.max(2, Math.ceil((a1 - a0) / 7.5)), g: number[] = [];
        for (let k = 0; k <= n; k++) { const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180; g.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
        line(g, false);
        break;
      }
      case 'ELLIPSE': {
        const cx = num(P, 10), cy = num(P, 20), mx = num(P, 11), my = num(P, 21), ratio = num(P, 40, 1);
        let t0 = num(P, 41, 0), t1 = num(P, 42, Math.PI * 2);
        const full = Math.abs(t1 - t0 - Math.PI * 2) < 1e-6 || (t0 === 0 && t1 === 0);
        if (full) { t0 = 0; t1 = Math.PI * 2; }
        while (t1 <= t0) t1 += Math.PI * 2;
        const nx = -my * ratio, ny = mx * ratio, n = Math.max(8, Math.ceil(((t1 - t0) / (Math.PI * 2)) * 48)), g: number[] = [];
        for (let k = 0; k < (full ? n : n + 1); k++) { const t = t0 + ((t1 - t0) * k) / n; g.push(...ocs(cx + mx * Math.cos(t) + nx * Math.sin(t), cy + my * Math.cos(t) + ny * Math.sin(t))); }
        line(g, full);
        break;
      }
      case 'SPLINE': {
        const closed = (num(P, 70) & 1) === 1, deg = num(P, 71, 3) | 0;
        const knots = P.filter((p) => p.c === 40).map((p) => Number(p.v));
        const ctrl = pointsOf(P, 10, 20), fit = pointsOf(P, 11, 21);
        const g = ctrl.length >= 4 && knots.length === ctrl.length / 2 + deg + 1 ? bspline(ctrl, knots, deg) : fit.length >= 4 ? through(fit) : ctrl;
        line(g, closed);
        break;
      }
      case 'POINT': put(layer, { type: 'point', pts: T(m, num(P, 10), num(P, 20)) }); break;
      case 'TEXT': case 'ATTRIB': case 'MTEXT': {
        let words = '';
        for (const p of P) if (p.c === 3 || p.c === 1) words += p.v;
        words = plainText(words);
        if (!words) break;
        const h = num(P, 40, 1);
        // (TEXT is placed by its left end, or by its second point when it is aligned; the place a name stands for is its middle.)
        const aligned = e.type !== 'MTEXT' && (num(P, 72) || num(P, 73));
        let [x, y] = aligned ? [num(P, 11), num(P, 21)] : [num(P, 10), num(P, 20)];
        if (e.type === 'MTEXT') {
          const ap = num(P, 71, 1), col = (ap - 1) % 3, row = Math.floor((ap - 1) / 3), w = Math.min(num(P, 41, 0) || 0.6 * h * words.length, 0.6 * h * words.length);
          x += col === 0 ? w / 2 : col === 2 ? -w / 2 : 0; y += row === 0 ? -h / 2 : row === 2 ? h / 2 : 0;
        } else if (!aligned) { x += 0.3 * h * words.length; y += h / 2; }
        [x, y] = ocs(x, y);
        put(layer, { type: 'text', pts: T(m, x, y), name: words.slice(0, 200), size: h * scaleM(m) });
        break;
      }
      case 'SOLID': case '3DFACE': {
        const c = [[10, 20], [11, 21], [13, 23], [12, 22]].map(([a, b]) => ocs(num(P, a), num(P, b)));
        // (A SOLID's corners go 1, 2, 4, 3; a 3DFACE's 1, 2, 3, 4.)
        const order = e.type === 'SOLID' ? c : [c[0], c[1], c[3], c[2]];
        const g: number[] = [];
        for (const q of order) if (!g.length || g[g.length - 2] !== q[0] || g[g.length - 1] !== q[1]) g.push(q[0], q[1]);
        if (g.length >= 6) line(g, true);
        break;
      }
      case 'HATCH': {
        // Each boundary loop drawn as an area: polyline loops and loops of lines and arcs.
        const loops = hatchLoops(P);
        if (!loops.length) { note('hatches with curved outlines left out'); break; }
        for (const g of loops) line(flip ? g.map((v, k) => (k % 2 ? v : -v)) : g, true);
        break;
      }
      case 'INSERT': {
        const b = blocks.get((P.find((p) => p.c === 2)?.v ?? '').trim());
        if (!b || depth > 8) { if (!b) note('placed blocks missing from the file left out'); break; }
        const sx = num(P, 41, 1), sy = num(P, 42, 1), rot = (num(P, 50) * Math.PI) / 180, [ix, iy] = ocs(num(P, 10), num(P, 20));
        const cols = Math.max(1, num(P, 70, 1) | 0), rows = Math.max(1, num(P, 71, 1) | 0), dc = num(P, 44), dr = num(P, 45);
        for (let r = 0; r < Math.min(rows, 50); r++) for (let c = 0; c < Math.min(cols, 50); c++) {
          const ox = c * dc, oy = r * dr;
          const place: M = [Math.cos(rot) * sx, Math.sin(rot) * sx, -Math.sin(rot) * sy, Math.cos(rot) * sy, ix + Math.cos(rot) * ox - Math.sin(rot) * oy, iy + Math.sin(rot) * ox + Math.cos(rot) * oy];
          const mm = mulM(mulM(m, place), [flip ? -1 : 1, 0, 0, 1, -b.base[0], -b.base[1]]);
          for (const be of b.ents) draw(be, mm, layer, depth + 1);
        }
        break;
      }
      case 'ATTDEF': case 'VIEWPORT': case 'SEQEND': case 'VERTEX': break;
      default: note(`${e.type.toLowerCase()} left out`);
    }
  };
  for (const e of top) draw(e, [1, 0, 0, 1, 0, 0], '', 0);
  const u = UNITS[unit];
  return {
    format: 'dxf', file: name, frame: 'units', layers: [...layers.values()].filter((l) => l.shapes.length),
    notes: [...notes].map(([s, n]) => `${n.toLocaleString('en')} ${s}`),
    unitMetres: u ? u[1] : 1, unitName: u ? u[0] : '',
  };
}

const xy = (p: [number, number]) => ({ x: p[0], y: p[1] });
function num(P: Pair[], code: number, dflt = 0): number { const p = P.find((q) => q.c === code); const v = p ? Number(p.v) : NaN; return Number.isFinite(v) ? v : dflt; }
function pointsOf(P: Pair[], cx: number, cy: number): number[] {
  const out: number[] = [];
  for (const p of P) { if (p.c === cx) out.push(Number(p.v), 0); else if (p.c === cy && out.length) out[out.length - 1] = Number(p.v); }
  return out;
}

/** A polyline's points with the arcs its bulges ask for between them (bulge: the tangent of a quarter of the arc's angle). */
export function bulged(vs: Array<{ x: number; y: number; b: number }>, closed: boolean): number[] {
  const out: number[] = [];
  const n = vs.length;
  for (let k = 0; k < n; k++) {
    const a = vs[k];
    out.push(a.x, a.y);
    if (!a.b || (!closed && k === n - 1)) continue;
    const b = vs[(k + 1) % n], theta = 4 * Math.atan(a.b), dx = b.x - a.x, dy = b.y - a.y, chord = Math.hypot(dx, dy);
    if (!chord) continue;
    const r = chord / (2 * Math.sin(theta / 2)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    // (The centre lies off the chord's middle, to the left for an arc turning anticlockwise.)
    const h = r * Math.cos(theta / 2), cx = mx - (dy / chord) * h, cy = my + (dx / chord) * h;
    const a0 = Math.atan2(a.y - cy, a.x - cx), steps = Math.max(2, Math.ceil(Math.abs(theta) / (Math.PI / 24)));
    for (let s = 1; s < steps; s++) { const t = a0 + (theta * s) / steps; out.push(cx + Math.abs(r) * Math.cos(t), cy + Math.abs(r) * Math.sin(t)); }
  }
  return out;
}

/** A B-spline (de Boor), evaluated at 16 points between each pair of its knots in use. */
export function bspline(ctrl: number[], knots: number[], deg: number): number[] {
  const n = ctrl.length / 2, out: number[] = [];
  const lo = knots[deg], hi = knots[n];
  const steps = Math.max(8, (n - deg) * 16);
  for (let s = 0; s <= steps; s++) {
    const t = lo + ((hi - lo) * s) / steps;
    let k = deg;
    while (k < n - 1 && t >= knots[k + 1]) k++;
    const dx: number[] = [], dy: number[] = [];
    for (let j = 0; j <= deg; j++) { dx.push(ctrl[(k - deg + j) * 2]); dy.push(ctrl[(k - deg + j) * 2 + 1]); }
    for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) {
      const i = k - deg + j, den = knots[i + deg - r + 1] - knots[i], al = den ? (t - knots[i]) / den : 0;
      dx[j] = (1 - al) * dx[j - 1] + al * dx[j]; dy[j] = (1 - al) * dy[j - 1] + al * dy[j];
    }
    out.push(dx[deg], dy[deg]);
  }
  return out;
}

/** A smooth curve through points (Catmull-Rom, 12 pieces between each two): a spline given by its fit points only. */
export function through(p: number[]): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const out = [p[0], p[1]];
  const at = (i: number) => [p[2 * Math.max(0, Math.min(n - 1, i))], p[2 * Math.max(0, Math.min(n - 1, i)) + 1]];
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = at(i - 1), [x1, y1] = at(i), [x2, y2] = at(i + 1), [x3, y3] = at(i + 2);
    for (let k = 1; k <= 12; k++) {
      const t = k / 12, t2 = t * t, t3 = t2 * t;
      out.push(0.5 * (2 * x1 + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (-x0 + 3 * x1 - 3 * x2 + x3) * t3), 0.5 * (2 * y1 + (-y0 + y2) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (-y0 + 3 * y1 - 3 * y2 + y3) * t3));
    }
  }
  return out;
}

/** A hatch's boundary loops as rings: polyline loops (with bulges) and loops of lines and arcs; others left out. */
function hatchLoops(P: Pair[]): number[][] {
  const loops: number[][] = [];
  let i = P.findIndex((p) => p.c === 91);
  if (i < 0) return loops;
  const count = Number(P[i].v) | 0;
  i++;
  for (let L = 0; L < count && i < P.length; L++) {
    while (i < P.length && P[i].c !== 92) i++;
    if (i >= P.length) break;
    const kind = Number(P[i].v) | 0;
    i++;
    if (kind & 2) {
      // A polyline loop: has-bulge (72), closed (73), its vertices (93), then 10, 20 (42).
      let hasBulge = 0, nv = 0;
      while (i < P.length && P[i].c !== 10) { if (P[i].c === 72) hasBulge = Number(P[i].v) | 0; if (P[i].c === 93) nv = Number(P[i].v) | 0; i++; }
      const vs: Array<{ x: number; y: number; b: number }> = [];
      while (i < P.length && vs.length < nv && P[i].c === 10) {
        const v = { x: Number(P[i].v), y: Number(P[i + 1]?.v ?? 0), b: 0 };
        i += 2;
        if (hasBulge && P[i]?.c === 42) { v.b = Number(P[i].v); i++; }
        vs.push(v);
      }
      if (vs.length >= 3) loops.push(bulged(vs, true));
    } else {
      // Edges: 93 their number, each 72 its type (1 line, 2 arc); other edges make the loop unreadable here.
      while (i < P.length && P[i].c !== 93) i++;
      const ne = Number(P[i]?.v ?? 0) | 0;
      i++;
      const g: number[] = [];
      let ok = true;
      for (let k = 0; k < ne && i < P.length; k++) {
        while (i < P.length && P[i].c !== 72) i++;
        const t = Number(P[i]?.v ?? 0) | 0;
        i++;
        const take = (codes: number[]) => { const v: Record<number, number> = {}; for (const c of codes) { while (i < P.length && P[i].c !== c) i++; v[c] = Number(P[i]?.v ?? 0); i++; } return v; };
        if (t === 1) { const v = take([10, 20, 11, 21]); g.push(v[10], v[20]); }
        else if (t === 2) {
          const v = take([10, 20, 40, 50, 51, 73]);
          let a0 = v[50], a1 = v[51];
          if (!v[73]) { a0 = -v[51]; a1 = -v[50]; }
          while (a1 <= a0) a1 += 360;
          const n = Math.max(2, Math.ceil((a1 - a0) / 7.5));
          for (let s = 0; s < n; s++) { const a = ((a0 + ((a1 - a0) * s) / n) * Math.PI) / 180; g.push(v[10] + v[40] * Math.cos(a), v[20] + v[40] * Math.sin(a)); }
        } else { ok = false; break; }
      }
      if (ok && g.length >= 6) loops.push(g);
      else if (!ok) return [];
    }
  }
  return loops;
}
