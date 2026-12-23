// Look 6 of the galaxies in every picture but the map's own (D3014): renders of any size, posters and zoomable pictures,
// a film's frames, see-through ones. A picture as large as a map's is made as the map's is at rest. A larger one is the
// same view in more pixels: what has a size in pixels on the map (the lens's glow, the holding back of the bright middle,
// the sky's stars) is worked out once, from the whole view as the map shows it, and the picture itself is drawn part by
// part over it, every part with the finer pieces of gas its pixels ask for (galaxy6-near.ts). Each part is drawn in the
// whole picture's own places, so the parts meet to the last bit, however the picture is asked for: in tiles, held, or
// taken up again. A much smaller one (a small film's frame, a map's card) is the map's picture made small: drawn as large
// as a map shows it, then each of its pixels the mean of what it covers.
import { type Card6, doJobs, type Pic } from './galaxy6-card.ts';
import { DEVELOP, Part6, type Wide6 } from './galaxy6-photo-tone.ts';
import { type Eye6, type Look6, middleOf, partOf, perPixel, type PhotoJob, showsLifted } from './galaxy6-photo.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { FIRST_HIGH, Frame6, type Galaxy6, type Jobs6, type Kind6, Light6, MOST_PIXELS, once, type Parts6, type Ready6, SAMPLES } from './galaxy6-ready.ts';
import { exposureAt, eyeAt, eyeKey } from './galaxy6-view-eye.ts';
import { TAKEN_FS } from './galaxy6-view-glsl.ts';
import { SKY_SHOWN } from './galaxy6-view.ts';

/** What the engine gives (galaxy-volume.ts): the card's time and what each kind of work costs, as the map's view has them; between two slices the page has its turn, and the picture may be stopped there. */
export interface FinalHost6 { allow(): number; sent(parts: Parts6): void; unit(kind: Kind6): number; turn(): Promise<void>; check(): void; /** Told how far the galaxy and its first picture are (of 1), until the first tile can be asked for. */ ready?(share: number): void }
/**
 * How a picture is to be: rays a pixel; `over`: laid over the map's own sky (its own dark sky is taken off), or as it is;
 * `alpha`: its light as its own opacity, and nothing where there is only the camera's noise.
 */
export interface FinalAsk6 { rays: number; over: boolean; alpha: boolean }
/** The largest part of a picture (pixels a side), and the smaller ones where so many pieces of gas find no room; how far its light is worked out beyond its edges. */
const PART = 1024, SMALLER = [PART, 512, 256] as const, EDGE = 16;
/** A picture's bytes are handed out tile by tile; so many parts are kept at most until all of theirs are (each some 4 MB). */
const KEPT = 64;

/** How many pixels of a picture of this size are one of the map's: the map is some 1,118 pixels high, and has no more than so many. */
export const largerBy = (w: number, h: number): number => Math.max(1, Math.min(w, h) / FIRST_HIGH, Math.sqrt((w * h) / MOST_PIXELS));
/** How many times as large a small picture is drawn: as a map shows it. (One not much smaller than a map is drawn as it is: 1.) */
export function drawnLarger(w: number, h: number): number { const by = Math.min(FIRST_HIGH / Math.min(w, h), Math.sqrt(MOST_PIXELS / (w * h))); return by > 1.25 ? by : 1; }
/** A picture (W by H pixels) made `by` times smaller about its middle, w by h: each pixel the mean of all it covers (their colour by how much of it there is, where some are see-through). */
export function shrunk(px: Uint8Array | Uint8ClampedArray, W: number, H: number, w: number, h: number, by: number): Uint8ClampedArray<ArrayBuffer> {
  // (one way, then the other: which pixels each new one covers, and how much of them)
  const covers = (n: number, N: number): Array<[number, number][]> => Array.from({ length: n }, (_, i) => { const a = (N - n * by) / 2 + i * by, b = a + by, out: [number, number][] = []; for (let k = Math.max(Math.floor(a), 0); k < Math.min(Math.ceil(b), N); k++) { const part = Math.min(k + 1, b) - Math.max(k, a); if (part > 1e-6) out.push([k, part]); } return out; });
  const across = covers(w, W), down = covers(h, H), rows = new Float32Array(4 * w * H), out = new Uint8ClampedArray(4 * w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (const [i, f] of across[x]) { const k = 4 * (y * W + i), o = f * px[k + 3]; r += o * px[k]; g += o * px[k + 1]; b += o * px[k + 2]; a += o; } const k = 4 * (y * w + x); rows[k] = r; rows[k + 1] = g; rows[k + 2] = b; rows[k + 3] = a; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (const [j, f] of down[y]) { const k = 4 * (j * w + x); r += f * rows[k]; g += f * rows[k + 1]; b += f * rows[k + 2]; a += f * rows[k + 3]; } const k = 4 * (y * w + x); if (a) { out[k] = r / a; out[k + 1] = g / a; out[k + 2] = b / a; out[k + 3] = a / (by * by); } }
  return out;
}
/** A picture cut into equal parts of no more than so many pixels a side: how many across and down, and their size (even, so that what is worked out for two by two pixels lies alike in all of them). */
export function gridOf(w: number, h: number, most: number): { across: number; down: number; w: number; h: number } {
  const across = Math.ceil(w / most), down = Math.ceil(h / most); return { across, down, w: 2 * Math.ceil(w / across / 2), h: 2 * Math.ceil(h / down / 2) };
}

