// What the Globe studio sets and shows (D444), apart from the drawing itself: the app's own bundle reads this small
// file, while the renderer is loaded only when the studio first opens (P11). No drawing, no data.

/** What the Globe studio sets: the time, how the Earth looks, how it is drawn. */
export interface GlobeSettings {
  /** The moment shown (ms since 1970, UTC) and how fast it runs (0: still; 60: a minute a second). */
  time: number; speed: number;
  clouds: boolean; cloudAmount: number; cloudShadows: boolean;
  lights: number; relief: number; sunOnSea: boolean;
  air: boolean; airThickness: number; haze: number; airglow: boolean;
  stars: number; moon: boolean;
  /** (D1135) The worlds round the one shown (moons, the planet it goes round, sister worlds) in its sky, and their names. */
  worlds: boolean; worldNames: boolean;
  /** (D1170) In a solar system of the user's own: the lines of its orbits, and its sizes: as they are, or its worlds large and their distances drawn together, as on the system's own map. */
  orbitLines: boolean; sizes: 'true' | 'enlarged';
  /** Exposure in stops from the photo's (0: as the concept's pictures). */
  exposure: number; glow: number; grain: number;
  quality: 'auto' | 'quick' | 'sharp';
  /** How the project's map is laid on the globe (D445), how strongly, and whether its names are drawn over it. */
  mapLook: MapLook; mapStrength: number; names: boolean;
  /** (D1257) What else of the map is on it (`names`: its countries'): its cities, its borders, its countries' colours, its areas, lines and points, its rivers; and the words of where the camera is. */
  cities: boolean; borders: boolean; countryColours: boolean; mapThings: boolean; mapRivers: boolean; whereabouts: boolean;
  /** (D447) The world shown: the Earth, another planet, or the project's invented planet. */
  world: GlobeWorld;
  /**
   * (D447) Your planet's look: its sea's and its land's colours and how strongly they are laid over its own (0: as
   * made), the colour its air scatters (its sky's), and rings: from where to where (its radii), how dense, what colour.
   */
  seaColour: string; seaStrength: number; landColour: string; landStrength: number; skyColour: string;
  rings: boolean; ringInner: number; ringOuter: number; ringOpacity: number; ringColour: string;
  /**
   * (D1001) The camera: as the eye (adapts to the light there, most of the way), true brightness (one fixed setting,
   * `trueStops` doublings from the setting for the Earth by day), or everything visible (the picture as before).
   */
  camera: CameraKind; trueStops: number;
  /** (D1001) The sky's stars and the night's lights at their true brightness under the eye (true brightness always has them so). */
  trueSky: boolean;
  /** (D1001) The star's glare (0: none), and its face's grain and spots. */
  glare: number; starFace: boolean;
  /** (D1008) The glow of hot ground: 1 as bright as it truly is, more to make it stronger (HEAT_GLOWS), 0 none (the ground as its map paints it). */
  heatGlow: number;
}

/**
 * (D1008) The strengths the glow of hot ground can be set to: none, true, and stronger by doublings (its light times
 * as much: a stop each, as the camera's settings count).
 */
export const HEAT_GLOWS = [0, 1, 2, 4, 8, 16, 32, 64];
export const heatGlowName = (v: number): string => (v <= 0 ? 'Off' : v === 1 ? 'True' : `× ${v}`);

/** (D1169) What the camera is at where it is at no world of a solar system: the whole of it, seen from outside. */
export const OUTSIDE = -1;
/** (D1171) The clock's speeds (its seconds a second): what Space and "Run the clock" run at a world, and where the whole of a system is seen (its worlds go round there); and the fastest at a world, whose ground would be a blur. */
export const CLOCK_RUNS = 60, CLOCK_OUTSIDE = 864000, CLOCK_FASTEST = 3600;

