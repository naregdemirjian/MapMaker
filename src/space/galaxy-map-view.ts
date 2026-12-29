// A galaxy map seen as its 2D map (D3041), frame by frame: what the map's view (SpaceView.tsx) draws in place of the 3D. The
// galaxy's layers are asked for (galaxy-map-source.ts), the powers' grounds made beside the page and kept (galaxy-map-borders.ts);
// the graphics card draws the ground, and what stands on the map comes over it (galaxy-map-draw.ts). Where the card is too slow
// for that at every step of a move, the ground is drawn rough while the map is moved, and sharp once it rests.
import type { StarCatalogue } from './catalogue.ts';
import type { GalaxySettings } from './galaxy.ts';
import { groundsKey, type HeldSystem, type MapGrounds } from './galaxy-map-borders.ts';
import type { MapDesign } from './galaxy-map-design.ts';
import { armsIn, flatGalaxy } from './galaxy-map-flat.ts';
import { GalaxyMapPainter, type MapContent, type MapDrawn } from './galaxy-map-draw.ts';
import { MapGround, type MapWindow, type PowerField } from './galaxy-map-ground.ts';
import { mapLayers } from './galaxy-map-source.ts';
import { galaxyImageNow } from './galaxy-pictures.ts';
import { askMapGrounds } from './galaxy6-view-work.ts';
import { hexRgb } from './sky-look.ts';
import type { SpaceView } from './space-view.ts';

/** What a map shows now: its galaxy and all that stands in it, how far a held system reaches (light-years, as in the 3D), and its design. */
export interface MapSeen { galaxy: GalaxySettings; cat: StarCatalogue; reach: number; design: MapDesign; content: Omit<MapContent, 'grounds'>; selected: number | null; few?: boolean; free?: MapDrawn['free'] }
/** After a frame: draw again so many milliseconds from now (null: nothing more is coming by itself); how far the galaxy is that it is drawn from (of 1; null: it is there, or not to be had). */
export interface MapFrame { later: number | null; making: number | null }

// ---- the card, one for the map and for the small pictures of its designs; and who draws with it

let card: MapGround | null = null, losses = 0, gone = 0, closing = 0; const users = new Set<() => void>();
const tell = (): void => { for (const f of [...users]) f(); };
function cardNow(): MapGround | null {
  if (card?.lost) { card = null; losses++; gone = performance.now(); }
  if (card || losses > 3 || typeof OffscreenCanvas === 'undefined' || (losses && performance.now() - gone < 1000)) return card;
  try { card = new MapGround(() => { setTimeout(tell, 1100); }); } catch { losses = 9; }
  return card;
}
/** Somebody draws maps (`changed`: told when there is something new to draw: grounds made, the card back after a loss): what they are drawn with is kept until a while after nobody does. What it gives back ends it. */
export function drawsMaps(changed: () => void): () => void {
  users.add(changed); clearTimeout(closing);
  return () => { users.delete(changed); if (!users.size && card) closing = setTimeout(() => { card?.free(); card = null; }, 20000) as unknown as number; };
}
/** (Tests) Whether the card is there, and how long a million pixels of a design take on it (ms). */
export const mapCardState = (d: MapDesign): { there: boolean; pace: number | null } => ({ there: !!card && !card.lost, pace: d.ground ? card?.pace(d.ground, true) ?? card?.pace(d.ground, false) ?? null : 0 });

/** Frames of a moving map that would take longer than this on the card (ms) are drawn rough; how long after the last move it rests (ms), at the least and, where the sharp picture takes long, at the most. */
const FRAME_MS = 13, REST_MS = [150, 600] as const;
/** The window of the map a view shows, in the pixels of its canvas; how large its design is drawn there (1: as on a screen). */
export function windowOf(v: SpaceView, width: number, height: number, size = 1): MapWindow {
  const [mx, my] = v.project([0, 0, 0])!, turn = (v.camera.rotation * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn), a = (v.width / 2 - mx) / v.scale, b = (v.height / 2 - my) / v.scale;
  return { width, height, at: [a * cos + b * sin, a * sin - b * cos], ly: v.width / (width * v.scale), turn, size: (size * width) / v.width };
}
/** The powers' grounds as the card wants them, in their colours now. */
function fieldsOf(g: MapGrounds | null, holdings: MapContent['holdings']): PowerField[] {
  if (!g) return []; const own = new Map<string, string>(), step = g.h * g.unit; for (const h of holdings.values()) if (h.owner && !own.has(h.owner)) own.set(h.owner, h.color);
  return g.grounds.flatMap((t) => { const c = own.get(t.id); if (!c) return []; const [r, gr, b] = hexRgb(c); return [{ colour: [r / 255, gr / 255, b / 255] as const, nx: t.win.nx, ny: t.win.ny, x: t.win.i0 * step, y: t.win.j0 * step, step, inside: t.field, by: g.unit }]; });
}
/** The galaxy's own picture from above laid on the card, for a design that shows it (at most so many pixels across); false: there is none yet. */
function faceOn(g: MapGround, galaxy: GalaxySettings, most: number): boolean {
  const pic = galaxyImageNow(galaxy); if (!pic) return false; const l = pic.levels.filter((q) => q.size <= most)[0] ?? pic.levels[pic.levels.length - 1], n = Math.min(l.size, most), key = `${pic.version}|${n}`;
  if (g.pictured !== key) { const c = new OffscreenCanvas(n, n), x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(l.image, 0, 0, n, n); g.picture(key, c, pic.extent); } return true;
}

