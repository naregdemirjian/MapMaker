// The Looks page's stage, alone (D7003): an example on a plain background, played again and again by the map's own
// renderer, in the look as it is set beside it. The map under it is not drawn meanwhile. What is on it is pressed as on
// the map: the front line, the land behind and the land ahead light up under the pointer and open their part.
// The stage itself knows no border change: it plays any `Example` (StrikeStage.tsx puts a detonation on it).
import { useEffect, useRef } from 'react';
import { useStore, store } from '../store.ts';
import { MapRenderer, type PassName } from '../../render-engine/map-renderer.ts';
import { makeView, lonLatToScreen, type View } from '../../render-engine/camera.ts';
import { projectChangeLook, type ChangeLook } from '../../presentation/change-look.ts';
import { basemapSourceOf } from '../../world-model/world-settings.ts';
import { stageClock, type StageClock } from '../stage-clock.ts';
import { eventScene, sampleScene, sceneAt, scenePace, maskOf, worldWithLook, type Scene } from '../look-samples.ts';
import { changeSubject, frameChange, eventPlayed, lookedAt, lookShown, stageSettings } from '../change-stage.ts';
import { BACKGROUNDS, PALE_LAND, PALE_SEA } from '../stage-grounds.ts';
import { LoopBar, MapLoop } from './LoopBar.tsx';
import { KeptFrames, SLOW_MS } from '../kept-frames.ts';

/** A part of an example under the pointer: its key, its words, and what a press does. `passes`: a thin thing that moves, hard to hit. */
export interface Under { key: string; words: string; press: () => void; passes?: boolean }
/** An example as the stage plays it. `sig`: what it looks like, but for the moment. */
export interface Example {
  sig: string;
  /** Which example it is, whatever its look: how long it takes to draw is remembered by it. */
  name: string;
  length: number;
  /** What the bar says of a moment, where not its seconds. */
  says?: (at: number) => string;
  background: string;
  /** (D7007) Slow to draw, it is drawn in fewer points while it plays: soft things, that bear it. Held still, in all of them. */
  soft?: boolean;
  draw(ctx: CanvasRenderingContext2D, W: number, H: number, at: number): void;
  /** What lies under a point at a moment, and that part lit on `sheet` (cleared when nothing does). */
  under?(x: number, y: number, W: number, H: number, at: number, sheet: HTMLCanvasElement): Under | null;
}