/** (D1001) The cameras: as the eye, true brightness at one fixed setting, everything visible (the picture as before). */
export type CameraKind = 'eye' | 'true' | 'visible';
export const CAMERAS: Array<{ id: CameraKind; name: string; hint: string }> = [
  { id: 'eye', name: 'As the eye', hint: 'The light as it truly is there, seen by an eye that gets used to it most of the way: a world close to a great star is dazzling, one far out a little dim; in the dark the eye opens' },
  { id: 'true', name: 'True brightness', hint: 'One fixed setting, as a camera’s: at the setting for the Earth by day, a world close to a great star is burnt out white and one far out nearly black' },
  { id: 'visible', name: 'Everything visible', hint: 'Every world lit alike, as before: for reading the map' },
];
/**
 * (D1001) True brightness: the camera's one fixed setting, in stops (doublings) from the setting for the Earth by day,
 * and the marks named on its scale. More stops: more light let in.
 */
export const TRUE_STOPS = { min: -24, max: 22 };
export const TRUE_MARKS: Array<{ id: string; name: string; stops: number; hint: string }> = [
  { id: 'star', name: 'A star’s face', stops: -15, hint: 'Set for the face of a star like the Sun: its shapes show, everything else is black. A hotter star’s face needs a few stops less still' },
  { id: 'earth', name: 'The Earth by day', stops: 0, hint: 'Set for sunlit ground on the Earth: no stars show, as in photographs from orbit' },
  { id: 'lights', name: 'City lights', stops: 15, hint: 'Set for a city at night: its lights and the bright stars show, anything sunlit is burnt out' },
  { id: 'starlight', name: 'Starlight', stops: 20, hint: 'Set for the night sky: the stars and the Milky Way show' },
];
/**
 * (D1001) How bright it is on a world, in words: "Light here: 315,000 × the Earth's sunlight". (D1120) `suns`: the light
 * from each of its suns, the strongest first, where it has two or more: "Light here, two suns: 0.81 and 0.19 × the
 * Earth's sunlight"; more than four are not told apart.
 */
export function lightText(S: number, suns?: readonly number[]): string {
  if (!(S > 0) || !Number.isFinite(S)) return '';
  const sig = (x: number, n: number) => { const p = Math.pow(10, n - 1 - Math.floor(Math.log10(x))); return Math.round(x * p) / p; };
  const said = (x: number) => (x >= 0.1 ? sig(x, x >= 100 ? 3 : 2).toLocaleString('en-GB', { maximumFractionDigits: 2 }) : x > 0 ? `1/${sig(1 / x, 2).toLocaleString('en-GB')}` : '0');
  const n = suns?.length ?? 0, here = n > 1 ? `Light here, ${['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n - 2] ?? n} suns:` : 'Light here:';
  if (suns && n > 1 && n <= 4) return `${here} ${suns.slice(0, -1).map(said).join(', ')} and ${said(suns[n - 1])} ${suns[0] >= 0.1 ? '×' : 'of'} the Earth’s sunlight`;
  if (Math.abs(S - 1) < 0.005) return `${here} the Earth’s sunlight`;
  return `${here} ${said(S)} ${S >= 0.1 ? '×' : 'of'} the Earth’s sunlight`;
}

/** (D447) The worlds the globe shows: the Earth, the other planets (as the Space maps' pictures show them), or one invented. */
export type GlobeWorld = 'earth' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'invented';
/** (The worlds' names, and whether each has air: for the panels, which do not load the worlds themselves.) */
export const GLOBE_WORLDS: Array<{ id: GlobeWorld; name: string; air: boolean; /** (D1204) Its ground shows, and can be stood on. */ ground?: true }> = [
  { id: 'earth', name: 'Earth', air: true, ground: true }, { id: 'mercury', name: 'Mercury', air: false, ground: true }, { id: 'venus', name: 'Venus', air: true },
  { id: 'mars', name: 'Mars', air: true, ground: true }, { id: 'jupiter', name: 'Jupiter', air: true }, { id: 'saturn', name: 'Saturn', air: true },
  { id: 'uranus', name: 'Uranus', air: true }, { id: 'neptune', name: 'Neptune', air: true },
];