// ---- the powers' grounds, made beside the page and kept

/** Of how many states of who holds what they are kept. */
const KEPT = 16;
const ids = new WeakMap<object, number>(); let count = 0;
const idOf = (o: object): number => { let n = ids.get(o); if (!n) ids.set(o, n = ++count); return n; };
const kept = new Map<string, MapGrounds>(), shown = new WeakMap<StarCatalogue, MapGrounds>(); let making = '', next: (() => void) | null = null;
/** The powers' grounds for who holds what now; while they are made, those before (null: none yet, or nobody holds anything). One state is made at a time, and after it the newest asked for. */
export function groundsNow(cat: StarCatalogue, reach: number, holdings: MapContent['holdings']): MapGrounds | null {
  const held: HeldSystem[] = []; for (const [star, h] of holdings) { const s = h.owner ? cat.byId.get(star) : undefined; if (s) held.push({ id: String(star), x: s.x, y: s.y, power: h.owner }); }
  if (!held.length) { shown.delete(cat); next = null; return null; }
  const key = groundsKey(String(idOf(cat)), held, reach), had = kept.get(key);
  if (had) { next = null; kept.delete(key); kept.set(key, had); shown.set(cat, had); return had; }
  if (making !== key) {
    const go = (): void => {
      making = key; const free = cat.stars.filter((s) => s.minor && !holdings.get(s.id)?.owner).map(({ x, y }) => ({ x, y }));
      askMapGrounds(held, reach, free).then((g) => { kept.set(key, g); if (kept.size > KEPT) kept.delete(kept.keys().next().value!); }, (e) => { console.warn('The borders of the map could not be made:', e); kept.set(key, { unit: 1, h: 1, grounds: [] }); })
        .finally(() => { making = ''; const n = next; next = null; n?.(); tell(); });
    };
    if (making) next = go; else go();
  }
  return shown.get(cat) ?? null;
}

/** What lies still under a design's ground or over it (`MapDesign.sheetOf`, `pane`), kept for the last few sizes. */
const stills = new Map<string, OffscreenCanvas>();
function still(ctx: CanvasRenderingContext2D, d: MapDesign, what: 'sheetOf' | 'pane', k: number): void {
  const draw = d[what]; if (!draw) return; const { width: w, height: h } = ctx.canvas, key = `${d.id}|${what}|${w}|${h}|${k}`; let c = stills.get(key);
  if (!c) { c = new OffscreenCanvas(w, h); draw(c.getContext('2d')!, w, h, k); stills.set(key, c); if (stills.size > 6) stills.delete(stills.keys().next().value!); } ctx.drawImage(c, 0, 0);
}

/** A small picture of the whole map in a design, for choosing one: its galaxy and the powers' grounds. False: what it is drawn from is not there yet. */
export function mapTile(ctx: CanvasRenderingContext2D, m: Omit<MapSeen, 'selected' | 'few' | 'free'>): boolean {
  const { design } = m; if (!design.ground) return true; const g = cardNow(), { width: W, height: H } = ctx.canvas, layers = design.own ? null : mapLayers(m.galaxy, m.content.radius).layers; ctx.fillStyle = `rgb(${design.sky.join(',')})`; ctx.fillRect(0, 0, W, H);
  if (!g?.ready(design.ground) || !(design.own ? faceOn(g, m.galaxy, 1024) : layers)) return false; if (layers) { g.layers(layers); if (!g.make(design.ground)) return false; }
  // (drawn as a map some 500 pixels wide would be, and made small: its lines are as thin as they are on the map)
  const by = Math.max(1, 520 / W), pic = g.draw({ width: Math.round(W * by), height: Math.round(H * by), at: [0, 0], ly: (1.9 * m.content.radius) / (Math.min(W, H) * by), turn: 0, size: 1 }, { paint: design.ground, galaxy: true, sky: design.sky }, fieldsOf(groundsNow(m.cat, m.reach, m.content.holdings), m.content.holdings));
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(pic, 0, 0, W, H); return true;
}

