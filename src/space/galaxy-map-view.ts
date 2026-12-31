// A galaxy map seen as its 2D map (D3041), frame by frame: what the map's view (SpaceView.tsx) draws in place of the 3D. The
// galaxy's layers are asked for (galaxy-map-source.ts), the powers' grounds made beside the page and kept (galaxy-map-states.ts);
// the graphics card draws the ground, and what stands on the map comes over it (galaxy-map-draw.ts). Where the card is too slow
// for that at every step, the ground is kept as a picture that is moved with the map (galaxy-map-plate.ts), and drawn sharp
// once the map rests. When the date is another, the borders go on their way there (galaxy-map-motion.ts).
import type { StarCatalogue } from './catalogue.ts';
import type { GalaxySettings } from './galaxy.ts';
import type { MapGrounds } from './galaxy-map-borders.ts';
import type { MapDesign } from './galaxy-map-design.ts';
import { factsOf } from './galaxy-map-facts.ts';
import { armsIn, flatGalaxy } from './galaxy-map-flat.ts';
import { borderOf, GalaxyMapPainter, type MapContent, type MapDrawn } from './galaxy-map-draw.ts';
import { type Box, boxOn, fewer, type GroundAsked, type GroundPaint, MapGround, type MapWindow, type PowerField } from './galaxy-map-ground.ts';
import { type Look, lookKey, lookOf, type MapLooks } from './galaxy-map-look.ts';
import { type Cells, changesIn, type MapFlow, MapMotion, type MapState, stateAt } from './galaxy-map-motion.ts';
import { laidIn, MapPlates, roundOf } from './galaxy-map-plate.ts';
import { mapLayers } from './galaxy-map-source.ts';
import { groundsDue, groundsNow, madeOf, type MapMore, onStates } from './galaxy-map-states.ts';
import { galaxyImageNow } from './galaxy-pictures.ts';
import { leaveCard } from './galaxy-volume.ts';
import { askMapFlow } from './galaxy6-view-work.ts';
import { hexRgb } from './sky-look.ts';
import { makeSpaceView, spaceCamera, type SpaceView } from './space-view.ts';

/** What a map shows now: its galaxy and all that stands in it, how far a held system reaches (light-years, as in the 3D), what else its borders hang on, and its design. `when`: the date it is seen at, as a number: when that is another, the borders move to where they are then (none: they are there at once). `tile`: it is a small picture of the map, to choose a design by. (D3063) `looks`: how its designs are set; `all`: every system shows, however far off. */
export interface MapSeen { looks?: MapLooks; all?: boolean; galaxy: GalaxySettings; cat: StarCatalogue; reach: number; more?: MapMore; when?: number; design: MapDesign; content: Omit<MapContent, 'grounds'>; selected: number | null; few?: boolean; tile?: boolean; free?: MapDrawn['free'] }
/** What draws the galaxy itself as the 3D view shows it, for a design that wants it: its drawing (true: the galaxy is still being made), and the sky's colour behind it. */
export interface Beneath { draw: () => boolean; sky: string }
/** After a frame: draw again so many milliseconds from now (null: nothing more is coming by itself); how far the galaxy is that it is drawn from (of 1; null: it is there, or not to be had). */
export interface MapFrame { later: number | null; making: number | null }

// ---- the card, one for the map and for the small pictures of its designs; and who draws with it

let card: MapGround | null = null, losses = 0, gone = 0, closing = 0; const users = new Set<() => void>();
const tell = (): void => { for (const f of [...users]) f(); }; onStates(tell);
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
export const mapCardState = (d: MapDesign): { there: boolean; pace: number | null } => ({ there: !!card && !card.lost, pace: card?.pace(d.ground, true) ?? card?.pace(d.ground, false) ?? null });
/** (Tests) The movement of a map's borders under way (how far it is, of 1; null: they are at rest), and how many pictures of movements were drawn so far. */
export const mapMoves: { at: number | null; drawn: number; /** The borders of what is seen are still being made. */ due: boolean } = { at: null, drawn: 0, due: false };

