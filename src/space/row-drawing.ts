// Drawing the solar system side by side (D133, D191, D208; anew D5000): one picture in the map's own units, so its bodies,
// their light, Saturn's rings and the lanes grow, move and turn together, and each body is drawn exactly as large as it
// was laid out (solar-row.ts), which is what keeps them off each other. Names are the one thing kept at a size to read
// (row-names.ts). Called by the space renderer, whose own way of drawing a star it is given for looks without pictures.
import type { SpaceView } from './space-view.ts';
import type { Star, StarCatalogue } from './catalogue.ts';
import type { DrawnStar, Holding, Lane, SpaceDrawOptions } from './space-renderer.ts';
import { gregorian } from '../core-time/index.ts';
import { imageNow, noteAssetArrived } from '../render-engine/assets.ts';
import { PHOTO_TEXTURES, RING_TEXTURE, ballRows, ringStops, type Pixels } from './planet-photos.ts';
import { NAME_FONTS, hexRgb, starColourIn, type SkyLook } from './sky-look.ts';
import { placeRowNames, type RowDisc, type RowName } from './row-names.ts';
import { RINGS, rowReach, rowRise } from './solar-row.ts';

const rgba = (hex: string, a: number) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };

/** How the renderer draws a star of any map, and the Sun as a star (D217; returns the radius it counts as). */
export interface RowPens {
  star(id: number, x: number, y: number, r: number, colour: string, look: SkyLook, weight: number): void;
  sun(x: number, y: number): number;
}

/** A body as drawn: its middle and radius on the picture, and how far it reaches along the row (Saturn's rings). */
interface Drawn { s: Star; x: number; y: number; r: number; far: number }

/** The bodies where they are drawn; never smaller than a dot that can be found. */
function placedBodies(view: SpaceView, cat: StarCatalogue, look: SkyLook): Map<number, Drawn> {
  const out = new Map<number, Drawn>();
  for (const s of cat.stars) {
    const p = view.project([s.x, s.y, s.z]);
    if (!p) continue;
    const r = Math.max((s.radius ?? 0) * view.scale, (s.id === 0 ? 3 : s.kind === 'moon' ? 1.1 : 1.8) * view.unit);
    out.set(s.id, { s, x: p[0], y: p[1], r, far: r * rowReach(s.id, look, s.limb) });
  }
  return out;
}

/** The row drawn: its lanes, bodies, rings of those who hold them, and names. Returns where each body is, for choosing one, and the names written. */
export function drawRow(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue, o: SpaceDrawOptions, look: SkyLook, pens: RowPens): { stars: DrawnStar[]; names: string[] } {
  const { width: W, height: H, unit: u } = view, turn = (view.camera.rotation * Math.PI) / 180;
  const all = placedBodies(view, cat, look);
  const seen = [...all.values()].filter((b) => b.x + b.far > -60 && b.x - b.far < W + 60 && b.y + b.far > -60 && b.y - b.far < H + 60);
  const heldBy = (id: number): Holding | null => { const h = o.holdings?.get(id); return h && h.owner ? h : null; };
  // (What a body takes up beyond its radius, by the look's shape: the points of a star.)
  const rise = rowRise(look);
  if (o.only !== 'names') {
    if (o.lanes?.length && !o.only) rowLanes(ctx, view, cat, o.lanes, look);
    // (The light comes from the Sun, wherever the row is turned or moved to. Larger bodies first: were two to overlap, the smaller is seen.)
    const sun = all.get(0), device = Math.max(1, ctx.getTransform().a);
    for (const b of [...seen].sort((p, q) => q.r - p.r)) {
      const { s, x, y } = b;
      if (s.id === 0 && look.sunAsStar && !s.limb) { b.r = pens.sun(x, y); continue; }
      if (look.photo) { photographed(ctx, b, sun && s.id ? [sun.x - x, sun.y - y] : null, turn, look, u, device, !!o.live); continue; }
      const colour = s.color && look.colours === 'temperature' ? s.color : starColourIn(look, s.color ?? '#fff1c9', s.spect, heldBy(s.id)?.color ?? null);
      // (A look's glow, rays and halo grow with a star: round a large planet they are kept off its neighbours.)
      const weight = 0.55, r = b.r;
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
      pens.star(s.id, 0, 0, r, colour, { ...look, ...(s.limb ? { shape: 'disc' } : {}), glow: Math.min(look.glow, (50 * u) / (2.2 * r)), spikeLength: Math.min(look.spikeLength, (1.3 * r + 26 * u) / (7 * r * weight)), halo: r > 9 * u ? 0 : look.halo }, weight);
      ctx.restore();
    }
    // (Over every body, D5000: a large one drawn later covered them.)
    for (const { s, x, y, r } of seen) {
      const held = heldBy(s.id), ring = (more: number, colour: string, wide: number) => { ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, wide * u); ctx.beginPath(); ctx.arc(x, y, r * (s.limb ? 1 : rise) + more * u, 0, Math.PI * 2); ctx.stroke(); };
      if (held && look.colours !== 'owner') ring(3, held.color, 1.6);
      if (o.selected === s.id) ring(7, '#ffe9a6', 2);
    }
  }
  return { stars: seen.map(({ s, x, y, r }) => ({ id: s.id, x, y, r: r * Math.min(1, rise) })), names: o.names === 'none' ? [] : rowNames(ctx, view, seen, o, look, turn, heldBy) };
}

