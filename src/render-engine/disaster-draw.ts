// The ready-made looks of a disaster, drawn (D13001, the overhaul's step 1). A nuclear strike with a look named
// (`domain/disaster-looks.ts`) is drawn here, over the map's conditions and under its names:
//   Symbol     a plain sign in a dark disc with a soft glow and its yield in words; a fixed size on the screen, so it is
//              seen at any distance; where many crowd together, points of light that add up.
//   Realistic  from straight above. What takes seconds (flash, fireball, shock wave, the cloud's top) plays on the
//              screen's clock: a film's own seconds, or on the working map from when it is set going; what stays (the
//              burnt ground, its fires dying down over days) follows the dates. True to size; far out a point of light
//              and a dark dot, so that it is never unseen.
//   Rings      a named ring for each effect, their tint on the land only.
// With any of them, when chosen: a danger zone and its name (smoke and fallout are conditions: `domain/disasters.ts`).
// What lies on the ground keeps to the land (the map's own picture of its land); light and cloud cross the coast.
// Small ready pictures are made once and stamped; each strike takes its own by lot from its number, so no two are alike
// and a frame of a film is the same whenever it is made. A disaster without a look named is not drawn here at all:
// it is one kept from before, drawn as before by the conditions and `drawStrikeRings`.
import type { Instant } from '../core-time/index.ts';
import { compare } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import { calendarOfSpace } from '../world-model/world-settings.ts';
import type { View } from './camera.ts';
import { projectPoint, type Sheet } from './plane.ts';
import { disasterThings, burntKm, type DisasterThing } from '../domain/disaster-things.ts';
import { daysBetween } from '../domain/fields.ts';
import { nuclearRings, dangerZones, strikeLookAfter, type DisasterLook, type LookChange } from '../domain/disasters.ts';
import { firesAt, lotNumber, signArrival, signSize, staysAt, strikeLot, strikeMoment, yieldText, SIGN_COLOUR, STRIKE_SECONDS, type Appearance, type LookStyle, type StrikeLot, type StrikeMoment, type StrikeSign } from '../domain/disaster-looks.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Picture = OffscreenCanvas | HTMLCanvasElement;

// ---- The screen's clock on the working map. A film brings its own (`secondsSince`); here a strike's seconds run from
// when it is set going: placed, given the look, the date passing its moment, or "Play" pressed.
const going = new Map<string, number>();
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** Sets strikes' seconds going from now (the working map). */
export function playLooks(ids: Iterable<string>, at = nowMs()): void { for (const id of ids) going.set(id, at); }
let held: number | null = null;
/** (For photographs and tests: every strike's seconds held at one value; null lets them run again.) */
export function holdLooksAt(sec: number | null): void { held = sec; }
/** Seconds on the screen since a strike was set going (infinite: not going, only what stays is shown). */
export function liveSeconds(id: string, at = nowMs()): number {
  if (held !== null) return held;
  const t0 = going.get(id);
  if (t0 === undefined) return Infinity;
  const sec = (at - t0) / 1000;
  if (sec > STRIKE_SECONDS) { going.delete(id); return Infinity; }
  return Math.max(0, sec);
}
/** Whether any strike's seconds are running (the working map is then drawn again and again). */
export function looksPlaying(at = nowMs()): boolean {
  for (const [id, t0] of going) if ((at - t0) / 1000 > STRIKE_SECONDS) going.delete(id);
  return going.size > 0;
}

// ---- A look tried before it is kept (pointing at a picture in the row): these strikes drawn as if changed so.
let preview: { ids: Set<string>; change: LookChange } | null = null;
export function previewLooks(p: { ids: Iterable<string>; change: LookChange } | null): void { preview = p ? { ids: new Set(p.ids), change: p.change } : null; }
export const looksPreviewed = () => preview !== null;
/** The look a strike is drawn with: its own, or the one being tried (only for strikes that have a look already). */
function lookNow(th: DisasterThing): DisasterLook | null {
  if (!th.look?.appearance) return null;
  return preview?.ids.has(th.id) ? strikeLookAfter(th, preview.change) : th.look;
}

// ---- Lots and noise for the ready pictures (whole numbers hashed: the same on every computer).
const hash = (n: number) => { let s = Math.imul(n | 0, 2654435761) >>> 0; s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; s ^= s >>> 13; s = Math.imul(s, 3266489917) >>> 0; s ^= s >>> 16; return (s >>> 0) / 4294967296; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
function noise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
  const h = (a: number, b: number) => hash(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(seed, 83492791));
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), fx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy);
}
const fbm = (x: number, y: number, seed: number, o = 4) => { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { v += a * noise2(x * f, y * f, seed + i * 17); n += a; a *= 0.5; f *= 2; } return v / n; };