const COARSE = 0.6;
/** Plays an example on the page's stage, drawing only when something changes. */
export function SampleStage({ example, clock, testId }: { example: () => Example | null; clock: StageClock; testId: string }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), sheet = useRef<HTMLCanvasElement>(null), tag = useRef<HTMLDivElement>(null);
  const get = useRef(example);
  get.current = example;
  useEffect(() => {
    const el = box.current!, c = canvas.current!, ctx = c.getContext('2d')!, last = document.createElement('canvas'), few = document.createElement('canvas');
    let raf = 0, before = performance.now(), drawn = '', lit = '', kept = false, pointer: [number, number] | null = null, under: Under | null = null;
    const times: number[] = [], film = new KeptFrames();
    let slow = 0, slowFor = '', met = 0, filming = false, coarse = false, litAgain = 0, passed: { by: Under; at: number } | null = null;
    // (The first two are slower than those after them: what is worked out once.)
    // (And one slow picture alone, as a cloud's first, makes none slow: only those that go on so.)
    const slowed = (ms: number, soft = false) => { if (ms > 0 && ++met > 2) slow = 0.7 * slow + 0.3 * (soft ? Math.min(40, ms) : ms); };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - before) / 1000);
      before = now;
      if (document.hidden) return;
      const W = el.clientWidth, H = el.clientHeight, ex = W > 40 && H > 40 ? get.current() : null;
      if (!ex) return;
      clock.says = ex.says ?? null;
      clock.setLength(ex.length);
      clock.tick(dt);
      const dpr = window.devicePixelRatio || 1, w = Math.round(W * dpr), h = Math.round(H * dpr), at = clock.shown, back = clock.returning;
      const draws = (g: CanvasRenderingContext2D, t: number, k = dpr) => { g.setTransform(k, 0, 0, k, 0, 0); try { ex.draw(g, W, H, t); } catch (e) { console.error(e); } };
      // (One slow to draw, by its last pictures: played from pictures kept, see kept-frames.ts; held still, drawn as it is.)
      if (slowFor !== ex.name) { slowFor = ex.name; slow = met = 0; filming = coarse = false; film.clear(); }
      if (ex.soft && !coarse && slow > SLOW_MS) { coarse = true; slow = met = 0; }
      if (!filming && slow > SLOW_MS) filming = true; else if (filming && slow < SLOW_MS / 2) { filming = false; film.clear(); }
      const filmed = filming && (clock.playing || clock.held), share = back > 0 ? 0 : at / ex.length;
      if (filmed) { film.use(`${ex.sig}|${w}x${h}`, ex.length, w, h); slowed(film.more(share, w, h, (into, x, size) => draws(into.getContext('2d')!, x * ex.length, dpr * size), ex.soft ? COARSE : 1)); }
      clock.setReady(filmed ? film.share : 1);
      const from = filmed ? film.at(share) : null;
      const less = coarse && !from && (clock.playing || clock.held);
      const sig = `${ex.sig}|${w}x${h}|${less}|${from ? `kept ${from.i}` : at}|${back}`;
      if (sig !== drawn) {
        const t0 = performance.now();
        // (The last picture, over which the first one comes back.)
        if (back > 0 && !kept) { last.width = c.width; last.height = c.height; last.getContext('2d')!.drawImage(c, 0, 0); kept = true; } else if (back === 0) kept = false;
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        if (el.style.background !== ex.background) el.style.background = ex.background;
        if (from) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.drawImage(from.pic, 0, 0, w, h); }
        else if (less) {
          const lw = few.width = Math.round(w * COARSE), lh = few.height = Math.round(h * COARSE);
          draws(few.getContext('2d')!, back > 0 ? 0 : at, dpr * COARSE);
          ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.drawImage(few, 0, 0, lw, lh, 0, 0, w, h);
          slowed(performance.now() - t0, true);
        } else { draws(ctx, back > 0 ? 0 : at); slowed(performance.now() - t0, ex.soft); }
        if (back > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - back; ctx.drawImage(last, 0, 0, w, h); ctx.globalAlpha = 1; }
        drawn = sig;
        times.push(performance.now() - t0);
        if (times.length > 240) times.shift();
        (el as HTMLDivElement & { frameTimes?: number[] }).frameTimes = times;
      }
      const wants = pointer ? `${sig}|${pointer}` : '';
      if (wants === lit || (pointer && now < litAgain)) return;
      lit = wants;
      const t1 = performance.now();
      const sh = sheet.current!, t = tag.current!;
      under = pointer && ex.under && back === 0 ? ex.under(pointer[0], pointer[1], W, H, at, sh) : null;
      if (under?.passes) passed = { by: under, at: t1 };
      litAgain = now + 3 * (performance.now() - t1);
      sh.hidden = !under;
      t.hidden = !under;
      el.style.cursor = under ? 'pointer' : 'default';
      if (under && pointer) {
        t.textContent = under.words;
        const right = pointer[0] + 16 + t.offsetWidth > W;
        t.style.transform = `translate(${Math.round(right ? pointer[0] - 12 - t.offsetWidth : pointer[0] + 14)}px, ${Math.round(pointer[1] + 18)}px)`;
      }
    };
    raf = requestAnimationFrame(frame);
    const place = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [Math.round(e.clientX - r.left), Math.round(e.clientY - r.top)]; };
    const move = (e: PointerEvent) => { pointer = place(e); }, off = () => { pointer = null; };
    // (A front that runs across is still the one meant a moment after it has passed under the pointer.)
    const press = (e: PointerEvent) => { if (e.button === 0) (clock.playing && passed && performance.now() - passed.at < 350 ? passed.by : under)?.press(); };
    c.addEventListener('pointermove', move); c.addEventListener('pointerleave', off); c.addEventListener('pointerdown', press);
    return () => { film.clear(); clock.setReady(1); cancelAnimationFrame(raf); c.removeEventListener('pointermove', move); c.removeEventListener('pointerleave', off); c.removeEventListener('pointerdown', press); };
  }, [clock]);
  return (
    <div className="sample-stage plan-away" ref={box} data-testid={testId}>
      <canvas ref={canvas} data-testid={`${testId}-canvas`} />
      <canvas ref={sheet} className="sample-lit" hidden aria-hidden="true" />
      <div ref={tag} className="look-hover-tag" hidden data-testid="stage-tag" />
      <LoopBar clock={clock} />
    </div>
  );
}

// ---- Border changes

/** (One renderer for the stage and one for what lies under the pointer, kept from one visit to the next.) */
let drawer: MapRenderer | null = null, masker: MapRenderer | null = null;

