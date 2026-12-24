// How a missile with a look is drawn in flight (D13009; the looks: domain/missile-looks.ts). `l` is its whole line in
// screen points, `f` how far along it is (0 to 1); `u` a design point in screen points. Each of hundreds is its own by
// lot of its id (the length of its trail, how its head flickers), the same in every frame of a film. One with no look
// named is not drawn here: the renderer draws it as before.
import { cutLineBetween } from './routes.ts';
import { addLine } from './plane.ts';
import { missileLot, type MissileLook, type MissileStyle } from '../domain/missile-looks.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function lengthOf(l: ArrayLike<number>): number { let t = 0; for (let i = 2; i < l.length; i += 2) t += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return t; }
/** The place `d` along a line and the way it runs there (a unit step). */
function along(l: ArrayLike<number>, d: number): [number, number, number, number] {
  let left = Math.max(0, d), x = l[0], y = l[1], dx = 1, dy = 0;
  for (let i = 2; i < l.length; i += 2) {
    const sx = l[i] - l[i - 2], sy = l[i + 1] - l[i - 1], s = Math.hypot(sx, sy);
    if (!(s > 0)) continue;
    dx = sx / s; dy = sy / s;
    if (left <= s) return [l[i - 2] + dx * left, l[i - 1] + dy * left, dx, dy];
    left -= s; x = l[i]; y = l[i + 1];
  }
  return [x, y, dx, dy];
}
function stroke(ctx: Ctx, l: Float32Array, a: number, b: number): void {
  if (b - a <= 0.01) return;
  const part = cutLineBetween(l, a, b);
  if (part.length < 4) return;
  ctx.beginPath(); addLine(ctx, part); ctx.stroke();
}
const sprites = new Map<string, HTMLCanvasElement | OffscreenCanvas>();
/** A soft round light, kept as a small picture for each pair of colours (hundreds are drawn in a frame). */
function sprite(core: string, colour: string): HTMLCanvasElement | OffscreenCanvas {
  const key = `${core}|${colour}`;
  let c = sprites.get(key);
  if (!c) {
    const n = 64;
    c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n });
    const x = c.getContext('2d') as Ctx, g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, core); g.addColorStop(0.3, colour); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    if (sprites.size > 200) sprites.clear();
    sprites.set(key, c);
  }
  return c;
}
function glow(ctx: Ctx, x: number, y: number, r: number, core: string, colour: string, alpha: number): void {
  if (!(alpha > 0) || !(r > 0)) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite(core, colour), x - r, y - r, 2 * r, 2 * r);
}
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** A missile's settings beside its line's merged style (the merge keeps the line's own names alone). */
export const missileStyles = new WeakMap<object, MissileStyle & { many?: number }>();
let flying: { engine: object; revision: number; layerId: string; day: number; ms: number; n: number } | null = null;
/**
 * How many lines of a layer are drawing themselves at a moment (a salvo's missiles in flight): hundreds together are
 * drawn lighter, so that they read as many and not as one mat. Counted once for a layer and a moment.
 */
export function missilesFlying(engine: { featuresAt(layerId: string, t: { day: number; ms: number }): Array<{ progress?: number }> }, world: { revision: number }, layerId: string, t: { day: number; ms: number }): number {
  if (flying && flying.engine === engine && flying.revision === world.revision && flying.layerId === layerId && flying.day === t.day && flying.ms === t.ms) return flying.n;
  let n = 0;
  for (const fa of engine.featuresAt(layerId, t)) if (fa.progress !== undefined && fa.progress > 0 && fa.progress < 1) n++;
  flying = { engine, revision: world.revision, layerId, day: t.day, ms: t.ms, n };
  return n;
}
/** A missile in flight in its look. `seconds`: the screen's clock (its head flickers by it; 0: still). */
export function drawMissileLook(ctx: Ctx, l: Float32Array, f: number, colour: string, width: number, u: number, st: MissileStyle & { many?: number }, id: string, seconds = 0): void {
  if (l.length < 4 || !st.missile) return;
  const total = lengthOf(l);
  if (!(total > 0)) return;
  const head = total * Math.max(0, Math.min(1, f)), w = Math.max(1.1 * u, width), big = st.head ?? 1, long = st.trail ?? 1;
  const [hx, hy, dx, dy] = along(l, head), [ex, ey] = along(l, total);
  // (Many in flight together: each path and each smoke lighter.)
  const many = st.many ?? 1, light = many > 24 ? Math.max(0.2, Math.sqrt(24 / many)) : 1;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (st.missile === 'symbol') {
    // Its path so far, plain; a dark hair under it, so that it reads on any ground.
    if (st.path !== false) {
      // (Fainter towards where it came from, and the more so the more fly together: the way it flies reads, and
      // hundreds do not close up to a mat where their paths run together.)
      const [sx, sy] = along(l, 0), fade = (rgb: string, a: number) => { const g = ctx.createLinearGradient(sx, sy, hx, hy); g.addColorStop(0, `rgba(${rgb},${0.3 * light * light * a})`); if (light < 1) g.addColorStop(0.6, `rgba(${rgb},${(0.08 + 0.34 * light) * a})`); g.addColorStop(1, `rgba(${rgb},${a})`); return g; };
      const c = colour.startsWith('#') && colour.length === 7 ? `${parseInt(colour.slice(1, 3), 16)},${parseInt(colour.slice(3, 5), 16)},${parseInt(colour.slice(5, 7), 16)}` : null, thin = 0.55 + 0.45 * light;
      ctx.globalAlpha = 1;
      if (light >= 1) { ctx.strokeStyle = fade('0,0,0', 0.34); ctx.lineWidth = 0.85 * w + 1.6 * u; stroke(ctx, l, 0, head); }
      if (c) ctx.strokeStyle = fade(c, 0.9 * light); else { ctx.strokeStyle = colour; ctx.globalAlpha = 0.9 * light; }
      ctx.lineWidth = Math.max(1.1 * u, 0.85 * w * thin); stroke(ctx, l, 0, head);
    }
    // A small ring where it lands, as it lands: it comes and is gone again with the missile.
    if (st.ring !== false && f > 0.86) {
      const g = (f - 0.86) / 0.14, r = (2.5 + 6.5 * g) * w * big;
      ctx.globalAlpha = 0.95 * Math.sin(Math.PI * Math.min(1, g)) ** 0.7; ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1.5 * u, 0.7 * w);
      ctx.beginPath(); ctx.arc(ex, ey, r, 0, 2 * Math.PI); ctx.stroke();
    }
    // Its head: an arrowhead the way it flies.
    const a = Math.max(11 * u, 4.6 * w) * big, b = 0.42 * a, bx = hx - dx * a, by = hy - dy * a;
    ctx.globalAlpha = 1; ctx.fillStyle = colour; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.9 * u;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx - dy * b, by + dx * b); ctx.lineTo(hx - dx * 0.7 * a, hy - dy * 0.7 * a); ctx.lineTo(bx + dy * b, by - dx * b); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }
  // Seen from above. By lot: how long its smoke hangs behind it, how grey it is, how its flame flickers.
  const la = missileLot(id), lb = missileLot(id, 1), lc = missileLot(id, 2);
  const trail = Math.min(head, total * (0.24 + 0.16 * la) * long * (0.55 + 0.45 * light), (Math.max(ctx.canvas.width, ctx.canvas.height) / 2.2) * long * (0.55 + 0.45 * light));
  const grey = Math.round(214 + 26 * lb), smoke = `rgb(${grey},${grey - 3},${grey - 9})`;
  // Where it was launched: a flash, then a puff of smoke that thins as it goes.
  if (st.launch !== false && f < 0.34) {
    const [sx, sy] = along(l, 0);
    glow(ctx, sx, sy, (4 + 5 * smooth(f / 0.2)) * w * big, 'rgba(255,255,255,0.55)', `rgba(${grey},${grey},${grey},0.3)`, 0.5 * (1 - smooth(f / 0.34)));
    if (f < 0.07) glow(ctx, sx, sy, 7 * w * big, 'rgba(255,255,255,1)', colour, 1 - f / 0.07);
  }
  // Its smoke: one soft line that hangs where it was laid, thin and bright by the head, wider, fainter and a little
  // bent by the air the farther behind (bent by the place along the path, so it stands still while the head goes on).
  if (trail > 2 * u) {
    const from = head - trail, n = Math.max(6, Math.min(light < 1 ? 20 : 56, Math.round(trail / ((light < 1 ? 22 : 8) * u)))), pts = new Float32Array(2 * (n + 1)), seed = 97 * la + 31 * lb;
    const wave = (d: number) => { const x = d / (34 * u) + seed, i = Math.floor(x), t = x - i, e = t * t * (3 - 2 * t), h = (k: number) => { const v = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v) - 0.5; }; return h(i) * (1 - e) + h(i + 1) * e; };
    for (let k = 0; k <= n; k++) {
      const d = from + (trail * k) / n, [x, y, ax, ay] = along(l, d), back = 1 - k / n, off = 2.6 * w * back * back * wave(d);
      pts[2 * k] = x - ay * off; pts[2 * k + 1] = y + ax * off;
    }
    // (Its lightness goes into the colours: a see-through stroke of a gradient is slow to draw.)
    const thin = Math.max(0.42, light);
    const [tx, ty] = [pts[0], pts[1]], line = (stops: Array<[number, number]>, wide: number) => {
      const g = ctx.createLinearGradient(tx, ty, hx, hy);
      for (const [at, a] of stops) g.addColorStop(at, `rgba(${grey},${grey - 3},${grey - 9},${a * thin})`);
      ctx.strokeStyle = g; ctx.lineWidth = wide; ctx.beginPath(); addLine(ctx, pts); ctx.stroke();
    };
    ctx.lineCap = 'butt'; ctx.lineJoin = 'bevel'; ctx.globalAlpha = 1;
    // (Hundreds together: one line each, as wide as the two inner ones read from far.)
    if (light < 1) line([[0, 0], [0.35, 0.16], [0.85, 0.5], [1, 0.62]], 1.25 * w);
    else {
      line([[0, 0], [0.35, 0.1], [0.8, 0.16], [1, 0]], 3.4 * w);
      line([[0, 0], [0.3, 0.12], [0.85, 0.34], [1, 0.2]], 1.9 * w);
      line([[0, 0], [0.45, 0.1], [1, 0.62]], 0.8 * w);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  // Its flame, short behind the head, and the head white-hot in a glow of its colour.
  const flame = Math.min(trail, Math.max(9 * u, 0.09 * trail) * big), flick = seconds ? 1 + 0.14 * Math.sin(2 * Math.PI * (seconds * (6 + 3 * lc) + lb)) : 1;
  ctx.globalCompositeOperation = 'lighter';
  if (flame > u) {
    const [fx, fy] = along(l, head - flame), g = ctx.createLinearGradient(fx, fy, hx, hy);
    g.addColorStop(0, 'rgba(255,170,60,0)'); g.addColorStop(0.55, 'rgba(255,180,80,0.55)'); g.addColorStop(1, 'rgba(255,244,214,0.95)');
    ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.25 * w * big; stroke(ctx, l, head - flame, head);
  }
  glow(ctx, hx, hy, Math.max(4.5 * u, 3.2 * w) * big * flick, 'rgba(255,255,255,1)', colour, 0.95);
  // Where it ends with nothing of its own there (shot down, or no strike): a small pale burst as it arrives.
  if (st.ring !== false && f > 0.975) glow(ctx, hx, hy, 7 * w * big * smooth((f - 0.975) / 0.025), 'rgba(255,255,255,0.9)', colour, Math.sin(Math.PI * (f - 0.975) / 0.025) ** 0.8);
  ctx.restore();
}

