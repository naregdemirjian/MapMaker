// What the Globe studio sets and shows (D401), apart from the drawing itself: the app's own bundle reads this small
// file, while the renderer is loaded only when the studio first opens (P11). No drawing, no data.

/** What the Globe studio sets: the time, how the Earth looks, how it is drawn. */
export interface GlobeSettings {
  /** The moment shown (ms since 1970, UTC) and how fast it runs (0: still; 60: a minute a second). */
  time: number; speed: number;
  clouds: boolean; cloudAmount: number; cloudShadows: boolean;
  lights: number; relief: number; sunOnSea: boolean;
  air: boolean; airThickness: number; haze: number; airglow: boolean;
  stars: number; moon: boolean;
  /** Exposure in stops from the photo's (0: as the concept's pictures). */
  exposure: number; glow: number; grain: number;
  quality: 'auto' | 'quick' | 'sharp';
  /** How the project's map is laid on the globe (D402), how strongly, and whether its names are drawn over it. */
  mapLook: MapLook; mapStrength: number; names: boolean;
}

/** The project's map on the globe (D402): none (the photograph), as drawn, or four looks made from it. */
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
/** Looks lit by a lamp near the viewer rather than by the Sun of the date (no night side). */
export const lampLit = (look: MapLook): boolean => look === 'map' || look === 'atlas' || look === 'glass';
/** Looks whose names are drawn pale with a dark edge (on a dark or photographed ground); the others as the map's. */
export const paleNames = (look: MapLook): boolean => look === 'tint' || look === 'night' || look === 'glass';

export const DEFAULT_SETTINGS: GlobeSettings = {
  time: 0, speed: 0,
  clouds: true, cloudAmount: 1, cloudShadows: true,
  lights: 1, relief: 1, sunOnSea: true,
  air: true, airThickness: 1, haze: 1, airglow: false,
  stars: 1, moon: true,
  exposure: 0, glow: 1, grain: 1,
  quality: 'auto',
  mapLook: 'photo', mapStrength: 1, names: true,
};

/** Settings as kept (whatever was stored, made valid; the time is not kept: each visit starts now). */
export function cleanSettings(raw: unknown, now: number): GlobeSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: GlobeSettings = { ...DEFAULT_SETTINGS, time: now };
  const num = (k: keyof GlobeSettings, lo: number, hi: number) => {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) (out as unknown as Record<string, unknown>)[k] = Math.max(lo, Math.min(hi, v));
  };
  const bool = (k: keyof GlobeSettings) => { if (typeof r[k] === 'boolean') (out as unknown as Record<string, unknown>)[k] = r[k]; };
  for (const k of ['clouds', 'cloudShadows', 'sunOnSea', 'air', 'airglow', 'moon', 'names'] as const) bool(k);
  num('cloudAmount', 0, 1.5); num('lights', 0, 3); num('relief', 0, 3); num('airThickness', 0.25, 3); num('haze', 0, 4);
  num('stars', 0, 3); num('exposure', -3, 3); num('glow', 0, 3); num('grain', 0, 3);
  if (r.quality === 'auto' || r.quality === 'quick' || r.quality === 'sharp') out.quality = r.quality;
  num('mapStrength', 0, 2);
  if (MAP_LOOKS.some((l) => l.id === r.mapLook)) out.mapLook = r.mapLook as MapLook;
  return out;
}

/** What the frame meter shows. */
export interface Stats {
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
}

export interface SpeedRow { view: string; size: string; quickMs: number; sharpMs: number; gpuQuickMs: number | null }

export type Preset = 'photo' | 'station' | 'night' | 'down' | 'moon' | 'sun';
export const PRESETS: Array<{ id: Preset; name: string; hint: string }> = [
  { id: 'photo', name: 'Whole Earth', hint: 'The whole Earth from about 16,000 km, day and night beside each other' },
  { id: 'station', name: 'Station', hint: 'From the height of the Space Station (420 km): the afternoon below, the Sun over the horizon' },
  { id: 'down', name: 'Looking down', hint: 'From the Space Station’s height, looking straight down on the afternoon side' },
  { id: 'night', name: 'Night side', hint: 'The night side and its city lights, from about 9,000 km' },
  { id: 'moon', name: 'Earth and Moon', hint: 'The Earth and the Moon side by side, lit as they are at this moment' },
  { id: 'sun', name: 'Sunrise', hint: 'A sunrise from the Space Station’s height: the Sun coming up over the Earth’s rim' },
];

/** The sizes the speed test draws at besides the globe's own: full HD and a large screen. */
export const SPEED_SIZES: Array<[number, number]> = [[1920, 1080], [2560, 1440]];
