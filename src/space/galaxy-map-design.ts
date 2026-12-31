// What a design of a galaxy's 2D map says (D3041, D3045): how the card draws the galaxy and the powers' grounds
// (galaxy-map-ground.ts), how the rings, lanes, signs and names stand over them (galaxy-map-draw.ts), and what frame it has
// (galaxy-map-sheet.ts). The designs themselves: galaxy-map-designs.ts.
import type { GalaxyFacts } from './galaxy-map-facts.ts';
import type { FlatGalaxy } from './galaxy-map-flat.ts';
import type { GridHand } from './galaxy-map-grid.ts';
import type { GroundPaint } from './galaxy-map-ground.ts';
import type { Between } from './galaxy-map-lines.ts';
import type { Knob, Look } from './galaxy-map-look.ts';
import type { Lettering, NamesAsked } from './galaxy-map-names.ts';
import type { Network } from './galaxy-map-network.ts';
import type { SectorGrid } from './galaxy-map-sectors.ts';
import type { Ctx, SheetMaker, SignKind } from './galaxy-map-sheet.ts';

/** A colour, red, green and blue from 0 to 255. */
export type Rgb = readonly [number, number, number];
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const WHITE: Rgb = [255, 255, 255];
/** A colour as the card is told it. */
export const glsl = (c: Rgb): string => `rgb(${c.map((v) => v.toFixed(1)).join(', ')})`;
/** The letters that come with the software. */
export const INTER = 'Inter, "Helvetica Neue", Arial, sans-serif', RAJDHANI = 'Rajdhani, Inter, Arial, sans-serif', CORMORANT = '"Cormorant Garamond", Georgia, "Times New Roman", serif', CINZEL = 'Cinzel, "Cormorant Garamond", Georgia, serif', BARLOW = '"Barlow Semi Condensed", Inter, "Helvetica Neue", Arial, sans-serif', FELL = '"IM Fell DW Pica", "Cormorant Garamond", Georgia, "Times New Roman", serif', FELL_CAPS = '"IM Fell DW Pica SC", "IM Fell DW Pica", "Cormorant Garamond", Georgia, serif', STANDARD = '"Old Standard TT", "Cormorant Garamond", Georgia, "Times New Roman", serif', MONO = '"JetBrains Mono", Consolas, "Courier New", monospace';
/** How a kind of name looks: its letters, its colour (of the power whose it is, where it is one's), and what keeps it clear of what is under it: a colour, how strong, how wide (pixels). */
export interface Written extends Lettering { colour: Rgb | ((own: Rgb) => Rgb); alpha: number; halo: { colour: Rgb | ((own: Rgb) => Rgb); alpha: number; width: number } }
/** A line drawn in strokes laid over one another: how wide (pixels), how strong, in what colour (else the line's own). */
export type Strokes = ReadonlyArray<{ width: number; alpha: number; colour?: Rgb }>;

/** For the card: fine lines across `way`, from `every` of the design's pixels apart to twice that, `w` wide. They stand still on the galaxy; as it is brought nearer, others come in between them. */
export const HATCHED = `
float hatched(vec2 at, vec2 way, float every, float w) {
  float px = uLy * uOne, l = log2(px * every), i = ceil(l), big = exp2(i), q = dot(at, way) / big, a = abs(fract(q + 0.5) - 0.5) * big / px, b = abs(fract(q) - 0.5) * big / px;
  return max(clamp((0.5 * w - a) * uOne + 0.5, 0.0, 1.0), smoothstep(0.3, 1.0, i - l) * clamp((0.5 * w - b) * uOne + 0.5, 0.0, 1.0));
}`;

/** Where a design's own drawing on the galaxy stands (`MapDesign.marks`): pixels a light-year, the map's turn (radians), where the galaxy's middle is, how large the picture is, how many of its pixels one of the design's is; the galaxy's radius (light-years); the powers, and a power's border as a line. */
export interface Marked { ctx: Ctx; scale: number; turn: number; middle: readonly [number, number]; width: number; height: number; size: number; radius: number; /** (D3063) How the design is set: its knobs by their keys; what was measured of the galaxy (none: not there yet). */ look: Look; facts?: GalaxyFacts | null; /** A small map: nothing on it that is to be read. */ few: boolean; /** (D3059) The grid of sectors set for the map, if one is: it is drawn by `MapDesign.grid`, in place of any grid of the design's own. */ sectors?: SectorGrid; /** (D3066) The powers' first systems (light-years); and the network the lanes make, where they are the design's subject (`lanes.lines`) and there are any. */ seats?: ReadonlyArray<{ id: string; name: string; x: number; y: number; colour: Rgb }>; net?: Network; powers: ReadonlyArray<{ id: string; colour: Rgb }>; border(id: string): Path2D | null; /** The same line in light-years, y up (for a canvas set to them). */ ground(id: string): Path2D | null; /** Lays the powers' grounds as the card has drawn them, over what a design draws flat (none: there is no card, or it is not ready). */ lay?(): void }