// ---- Ready pictures, made once.
const pictures = new Map<string, Picture>();
function canvasOf(w: number, h: number): Picture {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
const ctxOf = (c: Picture) => c.getContext('2d') as Ctx;
function picture(key: string, size: number, draw: (x: Ctx, s: number) => void): Picture {
  let c = pictures.get(key);
  if (!c) { c = canvasOf(size, size); draw(ctxOf(c), size); pictures.set(key, c); }
  return c;
}
const glow = (name: string, stops: Array<[number, string]>) => picture(`glow:${name}`, 64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (const [t, c] of stops) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, s, s); });
const DOT = () => glow('dot', [[0, 'rgba(255,250,225,1)'], [0.16, 'rgba(255,214,90,0.95)'], [0.34, 'rgba(255,120,30,0.42)'], [0.62, 'rgba(230,50,10,0.12)'], [1, 'rgba(200,30,0,0)']]);
const FLASH = () => glow('flash', [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,252,230,0.9)'], [0.5, 'rgba(255,236,170,0.35)'], [1, 'rgba(255,220,140,0)']]);
const FIRE = () => glow('fire', [[0, 'rgba(255,255,235,1)'], [0.3, 'rgba(255,225,110,1)'], [0.55, 'rgba(255,130,25,0.9)'], [0.8, 'rgba(170,30,10,0.5)'], [1, 'rgba(90,10,0,0)']]);
const EMBER = () => glow('ember', [[0, 'rgba(255,176,70,0.95)'], [0.4, 'rgba(240,84,22,0.45)'], [1, 'rgba(180,30,0,0)']]);
const SOOT = () => glow('soot', [[0, 'rgba(20,16,14,0.95)'], [0.6, 'rgba(20,16,14,0.8)'], [0.82, 'rgba(20,16,14,0.3)'], [1, 'rgba(20,16,14,0)']]);
/** A sign's halo in its own colour (a soft glow that adds up). */
function halo(colour: string): Picture {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  return glow(`halo:${colour}`, [[0, `rgba(${r},${g},${b},0.85)`], [0.25, `rgba(${r},${Math.round(g * 0.8)},${Math.round(b * 0.6)},0.5)`], [0.6, `rgba(${r},${Math.round(g * 0.5)},${Math.round(b * 0.3)},0.14)`], [1, `rgba(${r},${Math.round(g * 0.4)},0,0)`]]);
}

/** The marks of the signs, drawn in a box from -1 to 1 in one colour. */
const MARKS: Record<StrikeSign, (x: Ctx) => void> = {
  trefoil(x) {
    x.beginPath(); x.arc(0, 0, 0.17, 0, 7); x.fill();
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; x.beginPath(); x.arc(0, 0, 0.78, a - Math.PI / 6, a + Math.PI / 6); x.arc(0, 0, 0.27, a + Math.PI / 6, a - Math.PI / 6, true); x.closePath(); x.fill(); }
  },
  cloud(x) {
    for (const [cx, cy, r] of [[0, -0.36, 0.36], [-0.36, -0.2, 0.26], [0.36, -0.2, 0.26]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
    x.beginPath(); x.moveTo(-0.13, -0.1); x.lineTo(0.13, -0.1); x.lineTo(0.2, 0.56); x.lineTo(0.44, 0.74); x.lineTo(-0.44, 0.74); x.lineTo(-0.2, 0.56); x.closePath(); x.fill();
  },
  burst(x) { x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 0.34 : 0.84; x.lineTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); x.fill(); },
  target(x) { x.lineWidth = 0.16; x.beginPath(); x.arc(0, 0, 0.62, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 0.22, 0, 7); x.fill(); },
  dot(x) { x.beginPath(); x.arc(0, 0, 0.4, 0, 7); x.fill(); },
};
/** A sign as a ready picture: a dark disc, a thin edge of its colour, the mark in its colour. */
function signPicture(sign: StrikeSign, colour: string): Picture {
  return picture(`sign:${sign}:${colour}`, 160, (x, s) => {
    x.translate(s / 2, s / 2); x.scale(s / 2, s / 2);
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = s / 20; x.shadowOffsetY = s / 80;
    x.beginPath(); x.arc(0, 0, 0.86, 0, 7);
    x.fillStyle = 'rgba(18,19,22,0.94)'; x.fill(); x.shadowColor = 'transparent';
    x.lineWidth = 0.07; x.strokeStyle = colour; x.stroke();
    x.fillStyle = colour; x.strokeStyle = colour;
    x.scale(0.62, 0.62);
    MARKS[sign](x);
  });
}

const CLOUD_PX = 224;
/**
 * A cloud's top as heights (0: none) at every point of its picture: a heap of round billows, large and high in the
 * middle, smaller and lower towards an uneven edge (stretched and lobed by lot), so that it is a cauliflower with
 * creases, not a plate. Eight of them.
 */
const cloudKept = new Map<number, Float32Array>();
function cloudHeights(v: number): Float32Array {
  const kept = cloudKept.get(v);
  if (kept) return kept;
  const s = CLOUD_PX, hgt = new Float32Array(s * s), st = 0.8 + 0.4 * hash(v * 5 + 1), ang = 7 * hash(v * 5 + 2), ca = Math.cos(ang), sa = Math.sin(ang);
  const lumps: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const h = (k: number) => hash(v * 977 + i * 31 + k), a = h(1) * 2 * Math.PI, far = i < 7 ? 0.3 * h(2) : Math.sqrt(h(2)), lobe = 0.72 + 0.56 * fbm(3 + 1.3 * Math.cos(a), 3 + 1.3 * Math.sin(a), 300 + v, 3);
    const d = 0.42 * far * lobe, ux = d * Math.cos(a) * st, uy = (d * Math.sin(a)) / st, r = (i < 7 ? 0.19 : lerp(0.17, 0.09, far)) * (0.8 + 0.5 * h(3));
    // (Its middle's height: a dome over the whole, so the rim's billows lie lower.)
    lumps.push([ux * ca - uy * sa, ux * sa + uy * ca, r, 0.34 * (1 - far * far)]);
  }
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const ux = (i + 0.5 - s / 2) / (s / 2), uy = (j + 0.5 - s / 2) / (s / 2);
    let top = 0;
    for (const [cx, cy, r, z] of lumps) { const q = r * r - (ux - cx) * (ux - cx) - (uy - cy) * (uy - cy); if (q > 0) { const hh = z + Math.sqrt(q); if (hh > top) top = hh; } }
    hgt[j * s + i] = top > 0 ? top + 0.02 * (fbm(i / 7, j / 7, 450 + v, 2) - 0.5) : 0;
  }
  cloudKept.set(v, hgt);
  return hgt;
}
/**
 * A cloud's top from above: lit from the north-west, shaded in its creases and towards the south-east, a thin uneven
 * veil round it. `tone`: 0 white, 1 a paler dust, 2 dust (each strike takes one by lot).
 */
