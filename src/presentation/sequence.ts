// Shots (sequences): presentation recipes that point at the world and never copy it.
// A shot maps screen time (frames) to historical time through its time-remap keys, and to a camera
// through its camera keys. Cues bring things on at set frames (a spotlight, routes drawing
// themselves on, names, callouts), and a shot can draw the map with a look of its own. Shot data
// lives in the `sequence` table, apart from the world data: nothing a shot does changes the map.
import { type Instant, lerp, fromJSONValue, toJSONValue, gregorian, instant, MS_PER_DAY, type Precision } from '../core-time/index.ts';
import { type Camera, interpolateCamera, tiltOf, MAX_TILT } from '../render-engine/camera.ts';
import type { CueAnchor, ShotEffects, FocusEffect, CalloutEffect } from '../render-engine/star-shot.ts';
import type { PassName } from '../render-engine/map-renderer.ts';
import type { LookValues } from '../star-look/fields.ts';

/**
 * How a key moves on to the next one. Glide keeps moving through the key (a camera move or a
 * stretch of history with several keys flows as one), ease in and out settles at each key, even
 * keeps one speed, and hold stays put until the next key.
 */
export type Ease = 'linear' | 'smooth' | 'glide' | 'hold';

export const EASES: Array<{ id: Ease; name: string; hint: string }> = [
  { id: 'glide', name: 'Glide', hint: 'Keeps moving through the keys in between, slowing only where the move begins and ends' },
  { id: 'smooth', name: 'Ease in/out', hint: 'Eases in and out: starts gently and settles at the next key' },
  { id: 'linear', name: 'Even', hint: 'The same speed all the way to the next key' },
  { id: 'hold', name: 'Hold', hint: 'Stays as it is until the next key' },
];

export interface TimeKey { frame: number; at: [number, number] | '-inf' | '+inf'; ease: Ease }
export interface CameraKey { frame: number; camera: Camera; ease: Ease }
export interface Overlay {
  id: string; kind: 'date' | 'text'; text: string;
  x: number; y: number; // 0..1 of the frame
  size: number; // design pixels (1920-wide frame)
  color: string; background: string | null; align: 'left' | 'center' | 'right';
  inFrame: number; outFrame: number; fade: number; datePrecision: Precision;
}

export type CueKind = 'focus' | 'draw' | 'names' | 'callout';
interface CueBase { id: string; kind: CueKind; inFrame: number; outFrame: number; fade: number }
/** A spotlight on chosen powers and stars between two frames. */
export interface FocusCue extends CueBase { kind: 'focus'; powers: string[]; stars: string[]; dim: number; grey: number; radius: number; soft: number }
/** Routes drawing themselves on, from the first frame to the second (empty list: every route). They stay drawn after. */
export interface DrawCue extends CueBase { kind: 'draw'; routes: string[] }
/** Names arriving: star names (empty list: every star's) or the names written across territories. */
export interface NamesCue extends CueBase { kind: 'names'; which: 'stars' | 'territory'; stars: string[] }
/** A line of text pointing at a star, a place or a point of the map. */
export interface CalloutCue extends CueBase { kind: 'callout'; text: string; anchor: CueAnchor; dx: number; dy: number; size: number; colour: string; box: boolean }
export type Cue = FocusCue | DrawCue | NamesCue | CalloutCue;

export interface ShotSettings {
  spaceId: string;
  width: number; height: number; fps: number; frames: number;
  time: TimeKey[];
  camera: CameraKey[];
  overlays: Overlay[];
  layers: string[]; // partition layers shown; empty = all visible layers of the world
  graticule: boolean;
  labels: boolean;
  transparent: boolean;
  /** Star maps: the id of a theme this shot is drawn with instead of the map's own look (absent: the map's look). */
  look?: string;
  /** Star maps: settings of the look changed for this shot only, over the map's own (or the shot's theme). */
  lookSet?: LookValues;
  /** Kinds of element this shot leaves out (the grid and territory names have switches of their own). */
  hide?: PassName[];
  /** Things brought on at set frames. */
  cues?: Cue[];
}

