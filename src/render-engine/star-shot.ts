// What a shot asks of a single frame of a star map, beyond the map itself: a spotlight on chosen
// powers or stars, routes drawing themselves on, names arriving, and callouts pointing at things.
// The shot's cues (see presentation/sequence.ts) are turned into these for each frame; the renderer
// only draws them. Nothing here changes the map.

/** Where a callout points: at a star, at a place, or at a point of the map (light-years, with a height). */
export type CueAnchor = { kind: 'star'; id: string } | { kind: 'place'; id: string } | { kind: 'point'; x: number; y: number; height: number };

/** A spotlight: what is chosen stays as it is, everything else fades toward the background and loses its colour. */
export interface FocusEffect {
  powers: string[];
  stars: string[];
  /** How far the spotlight has come on (0 to 1, as it fades in and out). */
  strength: number;
  /** How far the rest fades toward the background colour (0 to 1). */
  dim: number;
  /** How much colour the rest loses (0 to 1). */
  grey: number;
  /** The lit circle round each chosen star, and how soft the edge of the light is (design pixels). */
  radius: number;
  soft: number;
}

export interface CalloutEffect {
  id: string;
  text: string;
  anchor: CueAnchor;
  /** Where the text sits from what it points at (design pixels on the screen). */
  dx: number; dy: number;
  size: number;
  colour: string;
  box: boolean;
  /** How far the leader line has grown (0 to 1), and how far the text has faded in. */
  line: number;
  alpha: number;
}

/** Everything a shot's cues ask of one frame. '*' stands for every route or every star. */
export interface ShotEffects {
  focus: FocusEffect[];
  /** Routes being drawn on: how much of each is drawn (0 to 1). A route not listed is drawn as usual. */
  routes: Map<string, number> | null;
  /** Star names arriving: how strongly each is written (0 to 1). A name not listed is written as usual. */
  starNames: Map<string, number> | null;
  /** The names written across territories, when a cue brings them on (0 to 1); null: as usual. */
  territoryNames: number | null;
  callouts: CalloutEffect[];
}

/** How much of a route or a name a frame shows: the strongest of the cues that cover it, or null when none does. */
export function cueShare(m: Map<string, number> | null | undefined, id: string): number | null {
  if (!m) return null;
  const own = m.get(id), all = m.get('*');
  if (own === undefined && all === undefined) return null;
  return Math.max(own ?? 0, all ?? 0);
}

export const NO_EFFECTS: ShotEffects = { focus: [], routes: null, starNames: null, territoryNames: null, callouts: [] };