/** One kept from before, as the renderer draws it (for its small picture alone). */
function drawBefore(ctx: Ctx, l: Float32Array, f: number, colour: string, width: number): void {
  const total = lengthOf(l), head = total * Math.min(1, f), tail = Math.min(total * 0.2, head), pieces = 12;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = colour;
  for (let k = 0; k < pieces; k++) { const q = (k + 1) / pieces; ctx.globalAlpha = 0.08 + 0.8 * q * q; ctx.lineWidth = Math.max(0.6, width * (0.35 + 0.65 * q)); stroke(ctx, l, head - tail + (tail * k) / pieces, head - tail + (tail * (k + 1)) / pieces); }
  const [x, y] = along(l, head);
  glow(ctx, x, y, Math.max(2, width * 1.6) * 3, 'rgba(255,255,255,1)', colour, 1);
  ctx.restore();
}

/** A small picture of a look (the row in the missile's panel): a missile two thirds of its way over a dark ground. */
export function drawMissilePicture(ctx: Ctx, w: number, h: number, look: MissileLook | 'before', colour: string, st: MissileStyle = {}): void {
  ctx.save();
  ctx.fillStyle = '#27323a'; ctx.fillRect(0, 0, w, h);
  const n = 24, l = new Float32Array(2 * (n + 1));
  for (let i = 0; i <= n; i++) { const t = i / n; l[2 * i] = w * (0.1 + 0.8 * t); l[2 * i + 1] = h * (0.8 - 0.62 * t + 0.34 * t * (1 - t) * -1.2); }
  const u = h / 54, width = 2.4 * u;
  if (look === 'before') drawBefore(ctx, l, 0.7, colour, width);
  else {
    if (look === 'symbol' && st.ring !== false) { ctx.globalAlpha = 0.5; ctx.strokeStyle = colour; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.arc(l[2 * n], l[2 * n + 1], 4.5 * u, 0, 2 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1; }
    drawMissileLook(ctx, l, look === 'symbol' ? 0.74 : 0.8, colour, width, u, { ...st, missile: look, ring: false }, 'picture');
  }
  ctx.restore();
}