function cloudPicture(v: number, tone: number): Picture {
  return picture(`cloud:${v}:${tone}`, CLOUD_PX, (x, s) => {
    const hgt = cloudHeights(v), im = x.createImageData(s, s), k = tone / 2, px = 2 / s;
    // (Lit and shaded colours: white to a warm dust.)
    const hi = [lerp(255, 246, k), lerp(254, 235, k), lerp(250, 214, k)], lo = [lerp(126, 112, k), lerp(124, 98, k), lerp(134, 88, k)], veilC = [lerp(222, 206, k), lerp(218, 192, k), lerp(212, 170, k)];
    const at = (i: number, j: number) => hgt[Math.max(0, Math.min(s - 1, j)) * s + Math.max(0, Math.min(s - 1, i))];
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const h = at(i, j), p = 4 * (j * s + i);
      // (The slope over two points each way; the light from the north-west and above.)
      const gx = (at(i + 2, j) - at(i - 2, j)) / (4 * px), gy = (at(i, j + 2) - at(i, j - 2)) / (4 * px), n = 1 / Math.hypot(gx, gy, 1);
      const lit = clamp((-gx * -0.56 + -gy * -0.56 + 0.61) * n), deep = clamp(h / 0.5);
      // (Its edge: the share of the points around that are cloud, so it is neither a stair nor a blur.)
      let al = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (at(i + a, j + b) > 0) al++;
      al /= 9;
      const shade = clamp(0.08 + 1.08 * lit ** 1.15) * lerp(0.74, 1, deep);
      const ux = (i - s / 2) / (s / 2), uy = (j - s / 2) / (s / 2), d = Math.hypot(ux, uy), veil = 0.14 * smooth((0.95 - d) / 0.3) * smooth((d - 0.2) / 0.3) * (0.4 + 0.9 * fbm(i / 40, j / 40, 500 + v, 3));
      const A = al + (1 - al) * veil, w = ((1 - al) * veil) / Math.max(A, 1e-3);
      for (let c = 0; c < 3; c++) im.data[p + c] = lerp(lerp(lo[c], hi[c], shade), veilC[c], w);
      im.data[p + 3] = 255 * clamp(A);
    }
    x.putImageData(im, 0, 0);
  });
}
/** A cloud's shadow: its outline, dark and soft. */
function shadowPicture(v: number): Picture {
  return picture(`shadow:${v}`, CLOUD_PX, (x, s) => {
    const dark = canvasOf(s, s), d = ctxOf(dark);
    d.drawImage(cloudPicture(v, 0), 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#05070a'; d.fillRect(0, 0, s, s);
    x.filter = `blur(${Math.round(s / 28)}px)`; x.drawImage(dark, 0, 0);
  });
}
/** The ground after: a dark burn with an uneven edge, darker and lighter inside. Four of them. */
function burnPicture(v: number): Picture {
  return picture(`burn:${v}`, 192, (x, s) => {
    const im = x.createImageData(s, s);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const dx = (i - s / 2) / (s / 2), dy = (j - s / 2) / (s / 2), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const edge = 0.62 + 0.22 * (fbm(2 + 1.6 * Math.cos(a), 2 + 1.6 * Math.sin(a), 50 + v) - 0.5) * 2, t = clamp((edge - d) / 0.32);
      const al = smooth(t) * (0.62 + 0.38 * fbm(i / 18, j / 18, 70 + v)) * (0.75 + 0.25 * smooth((0.5 - d) / 0.5)), p = 4 * (j * s + i);
      im.data[p] = 20; im.data[p + 1] = 16; im.data[p + 2] = 14; im.data[p + 3] = 255 * clamp(al);
    }
    x.putImageData(im, 0, 0);
  });
}

/** A ready picture stamped at a place: `size` across, turned, see-through. */
function stamp(ctx: Ctx, sp: Picture, x: number, y: number, size: number, rot = 0, alpha = 1): void {
  if (!(alpha > 0.004) || !(size > 0)) return;
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * Math.min(1, alpha);
  if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(sp, -size / 2, -size / 2, size, size); ctx.restore(); } else ctx.drawImage(sp, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = was;
}
function words(ctx: Ctx, text: string, x: number, y: number, px: number, o: { colour?: string; bold?: boolean; alpha?: number } = {}): void {
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.font = `${o.bold ? '600 ' : ''}${px.toFixed(1)}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, px / 4.2); ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(text, x, y);
  ctx.fillStyle = o.colour ?? '#f4f2ea'; ctx.fillText(text, x, y);
  ctx.restore();
}

// ---- One strike from above. Sizes are screen points, true to the map: `R` its fireball's radius at its largest, `H`
// how far most houses fell (the burnt ground reaches about there, the cloud's top spreads a little wider), `L` how far
// windows broke (the shock wave runs out to there). `shape`: how the map stretches the ground there (a circle on the
// ground is an ellipse on most maps), as a matrix of area 1.
type Shape = [number, number, number, number];
interface Above { x: number; y: number; R: number; H: number; L: number; shape: Shape; lot: StrikeLot; m: StrikeMoment; fires: number; stays: number; wind: number | null; seed: number; least: boolean; unit: number }

/** How near a strike is, by how far its houses fell on the screen: 0 far out (a point of light, a dark dot), 1 where its cloud and its fires have room. */
const nearOf = (H: number, unit: number) => smooth((H / unit - 5) / 7);
const shaped = (ctx: Ctx, a: Above, draw: () => void) => { ctx.save(); ctx.transform(a.shape[0], a.shape[1], a.shape[2], a.shape[3], a.x, a.y); draw(); ctx.restore(); };

/** The burnt ground (stays): out to about where most houses fell, its edge uneven, each turned its own way. Far out a dark dot. */
function drawBurn(ctx: Ctx, a: Above): number {
  const near = nearOf(a.H, a.unit), half = Math.max(a.least ? 4.2 * a.unit : 0, 1.8 * a.H), alpha = a.m.ground * a.stays * lerp(0.86, 0.92, near);
  if (alpha <= 0.004 || half < 0.2) return 0;
  // (Far out the uneven burn is too small to tell from a blot: a plain dark dot there, so that it reads.)
  const dot = a.least ? 1 - smooth((half / a.unit - 6) / 8) : 0;
  shaped(ctx, a, () => {
    if (dot < 1) stamp(ctx, burnPicture(a.lot.burn), 0, 0, 2 * half, a.lot.turn, alpha * (1 - dot));
    if (dot > 0) stamp(ctx, SOOT(), 0, 0, Math.max(11 * a.unit, 2.2 * half), 0, alpha * dot);
  });
  return half;
}
/** Fires in the ruins: small points, each strike its own scatter, dying down over days; far out one faint glow. */
function drawFires(ctx: Ctx, a: Above): number {
  const on = a.m.fires * a.fires * a.stays;
  if (on <= 0.004) return 0;
  const near = nearOf(a.H, a.unit), reach = 1.15 * a.H;
  shaped(ctx, a, () => {
    // (Far out: one bright point in its dark dot, as a town burning is seen from space.)
    if (near < 1 && a.least) stamp(ctx, DOT(), 0, 0, Math.max(9 * a.unit, 1.4 * a.H), 0, Math.min(1, 1.6 * on) * (1 - near));
    if (near > 0) for (let i = 0; i < a.lot.fires; i++) {
      const h = (k: number) => lotNumber(a.seed, 4 * i + k), ang = h(0) * 2 * Math.PI, d = Math.sqrt(h(1)) * reach;
      // (Each fire dies at its own time: the weaker ones first.)
      const own = lerp(0.5, 1, h(3)), left = clamp((on - (1 - own) * 0.9) / 0.35);
      stamp(ctx, EMBER(), d * Math.cos(ang), d * Math.sin(ang), Math.max(2.5 * a.unit, lerp(0.08, 0.2, h(2)) * a.H), 0, near * left * own);
    }
  });
  return Math.max(reach + 0.2 * a.H, 3 * a.unit);
}
/** The shock wave: a thin pale ring running out once. */
function drawShock(ctx: Ctx, a: Above): void {
  const s = a.m.shock, near = nearOf(a.H, a.unit);
  if (!s || near <= 0) return;
  shaped(ctx, a, () => {
    // (The moment's sizes are in fourteenths of its reach.)
    const k = a.L / 14, rr = s.radius * k;
    ctx.strokeStyle = `rgba(255,255,255,${(s.alpha * near).toFixed(3)})`; ctx.lineWidth = Math.max(1.2 * a.unit, s.width * k); ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${(0.21 * s.alpha * near).toFixed(3)})`; ctx.lineWidth = Math.max(3 * a.unit, 1.1 * k); ctx.beginPath(); ctx.arc(0, 0, Math.max(0.1, rr - 0.6 * k), 0, 7); ctx.stroke();
  });
}
/** The cloud's top from above with its shadow to the south-east: it rises (grows), drifts a little with the wind, stretches along it and thins. */
function drawCloud(ctx: Ctx, a: Above): void {
  const c = a.m.cloud, near = nearOf(a.H, a.unit);
  if (!c || near <= 0) return;
  // (The moment's sizes are such that a cloud of the middle lot spreads, at its widest, a little past where houses fell.)
  const k = a.H / 2.35, cr = c.radius * k, w = a.wind, dx = w === null ? 0 : c.drift * k * Math.sin(w), dy = w === null ? 0 : -c.drift * k * Math.cos(w);
  const st = w === null ? 1 : c.stretch, wa = w === null ? 0 : Math.PI / 2 - w, tone = a.lot.tone < 0.45 ? 0 : a.lot.tone < 0.8 ? 1 : 2;
  const put = (pic: Picture, px: number, py: number, alpha: number) => {
    if (alpha <= 0.004) return;
    ctx.save(); ctx.globalAlpha *= Math.min(1, alpha); ctx.translate(px, py); ctx.rotate(-wa); ctx.scale(st, 1 / Math.sqrt(st)); ctx.rotate(wa + a.lot.turn); ctx.drawImage(pic, -cr, -cr, 2 * cr, 2 * cr); ctx.restore();
  };
  shaped(ctx, a, () => {
    put(shadowPicture(a.lot.cloud), dx + 0.5 * cr, dy + 0.5 * cr, c.shadow * near);
    put(cloudPicture(a.lot.cloud, tone), dx, dy, c.alpha * near);
  });
}
/** The fireball (white, then yellow, orange, dark red) and the flash (half a second of white over everything near); both add light. */
function drawLight(ctx: Ctx, a: Above): void {
  const f = a.m.fireball, fl = a.m.flash, min = a.least ? a.unit : 0;
  if (f) stamp(ctx, FIRE(), a.x, a.y, 2.6 * Math.max(2.2 * min, f.radius * a.R), 0, f.alpha);
  if (fl) stamp(ctx, FLASH(), a.x, a.y, 2 * Math.max(7 * min, (fl.radius / 15) * 1.15 * a.L), 0, fl.alpha);
}