// ---------------------------------------------------------------- bodies as photographed

/** Pictures of the bodies (by picture and size), and the rings' colours: made once. `more`: makes so many more of its rows (null: it is whole). */
interface Ball { canvas: OffscreenCanvas; more: ((rows: number) => void) | null; coming?: boolean }
const balls = new Map<string, Ball>();
let ringColours: Array<[number, string]> | null = null;

/** A picture's pixels, `wide` across (as it is when it is no wider), once loaded. */
function pixelsOf(file: string, wide: number): Pixels | null {
  const img = imageNow(file);
  if (!img) return null;
  const w = Math.min(img.naturalWidth, wide), h = Math.max(1, Math.round((img.naturalHeight * w) / img.naturalWidth));
  const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }) as unknown as CanvasRenderingContext2D;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  return { data: g.getImageData(0, 0, w, h).data, width: w, height: h };
}

/** A poster's Sun, of which only the edge is seen: the face it shows there, and how much of it is made larger still (from so far out from its middle, in its radii). */
const EDGE_TURN = 2.2, EDGE = 0.6;
/** The sizes the pictures are made at, and how many rows of one between two frames. */
const SIZES = [1024, 512, 256, 128], ROWS = 64;
/**
 * A body's picture for a disc `across` pixels wide: of a few sizes, the next larger one (the largest as large as shows all
 * its texture holds). `turned`: the face it shows; `edge`: its right-hand edge alone, twice as large. `live`: while the
 * view is worked in, one of another size is shown until this one is made, a few rows at a time (zooming never waits for
 * it). Null while its texture loads.
 */
function ballOf(id: number, across: number, turned: number, edge: boolean, live: boolean): OffscreenCanvas | null {
  const file = PHOTO_TEXTURES[id];
  if (!file) return null;
  const d = edge ? 2048 : across <= 120 ? 128 : across <= 256 ? 256 : across <= 512 ? 512 : 1024, key = `${id}|${d}|${turned}`;
  let ball = balls.get(key);
  if (!ball) {
    const tex = pixelsOf(file, d * 4);
    if (!tex) return null;
    const { wide, rows } = ballRows(tex, d, turned, edge ? EDGE : 0), canvas = new OffscreenCanvas(wide, d), g = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
    let done = 0;
    const made: Ball = {
      canvas,
      more: (n) => {
        const to = Math.min(d, done + n);
        g.putImageData(new ImageData(rows(done, to) as unknown as Uint8ClampedArray<ArrayBuffer>, wide, to - done), 0, done);
        if ((done = to) === d) made.more = null;
      },
    };
    balls.set(key, (ball = made));
  }
  if (!ball.more) return ball.canvas;
  const other = edge ? undefined : SIZES.map((n) => balls.get(`${id}|${n}|${turned}`)).find((b) => b && !b.more);
  if (!live || (!edge && !other)) { ball.more(d); return ball.canvas; }
  if (!ball.coming) {
    ball.coming = true;
    const b = ball, on = () => { b.more?.(ROWS); if (b.more) setTimeout(on); else noteAssetArrived(); };
    setTimeout(on);
  }
  return other?.canvas ?? null;
}

