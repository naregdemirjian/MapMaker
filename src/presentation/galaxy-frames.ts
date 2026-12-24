// (D910, the Galaxy Studio's step 6b) A galaxy map's shots through the one final path (galaxy-volume.ts: `finalBegin`,
// `finalAim`, `finalTile`), as its posters and renders are (D909): every frame's galaxy at full detail, with the samples
// its shot asks for, one exposure for the picture, in tiles of the whole frame's own grid. A picture is drawn once for a
// frame and laid in every pass that shows the galaxy ("All", the background) and in an SVG frame's picture of it, so the
// layers line up with the whole; a frame whose camera and galaxy are those of the frame before takes its picture as it
// is (a still camera, as every shot made now has: one picture for the whole shot, one exposure). The maps at full detail
// are painted once for the whole export. "Draft (as today)" keeps today's quick picture of each frame (`still`, D434).
// Pictures already kept (renders, exported files) are never touched.
// (D911, step 6d) An export stopped while its galaxy is drawn keeps the tiles drawn (the last picture, while Map Maker
// runs): the same shot exported again carries on from them, the same picture as one drawn whole.
import type { GalaxySettings } from '../space/galaxy.ts';
import type { GalaxyAppearance } from '../space/galaxy-look.ts';
import { galaxyShapeKey } from '../space/galaxy-look.ts';
import { galaxyVolume, cardBack, shotOf, shotKey, type FinalPass, type GalaxyVolume, type ShotsAbout } from '../space/galaxy-volume.ts';
import { draws6 } from '../space/galaxy6-view-on.ts';
import type { SpaceView } from '../space/space-view.ts';
import { tilesIn, finalTiny } from './galaxy-tiles.ts';
import { cameraMoves, type ShotSettings } from './sequence.ts';

/** How a shot draws its galaxy (absent: Good, or Draft where the camera moves). Draft: as before step 6b, each frame's quick picture. */
export type GalaxyDrawing = 'draft' | 'quick' | 'good' | 'best';
/** The choices, with the samples a pixel each takes through the final path (the map's Render… and posters' own). */
export const GALAXY_DRAWINGS: ReadonlyArray<{ id: GalaxyDrawing; label: string; samples: number }> = [
  { id: 'draft', label: 'Draft (as today)', samples: 0 },
  { id: 'quick', label: 'Quick', samples: 48 },
  { id: 'good', label: 'Good', samples: 128 },
  { id: 'best', label: 'Best', samples: 320 },
];
/**
 * A shot's galaxy drawing, read safely. Absent or unknown: Good; but Draft for an older shot whose camera moves (shots
 * made now keep it still), where every frame would need a full picture of its own (hours a second of film, D910).
 */
export function galaxyDrawingOf(shot: { galaxyDrawing?: unknown; camera?: ShotSettings['camera'] } | null | undefined): GalaxyDrawing {
  const v = shot?.galaxyDrawing;
  if (GALAXY_DRAWINGS.some((d) => d.id === v)) return v as GalaxyDrawing;
  return shot?.camera?.length && cameraMoves(shot as Pick<ShotSettings, 'camera'> as ShotSettings) ? 'draft' : 'good';
}

/** What a frame's galaxy is drawn with: the galaxy, its look, the frame's view, and its light as opacity or on the sky. */
export interface GalaxyNeed { galaxy: GalaxySettings; look: GalaxyAppearance; view: SpaceView; alpha: boolean }

/** A need's picture as a key: the galaxy's shape, its whole look, the frame's camera and size, and how it is laid. */
export const needKey = (n: GalaxyNeed): string => `${galaxyShapeKey(n.galaxy)}|${JSON.stringify(n.look)}|${shotKey(shotOf(n.view, 1))}|${n.alpha ? 'a' : 's'}`;

let picturesDrawn = 0;
/** (D911) The last picture begun, with the tiles drawn: an export stopped meanwhile carries on from them next time. */
let leftOver: { key: string; samples: number; canvas: OffscreenCanvas; done: Set<number> } | null = null;
/** (For the tests) Whether a picture's tiles are kept from an export stopped, and how many. */
export const galaxyLeftOver = (): { key: string; tiles: number } | null => (leftOver ? { key: leftOver.key, tiles: leftOver.done.size } : null);
/** (For the tests) How many frames' galaxy pictures have been drawn through the final path since the page opened. */
export const galaxyPicturesDrawn = (): number => picturesDrawn;

/** The final path's tiles for frames (px a side): the whole frame's grid. */
export const FRAME_TILE = 256;

/**
 * A galaxy's frames for one export (or one SVG frame, one picture of a frame): `ready` draws a frame's picture through
 * the final path unless it has it already; `pictureOf` gives it to the frame's drawing. End it when the export ends.
 */