export class Final6 {
  width = 0; height = 0;
  /** What the camera set itself to (the arms' broad light); as today's pictures tell it. */
  exposure = 1; readonly closeTexel = 0;
  private card: Card6; private host: FinalHost6; private galaxy: Galaxy6; private own: boolean; private look: Look6; private ask: FinalAsk6;
  private eye!: Eye6; private lightOf = '';
  /** One picture of the map's size: all of it, or the whole view of a larger one. */
  private whole: Frame6 | null = null;
  private part: { light: Light6; tone: Part6 } | null = null; private taken: Pic | null = null;
  /** How a larger one is cut, and which level of pieces it has. */
  /** How many times as large as asked for it is drawn (a small one), and then what of it is still to be handed out. */
  private up = 1; private small: { px: Uint8ClampedArray<ArrayBuffer>; left: number } | null = null;
  private gone = false; private grid = { across: 1, down: 1, w: 1, h: 1 }; private by = 1; private most: number | null = null;
  /** The parts drawn and not yet all handed out: their bytes, the upper row first, and how many of their pixels are still to be asked for. */
  private made = new Map<string, { px: Uint8Array; left: number }>();
  /** Light-years to a unit of the galaxy's plan. */
  get ly(): number { return this.galaxy.plan.ly; }
  constructor(card: Card6, host: FinalHost6, galaxy: Galaxy6, own: boolean, look: Look6, ask: FinalAsk6) { this.card = card; this.host = host; this.galaxy = galaxy; this.own = own; this.look = look; this.ask = ask; galaxy.lent = true; }

  private get r(): Ready6 { return this.galaxy.now!; }
  /** Work on the card, a slice at a time. */
  private async run(list: Jobs6, at = { n: 0 }, tell?: (share: number) => void): Promise<void> {
    const all = list.length;
    while (list.length) { const ms = this.host.allow(); if (ms > 0) { const did = doJobs<Kind6>(list, at, ms, this.host.unit); if (did.length) { this.host.sent(did); tell?.(1 - list.length / all); } } await this.host.turn(); }
  }

