// A galaxy map's own markings (D434): drawn as an atlas of the galaxy, not as a chart of the stars. Rings round
// the middle and lines of galactic longitude from the Sun; places by the symbols star atlases give their kinds
// (nebulae squares, open clusters dotted rings, globular clusters crossed rings, galaxies ellipses…); star systems
// as small points; the arms' names in spaced capitals along the arms.
import type { SpaceView, Vec3 } from './space-view.ts';

/** A galaxy map's lines: rings round the middle and lines of longitude from the Sun, the rings (as before), or none. */
export type GalaxyGrid = 'atlas' | 'rings' | 'none';
/** Which star systems a galaxy map draws. */
export type GalaxySystems = 'all' | 'held' | 'none';

/** What the atlas's lines need: where the Sun (or the home system) is, and the rings. */
export interface AtlasFrame { home: Vec3; rings: Array<{ r: number; label: string }>; homeName: string }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** How much of the atlas's flat marks to draw as the plane is seen more and more edge on (1 seen from above, 0 edge on). */
export function planeFacing(view: SpaceView): number {
  return smooth(0.1, 0.32, Math.abs(view.forward[2]));
}

/** A line through points of the plane, broken where a point cannot be seen. */
function polyline(ctx: CanvasRenderingContext2D, view: SpaceView, pts: Vec3[]): void {
  ctx.beginPath();
  let on = false;
  for (const p of pts) {
    const q = view.project(p);
    if (!q) { on = false; continue; }
    if (on) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); on = true; }
  }
  ctx.stroke();
}

/**
 * The atlas's lines: thin rings round the middle, their distances written small along the near side; and lines of
 * galactic longitude from the Sun every 30°, dashed, their degrees written beyond the outer ring. Returns the boxes of
 * the distances written (look 6's arms' names keep clear of them, D3011).
 */