/** A frame of a moving map that would take longer than this on the card (ms) is not drawn anew: its ground is moved as a picture; how long what comes in sight may take then; how long after the last move it rests (ms), at the least and, where the sharp picture takes long, at the most. */
const FRAME_MS = 13, STRIP_MS = 7, REST_MS = [150, 600] as const;
/** (D3075) On a card a picture of more pixels than this (a screen with two to a point) is not drawn in full to see how fast the card is, which held the page up for some frames' time: a quarter of it is, beside what is shown, and once the map rests where nothing is known yet. A rough ground may take so much of a frame there (ms): all else on the map is as large. */
const LARGE = 4e6, ROUGH_MS = 8;
/** How long a ground so large takes (ms); a large one of which nothing is known yet: a little longer than a frame has. */
function needOf(g: MapGround | null, paint: GroundPaint, galaxy: boolean, pixels: number): number { const pace = g?.pace(paint, galaxy) ?? null; return pace !== null ? (pace * pixels) / 1e6 : g && !g.soft && pixels > LARGE ? FRAME_MS + 1 : 0; }
/** When the map has rested so much longer, and its borders so long (ms), what lies round a close view is kept too. */
const ROUND_MS = [600, 2500] as const;
/** What comes in sight is drawn in a canvas so many pixels high, always the same (another measure, and a computer without a card makes the program anew: a sixth of a second), at most so many times as rough. */
const BAND = 96, ROUGH = 5, ROUGHEST = 1 / ROUGH;
/** While borders move, two boxes in which they do are drawn as one where that takes in no more than so many pixels beside them. */
const WASTE = 20000;
/** Whether the computer is set to show less movement: then the borders of another date are there at once. */
const less = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** The window of the map a view shows, in the pixels of its canvas; how large its design is drawn there (1: as on a screen). */
export function windowOf(v: SpaceView, width: number, height: number, size = 1): MapWindow {
  const [mx, my] = v.project([0, 0, 0])!, turn = (v.camera.rotation * Math.PI) / 180, cos = Math.cos(turn), sin = Math.sin(turn), a = (v.width / 2 - mx) / v.scale, b = (v.height / 2 - my) / v.scale;
  return { width, height, at: [a * cos + b * sin, a * sin - b * cos], ly: v.width / (width * v.scale), turn, size: (size * width) / v.width };
}
/** The box some outlines lie in (light-years; none: there are none). */
const boxes = new WeakMap<object, Box>();
function liesIn(rings: ReadonlyArray<ArrayLike<number>>, unit: number): Box | undefined {
  let b = boxes.get(rings); if (b || !rings.length) return b; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const r of rings) for (let i = 0; i + 1 < r.length; i += 2) { if (r[i] < x0) x0 = r[i]; if (r[i] > x1) x1 = r[i]; if (r[i + 1] < y0) y0 = r[i + 1]; if (r[i + 1] > y1) y1 = r[i + 1]; } boxes.set(rings, b = [x0 * unit, y0 * unit, x1 * unit, y1 * unit]); return b;
}
/** The powers' grounds as the card wants them, in their colours now, and what is drawn over and beside them (galaxy-map-parts.ts): those of a date, or as they are on their way. */
function fieldsOf(g: MapGrounds | MapState | null, named: MapContent['named']): PowerField[] {
  if (!g) return []; const step = g.h * g.unit, stamp = 'at' in g ? g.at : undefined, colour = (id: string): [number, number, number] | null => { const c = named?.get(id)?.colour; if (!c) return null; const [r, gr, b] = hexRgb(c); return [r / 255, gr / 255, b / 255]; };
  // (what is on its way is worked out anew for every moment)
  const grounds = new Map(g.grounds.map((t) => [t.id, t])), moving = (id: string): number | undefined => { const t = grounds.get(id); return t && 'lies' in t ? stamp : undefined; };
  const at = (t: { win: MapGrounds['grounds'][number]['win']; lies?: Cells; rings: MapGrounds['grounds'][number]['rings'] }, own = '') => { const { win: w } = t; return { nx: w.nx, ny: w.ny, x: w.i0 * step, y: w.j0 * step, step, by: g.unit, ...('lies' in t && t.lies ? { stamp, lies: [(w.i0 + t.lies[0]) * step, (w.j0 + t.lies[2]) * step, (w.i0 + t.lies[1]) * step, (w.j0 + t.lies[3]) * step] as const } : { lies: liesIn(t.rings, g.unit) ?? (moving(own) === undefined && grounds.get(own) ? liesIn(grounds.get(own)!.rings, g.unit) : undefined) }) }; };
  return [...g.grounds.flatMap((t) => { const c = colour(t.id); return c ? [{ ...at(t), colour: c, inside: t.field, ...(t.bloc ? { bloc: t.bloc } : {}) }] : []; }),
    // (allies last: their line runs over the ends of the others)
    ...[...(g.parts ?? [])].sort((a, b) => Number(a.kind === 'allied') - Number(b.kind === 'allied')).flatMap((p) => { const other = colour(p.other), c = colour(p.own) ?? other; return c && other ? [{ ...at(p, p.within ? p.own : ''), colour: c, inside: p.field, part: { kind: p.kind, other, ...(p.within ? { ground: grounds.get(p.own)?.field, stamp: moving(p.own) } : {}), ...('fade' in p ? { fade: p.fade } : {}) } }] : []; })];
}
/** The galaxy's own picture from above laid on the card, for a design that shows it (at most so many pixels across); false: there is none yet. */
function faceOn(g: MapGround, galaxy: GalaxySettings, most: number): boolean {
  const pic = galaxyImageNow(galaxy); if (!pic) return false; const l = pic.levels.filter((q) => q.size <= most)[0] ?? pic.levels[pic.levels.length - 1], n = Math.min(l.size, most), key = `${pic.version}|${n}`;
  if (g.pictured !== key) { const c = new OffscreenCanvas(n, n), x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(l.image, 0, 0, n, n); g.picture(key, c, pic.extent); } return true;
}