export class GalaxyMapView {
  readonly painter = new GalaxyMapPainter(); private moved = -1e9; private window = '';

  /** Draws the map on a canvas whose measure is set to the view's. `beneath`: draws the galaxy itself as the 3D view shows it, for a design that wants it (none: it is not to be had). */
  draw(ctx: CanvasRenderingContext2D, view: SpaceView, m: MapSeen, beneath?: () => void): MapFrame {
    const { design } = m, paint = design.ground, own = !!design.own && !!beneath, grounds = groundsNow(m.cat, m.reach, m.content.holdings), content: MapContent = { ...m.content, grounds }, { width: W, height: H } = ctx.canvas, g = cardNow(); let later: number | null = null;
    const { layers, making } = design.own ? { layers: null, making: null } : mapLayers(m.galaxy, content.radius), flat = design.flat ? flatGalaxy(m.galaxy, layers) : null; if (flat) { content.flat = flat; content.arms = armsIn(flat, m.content.arms); }
    const plain = (f: () => void): void => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); f(); ctx.restore(); };
    if (own) beneath(); else plain(() => { ctx.fillStyle = `rgb(${design.sky.join(',')})`; ctx.fillRect(0, 0, W, H); still(ctx, design, 'sheetOf', W / view.width); });
    // (a small map is drawn smaller, and its ground larger than it is and made small, or its lines would be too thin for its pixels)
    const size = m.few ? Math.max(0.5, Math.min(1, Math.min(view.width, view.height) / 620)) : 1;
    if (!paint) { /* (the painter draws it all) */ } else if (g?.ready(paint)) {
      if (layers) g.layers(layers); const w = windowOf(view, W, H, size), over = m.few ? Math.ceil(1 / w.size) : 1, key = [w.at, w.ly, w.turn, W, H].join(), now = performance.now(); if (key !== this.window) { if (this.window) this.moved = now; this.window = key; }
      const made = !layers || g.make(paint), galaxy = design.own ? !own && faceOn(g, m.galaxy, 4096) : !!layers && made, need = ((g.pace(paint, galaxy) ?? 0) * W * H) / 1e6, rest = Math.max(REST_MS[0], Math.min(REST_MS[1], need / 2)), share = need > FRAME_MS && now - this.moved < rest ? Math.max(0.2, Math.sqrt(FRAME_MS / need)) : 1, rw = Math.round(W * share * over); if (share < 1) later = rest; if (!made) later = 0;
      const pic = g.draw({ ...w, width: rw, height: Math.round(H * share * over), ly: (w.ly * W) / rw, size: (w.size * rw) / W }, { paint, galaxy, sky: own || design.sheetOf ? null : design.sky }, fieldsOf(grounds, content.holdings)); plain(() => { if (over > 1) ctx.imageSmoothingQuality = 'high'; ctx.drawImage(pic, 0, 0, W, H); });
    } else if (g) later = 30; else { this.plain(ctx, view, m, grounds, own); if (losses < 4) later = 500; }
    if (design.pane) plain(() => still(ctx, design, 'pane', W / view.width));
    this.painter.draw(ctx, view, design, { ...content, has: g && paint ? layers?.has : null }, { selected: m.selected, size, few: m.few, free: m.free });
    return { later, making: flat ? null : making };
  }

  /** Without a card: the galaxy's painted picture under a dark design (`there`: the galaxy is drawn already), and the powers' grounds as plain shapes. */
  private plain(ctx: CanvasRenderingContext2D, view: SpaceView, m: MapSeen, g: MapGrounds | null, there: boolean): void {
    const at = (x: number, y: number): [number, number] => { const p = view.project([x, y, 0])!; return [p[0], p[1]]; }, pic = m.design.paper || there ? null : galaxyImageNow(m.galaxy);
    if (pic) { const [x, y] = at(0, 0), h = pic.extent * view.scale; ctx.save(); ctx.globalAlpha = m.design.own ? 1 : 0.7; ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate((view.camera.rotation * Math.PI) / 180); ctx.drawImage(pic.levels[0].image, -h, -h, 2 * h, 2 * h); ctx.restore(); }
    if (!g) return; const colours = new Map([...m.content.holdings.values()].map((h) => [h.owner, h.color]));
    for (const t of g.grounds) {
      const c = colours.get(t.id); if (!c) continue; ctx.beginPath(); for (const r of t.rings) { for (let i = 0; i + 1 < r.length; i += 2) { const [x, y] = at(r[i] * g.unit, r[i + 1] * g.unit); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); }
      ctx.fillStyle = c; ctx.globalAlpha = 0.18; ctx.fill('evenodd'); ctx.globalAlpha = 0.9; ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
}