/** A body as photographed (D191): its picture on a ball lit from the Sun's side, Saturn inside its rings, the Sun with its glow; one without a picture a ball of its own colour. */
function photographed(ctx: CanvasRenderingContext2D, { s, x, y, r }: Drawn, sun: [number, number] | null, turn: number, look: SkyLook, u: number, device: number, live: boolean): void {
  const colour = s.color ?? '#cfd4da';
  // (Too small to show anything of itself: a dot.)
  if (r * device < 2.2) { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); return; }
  if (!s.id && look.glow > 0) {
    // The Sun's glow: some way out from its rim, however large it is, not over the whole row.
    const wide = Math.min(r * (0.4 + look.glow), 90 * u), a = 0.62 * Math.max(0.3, Math.min(1, look.glowStrength * 2)), g = ctx.createRadialGradient(x, y, r * 0.98, x, y, r + wide);
    for (const [at, k] of [[0, 1], [0.12, 0.62], [0.3, 0.3], [0.55, 0.11], [0.8, 0.025], [1, 0]]) g.addColorStop(at, `rgba(255,${Math.round(206 - 40 * at)},${Math.round(110 - 50 * at)},${(a * k).toFixed(3)})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r + wide, 0, Math.PI * 2); ctx.fill();
  }
  const strip = s.id === 6 && !ringColours ? pixelsOf(RING_TEXTURE, 4096) : null;
  if (strip) ringColours = ringStops(strip);
  if (s.id === 6) rings(ctx, x, y, r, turn, false);
  const across = 2 * r * device, ball = ballOf(s.id, across, s.limb ? EDGE_TURN : 0, false, live);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  // (The row turned: the bodies turn with it, as one picture.)
  ctx.translate(x, y); ctx.rotate(turn);
  if (ball) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(ball as unknown as CanvasImageSource, -r, -r, 2 * r, 2 * r);
    const edge = s.limb && across > 1024 ? ballOf(s.id, across, EDGE_TURN, true, live) : null;
    if (edge) { const w = (2 * r * edge.width) / edge.height; ctx.drawImage(edge as unknown as CanvasImageSource, r - w, -r, w, 2 * r); }
  } else { ctx.fillStyle = colour; ctx.fillRect(-r, -r, 2 * r, 2 * r); }
  if (s.id) {
    // Light from the Sun's side, the far side in shadow (as D191's, laid on as darkness: SVG frames have it too).
    let lx = -1, ly = 0;
    const n = sun ? Math.hypot(sun[0], sun[1]) : 0;
    if (sun && n > 1e-3) { const c = Math.cos(turn), q = Math.sin(turn); lx = (sun[0] * c + sun[1] * q) / n; ly = (sun[1] * c - sun[0] * q) / n; }
    const g = ctx.createRadialGradient(lx * r * 0.55, ly * r * 0.55, r * 0.15, -lx * r * 0.2, -ly * r * 0.2, r * 1.45);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0.216)'); g.addColorStop(1, 'rgba(0,0,0,0.955)');
    ctx.fillStyle = g;
  } else {
    // (The Sun a little deeper in colour toward its rim, as it is seen.)
    const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    g.addColorStop(0, 'rgba(190,70,0,0)'); g.addColorStop(0.7, 'rgba(190,70,0,0.1)'); g.addColorStop(1, 'rgba(170,50,0,0.34)');
    ctx.fillStyle = g;
  }
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
  if (s.id === 6) rings(ctx, x, y, r, turn, true);
}

/** Saturn's rings, tipped toward us: the far half behind the planet, the near half in front. */
function rings(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, front: boolean): void {
  if (!ringColours) return;
  const R = r * RINGS.out, inner = R * 0.56;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(turn); ctx.scale(1, RINGS.tilt);
  const g = ctx.createRadialGradient(0, 0, inner, 0, 0, R);
  for (const [at, c] of ringColours) g.addColorStop(at, c);
  ctx.fillStyle = g;
  const [a, b] = front ? [0, Math.PI] : [Math.PI, Math.PI * 2];
  ctx.beginPath(); ctx.arc(0, 0, R, a, b); ctx.arc(0, 0, inner, b, a, true); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- lanes

/**
 * Lanes side by side (D133): curving over the row, higher the farther they go, as on a map of routes; from the rim of one
 * body to the rim of the other, and over the bodies they pass (D5000). One between a planet and its moons curves beside
 * their column.
 */
export function rowLanes(ctx: CanvasRenderingContext2D, view: SpaceView, cat: StarCatalogue, lanes: Lane[], look: SkyLook): void {
  const u = view.unit, turn = (view.camera.rotation * Math.PI) / 180, along = [Math.cos(turn), Math.sin(turn)], up = [Math.sin(turn), -Math.cos(turn)];
  const all = placedBodies(view, cat, look);
  // (The Sun at a poster's edge: from its rim, on the row's own line.)
  const middle = (b: Drawn): [number, number, number] => (b.s.limb ? [b.x + along[0] * b.r, b.y + along[1] * b.r, 0] : [b.x, b.y, b.r]);
  ctx.save();
  ctx.lineCap = 'round';
  for (const l of lanes) {
    const a = all.get(l.a), b = all.get(l.b);
    if (!a || !b || a === b || l.progress <= 0) continue;
    const [ax, ay, ar] = middle(a), [bx, by, br] = middle(b), D = Math.hypot(bx - ax, by - ay);
    if (D < 1) continue;
    const dx = (bx - ax) / D, dy = (by - ay) / D, across = Math.abs(dx * along[0] + dy * along[1]) >= 0.5, side = across ? up : [-along[0], -along[1]];
    let lift = 0.32 * D + 8 * u;
    for (const c of all.values()) {
      if (c === a || c === b || c.s.limb) continue;
      const t = ((c.x - ax) * dx + (c.y - ay) * dy) / D, high = (c.x - ax) * side[0] + (c.y - ay) * side[1];
      if (t > 0.04 && t < 0.96 && high > -c.r) lift = Math.max(lift, (high + c.r + 9 * u) / (2 * t * (1 - t)));
    }
    lift = Math.min(lift, 0.9 * D + 30 * u);
    const cx = (ax + bx) / 2 + side[0] * lift, cy = (ay + by) / 2 + side[1] * lift;
    const on = (t: number): [number, number] => [(1 - t) * (1 - t) * ax + 2 * (1 - t) * t * cx + t * t * bx, (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * cy + t * t * by];
    // (From rim to rim: how far along the curve leaves the one and meets the other.)
    const N = 96;
    let i0 = 0, i1 = N;
    while (i0 < N / 2 && Math.hypot(on(i0 / N)[0] - ax, on(i0 / N)[1] - ay) < ar + 2 * u) i0++;
    while (i1 > N / 2 && Math.hypot(on(i1 / N)[0] - bx, on(i1 / N)[1] - by) < br + 2 * u) i1--;
    const f = Math.min(1, l.progress), t0 = i0 / N, t1 = t0 + (i1 / N - t0) * f, end = on(t1);
    ctx.strokeStyle = l.color; ctx.globalAlpha = 0.8; ctx.lineWidth = Math.max(1, 2 * u); ctx.setLineDash([6 * u, 4 * u]);
    ctx.beginPath(); ctx.moveTo(...on(t0));
    for (let i = 1; i <= 40; i++) ctx.lineTo(...on(t0 + ((t1 - t0) * i) / 40));
    ctx.stroke();
    ctx.setLineDash([]);
    // Still on its way (an expedition, a fleet): a pointed head at the front.
    if (f < 1) {
      const back = on(Math.max(0, t1 - 0.02)), ex = end[0] - back[0], ey = end[1] - back[1], n = Math.hypot(ex, ey) || 1, ux = ex / n, uy = ey / n, size = 7 * u;
      ctx.globalAlpha = 1; ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(end[0] + ux * size, end[1] + uy * size);
      ctx.lineTo(end[0] - ux * size * 0.6 - uy * size * 0.6, end[1] - uy * size * 0.6 + ux * size * 0.6);
      ctx.lineTo(end[0] - ux * size * 0.6 + uy * size * 0.6, end[1] - uy * size * 0.6 - ux * size * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(4,7,13,0.8)'; ctx.lineWidth = Math.max(1, 1.2 * u); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- names

/** A piece of a name's text. */
interface Piece { text: string; colour: string; weight: number; px: number; wide: number }

/**
 * Names side by side (D133): each planet's (and the Sun's) over it, a dwarf planet's under it, each moon's beside it; with
 * it, when it is held, its holder's name in the holder's colour and since when (a moon's only when not its planet's).
 */
function rowNames(ctx: CanvasRenderingContext2D, view: SpaceView, seen: Drawn[], o: SpaceDrawOptions, look: SkyLook, turn: number, heldBy: (id: number) => Holding | null): string[] {
  const u = view.unit, zoom = view.camera.zoom, size = Math.max(10, 17 * u * (1 + 0.08 * Math.max(0, zoom))), font = NAME_FONTS[look.nameFont];
  const up: [number, number] = [Math.sin(turn), -Math.cos(turn)], down: [number, number] = [-up[0], -up[1]], along: [number, number] = [Math.cos(turn), Math.sin(turn)];
  const written: string[] = [];
  ctx.save();
  ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
  const piece = (text: string, colour: string, weight: number, px: number): Piece => { ctx.font = `${weight} ${px.toFixed(1)}px ${font}`; return { text, colour, weight, px, wide: ctx.measureText(text).width }; };
  const pieces = new Map<number, Piece[]>(), names: RowName[] = [], few = o.names === 'few';
  // (What a body takes up, by the look's shape: a disc, and out to its points where they reach further one way than the other.)
  const reach = rowReach(0, look), rise = rowRise(look), core = Math.min(reach, rise);
  // (Planets first, then the dwarf planets, then the moons: where not all have room, the moons' go first.)
  const rank = (s: Star) => (s.around !== undefined ? 2 : s.dwarf ? 1 : 0);
  for (const { s, r } of [...seen].sort((a, b) => rank(a.s) - rank(b.s) || a.s.id - b.s.id)) {
    if (s.limb || (few && s.around !== undefined)) continue;
    const moon = s.around !== undefined, held = heldBy(s.id), colour = s.id === o.selected ? '#ffe9a6' : rgba(look.names, 0.94);
    const list = [piece(s.name, colour, moon ? 500 : 600, moon ? size * 0.88 : size)];
    if (held && !moon) {
      list.push(piece(held.name.toUpperCase(), held.color, 700, size * 0.92));
      if (held.since) list.push(piece(`since ${gregorian.format(held.since, 'year')}`, rgba(look.names, 0.62), 500, Math.max(9, size * 0.78)));
    } else if (held && held.owner !== heldBy(s.around!)?.owner) list.push(piece(held.name, held.color, 700, size * 0.8));
    pieces.set(s.id, list);
    const lineW = list.reduce((w, p) => w + p.wide, 0) + (list.length - 1) * 6 * u, lineH = size;
    names.push({
      id: s.id, out: moon ? along : s.dwarf ? down : up, lineW, lineH, off: (s.id === o.selected ? 11 : held && look.colours !== 'owner' ? 8 : 6) * u + r * ((moon ? reach : rise) - core),
      ...(moon ? { w: lineW, h: lineH } : { w: Math.max(...list.map((p) => p.wide)), h: list.reduce((h, p) => h + p.px * 1.1, 0) }), far: few || moon ? 0 : 20, otherSide: moon || !!s.dwarf,
    });
  }
  const discs: RowDisc[] = seen.map(({ s, x, y, r }) => ({ id: s.id, x, y, r: s.limb ? r : r * core, ...(s.id === 6 && look.photo ? { ring: { out: RINGS.out, flat: RINGS.tilt, turn } } : reach !== rise && !s.limb ? { ring: { out: reach / core, flat: rise / reach, turn } } : {}) }));
  const write = (p: Piece, x: number, y: number, align: CanvasTextAlign) => {
    ctx.font = `${p.weight} ${p.px.toFixed(1)}px ${font}`; ctx.textAlign = align;
    ctx.strokeStyle = rgba(look.background, 0.85); ctx.lineWidth = Math.max(2, p.px * 0.26); ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.colour; ctx.fillText(p.text, x, y);
    written.push(p.text);
  };
  for (const [id, at] of placeRowNames(names, discs, { w: view.width, h: view.height })) {
    const n = names.find((q) => q.id === id)!, list = pieces.get(id)!;
    if (at.held) { ctx.strokeStyle = rgba(look.names, 0.45); ctx.lineWidth = Math.max(0.8, u); ctx.beginPath(); ctx.moveTo(...at.held.from); ctx.lineTo(...at.held.to); ctx.stroke(); }
    if (at.held ? !at.held.hung : n.out === along) {
      // In one line: beside a moon, or held out on a thin line.
      let x = at.x - n.lineW / 2;
      for (const p of list) { write(p, x, at.y, 'left'); x += p.wide + 6 * u; }
      continue;
    }
    // One above the other, the name nearest its body: over it the last, under it, beside it or hung from a line the first.
    const way = at.other ? -1 : 1, across = at.held ? (n.out[0] >= -1e-6 ? 1 : -1) : n.out[0] * way;
    const lines = !at.held && n.out[1] * way < -0.3 ? [list[1], list[2], list[0]] : list, side: CanvasTextAlign = across > 0.7 ? 'left' : across < -0.7 ? 'right' : 'center';
    let y = at.y - n.h / 2;
    for (const p of lines) if (p) { write(p, side === 'left' ? at.x - n.w / 2 : side === 'right' ? at.x + n.w / 2 : at.x, y + p.px * 0.55, side); y += p.px * 1.1; }
  }
  ctx.restore();
  return written;
}