/** The project's map on the globe (D445): none (the photograph), as drawn, or four looks made from it. */
export type MapLook = 'photo' | 'map' | 'atlas' | 'tint' | 'night' | 'glass';
export const MAP_LOOKS: Array<{ id: MapLook; name: string; hint: string }> = [
  { id: 'photo', name: 'Photo', hint: 'The real Earth, as photographed from space, for the date and time' },
  { id: 'map', name: 'Map', hint: 'Your map as you drew it, on the sphere, lit like a globe under a lamp' },
  { id: 'atlas', name: 'Atlas', hint: 'Your map’s countries in their colours, the sea shaded by its true depth, the mountains raised: a globe for a desk' },
  { id: 'tint', name: 'Tint', hint: 'The real Earth, its land washed with your map’s colours' },
  { id: 'night', name: 'Night lines', hint: 'Your map’s borders glowing on the night side among the city lights' },
  { id: 'glass', name: 'Glass', hint: 'A dark glass globe, your map’s borders, the coasts and a grid glowing' },
];
/** What a look draws of the map: the whole map, its territories' colours and borders, or its borders alone. */
export type MapPicture = 'map' | 'fills' | 'lines';
export const mapPictureOf = (look: MapLook): MapPicture | null =>
  look === 'map' ? 'map' : look === 'atlas' || look === 'tint' ? 'fills' : look === 'night' || look === 'glass' ? 'lines' : null;
/** (D1257) What of the map can be left off the globe, and the words over it: the switches of the menu "What is shown" beside the names. */
export const SHOWN_KEYS = ['cities', 'borders', 'countryColours', 'mapThings', 'mapRivers', 'whereabouts'] as const;
/** Looks lit by a lamp near the viewer rather than by the Sun of the date (no night side). */
export const lampLit = (look: MapLook): boolean => look === 'map' || look === 'atlas' || look === 'glass';
/** Looks whose names are drawn pale with a dark edge (on a dark or photographed ground); the others as the map's. */
export const paleNames = (look: MapLook): boolean => look === 'tint' || look === 'night' || look === 'glass';

/** (D447) The colour of the Earth's clear air (its scattering, the bluest 1): any other sky is scattered as its colour says. */
export const EARTH_SKY = '#7facff';
/** (D1022) ...as it was written before the air's numbers were mended: a look kept with it has the Earth's sky, now as then. */
const EARTH_SKY_WAS = '#74abff';
export const DEFAULT_SETTINGS: GlobeSettings = {
  time: 0, speed: 0,
  clouds: true, cloudAmount: 1, cloudShadows: true,
  lights: 1, relief: 1, sunOnSea: true,
  air: true, airThickness: 1, haze: 1, airglow: false,
  stars: 1, moon: true, worlds: true, worldNames: true, orbitLines: true, sizes: 'true',
  exposure: 0, glow: 1, grain: 1,
  quality: 'auto',
  // (D439) The globe is a view of the map open: the map as drawn first (the photograph and the other looks beside it).
  mapLook: 'map', mapStrength: 1, names: true,
  cities: true, borders: true, countryColours: true, mapThings: true, mapRivers: true, whereabouts: true,
  world: 'earth',
  seaColour: '#1f6fa3', seaStrength: 0, landColour: '#a86a43', landStrength: 0, skyColour: EARTH_SKY,
  rings: false, ringInner: 1.4, ringOuter: 2.3, ringOpacity: 0.85, ringColour: '#c9b99b',
  camera: 'eye', trueStops: 0, trueSky: false, glare: 1, starFace: true,
  heatGlow: 1,
};

/**
 * (D1200) What of the settings is the world's own look: its rings, ground, clouds, air and glow. Each world has its own, kept in the
 * project with its map (domain/globe-look.ts); all else is the eye's, one for the whole globe, on this computer.
 */