export const RESOLUTIONS = [
  { id: '1080p', name: 'HD 1920 x 1080', width: 1920, height: 1080 },
  { id: '4k', name: 'UHD 4K 3840 x 2160', width: 3840, height: 2160 },
  { id: '8k', name: '8K 7680 x 4320', width: 7680, height: 4320 },
  { id: 'dci4k', name: 'DCI 4K 4096 x 2160', width: 4096, height: 2160 },
  { id: 'scope', name: 'Scope 2.39:1 1920 x 804', width: 1920, height: 804 },
];

export const FRAME_RATES = [23.976, 24, 25, 29.97, 30, 48, 50, 60];

/** Picture sizes for stills: paper sizes at a print resolution, and screen sizes. Paper sizes are given upright. */
export const STILL_SIZES: Array<{ id: string; name: string; mm?: [number, number]; px?: [number, number] }> = [
  { id: 'a3', name: 'A3 poster (297 x 420 mm)', mm: [297, 420] },
  { id: 'a2', name: 'A2 poster (420 x 594 mm)', mm: [420, 594] },
  { id: 'a1', name: 'A1 poster (594 x 841 mm)', mm: [594, 841] },
  { id: 'a0', name: 'A0 poster (841 x 1189 mm)', mm: [841, 1189] },
  { id: '4k', name: 'UHD 4K picture (3840 x 2160)', px: [3840, 2160] },
  { id: '8k', name: '8K picture (7680 x 4320)', px: [7680, 4320] },
  { id: '16k', name: '16K picture (15360 x 8640)', px: [15360, 8640] },
  { id: 'shot', name: 'The shot’s own size' },
];
/** The largest still side, in pixels (larger pictures cannot be opened by most programs). */
export const STILL_MAX_SIDE = 30000;

/** The pixel size of a still: a paper size at a resolution (in the orientation asked for), a screen size, or the shot's own. */
export function stillSize(id: string, landscape: boolean, dpi: number, shot: Pick<ShotSettings, 'width' | 'height'>): [number, number] {
  const sz = STILL_SIZES.find((s) => s.id === id);
  let w: number, h: number;
  if (sz?.mm) { w = Math.round((sz.mm[0] / 25.4) * dpi); h = Math.round((sz.mm[1] / 25.4) * dpi); if (landscape) [w, h] = [h, w]; }
  else if (sz?.px) { [w, h] = sz.px; if (!landscape) [w, h] = [h, w]; }
  else { w = shot.width; h = shot.height; }
  const k = Math.min(1, STILL_MAX_SIDE / Math.max(w, h));
  return [Math.max(16, Math.round(w * k)), Math.max(16, Math.round(h * k))];
}

export function defaultShot(spaceId: string, camera: Camera, start: Instant, end: Instant, fps = 24, seconds = 6): ShotSettings {
  const frames = Math.max(2, Math.round(fps * seconds));
  return {
    spaceId, width: 1920, height: 1080, fps, frames,
    time: [{ frame: 0, at: toJSONValue(start), ease: 'smooth' }, { frame: frames - 1, at: toJSONValue(end), ease: 'smooth' }],
    camera: [{ frame: 0, camera: { ...camera }, ease: 'smooth' }, { frame: frames - 1, camera: { ...camera }, ease: 'smooth' }],
    overlays: [{
      id: 'date', kind: 'date', text: '{date}', x: 0.05, y: 0.9, size: 44, color: '#f4efe6', background: 'rgba(8,14,22,0.55)',
      align: 'left', inFrame: 0, outFrame: frames - 1, fade: 0, datePrecision: 'day',
    }],
    layers: [], graticule: true, labels: true, transparent: false,
  };
}

const easeFn = (e: Ease, f: number) => (e === 'hold' ? 0 : e === 'smooth' || e === 'glide' ? f * f * (3 - 2 * f) : f);
const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const sorted = <K extends { frame: number }>(keys: K[]): K[] => [...keys].sort((x, y) => x.frame - y.frame);

/** The segment of keys a frame falls in: the key before, the key after, and how far along (0 to 1, not yet eased). */
function segmentOf<K extends { frame: number }>(keys: K[], frame: number): { i: number; raw: number } {
  if (frame <= keys[0].frame) return { i: 0, raw: 0 };
  for (let i = 0; i + 1 < keys.length; i++) {
    const a = keys[i], b = keys[i + 1];
    if (frame <= b.frame) return { i, raw: b.frame === a.frame ? 1 : (frame - a.frame) / (b.frame - a.frame) };
  }
  return { i: keys.length - 1, raw: 0 };
}

