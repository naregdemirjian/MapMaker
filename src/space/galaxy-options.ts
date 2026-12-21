// The Galaxy Studio's settings list (D901; the plan D488, section 9, "The options table"): every setting a galaxy has,
// once, with where it is kept, its track and its default, how it is said, nature's band and what lies past it, what it
// changes (its tiers: what must be made again when it moves), the step it shows in, and the build step that made it.
// The clamping of a galaxy's record, its keys, the commands' checks and the studio's words derive from it, in place of
// the four lists of fields there were (the shape's key, the picture's key, the catalogue's key, the commands' check).
// Later steps add their settings here, and the panels, previews, Surprise me and keys come to derive from it too.

/** What must be made again when a setting moves (the plan's tiers; section 9, "Keys and tiers"). */
export type GalaxyTier = 'shape' | 'systems' | 'names' | 'light' | 'display';
export const GALAXY_TIERS: readonly GalaxyTier[] = ['shape', 'systems', 'names', 'light', 'display'];

export interface GalaxyOption {
  key: string;
  /** Its name, and the words at either end of its track. */
  name: string; ends: [string, string];
  /** A number (whole when `whole`), a choice of two (kept as 1 or 0), or a pattern number. */
  type: 'number' | 'choice' | 'seed';
  /** Where it is kept: in the design (D901), in the map's look (the Look… window's, D434). */
  at: 'dials.kind' | 'dials.middle' | 'dials.birth' | 'dials.round' | 'dials.sersic' | 'dials.lop' | 'dials.where' | 'dials.boxy' | 'dials.thick' | 'dials.flare' | 'dials.warp' | 'dials.lifted' | 'dials.halo' | 'dials.haloSize' | 'dials.clusters' | 'dials.faint' | 'dials.bar' | 'dials.size' | 'dials.winding' | 'arms.count' | 'arms.start' | 'arms.reach' | 'arms.fleece' | 'arms.branch' | 'arms.angular' | 'arms.corners' | 'seeds.look' | 'map.systems' | 'map.lie' | 'map.clear' | `look.${string}` | `ring.${string}` | `little.${string}` | `touch.${string}`;
  /** The field of the six a galaxy map has always kept (kept for older readers, and read by today's generators), if any. */
  summary?: 'bar' | 'radiusLy' | 'pitch' | 'arms' | 'seed' | 'systems';
  /** Its place in today's key of a galaxy's shape ("own|seed|arms|pitch|radiusLy|bar"), which never changes. */
  legacyKey?: number;
  /** The track (what is kept is held within it) and the default. */
  min: number; max: number; whole?: boolean; log?: boolean; default: number;
  /** (D920) Its track by the square root of the way along (a count from none to thousands: Star clusters round it). */
  sqrt?: boolean;
  /**
   * Nature's band within the track, and how far the track may go past it (the plan, section 2: "Going beyond real
   * galaxies"), or why it has none; the band and the longer track come with step 7a (an *estimate* until then).
   */
  band?: [number, number]; past: [number, number] | string;
  /** What it changes (none for a dial that only sets others: the kind, D912). */
  tiers: GalaxyTier[];
  /** The dials it sets worked-out values of (the plan's links; D912). */
  drives?: string[];
  /** The studio's step it shows in (`look`: the map's Look… window), and First or More settings. */
  step: 'shape' | 'arms' | 'map' | 'look' | 'extras'; first: boolean;
  /** The build step that made it, and the steps that change it (the plan's section 3). */
  build: string;
  /** A tip. */
  tip: string;
}