export interface MapDesign {
  id: string; name: string; hint: string;
  /** (D3063) What it does by itself, each with a control: `knobsOf`, with its own best, and what else it has. In what it writes for the card a knob is `look_` and its key. */
  knobs: readonly Knob[];
  /** Whether it is ink on paper (else light on a dark sky); the colour round the galaxy, seen alone until the ground is there. */
  paper?: boolean; sky: Rgb;
  /** (D3063) It says what was measured of the galaxy (galaxy-map-facts.ts): that is worked out for it. */
  measured?: boolean;
  /** The galaxy itself is drawn as in the 3D view, from straight above; `ground` then only when that is not to be had. */
  own?: boolean;
  /** (D3071) Then: what is done to that picture before anything is laid over it, and to it within the powers' grounds (their borders as lines on it); a canvas so many pixels wide and high. (`ground` has to do the same where the card draws it all.) */
  develop?(ctx: Ctx, w: number, h: number, look: Look, grounds: ReadonlyArray<{ colour: Rgb; way: Path2D }>): void;
  /** How the card draws it all; or the powers alone, and the painter the galaxy's own flat shapes beneath them (null: not there yet), crisp at any nearness. */
  ground: GroundPaint; flat?(o: Marked, galaxy: FlatGalaxy | null): void;
  /** (D3055) What runs between two powers, over the ground: the front of a war, a closed and an open border; the broken outline of a sphere of influence; how "Neutral zone" is written in one; and all of it, and the standings of systems, as signs for a key (`s`: a box so wide and high, pixels, its left upper corner at 0, 0). */
  between: { war(o: Between): void; closed(o: Between): void; open(o: Between): void; sphere(o: Between): void; zone: Written; sign?(ctx: Ctx, kind: SignKind, w: number, h: number, k: number): void };
  /** What lies still whatever the map does, drawn once for a size (`w` by `h` pixels, `k` of them one of the design's) and kept: its paper beneath the ground, the ground being see-through then (`GroundPaint.clear`); the glass over it, under all signs. */
  sheetOf?(ctx: Ctx, w: number, h: number, k: number, look: Look): void; pane?(ctx: Ctx, w: number, h: number, k: number, look: Look): void;
  /** What it draws on the galaxy that is neither ground nor sign: a ring of degrees, sectors, a border in its own strokes. */
  marks?(o: Marked): void;
  /** Small words of its own that stand only where nothing else does (sectors' codes): drawn after the signs, under the names. `free`: whether a box (left, top, right, bottom) is so; `lane`: this one may run under it. */
  small?(o: Marked, free: (l: number, t: number, r: number, b: number, lane?: number) => boolean): void;
  /** Where that has words of its own, or lines no name should lie on (`NamesAsked.taken`). */
  taken?(o: Pick<Marked, 'scale' | 'turn' | 'size' | 'radius'>): NonNullable<NamesAsked['taken']>;
  /** The rings round the middle and the lines of bearing (`spokes`: how strong, none without), how far out they go (`to`: of the galaxy's radius, where the design has a line of its own; 1.2). */
  rings: { colour: Rgb; faint: number; strong: number; width: number; spokes?: number; to?: number; /** How far apart they are, where the design has a grid of its own (at so many pixels a light-year, for a galaxy of this radius); and that their distances are not written. */ step?(scale: number, size: number, radius: number): number; bare?: boolean; /** That grid is one of squares, not of rings. */ squares?: boolean };
  /** (D3059) How a grid of sectors that is set for the map is drawn, in place of those rings and lines and of any grid of its own. */
  grid: GridHand;
  /** The lanes; or, where they are the subject, whole lines, each in one of its own colours (`tints`), with rings for its stops and larger ones for its ends (their radius, pixels, and how wide each is drawn: `line`) in ink, the great names beneath them. */
  lanes: { colour(own: Rgb | null): Rgb; strokes: Strokes; dash?: readonly [number, number]; /** How the names keep off them, where they do so more than off a thin line. */ room?: NamesAsked['lane']; lines?: { tints: readonly Rgb[]; stop: number; end: number; line?: readonly [number, number]; ink: Rgb } };
  /** The star systems: how large (pixels), in what colour (of whom they are held), the light round them; dots, small squares or stars of four points. */
  dots: { form?: 'square' | 'star'; r: number; colour(own: Rgb | null): Rgb; alpha: number; glow?: number; edge?: { colour: Rgb; alpha: number } };
  /** A power's first system: a ring or a square round its dot, a star of eight points, or a square on its corner with cross hairs. */
  capital: { form: 'ring' | 'square' | 'star' | 'diamond'; r: number; dot: number; line: number; colour: Rgb; fill: Rgb | null; glow?: number };
  /** The famous places' signs (all in one colour, or each kind in its own). */
  places: { r: number; colour: Rgb | null };
  /** What is chosen. */
  chosen: Rgb;
  letters: { power: Written & { most: number }; arm: Written; ring: Written; /** The rings' distances from so far out (of the galaxy's radius), where they lie on another ground. */ far?: Written & { from: number }; capital: Written; place: Written; system: Written; /** A line's stops and its ends, where they are written otherwise than other systems. */ stop?: Written; end?: Written };
  /** What is printed round the map and in its corners: its frame, title, key and scale. */
  sheet?: SheetMaker;
}