/** The view that frames a scene: the made-up lands with room round them, an event's land in the middle of its countries. */
function viewOf(sc: Scene, W: number, H: number, fill: number): View {
  let w0 = Infinity, e0 = -Infinity, s0 = Infinity, n0 = -Infinity;
  const lons = sc.points.map((p) => p[0]), wide = Math.max(...lons) - Math.min(...lons), turned = lons.map((x) => (x < 0 ? x + 360 : x)), round = Math.max(...turned) - Math.min(...turned) < wide - 1;
  sc.points.forEach(([, lat], i) => { const lon = round ? turned[i] : lons[i]; w0 = Math.min(w0, lon); e0 = Math.max(e0, lon); s0 = Math.min(s0, lat); n0 = Math.max(n0, lat); });
  const flat = sc.world.get('map_space', sc.spaceId)?.kind === 'plane', lon = (((w0 + e0) / 2 + 540) % 360) - 180, lat = (s0 + n0) / 2;
  const cam = { lon, lat, zoom: 0, rotation: 0, projection: flat ? 'flat' as const : sc.own && Math.max(Math.abs(s0), Math.abs(n0)) < 78 ? 'mercator' as const : 'equirectangular' as const };
  const v = makeView(cam, W, H), a = v.projection([w0, s0]), b = v.projection([e0, n0]);
  const share = a && b ? Math.max(Math.abs(b[0] - a[0]) / W, Math.abs(b[1] - a[1]) / (H - 2 * BAR_ROOM)) : 0.1;
  return makeView({ ...cam, zoom: Math.max(0, Math.min(18, Math.log2(fill / Math.max(share, 1e-6)))) }, W, H);
}
/** Room kept free for the bar, under the example (and as much over it, so that it lies in the middle). */
const BAR_ROOM = 72;

function drawScene(r: MapRenderer, ctx: CanvasRenderingContext2D, view: View, sc: Scene, look: ChangeLook | null, seconds: number, at: number, land: boolean): void {
  const { t, transitions } = sceneAt(sc, look, seconds, at);
  const space = sc.world.get('map_space', sc.spaceId), basemap = sc.own && basemapSourceOf(space) === 'natural-earth' ? store.basemap : null;
  r.render(ctx, view, sc.world, sc.engine, sc.spaceId, t, {
    passes: new Set<PassName>(land && basemap ? ['land', 'fills', 'borders'] : ['fills', 'borders']), transparent: true, layerIds: sc.layerIds, basemap, show: { rivers: false, lakes: true, coastline: false },
    basemapStyle: { land: PALE_LAND, coast: 'rgba(0, 0, 0, 0)', lake: PALE_SEA, reference: 'rgba(0, 0, 0, 0)' },
    frontGround: sc.ground ?? null, transitions, mediaSeconds: at,
  });
}

/** The marks of mountains, where an example has some. */
function drawPeaks(ctx: CanvasRenderingContext2D, view: View, sc: Scene): void {
  if (!sc.peaks) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(12, 14, 18, 0.65)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [lon, lat] of sc.peaks) {
    const p = lonLatToScreen(view, lon, lat), k = view.width / 75;
    if (p) { ctx.moveTo(p[0] - k, p[1] + 0.6 * k); ctx.lineTo(p[0], p[1] - 0.6 * k); ctx.lineTo(p[0] + k, p[1] + 0.6 * k); }
  }
  ctx.stroke();
  ctx.restore();
}

const open = (part: string) => () => store.set({ lookPart: part });
const PARTS: Record<'front' | 'behind' | 'ahead', Under> = {
  front: { key: 'front', words: 'Front line', press: open('front'), passes: true },
  behind: { key: 'behind', words: 'Land behind', press: open('behind') },
  ahead: { key: 'ahead', words: 'Land ahead: the edge', press: open('edge') },
};

/** A picture of who holds what at a moment, a third as fine as the stage: 255 for those who gain, 0 for the others, -1 for nobody. */
function maskAt(m: { scene: Scene; look: ChangeLook }, W: number, H: number, fill: number, seconds: number, at: number): { v: Int16Array; w: number; h: number } {
  const w = Math.ceil(W / 3), h = Math.ceil(H / 3), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.setTransform(w / W, 0, 0, h / H, 0, 0);
  drawScene((masker ??= new MapRenderer()), ctx, viewOf(m.scene, W, H, fill), m.scene, m.look, seconds, at, false);
  const d = ctx.getImageData(0, 0, w, h).data, v = new Int16Array(w * h);
  for (let i = 0; i < v.length; i++) v[i] = d[4 * i + 3] < 128 ? -1 : d[4 * i] > 127 ? 255 : 0;
  return { v, w, h };
}