// ---- What lies on the ground is drawn apart, cut by the map's land, and laid over.
let scratch: Picture | null = null;
/**
 * Draws with `draw` and lays the result on `ctx` (picture pixels), kept to the land where the map has a picture of its
 * land (`land`: as large as the picture, or smaller at the same shape). `box`: the part of the picture drawn on.
 */
function onLand(ctx: Ctx, land: CanvasImageSource | null, box: [number, number, number, number], blend: GlobalCompositeOperation, draw: (g: Ctx) => void): void {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1])), x1 = Math.min(W, Math.ceil(box[2])), y1 = Math.min(H, Math.ceil(box[3])), w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  if (!land) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = blend; draw(ctx); ctx.restore(); return; }
  if (!scratch || scratch.width < w || scratch.height < h) scratch = canvasOf(Math.max(w, scratch?.width ?? 0, 256), Math.max(h, scratch?.height ?? 0, 256));
  const g = ctxOf(scratch);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.setTransform(1, 0, 0, 1, -x0, -y0);
  draw(g);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1;
  const lw = (land as { width: number }).width, lh = (land as { height: number }).height, kx = lw / W, ky = lh / H;
  g.drawImage(land, x0 * kx, y0 * ky, w * kx, h * ky, 0, 0, w, h);
  g.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = blend; ctx.drawImage(scratch, 0, 0, w, h, x0, y0, w, h); ctx.restore();
}

// ---- The frame: where a place falls on the picture, and how the map stretches the ground there.
export interface LooksFrame {
  world: World; spaceId: string; t: Instant; view: View; sheet: Sheet;
  /** A film's clock: screen seconds since the frame that shows a moment (absent: the working map, where strikes are set going). */
  secondsSince?: (t0: Instant) => number;
  /** Screen seconds into a film (0 on the working map): for what flickers. */
  mediaSeconds?: number;
  /** The map's land as a picture over the whole frame (null: the map has none; nothing is cut). Asked for only when needed. */
  land: () => CanvasImageSource | null;
}
interface Spot { x: number; y: number; shape: Shape; k: number; lon: number }

/** (For tests: what the last frame drew.) */
export const lastLooks = { symbols: 0, points: 0, realistic: 0, rings: 0, zones: 0, names: 0, playing: 0, ms: 0 };

/**
 * Every nuclear strike of the map with a look named, as it is at `t`, drawn on `ctx`. Those kept from before (no look
 * named) are left to the drawing of before.
 */