/**
 * A value carried through keys that glide: a smooth curve through every key, which never swings past
 * a key (so history never runs backwards and a camera never overshoots). Its speed at a key is shared
 * by the stretches on both sides; it starts and ends at rest, and meets even stretches at their speed.
 */
function glideValue(frames: number[], values: number[], eases: Ease[], i: number, raw: number): number {
  const n = frames.length;
  const span = (j: number): number => frames[j + 1] - frames[j];
  const slope = (j: number): number => (span(j) > 0 ? (values[j + 1] - values[j]) / span(j) : 0);
  const tangent = (j: number): number => {
    if (j <= 0 || j >= n - 1) return 0;
    const before = eases[j - 1], after = eases[j], s0 = slope(j - 1), s1 = slope(j);
    if (before === 'glide' && after === 'glide') {
      if (s0 * s1 <= 0) return 0;
      const h0 = span(j - 1), h1 = span(j), w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / s0 + w2 / s1);
    }
    if (before === 'linear' && after === 'glide') return s0;
    if (before === 'glide' && after === 'linear') return s1;
    return 0;
  };
  const h = span(i), t = raw, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * values[i] + (t3 - 2 * t2 + t) * h * tangent(i) + (-2 * t3 + 3 * t2) * values[i + 1] + (t3 - t2) * h * tangent(i + 1);
}

/** Historical instant shown at a frame (the time remap). */
export function timeAt(shot: ShotSettings, frame: number): Instant {
  const keys = sorted(shot.time);
  const { i, raw } = segmentOf(keys, frame);
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const ta = fromJSONValue(a.at), tb = fromJSONValue(b.at);
  if (a === b || raw <= 0) return ta;
  if (a.ease !== 'glide' || !Number.isFinite(ta.day) || !Number.isFinite(tb.day)) return lerp(ta, tb, easeFn(a.ease, raw));
  // Gliding: worked out in days from the first key, so the curve sees every key at once.
  const finite = keys.map((k) => fromJSONValue(k.at)).every((t) => Number.isFinite(t.day));
  if (!finite) return lerp(ta, tb, easeFn(a.ease, raw));
  const t0 = fromJSONValue(keys[0].at);
  const days = keys.map((k) => { const t = fromJSONValue(k.at); return (t.day - t0.day) + (t.ms - t0.ms) / MS_PER_DAY; });
  const v = glideValue(keys.map((k) => k.frame), days, keys.map((k) => k.ease), i, raw);
  const whole = Math.floor(v);
  return instant(t0.day + whole, t0.ms + Math.round((v - whole) * MS_PER_DAY));
}

export function cameraAt(shot: ShotSettings, frame: number): Camera {
  const keys = sorted(shot.camera);
  const { i, raw } = segmentOf(keys, frame);
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  if (a === b || raw <= 0) return interpolateCamera(a.camera, a.camera, 0);
  if (a.ease !== 'glide') return interpolateCamera(a.camera, b.camera, easeFn(a.ease, raw));
  // Gliding: each part of the camera is carried through all the keys. Longitude is unwrapped first,
  // so a move across the date line goes the short way, as between two keys.
  const lons: number[] = [keys[0].camera.lon];
  for (let j = 1; j < keys.length; j++) {
    let d = keys[j].camera.lon - keys[j - 1].camera.lon;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    lons.push(lons[j - 1] + d);
  }
  const fr = keys.map((k) => k.frame), es = keys.map((k) => k.ease);
  const along = (vals: number[]): number => glideValue(fr, vals, es, i, raw);
  const tilts = keys.map((k) => tiltOf(k.camera));
  const lon = along(lons);
  const tilt = Math.max(0, Math.min(MAX_TILT, along(tilts)));
  return {
    lon: ((lon + 540) % 360 + 360) % 360 - 180,
    lat: along(keys.map((k) => k.camera.lat)),
    zoom: along(keys.map((k) => k.camera.zoom)),
    rotation: along(keys.map((k) => k.camera.rotation)),
    projection: raw < 0.5 ? a.camera.projection : b.camera.projection,
    ...(tilts.some((x) => x) ? { tilt } : {}),
  };
}