/** What changes hands in all, and what lies under the pointer now, lit. */
function underChange() {
  let kept: { key: string; mask: ReturnType<typeof maskOf>; ends: Array<ReturnType<typeof maskAt>> } | null = null;
  return (key: string, sc: Scene, look: ChangeLook | null, seconds: number, total: number, fill: number, x: number, y: number, W: number, H: number, at: number, sheet: HTMLCanvasElement): Under | null => {
    const k = `${key}|${W}x${H}`;
    if (kept?.key !== k) { const mask = maskOf(sc, look); kept = { key: k, mask, ends: [maskAt(mask, W, H, fill, seconds, 0), maskAt(mask, W, H, fill, seconds, total)] }; }
    const { v, w, h } = maskAt(kept.mask, W, H, fill, seconds, at), [first, end] = kept.ends;
    const px = Math.floor(x / 3), py = Math.floor(y / 3), i = py * w + px;
    if (px < 0 || py < 0 || px >= w || py >= h || v[i] < 0) return null;
    // (The front: where the two meet within, or at the edge of, the land that changes hands in all.)
    const near = (p: number, r: number): boolean => {
      const cx = p % w, cy = (p - cx) / w;
      let gain = false, lose = false, moves = false;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const X = cx + dx, Y = cy + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const q = Y * w + X;
        if (v[q] === 255) gain = true; else if (v[q] === 0) lose = true;
        if (first.v[q] !== end.v[q]) moves = true;
      }
      return gain && lose && moves;
    };
    const part = near(i, stageClock.playing ? 7 : 3) ? 'front' : v[i] === 255 ? 'behind' : 'ahead', want = part === 'behind' ? 255 : 0;
    if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    const sc2 = sheet.getContext('2d')!, img = sc2.createImageData(w, h), out = img.data;
    for (let p = 0; p < v.length; p++) {
      const on = part === 'front' ? v[p] >= 0 && (v[p] !== v[p + 1] || v[p] !== v[p + w] || v[p] !== v[p - 1] || v[p] !== v[p - w]) && near(p, 1) : v[p] === want;
      if (on) { out[4 * p] = out[4 * p + 1] = out[4 * p + 2] = 255; out[4 * p + 3] = part === 'front' ? 170 : 34; }
    }
    sc2.putImageData(img, 0, 0);
    return PARTS[part];
  };
}

/** The border change designed now, as an example for the stage. */
function changeExample(under: ReturnType<typeof underChange>, kept: { key: string; scene: Scene | null }): Example | null {
  const s = store, sub = changeSubject(s), w = s.world;
  if (!sub || !w || !s.engine) return null;
  const now = lookShown(w, sub), pointed = lookedAt.look, look = pointed ?? now.look;
  const seconds = pointed?.set.seconds ?? now.seconds;
  const what = sub.event ? `${w.revision}|${s.spaceId}|${s.engine.revision}|${s.basemap ? 1 : 0}` : `${stageSettings.sample}|${stageSettings.colours}`;
  const sig = `${sub.event ?? ''}|${what}|${JSON.stringify(look)}|${seconds}|${stageSettings.background}`;
  if (kept.key !== sig) {
    let sc = sub.event ? eventScene(w, s.engine, s.spaceId, sub.event) : sampleScene(stageSettings.sample, stageSettings.colours);
    if (sc?.own && pointed) sc = { ...sc, world: worldWithLook(sc.world, sc.own.eventId, pointed) };
    kept.key = sig; kept.scene = sc;
  }
  const sc = kept.scene;
  if (!sc) return null;
  const { total } = scenePace(sc, seconds), fill = sc.own ? 0.6 : 0.84, land = stageSettings.background === 'map';
  // (An event's own look comes from its world; under it lies the project's.)
  const base = sc.own ? projectChangeLook(w) : look;
  return {
    sig, name: sub.event ?? stageSettings.sample, length: total, background: BACKGROUNDS.find((b) => b.id === stageSettings.background)!.color,
    draw: (ctx, W, H, at) => { const view = viewOf(sc, W, H, fill); drawScene((drawer ??= new MapRenderer()), ctx, view, sc, base, seconds, at, land); drawPeaks(ctx, view, sc); },
    under: (x, y, W, H, at, sheet) => under(sig, sc, look, seconds, total, fill, x, y, W, H, at, sheet),
  };
}

export function ChangeStage() {
  const s = useStore();
  const under = useRef<ReturnType<typeof underChange>>(null!), kept = useRef<{ key: string; scene: Scene | null }>({ key: '', scene: null });
  under.current ??= underChange();
  const sub = changeSubject(s), key = `${sub?.event ?? ''}|${sub?.look ?? ''}|${s.spaceId}`;
  useEffect(() => { stageClock.play(true); stageClock.restart(); }, [key]);
  return <SampleStage example={() => changeExample(under.current, kept.current)} clock={stageClock} testId="change-stage" />;
}

/** (D7003, D7004) A real change played on the map: the event's chosen, or with nothing chosen the next one after the date viewed. */
export function ChangeOnMap() {
  const s = useStore(), id = eventPlayed(s), free = !s.selection, first = useRef(true);
  useEffect(() => {
    if (!id) return;
    if (first.current) stageClock.play(true);
    stageClock.restart();
    // (Come to by itself, the map is brought to it: wholly at first, then only where it is out of view.)
    if (free) frameChange(id, !first.current);
    first.current = false;
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return id ? <MapLoop clock={stageClock} /> : null;
}