export function atlasGrid(ctx: CanvasRenderingContext2D, view: SpaceView, f: AtlasFrame, colour: (a: number) => string, labelColour: (a: number) => string, font: string, strength: number): Box[] {
  const u = view.unit, face = planeFacing(view), words: Box[] = [];
  // (Edge on, the plane's lines would be one line through the galaxy: they fade away.)
  const a = strength * face;
  if (a <= 0.003 || !f.rings.length) return words;
  ctx.save();
  const outer = Math.max(...f.rings.map((x) => x.r));
  // Rings round the middle.
  ctx.lineWidth = Math.max(0.5, 0.8 * u);
  for (const { r } of f.rings) {
    ctx.strokeStyle = colour(a * (r === outer ? 1.15 : 0.6));
    polyline(ctx, view, Array.from({ length: 145 }, (_, i) => { const t = (i / 144) * Math.PI * 2; return [r * Math.cos(t), r * Math.sin(t), 0] as Vec3; }));
  }
  // Lines of longitude from the Sun, to the outer ring (galactic longitude 0° toward the middle).
  const [hx, hy] = f.home, base = Math.atan2(-hy, -hx);
  const fromSun = Math.hypot(hx, hy);
  ctx.setLineDash([4 * u, 4 * u]);
  ctx.lineWidth = Math.max(0.5, 0.7 * u);
  const size = Math.max(8, 10.5 * u);
  ctx.font = `600 ${size.toFixed(1)}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ends: Array<{ l: number; p: Vec3 }> = [];
  for (let l = 0; l < 360; l += 30) {
    const t = base + (l * Math.PI) / 180, dx = Math.cos(t), dy = Math.sin(t);
    // (Where the line from the Sun leaves the outer ring.)
    const b = hx * dx + hy * dy, c = fromSun * fromSun - outer * outer, s = -b + Math.sqrt(Math.max(0, b * b - c));
    const start = Math.min(s * 0.5, outer * 0.035);
    ctx.strokeStyle = colour(a * (l === 0 ? 0.9 : 0.55));
    polyline(ctx, view, [[hx + dx * start, hy + dy * start, 0], [hx + dx * s, hy + dy * s, 0]]);
    ends.push({ l, p: [hx + dx * (s + outer * 0.045), hy + dy * (s + outer * 0.045), 0] });
  }
  ctx.setLineDash([]);
  // Their degrees, beyond the outer ring.
  for (const { l, p } of ends) {
    const q = view.project(p);
    if (!q) continue;
    ctx.fillStyle = labelColour(a * 1.9);
    ctx.fillText(`${l}°`, q[0], q[1]);
  }
  // The rings' distances, along the side nearest the viewer (or the bottom of the picture).
  ctx.font = `600 ${(size * 0.95).toFixed(1)}px ${font}`;
  spaced(ctx, 0.12);
  const near = nearestSide(view);
  for (const { r, label } of f.rings) {
    const q = view.project([r * Math.cos(near), r * Math.sin(near), 0]);
    if (!q) continue;
    // (space-83) Written as the caption writes them ('10,000 light-years'), with a dark edge so they keep clear of
    // the bright middle.
    ctx.lineWidth = 3 * view.unit; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(label, q[0], q[1] - size * 0.75);
    ctx.fillStyle = labelColour(Math.min(1, a * 2.4));
    ctx.fillText(label, q[0], q[1] - size * 0.75);
    const w = ctx.measureText(label).width / 2; words.push([q[0] - w, q[1] - size * 1.35, q[0] + w, q[1] - size * 0.15]);
  }
  spaced(ctx, 0);
  ctx.restore();
  return words;
}

/** The direction on the plane (from the middle) that comes nearest the viewer: where the rings' distances are written. */
function nearestSide(view: SpaceView): number {
  // (Toward the camera along the plane; seen from straight above, toward the bottom of the picture.)
  const f = view.forward, up = view.up;
  const h = Math.hypot(f[0], f[1]);
  return h > 0.2 ? Math.atan2(-f[1], -f[0]) + 0.14 : Math.atan2(-up[1], -up[0]) + 0.14;
}

/** Letters spaced apart (where the canvas can). */
function spaced(ctx: CanvasRenderingContext2D, em: number): void {
  if ('letterSpacing' in ctx) {
    const m = /(\d+(\.\d+)?)px/.exec(ctx.font);
    (ctx as unknown as { letterSpacing: string }).letterSpacing = em && m ? `${(Number(m[1]) * em).toFixed(1)}px` : '0px';
  }
}

/**
 * An arm's name in spaced capitals along the arm as seen (its letters following the curve, read left to right),
 * centred where the name belongs; written straight there if the arm is too short on screen for it.
 */
/** A box on the screen: left, top, right, bottom. */
type Box = [number, number, number, number];
const meets = (a: Box, b: Box): boolean => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);

/**
 * An arm's name in spaced capitals along the arm, read left to right. (start-92, D916) It keeps clear of `avoid` (the
 * places' symbols and the home's name, on the Milky Way's first view crowded round the Sun, where the Orion–Cygnus
 * Arm's name ran through them and the Sun's name was left out): it slides along its arm to the nearest place clear of
 * them, or is left out. Returns the boxes of its letters as written (names keep clear of them), or null if left out.
 */
export function armTitle(ctx: CanvasRenderingContext2D, view: SpaceView, name: string, at: Vec3, path: Vec3[] | undefined, colour: string, font: string, avoid: readonly Box[] = []): Box[] | null {
  const u = view.unit, face = planeFacing(view);
  if (face <= 0.02) return null;
  const text = name.toUpperCase();
  let size = Math.max(9, 13.5 * u);
  ctx.save();
  ctx.globalAlpha *= 0.35 + 0.65 * face;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 4 * u;
  const pts = (path ?? []).map((p) => view.project(p));
  if (pts.length >= 3 && pts.every(Boolean)) {
    let q = pts as Array<[number, number, number]>;
    // (The point nearest the name's place, and the length along the arm to it.)
    let k = 0, best = Infinity;
    path!.forEach((p, i) => { const d = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]); if (d < best) { best = d; k = i; } });
    // Read left to right: the arm's way across the screen there.
    const ahead = q[Math.min(q.length - 1, k + 1)], behind = q[Math.max(0, k - 1)];
    if (ahead[0] < behind[0]) { q = q.slice().reverse(); k = q.length - 1 - k; }
    const cum = [0];
    for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const total = cum[cum.length - 1];
    for (let tries = 0; tries < 3; tries++) {
      ctx.font = `600 ${size.toFixed(1)}px ${font}`;
      const gap = size * 0.32;
      const widths = [...text].map((ch) => ctx.measureText(ch).width + gap);
      const length = widths.reduce((a, b) => a + b, 0) - gap;
      // (Where it belongs first; then a little further along or back, each way in turn, until clear.)
      const home = Math.min(Math.max(cum[k], length / 2), total - length / 2);
      for (const shift of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
        const mid = home + shift * length * 0.5;
        if (!(length <= total * 0.96 && mid - length / 2 >= 0 && mid + length / 2 <= total)) continue;
        let s = mid - length / 2;
        // (Bent no more sharply than letters can follow: else written straight.)
        let ok = true, last: number | null = null;
        const placed: Array<[string, number, number, number]> = [], boxes: Box[] = [];
        [...text].forEach((ch, i) => {
          const c = s + (widths[i] - gap) / 2;
          const [x, y, ang] = along(q, cum, c);
          if (last !== null && Math.abs(Math.atan2(Math.sin(ang - last), Math.cos(ang - last))) > 0.5) ok = false;
          last = ang;
          placed.push([ch, x, y, ang]);
          const r = size * 0.55;
          boxes.push([x - r, y - r, x + r, y + r]);
          s += widths[i];
        });
        // (Too sharp a bend where it belongs: smaller, as before; further along, the next place.)
        if (!ok) { if (shift === 0) break; continue; }
        if (boxes.some((b) => avoid.some((a) => meets(a, b)))) continue;
        for (const [ch, x, y, ang] of placed) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillText(ch, 0, 0); ctx.restore(); }
        ctx.restore();
        return boxes;
      }
      size *= 0.82;
      if (size < 8) break;
    }
  }
  // Straight, where it belongs (if clear).
  const p = view.project(at);
  if (p) {
    const sz = Math.max(8, 12 * u);
    ctx.font = `600 ${sz.toFixed(1)}px ${font}`;
    spaced(ctx, 0.25);
    const w = ctx.measureText(text).width, box: Box = [p[0] - w / 2, p[1] - sz * 0.7, p[0] + w / 2, p[1] + sz * 0.7];
    if (!avoid.some((a) => meets(a, box))) { ctx.fillText(text, p[0], p[1]); ctx.restore(); return [box]; }
  }
  ctx.restore();
  return null;
}

/** The point at length `s` along a line of screen points, and the line's direction there. */
function along(q: Array<[number, number, number]>, cum: number[], s: number): [number, number, number] {
  let i = 1;
  while (i < q.length - 1 && cum[i] < s) i++;
  const a = q[i - 1], b = q[i], t = clamp01((s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}

/** The planetary nebulae among a galaxy's places (an atlas gives them a symbol of their own). */
const PLANETARY = /\b(Ring|Helix|Cat's Eye) Nebula\b/;

/**
 * A place by the symbol star atlases give its kind, `r` pixels across from its middle: the Sun a ring with a dot,
 * black holes dark rings, nebulae squares, planetary nebulae rings with four rays, open clusters dotted rings,
 * globular clusters crossed rings, the remains of supernovae bursts of rays, pulsars beams, stars four-pointed,
 * galaxies ellipses; star systems small points (`strength`: how plain these are, 0 to 1; `onLight`: on a light sky).
 * `paper` (D3044): drawn as ink on paper, with nothing dark laid under it.
 */
export function placeMark(ctx: CanvasRenderingContext2D, kind: string, name: string, x: number, y: number, r: number, colour: string, u: number, strength = 1, onLight = false, paper = false): void {
  const lw = Math.max(0.8, 1.25 * u);
  ctx.save();
  ctx.lineWidth = lw;
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  const circle = (rr: number) => { ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); };
  const halo = (rr: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = colour;
  };
  // (A soft dark ground under each symbol, so that it reads on the bright parts of the galaxy.)
  if (kind !== 'star system' && !paper) halo(r * 2.1, 0.45);
  switch (kind === 'nebula' && PLANETARY.test(name) ? 'planetary nebula' : kind) {
    case 'our star': case 'home system': {
      if (paper) { circle(r); ctx.stroke(); circle(Math.max(1, r * 0.3)); ctx.fill(); break; }
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
      g.addColorStop(0, 'rgba(255,236,190,0.55)'); g.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colour; ctx.lineWidth = lw * 1.3;
      circle(r); ctx.stroke();
      circle(Math.max(1, r * 0.3)); ctx.fill();
      break;
    }
    case 'supermassive black hole': case 'black hole':
      ctx.fillStyle = paper ? colour : 'rgba(0,0,0,0.85)'; circle(r * (paper ? 0.42 : 0.62)); ctx.fill();
      circle(r * 0.78); ctx.stroke();
      ctx.setLineDash([1.6 * u, 1.6 * u]); circle(r * 1.25); ctx.stroke(); ctx.setLineDash([]);
      break;
    case 'nebula': {
      const s = r * 0.85;
      ctx.globalAlpha = 0.22; ctx.fillRect(x - s, y - s, 2 * s, 2 * s); ctx.globalAlpha = 1;
      ctx.strokeRect(x - s, y - s, 2 * s, 2 * s);
      break;
    }
    case 'planetary nebula':
      circle(r * 0.55); ctx.stroke();
      ctx.beginPath();
      for (let k = 0; k < 4; k++) { const t = (k * Math.PI) / 2; ctx.moveTo(x + Math.cos(t) * r * 0.55, y + Math.sin(t) * r * 0.55); ctx.lineTo(x + Math.cos(t) * r * 1.15, y + Math.sin(t) * r * 1.15); }
      ctx.stroke();
      break;
    case 'star cluster':
      for (let k = 0; k < 10; k++) { const t = (k / 10) * Math.PI * 2; ctx.beginPath(); ctx.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, Math.max(0.7, 0.85 * u), 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'globular cluster':
      circle(r); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
      break;
    case 'supernova remnant':
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2 + Math.PI / 8, o = k % 2 ? 0.75 : 1.2; ctx.moveTo(x + Math.cos(t) * r * 0.4, y + Math.sin(t) * r * 0.4); ctx.lineTo(x + Math.cos(t) * r * o, y + Math.sin(t) * r * o); }
      ctx.stroke();
      circle(Math.max(0.9, r * 0.2)); ctx.fill();
      break;
    case 'pulsar': {
      circle(Math.max(1, r * 0.3)); ctx.fill();
      const t = -Math.PI / 3, dx = Math.cos(t) * r * 1.35, dy = Math.sin(t) * r * 1.35;
      ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      circle(r * 0.7); ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
      break;
    }
    case 'star': {
      const o = r * 1.15, w = r * 0.24;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2 - Math.PI / 2, d = k % 2 ? w : o; ctx.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d); }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'dwarf galaxy':
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r * 0.6, -0.45, 0, Math.PI * 2);
      ctx.globalAlpha = 0.2; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    case 'star system':
      // (Small and light, a faint shadow round it: hundreds of them must not cloud the galaxy. D3038: a quiet one is a point of light and only adds to what lies behind it: pale and half seen
      // through, with its shadow, it was darker than a galaxy's bright heart, a grey speck. From half strength on the plain dot comes in, whole at full strength. On a light sky added light would not be seen: there it is the dot always.)
      { const k = onLight ? 1 : Math.min(1, Math.max(0, 2 * strength - 1)), plain = k * k * (3 - 2 * k);
        if (plain < 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * strength * (1 - plain); ctx.fillStyle = colour; circle(0.85 * r); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        if (plain > 0) { ctx.globalAlpha = strength * plain; ctx.fillStyle = 'rgba(0,0,0,0.28)'; circle(r + Math.max(0.6, 0.8 * u)); ctx.fill(); ctx.globalAlpha = 0.85 * strength * plain; ctx.fillStyle = colour; circle(r); ctx.fill(); } }
      break;
    default:
      circle(r); ctx.stroke();
  }
  ctx.restore();
}

/** An atlas's colours for the kinds of places (light, to read on the galaxy's light). */
export const ATLAS_COLOURS: Record<string, string> = {
  'our star': '#ffe7b0', 'home system': '#ffe7b0', 'supermassive black hole': '#ffb066', 'black hole': '#ffb066',
  nebula: '#ff9fcb', 'star cluster': '#bcd4ff', 'globular cluster': '#ffe0a0', 'supernova remnant': '#a6f3e4',
  pulsar: '#a6f3e4', star: '#ffffff', 'dwarf galaxy': '#d9ccff', 'star system': '#dfe8ff',
};