export const WORLD_LOOK_KEYS = ['rings', 'ringInner', 'ringOuter', 'ringOpacity', 'ringColour', 'relief', 'sunOnSea', 'seaColour', 'seaStrength', 'landColour', 'landStrength', 'lights', 'heatGlow',
  'clouds', 'cloudAmount', 'cloudShadows', 'air', 'airThickness', 'haze', 'skyColour', 'airglow'] as const satisfies ReadonlyArray<keyof GlobeSettings>;
export type WorldLook = Pick<GlobeSettings, (typeof WORLD_LOOK_KEYS)[number]>;
export const worldLookOf = (s: WorldLook): WorldLook => Object.fromEntries(WORLD_LOOK_KEYS.map((k) => [k, s[k]])) as unknown as WorldLook;
/** The look a world has until it is given another. */
export const PLAIN_LOOK: Readonly<WorldLook> = Object.freeze(worldLookOf(DEFAULT_SETTINGS));
/** A look as kept (what differs from the plain one), whole and valid again; and what of a whole one is kept. */
export const cleanWorldLook = (raw: unknown): WorldLook => worldLookOf(cleanSettings(raw, 0));
export const lookKept = (look: WorldLook): Partial<WorldLook> => Object.fromEntries(WORLD_LOOK_KEYS.filter((k) => look[k] !== PLAIN_LOOK[k]).map((k) => [k, look[k]]));

/** (D447) Your planet's look, kept and chosen again by name: these settings and no others. (D1207) One kept since each world has its own look is that alone (WORLD_LOOK_KEYS). */
export const PLANET_LOOK_KEYS = ['seaColour', 'seaStrength', 'landColour', 'landStrength', 'skyColour', 'rings', 'ringInner', 'ringOuter', 'ringOpacity', 'ringColour',
  'air', 'airThickness', 'haze', 'relief', 'sunOnSea', 'stars', 'exposure', 'glow', 'grain',
  'camera', 'trueStops', 'trueSky', 'glare', 'starFace', 'heatGlow', 'clouds', 'cloudAmount', 'cloudShadows'] as const satisfies ReadonlyArray<keyof GlobeSettings>;
export type PlanetLook = Pick<GlobeSettings, (typeof PLANET_LOOK_KEYS)[number]>;
export interface KeptLook { name: string; look: Partial<PlanetLook & WorldLook> }
export const planetLookOf = (s: GlobeSettings): PlanetLook => Object.fromEntries(PLANET_LOOK_KEYS.map((k) => [k, s[k]])) as PlanetLook;
/** Looks as kept (whatever was stored, made valid; at most 24, names unique and short). */
export function cleanLooks(raw: unknown): KeptLook[] {
  const out: KeptLook[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const name = typeof r?.name === 'string' ? r.name.trim().slice(0, 40) : '';
    if (!name || out.some((l) => l.name === name) || out.length >= 24) continue;
    // (D1207) A world's look alone: worn by another planet, it leaves the light, the camera and the stars as they are.
    if (typeof r.look?.exposure !== 'number') { out.push({ name, look: cleanWorldLook(r.look) }); continue; }
    const look = planetLookOf(cleanSettings(r.look, 0));
    // (D1001) A look kept before the cameras shows as it did: everything visible.
    if (!CAMERAS.some((c) => c.id === r.look?.camera)) look.camera = 'visible';
    // (D1008) ...and one kept before hot ground glowed: without it, the ground as its map paints it.
    if (typeof r.look?.heatGlow !== 'number') look.heatGlow = 0;
    // (D1060) ...and one kept before invented planets had clouds: without them, its ground clear as it was.
    if (typeof r.look?.clouds !== 'boolean') look.clouds = false;
    out.push({ name, look });
  }
  return out;
}

/**
 * (D1013) How a map's globe is shown as it opens: as was chosen on that map ("Shown as"); else an own planet that glows or
 * has no air, with nothing drawn on its map yet (`bare`), as photographed; else as was last chosen.
 */