export class GalaxyFrames {
  private vol: GalaxyVolume | null = null;
  private pass: FinalPass | null = null;
  /** The galaxy and look the pass was begun with: another needs another pass (maps painted again). */
  private passFor = '';
  /** The pictures drawn last (a frame's see-through and sky forms at most), by their keys. */
  private kept = new Map<string, { canvas: OffscreenCanvas; about: string }>();
  /** Pictures drawn through the final path so far (for the tests and the decision's measures). */
  drawn = 0;
  /** The last picture's exposure. */
  exposure = 0;
  private readonly stopper = new AbortController();
  /** Samples a pixel of each picture. */
  readonly samples: number;
  private readonly o: { isCancelled?: () => boolean; onTile?: (pixels: number) => void };
  constructor(samples: number, o: { isCancelled?: () => boolean; onTile?: (pixels: number) => void } = {}) { this.samples = samples; this.o = o; }

  /** The picture drawn for a need, if `ready` has drawn it. */
  pictureOf(n: GalaxyNeed): OffscreenCanvas | null { return this.kept.get(needKey(n))?.canvas ?? null; }

  /** A need's picture drawn through the final path, unless drawn already. Rejects when the export is stopped. (D3014) `about`: the frames before and after it, where the camera moves: a galaxy of look 6 passes softly from one fineness to the next. */
  async ready(n: GalaxyNeed, about?: ShotsAbout): Promise<OffscreenCanvas> {
    const own = needKey(n), others = about ? about.frames.map((f) => `${f.off}:${shotKey(f.shot)}`).join() : '', had = this.kept.get(own), key = own + others;
    if (had?.about === others) return had.canvas;
    const shot = shotOf(n.view, 1), t = finalTiny();
    const samples = t?.samples ?? this.samples;
    const pause = (): Promise<void> => { if (this.o.isCancelled?.()) this.stopper.abort(); return new Promise<void>((r) => setTimeout(r, 0)); };
    // (D911) Tiles kept from an export stopped while this picture was drawn: only the rest are drawn.
    const lo = leftOver && leftOver.key === key && leftOver.samples === samples && leftOver.canvas.width === shot.width && leftOver.canvas.height === shot.height ? leftOver : null;
    const out = lo?.canvas ?? new OffscreenCanvas(shot.width, shot.height);
    const done = lo?.done ?? new Set<number>();
    leftOver = { key, samples, canvas: out, done };
    const tiles = tilesIn(0, 0, shot.width, shot.height, FRAME_TILE);
    for (const i of done) this.o.onTile?.(tiles[i][2] * tiles[i][3]);
    const ctx = out.getContext('2d')!;
    const passFor = `${galaxyShapeKey(n.galaxy)}|${JSON.stringify(n.look)}`;
    for (let lost = 0; done.size < tiles.length;) {
      try {
        if (!this.pass || this.passFor !== passFor) {
          this.endPass();
          this.vol = galaxyVolume();
          if (!this.vol) throw new Error('This computer cannot draw the galaxy in 3D.');
          this.pass = await this.vol.finalBegin(n.galaxy, n.look, shot, { samples, alpha: n.alpha, over: true, signal: this.stopper.signal, pause, smallSamples: t?.smallSamples, map: t?.map, about });
          this.passFor = passFor;
        } else this.pass = await this.vol!.finalAim(this.pass, shot, { alpha: n.alpha, about });
        for (let i = 0; i < tiles.length; i++) {
          if (done.has(i)) continue;
          const [x, y, w, h] = tiles[i];
          ctx.putImageData(new ImageData(await this.vol!.finalTile(this.pass, x, y, w, h), w, h), x, y);
          done.add(i);
          this.o.onTile?.(w * h);
        }
      } catch (e) {
        if (this.stopper.signal.aborted) throw new Error('Export cancelled.');
        if ((e as Error).name !== 'CardLost' || ++lost > 3) throw e;
        // (The card was reset, D900: the picture drawn again once it is back, its maps painted again.)
        this.endPass();
        this.vol = await cardBack(this.stopper.signal);
      }
    }
    if (this.pass) this.exposure = this.pass.exposure;
    this.drawn++; picturesDrawn++;
    // (A frame needs its see-through form and its form on the sky at most: older pictures go.)
    if (this.kept.size >= 2) this.kept.delete(this.kept.keys().next().value!);
    this.kept.delete(own); this.kept.set(own, { canvas: out, about: others });
    return out;
  }

  private endPass(): void {
    if (this.vol && this.pass) this.vol.finalEnd(this.pass);
    this.pass = null; this.passFor = '';
  }

  /** The export ended (made, stopped or failed): what the card held let go; the views go on. */
  end(): void { this.endPass(); this.kept.clear(); }
}

/** A shot's galaxy frames, or null for "Draft (as today)" (each frame's quick picture, as before step 6b); of a galaxy of look 6 (D3014) every frame is a finished picture, a draft with one ray a pixel. */
export function galaxyFramesFor(shot: { galaxyDrawing?: unknown; camera?: ShotSettings['camera'] }, o: { isCancelled?: () => boolean; onTile?: (pixels: number) => void } = {}, galaxy?: GalaxySettings): GalaxyFrames | null {
  const d = GALAXY_DRAWINGS.find((x) => x.id === galaxyDrawingOf(shot))!;
  return d.samples || draws6(galaxy) ? new GalaxyFrames(d.samples || 1, o) : null;
}
