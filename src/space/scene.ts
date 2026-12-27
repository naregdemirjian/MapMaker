// What a space map shows at a moment (Stage 11): the nearby stars (D110), or the Sun and the planets
// where they are then (D113), with the rings and orbits that go with them.
import type { Instant } from '../core-time/index.ts';
import type { SpaceSettings } from '../world-model/world-settings.ts';
import { nearbyStarsNow, type StarCatalogue } from './catalogue.ts';
import { solarCatalogue, solarOrbits, scalePoint, SOLAR_RADIUS_AU } from './solar.ts';
import { solarRow, wholeRow, ROW_RADIUS, ROW_STEP } from './solar-row.ts';
import { inventedStarsCached } from './invented.ts';
import { ownCatalogue, ownOrbits, ownRings, ownRadius } from './own-system.ts';
import { galaxyCached, type GalaxyDust, type GalaxySettings } from './galaxy.ts';
import { draws6 } from './galaxy6-view-on.ts';
import { exoplanetsNow, type ExoplanetList } from './exoplanets.ts';

/** The stars that have known planets (kept with the list). */
const hosts = new WeakMap<ExoplanetList, ReadonlySet<number>>();
const hostsOf = (l: ExoplanetList) => { let h = hosts.get(l); if (!h) hosts.set(l, (h = new Set(l.byStar.keys()))); return h; };
import type { Vec3 } from './space-view.ts';

export interface SpaceScene {
  cat: StarCatalogue | null;
  /** How far the map reaches, in its units (light-years, or astronomical units as drawn). */
  radius: number;
  rings?: Array<{ r: number; label: string }>;
  axisLabel?: string | null;
  orbits?: Array<{ color: string; points: Vec3[]; id?: number; small?: boolean }>;
  realmReach?: number;
  /** The unit of distances in panels. */
  unit: 'ly' | 'au';
  /** A galaxy's glow and the names of its arms (D116). */
  dust?: GalaxyDust;
  /** The galaxy drawn (D193: its picture is asked for with galaxyImageNow). */
  galaxy?: GalaxySettings;
  armNames?: Array<{ name: string; at: Vec3; path?: Vec3[] }>;
  /** A galaxy map's atlas (D434): where the Sun (or home) is, for the lines of longitude, and its name; `clear`: the arms' names keep clear of the rings' distances (D3011). */
  atlas?: { home: Vec3; homeName: string; clear?: boolean };
  /** Lines from each star down to the plane (not on a galaxy: it is flat). */
  dropLines?: boolean;
  /** Where the middle of the galaxy is, for the panel (D116). */
  middle?: Vec3;
  /** Stars with known planets (D118). */
  planets?: ReadonlySet<number>;
  /** A solar system of the user's own (D451): only what was added to it (it may hold nothing yet). */
  own?: boolean;
  /** Laid out side by side (D133): seen flat, without a grid; names of holders over the bodies, lanes curving over the row. */
  row?: boolean;
  /** Side by side (D5000): how much of the map the whole row takes, across and down (map units, with its margins). */
  fit?: [number, number];
}

/**
 * How far a scene reaches, for makeSpaceView: its radius; the side-by-side row as much as puts the whole of it in a view
 * `w` by `h` pixels turned `turn` degrees (D5000), so that a camera with no place or zoom of its own shows all of it.
 */
export const spaceReach = (scene: Pick<SpaceScene, 'radius' | 'fit'>, w: number, h: number, turn = 0): number =>
  scene.fit ? (Math.min(w, h) * 0.46) / wholeRow(scene.fit, w, h, turn) : scene.radius;

/** The scene of a space map at instant t (`onLoad`: called once the nearby stars have loaded). */
export function spaceScene(settings: SpaceSettings | null, t: Instant, onLoad?: () => void, ownReach?: number): SpaceScene {
  if (settings?.catalogue === 'solar' && settings.own) {
    // ((space-38, D572) While a body is dragged, the map's reach stays what it was: the view does not shift under the pointer.)
    const scale = settings.scale ?? 'compressed', R = ownReach ?? ownRadius(settings.own);
    return { cat: ownCatalogue(settings.own, t, scale, R), radius: R, rings: ownRings(settings.own, scale, R), axisLabel: null, orbits: ownOrbits(settings.own, t, scale, R), realmReach: (scale === 'true' ? 0.6 : 1.4) * (R / 50), unit: 'au', own: true };
  }
  if (settings?.catalogue === 'solar' && settings.layout === 'side-by-side') {
    const { cat, lines, fit } = solarRow(t, settings.row, settings.look);
    return { cat, radius: ROW_RADIUS, axisLabel: null, orbits: lines, realmReach: ROW_STEP * 0.62, unit: 'au', dropLines: false, row: true, fit };
  }
  if (settings?.catalogue === 'solar') {
    const scale = settings.scale ?? 'compressed';
    const rings = [1, 5, 10, 20, 30, 40, 50].map((au) => ({ r: Math.hypot(...scalePoint([au, 0, 0], scale)), label: `${au} au` }));
    return { cat: solarCatalogue(t, scale), radius: SOLAR_RADIUS_AU, rings, axisLabel: '→ spring equinox', orbits: solarOrbits(t, scale), realmReach: scale === 'true' ? 0.6 : 1.4, unit: 'au' };
  }
  if (settings?.catalogue === 'invented' && settings.invented) {
    // Rings every tenth of the way out (in round numbers of light-years).
    const R = settings.invented.radiusLy, step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((x) => R / x <= 6) ?? 1000;
    const rings = Array.from({ length: Math.floor(R / step + 1e-9) }, (_, i) => ({ r: step * (i + 1), label: `${step * (i + 1)} light-years` }));
    return { cat: inventedStarsCached(settings.invented), radius: R, rings, axisLabel: null, unit: 'ly' };
  }
  if (settings?.catalogue === 'galaxy' && settings.galaxy) {
    const g = galaxyCached(settings.galaxy);
    const R = g.model.radiusLy, step = R > 30000 ? 10000 : R > 12000 ? 5000 : R > 6000 ? 2000 : 1000;
    const rings = Array.from({ length: Math.floor(R / step + 1e-9) }, (_, i) => ({ r: step * (i + 1), label: `${(step * (i + 1)).toLocaleString('en-GB')} light-years` }));
    // (A held system's realm reaches about half way to its neighbours.)
    const systems = Math.max(1, g.cat.stars.filter((s) => s.minor).length);
    return { cat: g.cat, radius: R, rings, axisLabel: null, unit: 'ly', get dust() { return g.dust; }, galaxy: settings.galaxy, armNames: g.arms, dropLines: false, realmReach: Math.max(R / 200, (0.9 * R) / Math.sqrt(systems)), middle: [0, 0, 0], atlas: { home: g.model.home, homeName: g.cat.byId.get(0)?.name ?? 'Sun', ...(draws6(settings.galaxy) ? { clear: true } : {}) } };
  }
  const planets = exoplanetsNow(onLoad);
  return { cat: nearbyStarsNow(onLoad), radius: settings?.radiusLy ?? 50, unit: 'ly', planets: planets ? hostsOf(planets) : undefined };
}