export function drawDisasterLooks(ctx: CanvasRenderingContext2D, f: LooksFrame): void {
  Object.assign(lastLooks, { symbols: 0, points: 0, realistic: 0, rings: 0, zones: 0, names: 0, playing: 0, ms: 0 });
  const began = nowMs();
  const { world, spaceId, t, view, sheet } = f;
  const space = world.get('map_space', spaceId);
  if (!space || space.kind !== 'sphere' || sheet.kind === 'flat') return;
  const all: Array<{ th: DisasterThing; look: DisasterLook; age: number }> = [];
  for (const th of disasterThings(world).values()) {
    if (th.kind !== 'nuclear' || th.spaceId !== spaceId || !th.t || !th.look?.appearance || compare(th.t, t) > 0) continue;
    const look = lookNow(th);
    if (look?.appearance) all.push({ th, look, age: daysBetween(th.t, t) });
  }
  if (!all.length) return;
  const Rkm = (space.radius_m ?? 6371008.8) / 1000, u = view.unit, rad = Math.PI / 180;
  const [pk, pe, pf] = sheet.placement(view);
  const m = ctx.getTransform().multiply(new DOMMatrix([pk, 0, 0, pk, pe, pf]));
  const W = ctx.canvas.width, H = ctx.canvas.height, maxLat = sheet.kind === 'mercator' ? 85.05 : 90;
  const toScreen = (lon: number, lat: number, copy: number): [number, number] | null => {
    const [px, py] = projectPoint(sheet.kind, lon + 360 * copy - sheet.lonRef, Math.max(-maxLat, Math.min(maxLat, lat)));
    if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
    const sx = (px - sheet.ox) * sheet.S, sy = (py - sheet.oy) * sheet.S;
    return [m.a * sx + m.c * sy + m.e, m.b * sx + m.d * sy + m.f];
  };
  /** The place `km` from a place towards a bearing (radians from north), on the sphere. */
  const destination = (from: [number, number], km: number, b: number): [number, number] => {
    const d = km / Rkm, p1 = from[1] * rad;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    return [from[0] + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2)) / rad, p2 / rad];
  };
  /** Where a place falls on the picture, in each copy of the planet shown within `reachKm` of the picture; the map's stretch there. */
  const spots = (at: [number, number], reachKm: number, marginPx: number): Spot[] => {
    const reach = Math.min(89, reachKm / Rkm / rad + 0.01), wide = reach / Math.max(0.05, Math.cos(at[1] * rad));
    const out: Spot[] = [];
    for (const copy of sheet.copies([at[0] - wide, at[1] - reach, at[0] + wide, at[1] + reach])) {
      const p = toScreen(at[0], at[1], copy);
      if (!p) continue;
      // (A kilometre east and north of it, on the picture: by a step small enough to be straight, large enough to be exact.)
      const step = Math.max(0.5, Math.min(50, reachKm / 4 || 1)), e = toScreen(...destination(at, step, Math.PI / 2), copy), n = toScreen(...destination(at, step, 0), copy);
      if (!e || !n) continue;
      const ax = (e[0] - p[0]) / step, ay = (e[1] - p[1]) / step, bx = (n[0] - p[0]) / step, by = (n[1] - p[1]) / step;
      const k = Math.sqrt(Math.abs(ax * by - ay * bx));
      if (!(k > 0) || !Number.isFinite(k)) continue;
      const far = reachKm * Math.max(Math.hypot(ax, ay), Math.hypot(bx, by)) + marginPx;
      if (p[0] < -far || p[1] < -far || p[0] > W + far || p[1] > H + far) continue;
      // (East to the right, south down, as a matrix of area 1.)
      out.push({ x: p[0], y: p[1], shape: [ax / k, ay / k, -bx / k, -by / k], k, lon: at[0] + 360 * copy });
    }
    return out;
  };
  /** A circle on the sphere round a place, `km` out, as a path on the picture (one copy), and its northernmost point. */
  // (As many points as its size on the screen asks for: a ring a few points wide needs no more than a few dozen.)
  const circle = (at: [number, number], km: number, copy: number, px = Infinity): { path: Path2D; top: [number, number] | null; ne: [number, number] | null; bottom: [number, number] | null; box: [number, number, number, number] } => {
    const path = new Path2D();
    let on = false, top: [number, number] | null = null, ne: [number, number] | null = null, bottom: [number, number] | null = null;
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    const n = 8 * clamp(Math.ceil(px / (5 * u)), 3, 12);
    for (let i = 0; i <= n; i++) {
      const q = toScreen(...destination(at, km, (i / n) * 2 * Math.PI), copy);
      if (!q) { on = false; continue; }
      if (i === 0) top = q; if (i === n / 8) ne = q; if (i === n / 2) bottom = q;
      box[0] = Math.min(box[0], q[0] - 2); box[1] = Math.min(box[1], q[1] - 2); box[2] = Math.max(box[2], q[0] + 2); box[3] = Math.max(box[3], q[1] + 2);
      if (on) path.lineTo(q[0], q[1]); else { path.moveTo(q[0], q[1]); on = true; }
    }
    path.closePath();
    return { path, top, ne, bottom, box };
  };
  const secOf = (th: DisasterThing): number => {
    if (preview?.ids.has(th.id)) return preview.change.appearance === 'realistic' ? 6.5 : Infinity;
    return f.secondsSince ? f.secondsSince(th.t!) : liveSeconds(th.id);
  };
  let land: CanvasImageSource | null | undefined;
  const frameAt = ctx.getTransform();
  // (Asked for with the frame's own placing: the map makes its land's picture by it.)
  const landNow = () => { if (land === undefined) { ctx.save(); ctx.setTransform(frameAt); land = f.land(); ctx.restore(); } return land; };
  const cal = calendarOfSpace(space);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // ---- Realistic: the ground first (burnt ground, then its fires as light), cut to the land; then what is in the air.
  const above: Above[] = [];
  const names: Array<{ x: number; y: number; text: string; alpha: number }> = [];
  for (const { th, look, age } of all) {
    if (look.appearance !== 'realistic') continue;
    const stays = staysAt(look.style, age), lot = strikeLot(th.parts[0]?.source.seed ?? 1), sec = secOf(th), m0 = strikeMoment(sec, lot);
    const burst = look.burst ?? 'air', rings = nuclearRings(th.size, burst), fire = rings[4].km * lot.scale, houses = rings[2].km * lot.scale, light = rings[0].km, least = !look.style?.trueSize;
    if (Number.isFinite(sec) && sec < STRIKE_SECONDS && !preview?.ids.has(th.id)) lastLooks.playing++;
    for (const s of spots(th.at, 1.3 * light, 12 * u)) {
      const near = nearOf(houses * s.k, u);
      // (Far out a round point; nearer, stretched as the map stretches the ground.)
      const shape: Shape = [lerp(1, s.shape[0], near), lerp(0, s.shape[1], near), lerp(0, s.shape[2], near), lerp(1, s.shape[3], near)];
      above.push({ x: s.x, y: s.y, R: fire * s.k, H: houses * s.k, L: light * s.k, shape, lot, m: m0, fires: firesAt(age), stays, wind: look.wind === 'none' ? null : th.windDeg * rad, seed: th.parts[0]?.source.seed ?? 1, least, unit: u });
      if (look.extras?.name && stays > 0) names.push({ x: s.x, y: s.y + Math.max(1.3 * houses * s.k, 4 * u) + 12 * u, text: nameOf(world, th, cal), alpha: stays });
    }
    lastLooks.realistic++;
  }
  if (above.length) {
    const box = (reach: (a: Above) => number): [number, number, number, number] => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const a of above) { const r = 1.5 * reach(a) + 2; x0 = Math.min(x0, a.x - r); y0 = Math.min(y0, a.y - r); x1 = Math.max(x1, a.x + r); y1 = Math.max(y1, a.y + r); }
      return [x0, y0, x1, y1];
    };
    if (above.some((a) => a.m.ground * a.stays > 0.004)) onLand(ctx, landNow(), box((a) => Math.max(5 * u, 1.85 * a.H)), 'source-over', (g) => { for (const a of above) drawBurn(g, a); });
    if (above.some((a) => a.m.fires * a.fires * a.stays > 0.004)) onLand(ctx, landNow(), box((a) => Math.max(5 * u, 1.5 * a.H)), 'lighter', (g) => { g.globalCompositeOperation = 'lighter'; for (const a of above) drawFires(g, a); });
  }

  // ---- Rings: each effect's reach as a thin named ring, its tint on the land only; far out a small mark.
  type Ringed = { mid: [number, number]; stays: number; small: number; come: number; names: boolean; rings: ReturnType<typeof nuclearRings>; drawn: Array<{ r: ReturnType<typeof nuclearRings>[number]; c: ReturnType<typeof circle> }> };
  const ringed: Ringed[] = [];
  for (const { th, look, age } of all) {
    if (look.appearance !== 'rings') continue;
    const stays = staysAt(look.style, age);
    if (stays <= 0) continue;
    const rings = nuclearRings(th.size, look.burst ?? 'air'), least = !look.style?.trueSize, sec = secOf(th);
    // (Arriving, on the screen's clock: the rings run out to their places in half a second.)
    const come = Number.isFinite(sec) ? smooth(sec / 0.5) : 1;
    for (const s of spots(th.at, rings[0].km, 40 * u)) {
      // (Told from its size on the screen before any ring is worked out: far out it is a mark, and costs no more.)
      const outer = rings[0].km * s.k, small = least ? 1 - smooth((outer / u - 5) / 5) : 0;
      if (small >= 1) { ringed.push({ mid: [s.x, s.y], stays, small, come, names: false, rings, drawn: [] }); continue; }
      if (outer < 0.6 * u) continue;
      const copy = Math.round((s.lon - th.at[0]) / 360);
      ringed.push({ mid: [s.x, s.y], stays, small, come, names: look.style?.ringNames !== false && come >= 1, rings, drawn: rings.map((r) => ({ r, c: circle(th.at, Math.max(1e-3, r.km * come), copy, r.km * come * s.k) })) });
      if (look.extras?.name) { const low = ringed[ringed.length - 1].drawn[0].c.bottom; names.push({ x: s.x, y: Math.max(s.y + 8 * u, low ? low[1] : s.y) + 12 * u, text: nameOf(world, th, cal), alpha: stays }); }
    }
    lastLooks.rings++;
  }
  if (ringed.length) {
    // Their tints, all at once, on the land only.
    const tinted = ringed.filter((g) => g.drawn.length);
    if (tinted.length) {
      const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const g of tinted) { const b = g.drawn[0].c.box; box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]); box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]); }
      onLand(ctx, landNow(), box, 'source-over', (g2) => { for (const g of tinted) { g2.globalAlpha = g.stays * (1 - g.small); for (const d of g.drawn) { g2.fillStyle = `${d.r.color}24`; g2.fill(d.c.path); } } g2.globalAlpha = 1; });
    }
    ctx.lineJoin = 'round';
    for (const g of ringed) {
      const mid = g.mid, size = (c: ReturnType<typeof circle>) => (c.top ? Math.hypot(c.top[0] - mid[0], c.top[1] - mid[1]) : 0);
      if (g.drawn.length) {
        ctx.globalAlpha = g.stays * (1 - g.small);
        for (const d of g.drawn) {
          ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = 2.8 * u; ctx.stroke(d.c.path);
          ctx.strokeStyle = d.r.color; ctx.lineWidth = 1.5 * u; ctx.stroke(d.c.path);
        }
        // Their names, each at the top of its ring where it has room (not over the ring inside it, nor the one outside).
        if (g.names) {
          const fs = 11.5 * u;
          let above0 = -Infinity;
          for (let i = g.drawn.length - 1; i >= 0; i--) {
            const d = g.drawn[i], r = size(d.c), inner = i + 1 < g.drawn.length ? size(g.drawn[i + 1].c) : 0;
            if (!d.c.top || r < 22 * u || r - inner < 1.5 * fs || r - above0 < 1.5 * fs) continue;
            const short = RING_NAMES[d.r.key], km = d.r.km >= 10 ? `${d.r.km.toFixed(0)} km` : `${d.r.km.toFixed(1)} km`;
            words(ctx, r > 62 * u ? `${short} · ${km}` : short, d.c.top[0], d.c.top[1] + 0.85 * fs, fs, { colour: d.r.color });
            above0 = r;
          }
        }
      }
      if (g.small > 0) {
        // (Far out: a small ring and dot in the rings' colours, so that it is never unseen.)
        ctx.globalAlpha = g.stays * g.small;
        ctx.beginPath(); ctx.arc(mid[0], mid[1], 5.5 * u, 0, 7); ctx.fillStyle = 'rgba(18,19,22,0.5)'; ctx.fill(); ctx.strokeStyle = g.rings[1].color; ctx.lineWidth = 1.5 * u; ctx.stroke();
        ctx.beginPath(); ctx.arc(mid[0], mid[1], 1.9 * u, 0, 7); ctx.fillStyle = g.rings[4].color; ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---- A danger zone, when chosen: a dashed line round the area kept out of, a small sign on it, while it stands.
  for (const { th, look, age } of all) {
    const z = look.extras?.zone ? dangerZones('nuclear', th.size, look) : null;
    if (!z || age > z.years * 365.25) continue;
    for (const sp of spots(th.at, z.nogo, 20 * u)) {
      // (Too small to be a line round anything: left out, before its outline is worked out.)
      if (z.nogo * sp.k < 9 * u) continue;
      const mid: [number, number] = [sp.x, sp.y], c = circle(th.at, z.nogo, Math.round((sp.lon - th.at[0]) / 360));
      if (!c.top) continue;
      const r = Math.hypot(c.top[0] - mid[0], c.top[1] - mid[1]);
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3 * u; ctx.stroke(c.path);
      ctx.setLineDash([7 * u, 5 * u]); ctx.strokeStyle = SIGN_COLOUR; ctx.lineWidth = 1.6 * u; ctx.stroke(c.path); ctx.setLineDash([]);
      if (c.ne && r > 26 * u && look.appearance !== 'symbol') stamp(ctx, signPicture('trefoil', SIGN_COLOUR), c.ne[0], c.ne[1], 20 * u);
      if (c.ne && r > 60 * u) words(ctx, `Danger zone · ${z.nogo >= 10 ? z.nogo.toFixed(0) : z.nogo.toFixed(1)} km`, c.top[0], c.top[1] - 9 * u, 11.5 * u, { colour: SIGN_COLOUR });
    }
    lastLooks.zones++;
  }

  // ---- Realistic, in the air: the shock wave, the cloud and its shadow; then the light, which adds up.
  if (above.length) {
    for (const a of above) drawShock(ctx, a);
    for (const a of above) drawCloud(ctx, a);
    ctx.globalCompositeOperation = 'lighter';
    for (const a of above) drawLight(ctx, a);
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- Symbol: the sign, a fixed size on the screen, with a soft glow and its yield in words where there is room.
  const signs: Array<{ x: number; y: number; size: number; th: DisasterThing; look: DisasterLook; stays: number; sec: number }> = [];
  for (const { th, look, age } of all) {
    if (look.appearance !== 'symbol') continue;
    const stays = staysAt(look.style, age);
    if (stays <= 0) continue;
    const size = signSize(look.style, th.size) * u, sec = secOf(th);
    if (Number.isFinite(sec) && sec < 1.2) lastLooks.playing++;
    for (const copy of sheet.copies([th.at[0] - 0.01, th.at[1] - 0.01, th.at[0] + 0.01, th.at[1] + 0.01])) {
      const p = toScreen(th.at[0], th.at[1], copy);
      if (p && p[0] > -3 * size && p[1] > -3 * size && p[0] < W + 3 * size && p[1] < H + 3 * size) signs.push({ x: p[0], y: p[1], size, th, look, stays, sec });
    }
  }
  if (signs.length) {
    // How crowded: the mean number of signs in a cell of 40 screen points that holds any. Crowded, each is a point of
    // light, smaller and fainter the more crowd around it, and lights add up; with room, the sign itself.
    // Crowded too where most signs lie over a neighbour (a few hundred across a continent), though each cell holds few.
    const cells = new Map<number, number[]>(), cellOf = (x: number, y: number) => Math.floor(x / (40 * u)) * 100003 + Math.floor(y / (40 * u));
    signs.forEach((s, i) => { const key = cellOf(s.x, s.y), list = cells.get(key); if (list) list.push(i); else cells.set(key, [i]); });
    let over = 0;
    if (signs.length >= 12) for (const s of signs) {
      let hit = false;
      for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) for (const k of cells.get(cellOf(s.x + dx * 40 * u, s.y + dy * 40 * u)) ?? []) { const o = signs[k]; if (o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 0.42 * (o.size + s.size)) { hit = true; break; } }
      if (hit) over++;
    }
    const crowd = signs.length / Math.max(1, cells.size), far = Math.max(smooth((crowd - 1.7) / 0.9), smooth((over / signs.length - 0.42) / 0.14)), thin = clamp(3.4 / Math.sqrt(crowd), 0.3, 1), roomy = (1 - smooth((crowd - 1.15) / 0.4)) * (1 - far);
    const flick = (s: (typeof signs)[number]) => (f.mediaSeconds ? 1 + 0.14 * Math.sin(2 * Math.PI * (f.mediaSeconds / 2.6 + strikeLot(s.th.parts[0]?.source.seed ?? 1).flicker)) : 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of signs) {
      const colour = s.look.style?.colour ?? SIGN_COLOUR, arrive = signArrival(s.sec);
      if (far < 1) stamp(ctx, halo(colour), s.x, s.y, 3.2 * s.size, 0, 0.42 * (1 - far) * s.stays * arrive.glow * flick(s));
      if (far > 0) { const r = (5 + 3.2 * Math.cbrt(s.th.size / 100)) * thin * u; stamp(ctx, DOT(), s.x, s.y, 2 * r, 0, 0.85 * clamp(0.45 + 0.55 * thin) * far * s.stays * flick(s)); lastLooks.points++; }
    }
    ctx.globalCompositeOperation = 'source-over';
    if (far < 1) {
      const placed: Array<[number, number, number, number]> = signs.map((s) => [s.x - s.size / 2, s.y - s.size / 2, s.x + s.size / 2, s.y + s.size / 2]);
      // (The larger first for their words; drawn from the top of the picture down, so that a lower sign lies over a higher one.)
      const order = [...signs].sort((a, b) => a.y - b.y);
      for (const s of order) {
        const colour = s.look.style?.colour ?? SIGN_COLOUR, arrive = signArrival(s.sec), alpha = (1 - far) * s.stays;
        if (arrive.ring) { ctx.strokeStyle = colour; ctx.globalAlpha = arrive.ring.alpha * alpha; ctx.lineWidth = Math.max(1.2 * u, 0.06 * s.size); ctx.beginPath(); ctx.arc(s.x, s.y, arrive.ring.radius * s.size * 0.5, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
        stamp(ctx, signPicture(s.look.style?.sign ?? 'trefoil', colour), s.x, s.y, s.size * arrive.scale, 0, alpha);
        lastLooks.symbols++;
      }
      if (roomy > 0.02) for (const s of [...signs].sort((a, b) => b.size - a.size)) {
        const fs = 12 * u, lines: string[] = [];
        if (s.look.style?.yieldText !== false && s.size >= 15 * u) lines.push(yieldText(s.th.size));
        if (s.look.extras?.name) lines.push(nameOf(world, s.th, cal));
        lines.forEach((text, i) => {
          const y = s.y + s.size / 2 + (0.75 + 1.25 * i) * fs, half = 0.3 * fs * text.length + 2;
          const rect: [number, number, number, number] = [s.x - half, y - 0.6 * fs, s.x + half, y + 0.6 * fs];
          // (Only where there is room: not over another sign nor over words already placed.)
          if (placed.some((p, k) => !(signs[k] === s && k < signs.length) && p[0] < rect[2] && p[2] > rect[0] && p[1] < rect[3] && p[3] > rect[1])) return;
          placed.push(rect);
          words(ctx, text, s.x, y, fs, { alpha: roomy * s.stays * (Number.isFinite(s.sec) ? smooth((s.sec - 0.25) / 0.4) : 1) });
          if (i === 1 || s.look.style?.yieldText === false) lastLooks.names++;
        });
      }
    }
  }
  for (const n of names) { words(ctx, n.text, n.x, n.y, 12 * u, { alpha: n.alpha }); lastLooks.names++; }
  ctx.restore();
  lastLooks.ms = nowMs() - began;
}

/** A ring's name on the map, short. */
const RING_NAMES: Record<string, string> = { light: 'Light damage', burns: 'Burns', houses: 'Houses fall', heavy: 'Heavy damage', fireball: 'Fireball' };

/** A strike's name and date as written under it: its own event's name where that was given one, else its yield, and the day it struck. */
function nameOf(world: World, th: DisasterThing, cal: ReturnType<typeof calendarOfSpace>): string {
  const ev = th.ownEvent && th.eventId ? world.get('event', th.eventId) : undefined;
  const name = ev && ev.name !== th.name ? ev.name : yieldText(th.size);
  return th.t ? `${name} · ${cal.format(th.t, 'day')}` : name;
}

/**
 * A small picture of a look, for the row that picks it: the very thing (a strike of `kt`, its sign and colour), drawn
 * by the look's own drawing on a plain ground. 'before': the look of before the ready-made ones.
 */
export function drawLookPicture(ctx: Ctx, w: number, h: number, look: Appearance | 'before', o: { kt: number; style?: LookStyle; seed?: number; burst?: 'air' | 'ground' }): void {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // (A plain ground in the terrain's own middle tone, so that dark and light both read.)
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5d6b52'); g.addColorStop(1, '#526046');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const x = w / 2, y = h / 2, seed = o.seed ?? 3, unit = h / 70;
  if (look === 'symbol') {
    const colour = o.style?.colour ?? SIGN_COLOUR, size = Math.min(0.62 * h, 0.62 * h * (signSize(o.style, o.kt) / signSize(o.style, 1000)) ** 0.5);
    ctx.globalCompositeOperation = 'lighter'; stamp(ctx, halo(colour), x, y, 2.9 * size, 0, 0.5); ctx.globalCompositeOperation = 'source-over';
    stamp(ctx, signPicture(o.style?.sign ?? 'trefoil', colour), x, y, size);
  } else if (look === 'realistic') {
    const lot = strikeLot(seed), a: Above = { x, y: y + 0.02 * h, R: 0.05 * h, H: 0.2 * h, L: 0.7 * h, shape: [1, 0, 0, 1], lot: { ...lot, scale: 1, reach: 4.4 }, m: strikeMoment(6.4, { pace: 1, reach: 4.4, stretch: 0 }), fires: 1, stays: 1, wind: null, seed, least: false, unit: h / 200 };
    drawBurn(ctx, a); ctx.globalCompositeOperation = 'lighter'; drawFires(ctx, a); ctx.globalCompositeOperation = 'source-over'; drawCloud(ctx, a);
  } else if (look === 'rings') {
    const rings = nuclearRings(o.kt, o.burst ?? 'air'), k = (0.44 * h) / rings[0].km;
    for (const r of rings) { ctx.beginPath(); ctx.arc(x, y, r.km * k, 0, 7); ctx.fillStyle = `${r.color}26`; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.6 * unit; ctx.stroke(); ctx.strokeStyle = r.color; ctx.lineWidth = 1.4 * unit; ctx.stroke(); }
  } else {
    // (Before: the burn as a soft orange patch with its fallout as a yellow-green smear downwind.)
    ctx.save(); ctx.translate(x - 0.12 * w, y + 0.04 * h); ctx.rotate(-0.3);
    const p = ctx.createLinearGradient(0, 0, 0.6 * w, 0); p.addColorStop(0, 'rgba(226,214,90,0.7)'); p.addColorStop(1, 'rgba(226,214,90,0)');
    ctx.fillStyle = p; ctx.beginPath(); ctx.moveTo(0, -0.08 * h); ctx.lineTo(0.6 * w, -0.3 * h); ctx.lineTo(0.6 * w, 0.3 * h); ctx.lineTo(0, 0.08 * h); ctx.closePath(); ctx.fill(); ctx.restore();
    const b = ctx.createRadialGradient(x - 0.12 * w, y + 0.04 * h, 0, x - 0.12 * w, y + 0.04 * h, 0.2 * h);
    b.addColorStop(0, 'rgba(255,196,90,0.95)'); b.addColorStop(0.55, 'rgba(226,96,36,0.9)'); b.addColorStop(1, 'rgba(150,50,20,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x - 0.12 * w, y + 0.04 * h, 0.2 * h, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/** A sign alone, for the row of signs to choose from. */
export function drawSignPicture(ctx: Ctx, size: number, sign: StrikeSign, colour: string): void {
  ctx.clearRect(0, 0, size, size);
  stamp(ctx, signPicture(sign, colour), size / 2, size / 2, 0.92 * size);
}

/** (For judging the ready pictures by eye, large: `docs/research/disasters/overhaul/step-1/pictures.mjs`.) */
export const __test = {
  cloud(ctx: Ctx, x: number, y: number, r: number, v: number, tone: number): void { stamp(ctx, shadowPicture(v), x + 0.5 * r, y + 0.5 * r, 2 * r, 0, 0.4); stamp(ctx, cloudPicture(v, tone), x, y, 2 * r); },
  burn(ctx: Ctx, x: number, y: number, r: number, v: number): void { stamp(ctx, burnPicture(v), x, y, 2 * r); },
  strike(ctx: Ctx, x: number, y: number, R: number, sec: number, seed: number, fires: number): void {
    const lot = strikeLot(seed), a: Above = { x, y, R: R * lot.scale, H: 5.3 * R * lot.scale, L: 14 * R, shape: [1, 0, 0, 1], lot, m: strikeMoment(sec, lot), fires, stays: 1, wind: 1.05, seed, least: true, unit: 1 };
    drawBurn(ctx, a); ctx.globalCompositeOperation = 'lighter'; drawFires(ctx, a); ctx.globalCompositeOperation = 'source-over'; drawShock(ctx, a); drawCloud(ctx, a);
    ctx.globalCompositeOperation = 'lighter'; drawLight(ctx, a); ctx.globalCompositeOperation = 'source-over';
  },
};

// (For the app's tests and photographs, as window.__mapmaker is: the clock to hold, what the last frame drew.)
if (typeof window !== 'undefined') (window as unknown as { __disasterLooks: unknown }).__disasterLooks = { playLooks, holdLooksAt, previewLooks, lastLooks, things: (world: World) => [...disasterThings(world).values()] };