  /** The galaxy made, if it is not yet, and the view taken. */
  async begin(eye: Eye6): Promise<this> {
    const g = this.galaxy;
    while (!g.whole || g.next) {
      if (g.next) { g.finish(); continue; }
      const ms = this.host.allow(); if (ms > 0) { const did = g.work(ms, this.host.unit); if (did.length) this.host.sent(did); }
      this.host.ready?.(0.8 * g.share);
      await this.host.turn();
    }
    if (!g.now) throw new Error('The graphics card could not hold the galaxy');
    this.host.ready?.(0.8); await this.aim(eye, this.ask, (share) => this.host.ready?.(0.8 + 0.2 * share)); this.host.ready?.(1); return this;
  }
  /** Another view, or the same one laid otherwise. */
  async aim(asked: Eye6, ask: Partial<FinalAsk6> = {}, tell?: (share: number) => void): Promise<this> {
    const was = this.lightOf, up = this.up = drawnLarger(asked.width, asked.height), eye = up > 1 ? eyeAt(asked, up) : asked; this.ask = { ...this.ask, ...ask }; this.eye = eye; this.width = asked.width; this.height = asked.height; this.made.clear(); this.small = null;
    const { r, card } = this, by = this.by = up > 1 ? 1 : largerBy(eye.width, eye.height), near = r.near, light = `${eyeKey(eye)}|${this.rays}`; this.lightOf = ''; this.exposure = exposureAt(r.meter, eye).level;
    if (showsLifted(eye) && !r.h.lifted) { const l = r.lift(); await this.run(l.list, l.at); }
    // (as many pieces as find room, however long they take: a picture does not depend on how quick a card is)
    if (near) { near.only = null; this.most ??= near.most; near.most = near.room; }
    // the view as the map shows it
    const e = by > 1 ? eyeAt(eye, 1 / by) : eye;
    if (this.whole && (this.whole.w !== e.width || this.whole.h !== e.height)) { this.whole.free(); this.whole = null; }
    const f = (this.whole ??= new Frame6(card, e.width, e.height)); card.check();
    if (was !== light) { await this.ready(e); const h = r.heldFor(e, perPixel(e), r.h); await this.run(r.light(f, h, e, this.lit, { lifted: showsLifted(e) && !!h.lifted, to: by > 1 ? 1 : this.rays, of: this.rays }), { n: 0 }, tell); }
    const dials = this.dials, m = exposureAt(r.meter, eye);
    await this.run([once(() => { f.tone.level = m.level; f.tone.share = m.share; }), ...f.tone.develop({ smooth: f.smooth, points: f.points, sky: f.heaven }, dials, r.h.facts.lot).filter((j) => j.units > 1)]);
    if (by > 1) {
      // its parts: as large as the pieces they need find room for
      const grids = SMALLER.map((n) => gridOf(eye.width, eye.height, n)); let best = { at: 0, level: 0 };
      if (near) best = near.cut(eye, grids.map((g) => this.partsOf(g)));
      this.grid = grids[best.at]; if (near) near.only = best.level;
      const w = this.grid.w + 2 * EDGE, h = this.grid.h + 2 * EDGE;
      if (this.part && (this.part.light.w !== w || this.part.light.h !== h)) this.letPart();
      this.part ??= { light: new Light6(card, w, h), tone: new Part6(card, w, h) }; card.check();
    } else { this.letPart(); this.grid = { across: 1, down: 1, w: eye.width, h: eye.height }; }
    this.lightOf = light; return this;
  }
  /** What its light depends on; and what the developing alone does. */
  private get lit(): Look6 { return { ...this.look, exposure: 1, background: 1, glow: 1 }; }
  private get dials(): Look6 { return this.ask.alpha ? { ...this.look, background: 0 } : this.look; }
  /** Rays for a pixel as it is drawn: as many as asked for in one of the picture's. */
  private get rays(): number { return Math.max(1, Math.round(this.ask.rays / (this.up * this.up))); }
  /** The haze and the finer pieces for a view, made where they are not there yet. */
  private async ready(e: Eye6): Promise<void> { for (let j = this.r.nearer(e); j; j = this.r.nearer(e)) await this.run(j.list, j.at); }
  /** The parts of the picture as views of their own (with their edges), from the lower left one on, row by row. */
  private partsOf(g: { across: number; down: number; w: number; h: number }): Eye6[] {
    return Array.from({ length: g.across * g.down }, (_, n) => partOf(this.eye, (n % g.across) * g.w - EDGE, Math.floor(n / g.across) * g.h - EDGE, g.w + 2 * EDGE, g.h + 2 * EDGE));
  }

  /** One part's bytes. */
  private async draw(i: number, j: number): Promise<Uint8Array> {
    const { card, r, eye, by, grid: g } = this, w = this.whole!; let from: Pic, edge = 0;
    if (by > 1) {
      const p = this.part!, e = this.partsOf(g)[j * g.across + i]; edge = EDGE; await this.ready(e);
      const h = r.heldFor(e, perPixel(e), r.h), mid = middleOf(e), base = middleOf(eyeAt(eye, 1 / by)), size = Math.min(eye.width, eye.height) / FIRST_HIGH;
      await this.run([
        ...r.light(p.light, h, e, this.lit, { lifted: showsLifted(eye) && !!h.lifted, to: this.rays, of: this.rays, big: Math.max(size, 1) }),
        ...p.tone.develop({ smooth: p.light.smooth, points: p.light.points, sky: p.light.heaven }, w.tone as Wide6, this.dials, r.h.facts.lot, { part: [e.part!.x, e.part!.y], to: [1 / by, base[0] - mid[0] / by, base[1] - mid[1] / by], colour: DEVELOP.colour }),
      ]);
      from = p.tone.picture;
    } else from = w.tone.picture;
    // laid over another sky its own is taken off; see-through its light is its opacity
    if (this.ask.over || this.ask.alpha) {
      const gl = card.gl; if (this.taken && (this.taken.w !== from.w || this.taken.h !== from.h)) { card.free(this.taken); this.taken = null; }
      const to = (this.taken ??= card.pic(from.w, from.h, gl.RGBA8, false)), light = from; await this.run([card.pass('tone', to, WHOLE_VS, TAKEN_FS, () => ({ u_from: light, u_dark: SKY_SHOWN, u_clear: this.ask.alpha }), 2) as PhotoJob]); from = to;
    }
    let out: Uint8Array | null = null; await this.run(this.back(from, edge, g.w, g.h, (a) => { out = a; })); this.host.check(); return out!;
  }
  /** Brings a part of a picture back, the upper row first, without holding the card up. */
  private back(p: Pic, edge: number, w: number, h: number, then: (a: Uint8Array) => void): PhotoJob[] {
    const card = this.card, gl = card.gl; let buf: WebGLBuffer | null = null, sync: WebGLSync | null = null;
    return [
      once(() => {
        card.into(p); buf = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, 4 * w * h, gl.STREAM_READ);
        gl.readPixels(edge, edge, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      }),
      {
        ...once(() => {
          const a = new Uint8Array(4 * w * h), out = new Uint8Array(4 * w * h);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(buf); gl.deleteSync(sync);
          for (let y = 0; y < h; y++) out.set(a.subarray(4 * (h - 1 - y) * w, 4 * (h - y) * w), 4 * y * w); then(out);
        }),
        ready: () => !sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED || gl.isContextLost(),
      },
    ];
  }