/** Every setting there is, in the order the studio and the Look… window show them. */
export const GALAXY_OPTIONS: readonly GalaxyOption[] = [
  // Step 7a (D912): the kind, the big dial that sets worked-out values of the others (galaxy-links.ts), and the middle.
  // (Step 8a, D914: the track begins at the smooth and round kind, E, through the lens-shaped, S0; step 12a, D918: it ends
  // at the ragged kinds, Sm and Im.)
  { key: 'kind', name: 'Kind of galaxy', ends: ['smooth and round', 'ragged'], type: 'number', at: 'dials.kind', min: -5, max: 10, default: 3.25, band: [-5, 10], past: 'kinds, not amounts: every kind is real', tiers: [], drives: ['winding', 'middle', 'start', 'birth', 'sersic', 'lop', 'where'], step: 'shape', first: true, build: '7; 8, 12', tip: 'The master dial: from a smooth, round galaxy of old stars (E), through lens-shaped ones with a disc but no arms (S0), spirals with a big middle and tight arms (Sa) and a small middle with loose arms (Sd), to ragged galaxies with one arm or none (Sm, Im); it sets the middle, the winding, where the arms begin and where stars are born, unless you set them by hand' },
  { key: 'middle', name: 'The middle', ends: ['tiny', 'huge'], type: 'number', at: 'dials.middle', min: 0.05, max: 5, log: true, default: 1, band: [0.15, 3.6], past: [0.05, 5], tiers: ['shape', 'systems'], step: 'shape', first: true, build: '7', tip: 'How big and bright the old stars in the middle are: about a quarter of the light in big-middled spirals (Sa), a thirtieth in loose ones (Sd)' },
  // Step 8a (D914): the middle's shape, in Shape's More settings: how round it is seen face on, and how its light falls off.
  { key: 'round', name: 'Roundness', ends: ['round', 'flat'], type: 'number', at: 'dials.round', min: 0, max: 9, default: 3.0435, band: [0, 7], past: [0, 9], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '8', tip: 'How drawn out the middle is, seen face on: E0 round, E7 three times as long as it is wide (no real galaxy is flatter); in a smooth galaxy, the whole galaxy' },
  { key: 'sersic', name: "Middle's light", ends: ['soft', 'peaked'], type: 'number', at: 'dials.sersic', min: 0.3, max: 12, log: true, default: 0.952, band: [0.5, 8], past: [0.3, 12], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '8', tip: "How the middle's light falls off from its heart (the Sérsic index): soft and even near 1, as in spirals' middles; about 4 in smooth galaxies, a bright peak with a wide faint glow round it; up to 8 in the giants" },
  // Step 7b (D913): star birth, set by the kind (less towards Sa) unless set by hand: the young stars' and glowing gas's light.
  { key: 'birth', name: 'Star birth', ends: ['little', 'much'], type: 'number', at: 'dials.birth', min: 0.1, max: 4, log: true, default: 1, band: [0.2, 2.5], past: [0.1, 4], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '7b; 12', tip: 'How many new stars are being born: the blue clusters and pink glowing gas along the arms. Few in big-middled spirals (Sa), whose arms are smooth and faint; many in loose ones (Sc, Sd)' },
  // Step 12a (D918): ragged galaxies and starbursts, in Shape's More settings: the old light apart from the young (Lopsided:
  // the disc's old stars off the middle and the bar, L9), and where new stars are born (the middle, the arms, everywhere).
  { key: 'lop', name: 'Lopsided', ends: ['even', 'lopsided'], type: 'number', at: 'dials.lop', min: 0, max: 0.9, default: 0, band: [0, 0.5], past: [0, 0.9], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '12', tip: 'How far the disc\'s old stars lie to one side of the middle and the bar, and its new stars to another: ragged galaxies such as the Large Magellanic Cloud are lopsided, their bar off centre; spirals hardly' },
  { key: 'where', name: 'Where stars are born', ends: ['in the middle', 'everywhere'], type: 'number', at: 'dials.where', min: 0, max: 1, default: 0.5, past: 'a track, not an amount: every place is real', tiers: ['shape', 'systems'], step: 'shape', first: false, build: '4; 12', tip: 'Where the new stars and pink glowing gas lie: crowded in the middle (a starburst, as in M82 or a blue compact dwarf), along the arms (spirals), or scattered everywhere in clumps (ragged galaxies, as NGC 4449)' },
  // Step 13a (D919): the side view, in Shape's More settings ("From the side"): the middle boxy, the thick disc, the flare,
  // the bent edges (the star systems ride them) and the dust above the plane (galaxy-side.ts).
  { key: 'boxy', name: 'Boxy from the side', ends: ['round', 'peanut'], type: 'number', at: 'dials.boxy', min: 0, max: 1, default: 0, past: 'a share, 0 to 1: about half of the middles seen edge on are boxy, most of them barred (L16)', tiers: ['shape', 'systems'], step: 'shape', first: false, build: '13', tip: 'Seen from the side, a round middle or a boxy one: with a bar, its inner part puffed up into a peanut, an X (as in NGC 4013 and the Milky Way); about half the middles seen edge on are boxy' },
  { key: 'thick', name: 'Thick disc', ends: ['none', 'thick'], type: 'number', at: 'dials.thick', min: 0, max: 1, default: 0.14, band: [0, 0.6], past: [0, 1], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '13', tip: 'The share of the disc\'s old stars in a second disc about three times as thick, a soft glow above and below the thin one seen from the side (as round NGC 891); more below the spirals' },
  { key: 'flare', name: 'Flare', ends: ['even', 'flared'], type: 'number', at: 'dials.flare', min: 1, max: 6, default: 1, band: [1, 3], past: [1, 6], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '13', tip: 'How many times thicker the disc grows towards its edge, seen from the side: real discs flare up to two or three times' },
  { key: 'warp', name: 'Bent edges', ends: ['flat', 'bent'], type: 'number', at: 'dials.warp', min: 0, max: 20, default: 0, band: [0, 4], past: [0, 20], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '13', tip: 'The disc\'s outer part bent up on one side and down on the other, an S seen from the side (degrees, from the middle to the tip): about 4° in four spirals of ten seen edge on; the star systems there ride it' },
  { key: 'lifted', name: 'Dust above the plane', ends: ['none', 'much'], type: 'number', at: 'dials.lifted', min: 0, max: 1, default: 0.35, past: 'a share, 0 to 1: no band', tiers: ['shape', 'systems'], step: 'shape', first: false, build: '13', tip: 'Threads of dust rising from the dark lane, seen from the side (as in NGC 891, thousands of light-years up): more where many stars are born' },
  // Step 14a (D920): round the galaxy (galaxy-around.ts), in Shape's More settings ("Around it"); How faint among the amounts.
  { key: 'faint', name: 'How faint', ends: ['bright', 'ghostly'], type: 'number', at: 'dials.faint', min: 20, max: 28, default: 21.7, band: [21, 26.5], past: [20, 28], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '14', tip: 'How bright the disc is for its size (a smooth galaxy: its whole body): most discs alike; faint ones a few times fainter; the faintest wide ones, as Malin 1 and the ghostly dwarfs, fifty times fainter or more, hardly seen against the sky' },
  { key: 'halo', name: 'Faint glow round it', ends: ['none', 'bright'], type: 'number', at: 'dials.halo', min: 0, max: 10, default: 1, band: [0, 4], past: [0, 10], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '14', tip: 'A wide, soft glow of old stars round the whole galaxy, above and below the disc too (its halo): very faint round spirals, bright round big smooth galaxies and the Sombrero' },
  { key: 'haloSize', name: 'Its size', ends: ['close', 'wide'], type: 'number', at: 'dials.haloSize', min: 1, max: 20, log: true, default: 1.2, band: [1, 10], past: [1, 20], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '14', tip: 'How far the faint glow reaches, in the galaxy\'s radii: a wider glow holds more stars' },
  { key: 'clusters', name: 'Star clusters round it', ends: ['none', 'thousands'], type: 'number', at: 'dials.clusters', min: 0, max: 20000, whole: true, sqrt: true, default: 0, band: [0, 15000], past: [0, 20000], tiers: ['shape', 'systems'], step: 'shape', first: false, build: '14', tip: 'Old round clusters of stars round the galaxy, each a faint point: about 150 round the Milky Way, thousands round giant smooth galaxies (M87 has some 13,000)' },
  // The studio's (today's six, D116).
  { key: 'bar', name: 'Bar', ends: ['none', 'a bar'], type: 'choice', at: 'dials.bar', summary: 'bar', legacyKey: 5, min: 0, max: 1, whole: true, default: 1, past: 'a choice of two: its strength not built yet (left at step 7a, D912)', tiers: ['shape', 'systems'], step: 'shape', first: true, build: '1; 7', tip: 'Old stars in a bar across the middle: two galaxies in three have one' },
  { key: 'size', name: 'Size', ends: ['dwarf', 'giant'], type: 'number', at: 'dials.size', summary: 'radiusLy', legacyKey: 4, min: 1000, max: 500000, whole: true, log: true, default: 50000, band: [1000, 500000], past: [250, 1500000], tiers: ['shape', 'systems'], step: 'shape', first: true, build: '1; 3', tip: 'Half its width across, in light-years: the Milky Way\'s is about 50,000' },
  { key: 'arms', name: 'Arms', ends: ['one', 'eight'], type: 'number', at: 'arms.count', summary: 'arms', legacyKey: 2, min: 1, max: 8, whole: true, default: 4, band: [0, 12], past: [0, 24], tiers: ['shape', 'systems', 'names'], step: 'arms', first: true, build: '1 (new maps only); 3; 9', tip: 'How many arms: most spirals have two to four' },
  { key: 'winding', name: 'Winding', ends: ['tight', 'open'], type: 'number', at: 'dials.winding', summary: 'pitch', legacyKey: 3, min: 4, max: 40, default: 14, band: [4, 40], past: [1, 70], tiers: ['shape', 'systems'], step: 'arms', first: true, build: '1 (new maps only); 3', tip: 'How far the arms open out as they go round (degrees)' },
  { key: 'seed', name: 'Pattern number', ends: ['', ''], type: 'seed', at: 'seeds.look', summary: 'seed', legacyKey: 1, min: 1, max: 1e9, whole: true, default: 1, past: 'a number, not an amount: no band', tiers: ['shape', 'systems'], step: 'arms', first: true, build: '1 (new maps only); 3', tip: 'Where each arm starts and how it wanders: the same number, the same galaxy' },
  // Step 3b (D902): the arms' course, read by the studio's shape (shape 1) alone; their controls come after the overhaul.
  { key: 'start', name: 'Where they start', ends: ['the middle', 'far out'], type: 'number', at: 'arms.start', min: 0.03, max: 0.6, default: 0.15, band: [0.03, 0.6], past: [0.01, 0.8], tiers: ['shape', 'systems'], step: 'arms', first: false, build: '3', tip: 'How far out the arms begin, as a share of the size (with a bar they begin at its ends)' },
  { key: 'reach', name: 'How far they reach', ends: ['short', 'far'], type: 'number', at: 'arms.reach', min: 0.4, max: 1.4, default: 1.1, band: [0.4, 1.4], past: [0.3, 2], tiers: ['shape', 'systems'], step: 'arms', first: false, build: '3', tip: 'How far out the arms go, as a share of the size, however tightly they are wound' },
  // Step 9a (D915): the arm pattern's shape, drawn the new way (galaxy-arms.ts): Tidy or fleecy among the first dials;
  // Branching, and the odd shapes past nature (angular arms, their corners), in More settings.
  { key: 'fleece', name: 'Tidy or fleecy', ends: ['two long arms', 'many pieces'], type: 'number', at: 'arms.fleece', min: 0, max: 1, default: 0, past: 'a share, 0 to 1: tidy and fleecy spirals are both common', tiers: ['shape', 'systems'], step: 'arms', first: true, build: '9', tip: 'Long, clear arms (as in M51) or many short pieces of arm (as in NGC 4414): about a third of spirals are fleecy' },
  { key: 'branch', name: 'Branching', ends: ['none', 'much'], type: 'number', at: 'arms.branch', min: 0, max: 1, default: 0, past: 'a share, 0 to 1: no band', tiers: ['shape', 'systems'], step: 'arms', first: false, build: '9', tip: 'Arms that split: branches leave an arm\'s outer side, more open than it, and fade out (as in M101)' },
  { key: 'angular', name: 'Arm shape', ends: ['curved', 'angular'], type: 'number', at: 'arms.angular', min: 0, max: 1, default: 0, band: [0, 0.3], past: [0, 1], tiers: ['shape', 'systems'], step: 'arms', first: false, build: '9', tip: 'Curved arms, or arms straight between corners: real arms have straight stretches now and then; a square or six-sided spiral is past nature' },
  { key: 'corners', name: 'Corners per turn', ends: ['3', '12'], type: 'number', at: 'arms.corners', min: 3, max: 12, whole: true, default: 6, band: [3, 8], past: [3, 12], tiers: ['shape', 'systems'], step: 'arms', first: false, build: '9', tip: 'How many corners an angular arm turns round in one turn: 4 a square spiral, 6 a six-sided one' },
  { key: 'systems', name: 'Star systems', ends: ['none', '5,000'], type: 'number', at: 'map.systems', summary: 'systems', min: 0, max: 5000, whole: true, default: 600, past: 'no natural range: as many as the map is to hold', tiers: ['systems'], step: 'map', first: true, build: '1', tip: 'Star systems to give to countries and factions and join with lanes' },
  // Step 3b (D902): where the star systems lie (systems 1 alone); their controls come after the overhaul.
  { key: 'lie', name: 'Where they lie', ends: ['on the arms', 'everywhere'], type: 'number', at: 'map.lie', min: 0, max: 1, default: 0.4, past: 'a share, 0 to 1: no band', tiers: ['systems'], step: 'map', first: false, build: '3', tip: 'How many star systems lie on the arms, and how many in the disc between them' },
  { key: 'clear', name: 'Clear of the middle', ends: ['into the middle', 'clear of it'], type: 'number', at: 'map.clear', min: 0, max: 1, default: 1, past: 'a share, 0 to 1: no band', tiers: ['systems'], step: 'map', first: false, build: '3', tip: 'Whether star systems keep out of the crowded middle and the bar, or lie there too' },
  // The map's look (D434; the Look… window, until the studio's Photograph step).
  { key: 'exposure', name: 'Brightness', ends: ['dark', 'bright'], type: 'number', at: 'look.exposure', min: 0.1, max: 8, log: true, default: 1, past: 'over the automatic exposure: no band', tiers: ['display'], step: 'look', first: true, build: '1', tip: 'How bright the whole picture is, on top of the exposure set from its light' },
  { key: 'dust', name: 'Dust', ends: ['none', 'much'], type: 'number', at: 'look.dust', min: 0, max: 4, default: 1, band: [0, 4], past: [0, 10], tiers: ['light'], step: 'look', first: true, build: '1; 5', tip: 'How much the dust dims and reddens the light behind it' },
  { key: 'young', name: 'Young stars', ends: ['none', 'many'], type: 'number', at: 'look.young', min: 0, max: 4, default: 1, past: 'set with star birth (step 4)', tiers: ['light'], step: 'look', first: false, build: '1; 4', tip: 'The blue-white light of young stars along the arms' },
  { key: 'gas', name: 'Glowing gas', ends: ['none', 'much'], type: 'number', at: 'look.gas', min: 0, max: 4, default: 1, past: 'set with star birth (step 4)', tiers: ['light'], step: 'look', first: false, build: '1; 4', tip: 'The pink glow of the gas where stars are being born' },
  { key: 'core', name: 'Bulge and bar', ends: ['faint', 'bright'], type: 'number', at: 'look.core', min: 0, max: 4, default: 1, past: 'the map\'s look on top of the studio\'s middle (The middle, D912)', tiers: ['light'], step: 'look', first: false, build: '1; 7', tip: 'The yellow light of the old stars in the middle' },
  { key: 'stars', name: 'Single stars', ends: ['none', 'many'], type: 'number', at: 'look.stars', min: 0, max: 4, default: 1, past: 'set with the camera\'s stars (step 5)', tiers: ['light'], step: 'look', first: false, build: '1; 5', tip: 'The brightest single stars, as points' },
  { key: 'background', name: 'Far galaxies', ends: ['none', 'many'], type: 'number', at: 'look.background', min: 0, max: 4, default: 1, past: 'set with the camera\'s sky (step 5)', tiers: ['light'], step: 'look', first: false, build: '1; 5', tip: 'The faint stars and small far galaxies behind it' },
  { key: 'glow', name: 'Glow', ends: ['none', 'much'], type: 'number', at: 'look.glow', min: 0, max: 4, default: 1, past: 'set with the camera (step 10)', tiers: ['display'], step: 'look', first: false, build: '1; 10', tip: 'The soft glow a camera spreads round the bright parts' },
];