export const openingLook = (o: { chosen?: MapLook; last: MapLook; own: boolean; bare: boolean }): MapLook => o.chosen ?? (o.own && o.bare ? 'photo' : o.last);
/** The looks chosen by map, as kept on this computer: made valid, the newest `KEPT_CHOICES` of them. */
export function cleanChosen(raw: unknown): Record<string, MapLook> {
  const known = (v: unknown): v is MapLook => MAP_LOOKS.some((l) => l.id === v);
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter((e): e is [string, MapLook] => known(e[1])).slice(-KEPT_CHOICES));
}
const KEPT_CHOICES = 300;

/** Settings as kept (whatever was stored, made valid; the time is not kept: each visit starts now). */
export function cleanSettings(raw: unknown, now: number): GlobeSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: GlobeSettings = { ...DEFAULT_SETTINGS, time: now };
  const num = (k: keyof GlobeSettings, lo: number, hi: number) => {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) (out as unknown as Record<string, unknown>)[k] = Math.max(lo, Math.min(hi, v));
  };
  const bool = (k: keyof GlobeSettings) => { if (typeof r[k] === 'boolean') (out as unknown as Record<string, unknown>)[k] = r[k]; };
  for (const k of ['clouds', 'cloudShadows', 'sunOnSea', 'air', 'airglow', 'moon', 'names', 'worlds', 'worldNames', 'orbitLines', ...SHOWN_KEYS] as const) bool(k);
  // (Kept before the cities had a switch of their own: one was for both.)
  if (typeof r.cities !== 'boolean') out.cities = out.names;
  if (r.sizes === 'enlarged') out.sizes = 'enlarged';
  num('cloudAmount', 0, 1.5); num('lights', 0, 3); num('relief', 0, 3); num('airThickness', 0.25, 3); num('haze', 0, 4);
  num('stars', 0, 3); num('exposure', -3, 3); num('glow', 0, 3); num('grain', 0, 3);
  if (r.quality === 'auto' || r.quality === 'quick' || r.quality === 'sharp') out.quality = r.quality;
  num('mapStrength', 0, 2);
  if (MAP_LOOKS.some((l) => l.id === r.mapLook)) out.mapLook = r.mapLook as MapLook;
  if (GLOBE_WORLDS.some((w) => w.id === r.world) || r.world === 'invented') out.world = r.world as GlobeWorld;
  const colour = (k: 'seaColour' | 'landColour' | 'skyColour' | 'ringColour') => { const v = r[k]; if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) out[k] = v.toLowerCase(); };
  for (const k of ['seaColour', 'landColour', 'skyColour', 'ringColour'] as const) colour(k);
  if (out.skyColour === EARTH_SKY_WAS) out.skyColour = EARTH_SKY;
  num('seaStrength', 0, 1); num('landStrength', 0, 1); bool('rings');
  num('ringInner', 1.05, 3.5); num('ringOuter', 1.1, 4); num('ringOpacity', 0, 1);
  if (out.ringOuter < out.ringInner + 0.05) out.ringOuter = Math.min(4, out.ringInner + 0.05);
  if (CAMERAS.some((c) => c.id === r.camera)) out.camera = r.camera as CameraKind;
  num('trueStops', TRUE_STOPS.min, TRUE_STOPS.max); num('glare', 0, 3); bool('trueSky'); bool('starFace');
  num('heatGlow', 0, HEAT_GLOWS[HEAT_GLOWS.length - 1]);
  return out;
}

/** A colour (#rrggbb, sRGB) as linear light. */
export function hexLinear(hex: string): [number, number, number] {
  const c = (i: number) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return [c(1), c(3), c(5)];
}