/** How fast history runs between two keys, in words ("2.5 years a second"), or '' when it stands still or runs to forever. */
export function speedText(shot: ShotSettings, i: number): string {
  const keys = sorted(shot.time);
  const a = keys[i], b = keys[i + 1];
  if (!a || !b || b.frame <= a.frame) return '';
  const ta = fromJSONValue(a.at), tb = fromJSONValue(b.at);
  if (!Number.isFinite(ta.day) || !Number.isFinite(tb.day)) return '';
  const days = Math.abs((tb.day - ta.day) + (tb.ms - ta.ms) / MS_PER_DAY);
  if (a.ease === 'hold' || days === 0) return 'standing still';
  const perSecond = days / ((b.frame - a.frame) / shot.fps);
  const back = tb.day < ta.day ? ' backwards' : '';
  const nice = (v: number, unit: string): string => `${v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toPrecision(2)} ${unit}${v === 1 ? '' : 's'} a second${back}`;
  if (perSecond >= 365.25) return nice(perSecond / 365.2425, 'year');
  if (perSecond >= 28) return nice(perSecond / 30.44, 'month');
  if (perSecond >= 1) return nice(perSecond, 'day');
  return nice(perSecond * 24, 'hour');
}

// ---- Editing keys (pure: each returns the keys to save)

/** Puts a key at a frame (replacing one already there). A new key moves on as the key before it did. */
export function withKey<K extends { frame: number; ease: Ease }>(keys: K[], key: Omit<K, 'ease'> & { ease?: Ease }): K[] {
  const list = sorted(keys);
  const at = list.findIndex((k) => k.frame === key.frame);
  if (at >= 0) { list[at] = { ...list[at], ...key, ease: key.ease ?? list[at].ease }; return list; }
  const before = [...list].reverse().find((k) => k.frame < key.frame);
  list.push({ ...key, ease: key.ease ?? before?.ease ?? 'glide' } as K);
  return sorted(list);
}

/** Takes a key out. The first and last keys always stay. */
export function withoutKey<K extends { frame: number }>(keys: K[], frame: number): K[] {
  const list = sorted(keys);
  if (list.length <= 2 || frame === list[0].frame || frame === list[list.length - 1].frame) return list;
  return list.filter((k) => k.frame !== frame);
}

/** History stops for a while at a frame: two keys showing the same moment. The stretch after plays faster to arrive on time. */
export function holdAt(shot: ShotSettings, frame: number, length: number): TimeKey[] {
  const keys = sorted(shot.time);
  const last = keys[keys.length - 1].frame;
  const start = Math.max(0, Math.min(last - 1, Math.round(frame)));
  const next = keys.find((k) => k.frame > start)?.frame ?? last;
  const end = Math.min(next === last ? last - 1 : next - 1, start + Math.max(1, Math.round(length)));
  const at = toJSONValue(timeAt(shot, start));
  // The hold's first key says so (the panel and the timeline show it); the key that ends it moves on as before.
  const onward = [...keys].reverse().find((k) => k.frame <= start)?.ease ?? 'glide';
  if (end <= start) return withKey(keys, { frame: start, at });
  return withKey(withKey(keys, { frame: start, at, ease: 'hold' }), { frame: end, at, ease: onward });
}

export type QuickMove = 'pushIn' | 'pullOut' | 'turnLeft' | 'turnRight' | 'layBack' | 'standUp';
export const QUICK_MOVES: Array<{ id: QuickMove; name: string; hint: string; stars?: boolean }> = [
  { id: 'pushIn', name: 'Push in', hint: 'The shot ends twice as close as it starts' },
  { id: 'pullOut', name: 'Pull out', hint: 'The shot ends twice as far away as it starts' },
  { id: 'turnLeft', name: 'Turn left', hint: 'The map turns a quarter turn to the left over the shot' },
  { id: 'turnRight', name: 'Turn right', hint: 'The map turns a quarter turn to the right over the shot' },
  { id: 'layBack', name: 'Lay back', hint: 'The map lays back into the tilt view over the shot', stars: true },
  { id: 'standUp', name: 'Stand up', hint: 'The map rises from the tilt view to straight above over the shot', stars: true },
];

