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
}

export const DEFAULT_SETTINGS: GlobeSettings = {
  time: 0, speed: 0,
  clouds: true, cloudAmount: 1, cloudShadows: true,
  lights: 1, relief: 1, sunOnSea: true,
  air: true, airThickness: 1, haze: 1, airglow: false,
  stars: 1, moon: true,
  exposure: 0, glow: 1, grain: 1,
  quality: 'auto',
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
  for (const k of ['clouds', 'cloudShadows', 'sunOnSea', 'air', 'airglow', 'moon'] as const) bool(k);
  num('cloudAmount', 0, 1.5); num('lights', 0, 3); num('relief', 0, 3); num('airThickness', 0.25, 3); num('haze', 0, 4);
  num('stars', 0, 3); num('exposure', -3, 3); num('glow', 0, 3); num('grain', 0, 3);
  if (r.quality === 'auto' || r.quality === 'quick' || r.quality === 'sharp') out.quality = r.quality;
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

export type Preset = 'photo' | 'station' | 'night' | 'down';
export const PRESETS: Array<{ id: Preset; name: string; hint: string }> = [
  { id: 'photo', name: 'Whole Earth', hint: 'The whole Earth from about 16,000 km, day and night beside each other' },
  { id: 'station', name: 'Station', hint: 'From the height of the Space Station (420 km): the afternoon below, the Sun over the horizon' },
  { id: 'down', name: 'Looking down', hint: 'From the Space Station’s height, looking straight down on the afternoon side' },
  { id: 'night', name: 'Night side', hint: 'The night side and its city lights, from about 9,000 km' },
];

/** The sizes the speed test draws at besides the globe's own: full HD and a large screen. */
export const SPEED_SIZES: Array<[number, number]> = [[1920, 1080], [2560, 1440]];