/** A setting by its key. */
export const galaxyOption = (key: string): GalaxyOption | undefined => GALAXY_OPTIONS.find((o) => o.key === key);
/** The settings kept in a galaxy's look (the Look… window's). */
export const LOOK_OPTIONS: readonly GalaxyOption[] = GALAXY_OPTIONS.filter((o) => o.at.startsWith('look.'));
/** The settings kept in its design, by the six fields a galaxy map has always kept. */
export const SUMMARY_OPTIONS: readonly (GalaxyOption & { summary: NonNullable<GalaxyOption['summary']> })[] = GALAXY_OPTIONS.filter((o): o is GalaxyOption & { summary: NonNullable<GalaxyOption['summary']> } => !!o.summary);

/** A value held within its setting's track (whole where it is whole); `fallback` where it is not a number. */
export function clampOption(o: GalaxyOption, v: unknown, fallback = o.default): number {
  if (o.type === 'choice') return typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'number' && Number.isFinite(v) ? (v > 0 ? 1 : 0) : fallback;
  const x = typeof v === 'number' && Number.isFinite(v) ? Math.min(o.max, Math.max(o.min, v)) : fallback;
  return o.whole ? Math.round(x) : x;
}
/** Whether a value lies on its setting's track (for the commands' checks: a value off it is refused, not moved). */
export const onTrack = (o: GalaxyOption, v: unknown): boolean => o.type === 'choice' ? typeof v === 'boolean' || v === 0 || v === 1 : typeof v === 'number' && v >= o.min && v <= o.max;