const ids = new WeakMap<object, number>(); let count = 0;
const idOf = (o: object): number => { let n = ids.get(o); if (!n) ids.set(o, n = ++count); return n; };

/** What lies still under a design's ground or over it (`MapDesign.sheetOf`, `pane`), kept for the last few sizes. */
const stills = new Map<string, OffscreenCanvas>();
function still(ctx: CanvasRenderingContext2D, d: MapDesign, what: 'sheetOf' | 'pane', k: number, look: Look, set: string): void {
  const draw = d[what]; if (!draw) return; const { width: w, height: h } = ctx.canvas, key = `${d.id}|${set}|${what}|${w}|${h}|${k}`; let c = stills.get(key);
  if (!c) { c = new OffscreenCanvas(w, h); draw(c.getContext('2d')!, w, h, k, look); stills.set(key, c); if (stills.size > 6) stills.delete(stills.keys().next().value!); } ctx.drawImage(c, 0, 0);
}

export { groundsNow, moreOf } from './galaxy-map-states.ts';
export class GalaxyMapView {
  readonly painter = new GalaxyMapPainter(); private moved = -1e9; private swung = -1e9; private went = -1e9; private window = ''; private nearness = ''; private plates = new MapPlates(); private busy = false; private motion = new MapMotion(askMapFlow, () => tell());
  /** The galaxy as in 3D, as a window shows it, while borders are on their way there without a card. */
  private beneath: { key: string; on: OffscreenCanvas } | null = null;
  /** The boxes of a window in which a movement is seen, worked out once for both. */
  private seen: { key: string; flow: MapFlow; paint: GroundPaint; boxes: readonly Box[] } | null = null;
  private movedOn(flow: MapFlow, unit: number, w: MapWindow, paint: GroundPaint): readonly Box[] {
    const key = this.window, s = this.seen; if (s?.key === key && s.flow === flow && s.paint === paint) return s.boxes; const px = (w.ly * w.size) / unit, far = (v: number | undefined, none: number): number => ((v ?? none) + 2) * px + 2 * flow.h, step = flow.h * unit, r = paint.reach;
    const all = changesIn(flow, { out: far(Math.max(r?.out ?? 0, 13), 13), in: far(r?.in, 1e6), parts: far(r?.parts, 1e6), line: far(r?.line, 2) }).flatMap(([i0, j0, i1, j1]): Box[] => { const b = boxOn(w, [(i0 - 3) * step, (j0 - 3) * step, (i1 + 2) * step, (j1 + 2) * step]), q: Box = [Math.max(0, Math.floor(b[0])), Math.max(0, Math.floor(b[1])), Math.min(w.width, Math.ceil(b[2])), Math.min(w.height, Math.ceil(b[3]))]; return q[0] < q[2] && q[1] < q[3] ? [q] : []; });
    return (this.seen = { key, flow, paint, boxes: fewer(all, WASTE) }).boxes;
  }
  /** The borders drawn last, at rest or as they were before they went on their way (null: nobody holds anything). */
  last: MapGrounds | null = null;
  /** Every power that was seen on the map, as it was last: one that has lost its last system is drawn until its ground has closed. */
  private known = new Map<string, { name: string; colour: string }>(); private knownOf: StarCatalogue | null = null;