/** A ready-made move: the end of the shot is set from its start. */
export function quickMove(shot: ShotSettings, move: QuickMove): CameraKey[] {
  const keys = sorted(shot.camera);
  const first = keys[0].camera, last = keys[keys.length - 1];
  let end: Camera = { ...first };
  let start: Camera = first;
  if (move === 'pushIn') end = { ...first, zoom: first.zoom + 1 };
  if (move === 'pullOut') end = { ...first, zoom: first.zoom - 1 };
  if (move === 'turnLeft') end = { ...first, rotation: first.rotation - 90 };
  if (move === 'turnRight') end = { ...first, rotation: first.rotation + 90 };
  if (move === 'layBack') { start = { ...first, tilt: tiltOf(first) > 20 ? 0 : tiltOf(first) }; end = { ...first, tilt: 55 }; }
  if (move === 'standUp') { start = { ...first, tilt: tiltOf(first) < 20 ? 55 : tiltOf(first) }; end = { ...first, tilt: 0 }; }
  return [{ ...keys[0], camera: start }, { ...last, camera: end, frame: last.frame }];
}

/** A shot made longer or shorter: keys, cues and text move with it, keeping their place in the shot. */
export function rescaleShot(shot: ShotSettings, fps: number, frames: number): ShotSettings {
  const oldLast = Math.max(1, shot.frames - 1), last = frames - 1;
  const at = (f: number): number => (f >= oldLast ? last : Math.max(0, Math.min(last, Math.round((f / oldLast) * last))));
  const scaleKey = <K extends { frame: number }>(k: K): K => ({ ...k, frame: at(k.frame) });
  const dedupe = <K extends { frame: number }>(list: K[]): K[] => list.filter((k, i) => i === list.length - 1 || k.frame !== list[i + 1].frame || i === 0);
  const fadeK = last / oldLast;
  return {
    ...shot, fps, frames,
    time: dedupe(sorted(shot.time).map(scaleKey)),
    camera: dedupe(sorted(shot.camera).map(scaleKey)),
    overlays: shot.overlays.map((o) => ({ ...o, inFrame: at(o.inFrame), outFrame: at(o.outFrame), fade: Math.round(o.fade * fadeK) })),
    ...(shot.cues ? { cues: shot.cues.map((c) => ({ ...c, inFrame: at(c.inFrame), outFrame: at(c.outFrame), fade: Math.round(c.fade * fadeK) })) } : {}),
  };
}

// ---- Cues

let cueSerial = 0;
const cueId = (): string => `cue_${Date.now().toString(36)}${(cueSerial++).toString(36)}`;

/** A new cue of a kind, starting at a frame and running to the end of the shot. */
export function newCue(kind: CueKind, shot: ShotSettings, frame: number, extra: Partial<Cue> = {}): Cue {
  const inFrame = Math.max(0, Math.min(shot.frames - 2, Math.round(frame)));
  const fade = Math.max(1, Math.round(shot.fps * 0.75));
  const base = { id: cueId(), inFrame, outFrame: shot.frames - 1, fade };
  if (kind === 'focus') return { ...base, kind, powers: [], stars: [], dim: 0.6, grey: 0.85, radius: 70, soft: 40, ...extra } as FocusCue;
  if (kind === 'draw') return { ...base, kind, routes: [], outFrame: Math.min(shot.frames - 1, inFrame + Math.round(shot.fps * 2)), ...extra } as DrawCue;
  if (kind === 'names') return { ...base, kind, which: 'stars', stars: [], ...extra } as NamesCue;
  return { ...base, kind: 'callout', text: 'Callout', anchor: { kind: 'point', x: 0, y: 0, height: 0 }, dx: 90, dy: -70, size: 26, colour: '#f4efe6', box: true, ...extra } as CalloutCue;
}

export const CUE_NAMES: Record<CueKind, string> = { focus: 'Focus', draw: 'Draw on', names: 'Names arrive', callout: 'Callout' };