/** What the frame meter shows. */
export interface Stats {
  /** (D1256) Nothing is selected: the camera is free. */
  free?: boolean;
  /** Frames drawn in the last second while moving, and the longest wait between two (ms). */
  fps: number | null; longest: number | null;
  /** The card's time for a frame (ms) where it keeps a clock. */
  gpuMs: number | null;
  /** The share of the full size the picture is drawn at (P6), and the last frame's kind. */
  scale: number; kind: 'quick' | 'sharp' | 'none';
  /** Where the camera is: km above the ground, and the place under it. */
  altitude: number; lon: number; lat: number;
  /** Where the Sun stands overhead and the Moon's age (days). */
  sunLon: number; sunLat: number; moonDays: number;
  software: boolean; card: string;
  /** Frames drawn so far (for tests: a new one has been drawn when this has grown). */
  drawn: number;
  /** (D1001) The light the world shown gets from its star (the Earth's sunlight 1), and how far the eye has opened in the dark (stops). */
  light: number; eyeStops: number;
  /** (D1252) In a solar system of the user's own: the stars that light the world the camera is at, the strongest first, and over which place each stands (no name: the light lent to a system without a star). */
  over?: Array<{ name: string; lon: number; lat: number }>;
  /** (D1120) The light from each of its suns, the strongest first, where the globe shows it with two or more. */
  suns?: number[];
  /** (D1007) The card is preparing the drawing of a kind of world shown for the first time: nothing of it is drawn yet. */
  preparing?: boolean;
  /** (D1204) The camera stands on the world's ground (stand.ts); whether it could: the world shown has ground, and the camera is at it. */
  stands?: boolean; ground?: boolean;
  /** (D1210) Some world of the system shown wears rings (their picture has a maker to be named). */
  ringed?: boolean;
  /** (D1243) All of the system is in the picture, as where a flight out to it ends: nobody has moved the camera since. */
  whole?: boolean;
}

export interface SpeedRow { view: string; size: string; quickMs: number; sharpMs: number; gpuQuickMs: number | null }

export type Preset = 'photo' | 'station' | 'night' | 'down' | 'moon' | 'sun';
export const PRESETS: Array<{ id: Preset; name: string; hint: string }> = [
  { id: 'photo', name: 'Whole Earth', hint: 'The whole Earth from about 16,000 km, day and night beside each other' },
  { id: 'station', name: 'At the Space Station’s height', hint: 'From the height of the Space Station (420 km): the afternoon below, the Sun over the horizon' },
  { id: 'down', name: 'Looking down', hint: 'From the Space Station’s height, looking straight down on the afternoon side' },
  { id: 'night', name: 'Night side', hint: 'The night side and its city lights, from about 9,000 km' },
  { id: 'moon', name: 'Earth and Moon', hint: 'The Earth and the Moon side by side, lit as they are at this moment' },
  { id: 'sun', name: 'Sunrise', hint: 'A sunrise from the Space Station’s height: the Sun coming up over the Earth’s rim' },
];

/**
 * (D447) The views offered on a world: the Earth's six; elsewhere those with something to see (no Moon, no city lights;
 * no sunrise without air to colour it: the bare Sun over a black rim).
 */
export function presetsFor(world: GlobeWorld, name = GLOBE_WORLDS.find((w) => w.id === world)?.name ?? 'the planet', air = GLOBE_WORLDS.find((w) => w.id === world)?.air ?? true): Array<{ id: Preset; name: string; hint: string }> {
  if (world === 'earth') return PRESETS;
  const out: Array<{ id: Preset; name: string; hint: string }> = [
    { id: 'photo', name: 'Whole planet', hint: `The whole of ${name}, lit as it is at this moment` },
    { id: 'station', name: 'From a low orbit', hint: 'From a low orbit: the afternoon below, the Sun over the horizon' },
    { id: 'down', name: 'Looking down', hint: 'From high above (as the Earth’s 2,500 km), looking straight down on the afternoon side: as close as its pictures stay sharp' },
  ];
  if (air) out.push({ id: 'sun', name: 'Sunrise', hint: `The Sun coming up over ${name}’s rim, through its air` });
  return out;
}

/** The sizes the speed test draws at besides the globe's own: full HD and a large screen. */
export const SPEED_SIZES: Array<[number, number]> = [[1920, 1080], [2560, 1440]];