  /** Draws the map on a canvas whose measure is set to the view's (`beneath`: none: the galaxy is not to be had as in 3D). */
  draw(ctx: CanvasRenderingContext2D, view: SpaceView, m: MapSeen, beneath?: Beneath): MapFrame {
    const { design } = m, look = lookOf(design, m.looks), set = lookKey(design, m.looks), as = `${design.id}|${set}|`, paint = design.ground, own = !!design.own && !!beneath, { width: W, height: H } = ctx.canvas, g = cardNow(), clock = performance.now(); let later: number | null = null;
    // (a small map is drawn smaller, and its ground larger than it is and made small, or its lines would be too thin for its pixels)
    const size = m.few && !m.tile ? Math.max(0.5, Math.min(1, Math.min(view.width, view.height) / 620)) : 1, w = windowOf(view, W, H, size), key = [w.at, w.ly, w.turn, W, H].join(); if (key !== this.window) { if (this.window && !m.tile) this.moved = clock; this.window = key; }
    const near = [w.ly, w.turn, W, H].join(); if (near !== this.nearness) { if (this.nearness && !m.tile && !m.few) this.swung = clock; this.nearness = near; } const swings = clock - this.swung < REST_MS[0];
    // ---- the borders: those of the date, or on their way there (without a card, or where a picture takes long and the map itself is moved, they stand still meanwhile)
    if (this.knownOf !== m.cat) { this.knownOf = m.cat; this.known.clear(); } const { known } = this, now = new Set<string>(); for (const [id, n] of m.content.named ?? []) known.set(id, n); for (const h of m.content.holdings.values()) if (h.owner && !now.has(h.owner)) { now.add(h.owner); known.set(h.owner, { name: h.name, colour: h.color }); }
    const newest = groundsNow(m.cat, m.reach, m.content.holdings, m.more), slow = (design.own ? !!g?.soft : ((g?.pace(paint, !design.flat) ?? 0) * W * H) / 1e6 > FRAME_MS), rests = clock - this.moved >= REST_MS[0], { grounds, way } = this.motion.step(m.cat, newest, groundsDue(m.cat), g && !less?.matches ? m.when : undefined, clock, slow && !rests); this.last = grounds;
    const state = way ? stateAt(way.flow, way.from, way.to, way.at) : grounds, goes = !!way && (rests || !slow), content: MapContent = { ...m.content, named: known, grounds, of: grounds ? madeOf(grounds) : undefined, ...(way ? { way: { state: state as MapState, from: way.from, of: way.from ? madeOf(way.from) : undefined } } : {}) };
    if (way) this.went = clock; if (goes && slow) leaveCard(REST_MS[0]);
    const { layers, making } = design.own ? { layers: null, making: null } : mapLayers(m.galaxy, content.radius), flat = design.flat ? flatGalaxy(m.galaxy, layers) : null; if (flat) { content.flat = flat; content.arms = armsIn(flat, m.content.arms); }
    const plain = (f: () => void): void => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); f(); ctx.restore(); };
    const all_ = fieldsOf(state, known), parted = !all_.some((f) => f.part) || !g || g.ready(paint, true), fields = parted ? all_ : all_.filter((f) => !f.part), held = `${grounds ? idOf(grounds) : ''}|${way ? `${way.from ? idOf(way.from) : ''}:${way.at}` : ''}|${parted}|${fields.map((f) => [...f.colour, ...(f.part?.other ?? [])].join()).join()}`;
    /** The powers' grounds, with the galaxy or over it as it is drawn already. */
    const ground = (x: CanvasRenderingContext2D, asked: GroundAsked): void => { const over = m.few ? Math.ceil(1 / w.size) : 1; x.drawImage(g!.draw(over > 1 ? { ...w, width: W * over, height: H * over, ly: w.ly / over, size: w.size * over } : w, goes && over === 1 ? { ...asked, moved: this.movedOn(way!.flow, state!.unit, w, paint) } : asked, fields), 0, 0, W, H); };
    const all = Math.hypot(w.at[0], w.at[1]) + (own ? 0.95 : 1.04) * content.radius < 0.5 * Math.min(W, H) * w.ly;
    if (own && paint) {
      // (the galaxy as in 3D, drawn without a graphics card, takes far longer than a frame has: a moving map shows its picture from above in its place)
      const soft = !m.few && !!g?.soft, there = `${as}${idOf(m.cat)}|${JSON.stringify(m.galaxy.appearance)}|${beneath.sky}|`, of = there + held, moves = soft && this.plates.now?.of === of && !rests; let laid = false;
      // (a card that is busy making the galaxy would let every band wait: then the pictures there are, soft where the latest does not reach)
      if (moves && this.busy) plain(() => { laid = this.plates.lay(ctx, of, w, 0, beneath.sky); });
      if (laid) later = REST_MS[0];
      else if (moves && g.ready(paint) && faceOn(g, m.galaxy, 2048)) later = this.moving(ctx, g, w, { paint, look, galaxy: true, sky: hexRgb(beneath.sky) }, fields, of, ((g.pace(paint, true) ?? g.pace(paint, false) ?? 0) * W * H) / 1e6, all, true);
      else {
        // (nor is it asked for again at every moment that borders are on their way over it)
        const kept = goes && soft ? this.beneath : null; if (kept?.key === there + key) plain(() => ctx.drawImage(kept.on, 0, 0));
        else { this.busy = beneath.draw(); this.beneath = null; if (goes && soft) { const on = new OffscreenCanvas(W, H); on.getContext('2d')!.drawImage(ctx.canvas, 0, 0); this.beneath = { key: there + key, on }; } }
        // (its exposure, its colours, and the powers' filters over it)
        if (design.develop) { const S = 1 / w.ly, c = S * Math.cos(w.turn), s = S * Math.sin(w.turn), at = new DOMMatrix([c, s, s, -c, W / 2 - (w.at[0] * c + w.at[1] * s), H / 2 - (w.at[0] * s - w.at[1] * c)]); plain(() => design.develop!(ctx, W, H, look, (state?.grounds ?? []).flatMap(({ id }) => { const b = borderOf(state!, id), colour = known.get(id)?.colour; if (!b || !colour) return []; const way = new Path2D(); way.addPath(b, at); return [{ colour: hexRgb(colour), way }]; }))); }
        if (!g?.ready(paint)) { if (g) later = 30; else { this.plain(ctx, view, m, grounds, true); if (losses < 4) later = 500; } } else plain(() => ground(ctx, { paint, look, galaxy: false, sky: null }));
        if (later === null && soft && !goes) { this.plates.keep(of, w, 1, (x) => x.drawImage(ctx.canvas, 0, 0), all); if (!this.busy) faceOn(g, m.galaxy, 2048); }
      }
    } else {
      plain(() => { ctx.fillStyle = `rgb(${design.sky.join(',')})`; ctx.fillRect(0, 0, W, H); still(ctx, design, 'sheetOf', W / view.width, look, set); });
      if (design.flat) {
        // (the galaxy's flat shapes are the painter's, and so are the powers' where borders at rest are all there is: crisp, and nothing for the card to do; all else of theirs the card lays over the galaxy's)
        const asked: GroundAsked = { paint, look, galaxy: false, sky: null }, need = m.few ? 0 : needOf(g, paint, false, W * H), ready = g?.ready(paint);
        if (!way && !fields.some((f) => f.part || f.bloc)) { /* the painter's */ } else if (g && ready) content.lay = () => { if (need <= FRAME_MS || goes) plain(() => ground(ctx, asked)); else later = this.moving(ctx, g, w, asked, fields, `${as}${held}`, need, all); }; else if (g) later = 30; else if (losses < 4) later = 500;
      } else if (g?.ready(paint)) {
        if (layers) g.layers(layers); const made = !layers || g.make(paint), galaxy = design.own ? faceOn(g, m.galaxy, m.tile ? 1024 : 4096) : !!layers && made, asked: GroundAsked = { paint, look, galaxy, sky: design.sheetOf ? null : design.sky };
        const need = m.few ? 0 : needOf(g, paint, galaxy, W * H); if (need <= FRAME_MS || goes) plain(() => { ctx.imageSmoothingQuality = 'high'; ground(ctx, asked); }); else later = this.moving(ctx, g, w, asked, fields, `${as}${galaxy ? layers?.key ?? 'own' : ''}|${held}`, need, all); if (!made) later = 0;
      } else if (g) later = 30; else { this.plain(ctx, view, m, grounds, own); if (losses < 4) later = 500; }
    }
    if (design.pane) plain(() => still(ctx, design, 'pane', W / view.width, look, set));
    this.painter.draw(ctx, view, design, { ...content, has: g && !design.flat ? layers?.has : null, facts: layers && design.measured && !m.few ? factsOf(layers, m.galaxy, m.content.arms) : null }, { look, all: m.all, selected: m.selected, size, few: m.few, bare: m.tile, free: m.free, swings });
    if (swings) later = Math.min(later ?? Infinity, REST_MS[0] + 1 - (clock - this.swung));
    if (!m.tile) { mapMoves.at = way ? way.at : null; mapMoves.due = groundsDue(m.cat); if (goes) mapMoves.drawn++; }
    return { later: goes ? 0 : !parted ? Math.min(later ?? 30, 30) : way ? Math.min(later ?? REST_MS[0], REST_MS[0]) : later, making: flat ? null : making };
  }

  /** The ground where drawing it takes `need` ms, longer than a frame has: moved as a picture, with what comes in sight drawn to it; nearer, farther or turned, stretched, or drawn rough where that is the sharper; and drawn anew at rest. `of`: what it shows; `all`: the whole galaxy is in sight; `own`: it moves, and the galaxy is not drawn by this card at rest. When to draw again (ms; null: it is as it stays). */
  private moving(ctx: CanvasRenderingContext2D, g: MapGround, w: MapWindow, asked: GroundAsked, fields: readonly PowerField[], of: string, need: number, all: boolean, own = false): number | null {
    const { width: W, height: H } = w, { plates } = this, rest = own ? REST_MS[0] : Math.max(REST_MS[0], Math.min(REST_MS[1], need / 2)), since = performance.now() - this.moved, still = !own && since >= rest, was = plates.now, large = !g.soft && W * H > LARGE, share = need > FRAME_MS ? Math.max(ROUGHEST, Math.sqrt((large ? ROUGH_MS : FRAME_MS) / need)) : 1, beyond = asked.galaxy && !!asked.paint.beyond; let p = was?.of === of && was.w.ly === w.ly && was.w.turn === w.turn && was.w.width === W && was.w.height === H ? was : null, off = 0;
    // (small pictures of other galaxies, this one's own making: they wait until the map rests, or each strip would wait behind a slice of theirs)
    if (since < rest) leaveCard(rest - since);
    // (a card looks slower than it is where it was asleep or busy, D3062: now and then a frame is drawn as it is, to see)
    const aside = large && !own, known = (): boolean => g.pace(asked.paint, asked.galaxy) !== null, asks = !still && g.tries(asked.paint, asked.galaxy), tries = asks && !aside; if (aside && !still && (asks || !known())) g.probe(w, asked, fields);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!still && !own && !tries && plates.goes(ctx, of, w, Math.max(share, 0.5), beyond)) { ctx.restore(); return rest; }
    if (p) {
      const m = laidIn(p.w, w), x = m[4] - W / 2, y = m[5] - H / 2, dx = Math.round(x), dy = Math.round(y); off = Math.max(Math.abs(x - dx), Math.abs(y - dy));
      if (Math.max(Math.abs(dx), Math.abs(dy)) > (BAND - 2) * ROUGH || (still && (dx || dy) && p === plates.whole)) p = null; else if (dx || dy) p = plates.shift(dx, dy, (to, at, box) => this.strip(g, to, at, box, asked, fields, need));
    }
    const as = (): boolean => p?.fine === 1 && off < 0.05; if (still && !as()) { p = plates.keep(of, w, 1, (x) => x.drawImage(g.draw(w, { ...asked, rests: true }, fields), 0, 0), all); off = 0; }
    else if (tries) p = plates.keep(of, w, 0.99, (x) => x.drawImage(g.draw(w, asked, fields), 0, 0), all);
    if (p) ctx.drawImage(p.on, 0, 0); else if (!plates.lay(ctx, of, w, share)) { const rw = Math.round(W * share), rough = g.draw({ ...w, width: rw, height: Math.round(H * share), ly: (w.ly * W) / rw, size: (w.size * rw) / W }, asked, fields); ctx.drawImage(rough, 0, 0, W, H); if (was?.of !== of || was.fine <= share) plates.keep(of, w, share, (x) => x.drawImage(rough, 0, 0, W, H)); }
    ctx.restore(); if (!as()) return rest; for (let k = 0; k < 8 && aside && still && !known(); k++) g.probe(w, asked, fields);
    // (where even the roughest drawing takes longer than a frame has: once the map has rested a while, what lies round the window is kept too, for a turn to have something in its corners; where the whole galaxy is in sight, only for a design that draws something there)
    if (!still || (all ? !beyond : need * ROUGHEST ** 2 <= FRAME_MS) || plates.hasRound(of, w)) return null; const due = Math.max(rest + ROUND_MS[0] - since, ROUND_MS[1] - (performance.now() - this.went)); if (due > 0) return due;
    const r = roundOf(w), n = r.width; plates.keepRound(of, r, (x) => { const on = g.draw(r, { ...asked, aside: true }, fields, [0, 0, n, n], n <= W && n <= H ? [W, H] : undefined); x.drawImage(on, 0, on.height - n, n, n, 0, 0, n, n); }); return null;
  }

  /** What of a ground comes in sight, laid on a picture of it: as rough as it must be to be there in time (how sharp: `Plate.fine`). */
  private strip(g: MapGround, to: OffscreenCanvasRenderingContext2D, w: MapWindow, [l, t, sw, sh]: readonly [number, number, number, number], asked: GroundAsked, fields: readonly PowerField[], need: number): number {
    const { width: W, height: H } = w, up = sh > sw, n = Math.min(ROUGH, Math.max(Math.ceil(Math.min(sw, sh) / (BAND - 2)), Math.ceil(Math.sqrt((need * sw * sh) / (W * H) / STRIP_MS)))), e = n > 1 ? 1 : 0;
    // (always drawn lying, an upright one of the map turned by a quarter: so the card's canvas keeps its small measure; a rough one with a row more all round, for its pixels to be smoothed with)
    const [bw, bh, x, y, dw, dh] = up ? [H, W, H - t - sh, l, sh, sw] : [W, H, l, t, sw, sh], pic = g.draw({ ...w, width: bw / n, height: bh / n, ly: w.ly * n, size: w.size / n, turn: up ? w.turn + Math.PI / 2 : w.turn, sheet: w.turn }, asked, fields, [x / n - e, (bh - y - dh) / n - e, Math.ceil(dw / n) + 2 * e, Math.ceil(dh / n) + 2 * e], [Math.max(W, H), BAND]);
    to.save(); if (up) to.setTransform(0, -1, 1, 0, 0, H); to.imageSmoothingEnabled = n > 1; to.drawImage(pic, e, pic.height - e - dh / n, dw / n, dh / n, x, y, dw, dh); to.restore(); return 1 / n;
  }

  /** Without a card: the galaxy's painted picture under a dark design (`there`: the galaxy is drawn already), and the powers' grounds as plain shapes. */
  private plain(ctx: CanvasRenderingContext2D, view: SpaceView, m: MapSeen, g: MapGrounds | null, there: boolean): void {
    const at = (x: number, y: number): [number, number] => { const p = view.project([x, y, 0])!; return [p[0], p[1]]; }, pic = m.design.paper || there ? null : galaxyImageNow(m.galaxy);
    if (pic) { const [x, y] = at(0, 0), h = pic.extent * view.scale; ctx.save(); ctx.globalAlpha = m.design.own ? 1 : 0.7; ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate((view.camera.rotation * Math.PI) / 180); ctx.drawImage(pic.levels[0].image, -h, -h, 2 * h, 2 * h); ctx.restore(); }
    if (!g) return; const colours = new Map([...[...(m.content.named ?? [])].map(([id, n]) => [id, n.colour] as const), ...[...m.content.holdings.values()].map((h) => [h.owner, h.color] as const)]);
    for (const t of g.grounds) {
      const c = colours.get(t.id); if (!c) continue; ctx.beginPath(); for (const r of t.rings) { for (let i = 0; i + 1 < r.length; i += 2) { const [x, y] = at(r[i] * g.unit, r[i + 1] * g.unit); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); }
      ctx.fillStyle = c; ctx.globalAlpha = 0.18; ctx.fill('evenodd'); ctx.globalAlpha = 0.9; ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
    }
    // (what is drawn over them: a tint of whom it is with, and its outline)
    const way = (rings: ReadonlyArray<ArrayLike<number>>): Path2D => { const p = new Path2D(); for (const r of rings) { for (let i = 0; i + 1 < r.length; i += 2) { const [x, y] = at(r[i] * g.unit, r[i + 1] * g.unit); if (i) p.lineTo(x, y); else p.moveTo(x, y); } p.closePath(); } return p; };
    for (const p of g.parts ?? []) {
      const own = p.within ? g.grounds.find((t) => t.id === p.own) : undefined; ctx.save(); if (own) ctx.clip(way(own.rings), 'evenodd'); const c = p.kind === 'neutral' || p.kind === 'allied' ? '#c8d2e6' : colours.get(p.other) ?? m.content.named?.get(p.other)?.colour ?? '#888888', q = p.rings.length ? way(p.rings) : own ? way(own.rings) : null;
      if (q) { ctx.fillStyle = c; ctx.globalAlpha = p.kind === 'allied' ? 0 : p.kind === 'sphere' ? 0.14 : 0.4; ctx.fill(q, 'evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = p.kind === 'allied' ? 2.4 : 1.2; ctx.setLineDash(p.kind === 'sphere' ? [6, 4] : []); ctx.stroke(q); } ctx.restore();
    }
  }
}

/** A small picture of a design is drawn as a map so many pixels wide and made small, its lines as thin as they are on the map; so much of the galaxy it shows from top to bottom (its radii). */
const TILE = 520, TILE_SEES = 1.9;
const tiles = new GalaxyMapView(); let tileOn: OffscreenCanvas | null = null;
/** A small picture of the whole map in a design, for choosing one: its galaxy, powers, lanes and capitals. When it is to be drawn again (ms), or null: it is as it stays, until what it is drawn from is another. */
export function mapTile(ctx: CanvasRenderingContext2D, m: Omit<MapSeen, 'selected' | 'few' | 'tile' | 'free'>): number | null {
  const { width: W, height: H } = ctx.canvas, by = Math.max(1, TILE / W), w = Math.round(W * by), h = Math.round(H * by), c = (tileOn ??= new OffscreenCanvas(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const { later } = tiles.draw(c.getContext('2d') as unknown as CanvasRenderingContext2D, makeSpaceView(spaceCamera(-Math.log2(0.46 * TILE_SEES)), w, h, m.content.radius, true), { ...m, selected: null, few: true, tile: true });
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, 0, 0, W, H); return later;
}