  /** The picture's own tiles: the parts it is drawn in (x0, y0, w, h, from the upper left corner). */
  get tiles(): Array<[number, number, number, number]> {
    const { grid: g, width: W, height: H } = this; if (this.up > 1 || this.by === 1) return [[0, 0, W, H]];
    return Array.from({ length: g.across * g.down }, (_, n): [number, number, number, number] => { const x = (n % g.across) * g.w, low = Math.floor(n / g.across) * g.h, y = Math.max(H - low - g.h, 0); return [x, y, Math.min(g.w, W - x), H - low - y]; }).filter(([, , w, h]) => w > 0 && h > 0);
  }
  /** The pixels of a tile: x0, y0 (from the upper left corner), w by h of the whole picture; red, green, blue, opacity, the upper row first. */
  async tile(x0: number, y0: number, w: number, h: number): Promise<Uint8ClampedArray<ArrayBuffer>> {
    if (this.up === 1) return this.cut(x0, y0, w, h, this.width, this.height);
    const { width: W, height: H, eye: e } = this, p = (this.small ??= { px: shrunk(await this.cut(0, 0, e.width, e.height, e.width, e.height), e.width, e.height, W, H, this.up), left: W * H }), out = new Uint8ClampedArray(4 * w * h);
    for (let y = 0; y < h; y++) out.set(p.px.subarray(4 * ((y0 + y) * W + x0), 4 * ((y0 + y) * W + x0 + w)), 4 * y * w);
    p.left -= w * h; if (p.left <= 0) this.small = null; return out;
  }
  /** The same of the picture as it is drawn (W by H). */
  private async cut(x0: number, y0: number, w: number, h: number, W: number, H: number): Promise<Uint8ClampedArray<ArrayBuffer>> {
    const g = this.grid, out = new Uint8ClampedArray(4 * w * h);
    // (the parts lie from the lower left corner on)
    for (let j = Math.floor((H - y0 - h) / g.h); j * g.h < H - y0; j++) for (let i = Math.floor(x0 / g.w); i * g.w < x0 + w; i++) {
      const name = `${i},${j}`, top = H - (j + 1) * g.h; let p = this.made.get(name);
      if (!p) { if (this.made.size >= KEPT) this.made.delete(this.made.keys().next().value!); p = { px: await this.draw(i, j), left: (Math.min((i + 1) * g.w, W) - i * g.w) * (Math.min((j + 1) * g.h, H) - j * g.h) }; this.made.set(name, p); }
      const a = Math.max(x0, i * g.w), b = Math.min(x0 + w, (i + 1) * g.w), c = Math.max(y0, top), d = Math.min(y0 + h, top + g.h);
      for (let y = c; y < d; y++) out.set(p.px.subarray(4 * ((y - top) * g.w + a - i * g.w), 4 * ((y - top) * g.w + b - i * g.w)), 4 * ((y - y0) * w + a - x0));
      p.left -= (b - a) * (d - c); if (p.left <= 0) this.made.delete(name);
    }
    return out;
  }

  private letPart(): void { this.part?.light.free(); this.part?.tone.free(); this.part = null; }
  /** Lets go of all it holds; the galaxy goes back to the map's view. */
  free(): void {
    if (this.gone) return; this.gone = true;
    const { galaxy: g, card } = this; g.lent = false; this.made.clear(); this.small = null;
    if (!card.gl.isContextLost()) { this.letPart(); this.whole?.free(); card.free(this.taken); }
    this.whole = null; this.taken = null;
    if (this.own) g.free(); else if (g.now) { const n = g.now.near; g.now.rest(); if (n) { n.only = null; n.most = this.most ?? n.most; } }
  }
}