/** How strongly a cue shows at a frame: on between its frames, fading in and out over its fade. */
export function cueStrength(c: Pick<Cue, 'inFrame' | 'outFrame' | 'fade'>, frame: number): number {
  if (frame < c.inFrame || frame > c.outFrame) return 0;
  if (c.fade <= 0) return 1;
  const v = clamp01(Math.min((frame - c.inFrame + 1) / c.fade, (c.outFrame - frame + 1) / c.fade));
  return v * v * (3 - 2 * v);
}

/** How much of a route a draw cue has drawn by a frame: nothing before it starts, all of it once it ends. */
export function drawnShare(c: Pick<Cue, 'inFrame' | 'outFrame'>, frame: number): number {
  if (frame < c.inFrame) return 0;
  if (frame >= c.outFrame) return 1;
  const v = clamp01((frame - c.inFrame) / Math.max(1, c.outFrame - c.inFrame));
  return v * v * (3 - 2 * v);
}

/** What a shot's cues ask of one frame. */
export function cuesAt(shot: ShotSettings, frame: number): ShotEffects {
  const focus: FocusEffect[] = [], callouts: CalloutEffect[] = [];
  let routes: Map<string, number> | null = null, starNames: Map<string, number> | null = null, territoryNames: number | null = null;
  const most = (m: Map<string, number>, id: string, v: number): void => { m.set(id, Math.max(m.get(id) ?? 0, v)); };
  for (const c of shot.cues ?? []) {
    if (c.kind === 'draw') {
      routes ??= new Map();
      const v = drawnShare(c, frame);
      for (const id of c.routes.length ? c.routes : ['*']) most(routes, id, v);
      continue;
    }
    const s = cueStrength(c, frame);
    if (c.kind === 'names') {
      if (c.which === 'territory') territoryNames = Math.max(territoryNames ?? 0, s);
      else { starNames ??= new Map(); for (const id of c.stars.length ? c.stars : ['*']) most(starNames, id, s); }
      continue;
    }
    if (s <= 0) continue;
    if (c.kind === 'focus' && (c.powers.length || c.stars.length)) focus.push({ powers: c.powers, stars: c.stars, strength: s, dim: c.dim, grey: c.grey, radius: c.radius, soft: c.soft });
    if (c.kind === 'callout' && c.text.trim()) {
      // The line grows out first, then the text fades in; going away, the other way round.
      callouts.push({ id: c.id, text: c.text, anchor: c.anchor, dx: c.dx, dy: c.dy, size: c.size, colour: c.colour, box: c.box, line: clamp01(s * 2), alpha: clamp01(s * 2 - 1) });
    }
  }
  return { focus, routes, starNames, territoryNames, callouts };
}

export interface OverlayDraw { overlay: Overlay; text: string; alpha: number }

export function overlaysAt(shot: ShotSettings, frame: number, t: Instant): OverlayDraw[] {
  const out: OverlayDraw[] = [];
  for (const o of shot.overlays) {
    if (frame < o.inFrame || frame > o.outFrame) continue;
    let alpha = 1;
    if (o.fade > 0) alpha = Math.min(1, (frame - o.inFrame + 1) / o.fade, (o.outFrame - frame + 1) / o.fade);
    const text = o.text.replace(/\{date\}/g, gregorian.format(t, o.datePrecision));
    out.push({ overlay: o, text, alpha });
  }
  return out;
}

/** Draw overlays onto a frame. Sizes are design pixels, scaled by `unit` (output width / 1920). */
export function drawOverlays(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, width: number, height: number, items: OverlayDraw[], unit: number, font: string): void {
  for (const it of items) {
    const o = it.overlay;
    const size = o.size * unit;
    ctx.save();
    ctx.globalAlpha = it.alpha;
    ctx.font = `600 ${size}px ${font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = o.align;
    const x = o.x * width, y = o.y * height;
    const w = ctx.measureText(it.text).width;
    if (o.background) {
      const pad = size * 0.35;
      const left = o.align === 'left' ? x : o.align === 'center' ? x - w / 2 : x - w;
      ctx.fillStyle = o.background;
      ctx.beginPath();
      ctx.roundRect(left - pad, y - size * 0.75, w + pad * 2, size * 1.5, size * 0.2);
      ctx.fill();
    }
    ctx.fillStyle = o.color;
    ctx.fillText(it.text, x, y);
    ctx.restore();
  }
}