/** The six fields a galaxy map has always kept, held on their tracks as they always were (D116; today's reading, exactly). */
export interface GalaxySummary { seed: number; systems: number; arms: number; pitch: number; radiusLy: number; bar: boolean }
export function summaryClamped(g: Partial<Record<keyof GalaxySummary, unknown>>): GalaxySummary {
  const out = {} as Record<string, number | boolean>;
  for (const o of SUMMARY_OPTIONS) {
    // (Today's: a bar unless it is false; a number held on its track and rounded where whole; else the default.)
    out[o.summary] = o.type === 'choice' ? g[o.summary] !== false : clampOption(o, g[o.summary]);
  }
  return out as unknown as GalaxySummary;
}

/** Today's key of a galaxy's shape (D434), which renders and pictures were kept under: "own|seed|arms|pitch|radiusLy|bar". */
export function legacyShapeKey(g: GalaxySummary): string {
  const parts = SUMMARY_OPTIONS.filter((o) => o.legacyKey !== undefined).sort((a, b) => a.legacyKey! - b.legacyKey!)
    .map((o) => (o.type === 'choice' ? (g[o.summary] ? 1 : 0) : g[o.summary] as number));
  return `own|${parts.join('|')}`;
}
/** The settings kept in a design that are neither of the six nor of the look (step 3b, D902: the arms' course, where the star systems lie). */
export const COURSE_OPTIONS: readonly GalaxyOption[] = GALAXY_OPTIONS.filter((o) => !o.summary && !o.at.startsWith('look.'));
