// The stars of a star map as the rest of the program sees them: decoded from the project's star rows,
// with their groups, and cached until the project next changes. Also the bundled catalogue of real
// stars (HYG, converted by scripts/fetch-hyg.mjs), which is only ever a starting point: its stars are
// copied into a project when a map is started from them.
import type { StarRow, StarGroupRow } from './schema.ts';
import type { World } from './world.ts';
import { planeToLonLat } from './star-map.ts';
import { DEFAULT_FRAME, frameGalacticToMap, type StarMapFrame } from './star-frame.ts';

export type StarClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M' | 'L' | 'T' | 'W' | '?';
export const STAR_CLASSES: StarClass[] = ['O', 'B', 'A', 'F', 'G', 'K', 'M', 'L', 'T', 'W', '?'];

export const STAR_CLASS_NAMES: Record<StarClass, string> = {
  O: 'blue giant (class O)', B: 'blue-white star (class B)', A: 'white star (class A)', F: 'yellow-white star (class F)',
  G: 'yellow star like the Sun (class G)', K: 'orange star (class K)', M: 'red dwarf (class M)', L: 'brown dwarf (class L)',
  T: 'brown dwarf (class T)', W: 'white dwarf', '?': 'type not known',
};

/** Short names for lists and filters. */
export const STAR_CLASS_SHORT: Record<StarClass, string> = {
  O: 'Blue giant', B: 'Blue-white', A: 'White', F: 'Yellow-white', G: 'Yellow', K: 'Orange', M: 'Red dwarf', L: 'Brown dwarf (L)', T: 'Brown dwarf (T)', W: 'White dwarf', '?': 'Unknown',
};

export const STAR_RANKS = ['Ordinary', 'Major', 'Capital'] as const;
export const STAR_VISIBILITY = ['Shown', 'Dimmed', 'Hidden'] as const;

export interface Star {
  id: string; name: string;
  /** The name the star came with ('' for a star made by hand) and its catalogue designation ('' if none). */
  original: string; designation: string;
  /** The name is only a catalogue number: written small, and only when the map is zoomed in. */
  numbered: boolean;
  /** Position on the map in light-years (x right, y up). */
  x: number; y: number;
  /** Height above (+) or below (−) the map's plane, in light-years. */
  height: number;
  /** Distance from the centre of the map in light-years (in space, not on the map). */
  distance: number;
  /** The same position as the kernel's longitude and latitude (degrees). */
  lon: number; lat: number;
  cls: StarClass; spectrum: string; absMag: number;
  /** Ties the stars of one system together ('' for a single star). */
  system: string;
  source: string;
  /** 0 ordinary, 1 major, 2 capital. */
  rank: number;
  /** 0 shown, 1 dimmed, 2 hidden. */
  visibility: number;
  locked: boolean;
  notes: string;
}

/**
 * How a group marks its stars on the map. A group that is a `sector` also divides territory: inside
 * one power's borders, thin lines part its stars from that power's other stars.
 */
export interface StarGroupStyle { ring: boolean; named: boolean; sector: boolean }
export interface StarGroup { id: string; name: string; color: string; visible: boolean; style: StarGroupStyle; members: Set<string>; order: number }

/** Everything a star map knows about its stars at one moment. */
export interface StarScene {
  stars: Star[];
  byId: Map<string, Star>;
  groups: StarGroup[];
  groupById: Map<string, StarGroup>;
  /** The groups each star belongs to (only stars that belong to any). */
  groupsOf: Map<string, StarGroup[]>;
  /** The star sitting exactly at the centre of the map, if there is one (distances are "from" it). */
  centre: Star | null;
  /** Some of the stars came from the catalogue of real stars (the map then has a real orientation, and exports credit the catalogue). */
  hasReal: boolean;
}

export const EMPTY_SCENE: StarScene = { stars: [], byId: new Map(), groups: [], groupById: new Map(), groupsOf: new Map(), centre: null, hasReal: false };

export function isStarClass(c: string): c is StarClass {
  return (STAR_CLASSES as string[]).includes(c);
}

export function decodeStar(r: StarRow): Star {
  const [lon, lat] = planeToLonLat(r.x, r.y);
  return {
    id: r.id, name: r.name, original: r.original_name, designation: r.designation, numbered: r.numbered === 1,
    x: r.x, y: r.y, height: r.z, distance: Math.hypot(r.x, r.y, r.z), lon, lat,
    cls: isStarClass(r.cls) ? r.cls : '?', spectrum: r.spectrum, absMag: r.abs_mag, system: r.system, source: r.source,
    rank: r.rank, visibility: r.visibility, locked: r.locked === 1, notes: r.notes,
  };
}

export function starGroupStyle(g: Pick<StarGroupRow, 'style'>): StarGroupStyle {
  let s: Partial<StarGroupStyle> = {};
  try { s = (JSON.parse(g.style) as Partial<StarGroupStyle> | null) ?? {}; } catch { /* damaged: defaults */ }
  return { ring: s.ring !== false, named: s.named === true, sector: s.sector === true };
}

const cache = new WeakMap<World, { revision: number; scenes: Map<string, StarScene> }>();

/** (D672) A world that is a look at another (World.withRows), its stars the same: they are not read again. */
export function sameStars(of: World, look: World): void {
  const c = cache.get(of);
  if (c?.revision === of.revision) cache.set(look, { revision: look.revision, scenes: c.scenes });
}

/** The stars and groups of one star map. Built once per change to the project. */
export function starScene(world: World, spaceId: string): StarScene {
  let c = cache.get(world);
  if (!c || c.revision !== world.revision) cache.set(world, (c = { revision: world.revision, scenes: new Map() }));
  let scene = c.scenes.get(spaceId);
  if (scene) return scene;
  const stars = world.all('star').filter((r) => r.space_id === spaceId).map(decodeStar)
    .sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const byId = new Map(stars.map((s) => [s.id, s]));
  const groups: StarGroup[] = world.all('star_group').filter((g) => g.space_id === spaceId)
    .sort((a, b) => a.sort_order - b.sort_order || a.created_seq - b.created_seq)
    .map((g, order) => ({ id: g.id, name: g.name, color: g.color, visible: g.visible === 1, style: starGroupStyle(g), members: new Set<string>(), order }));
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const groupsOf = new Map<string, StarGroup[]>();
  for (const m of world.all('star_group_member')) {
    const g = groupById.get(m.group_id);
    if (!g || !byId.has(m.star_id)) continue;
    g.members.add(m.star_id);
    const l = groupsOf.get(m.star_id);
    if (l) l.push(g); else groupsOf.set(m.star_id, [g]);
  }
  for (const l of groupsOf.values()) l.sort((a, b) => a.order - b.order);
  const centre = stars.find((s) => s.distance < 1e-6) ?? null;
  scene = { stars, byId, groups, groupById, groupsOf, centre, hasReal: stars.some((s) => s.source.startsWith('hyg:')) };
  c.scenes.set(spaceId, scene);
  return scene;
}

/** The real distance between two stars in light-years (in space, not on the map). */
export function starDistance(a: Pick<Star, 'x' | 'y' | 'height'>, b: Pick<Star, 'x' | 'y' | 'height'>): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.height - b.height);
}

/** The stars really within `range` light-years of a star (nearest first), with their real and on-the-map distances. */
export function neighboursOf(stars: Star[], of: Star, range: number): Array<{ star: Star; distance: number; onMap: number }> {
  const out: Array<{ star: Star; distance: number; onMap: number }> = [];
  for (const s of stars) {
    if (s.id === of.id) continue;
    const distance = starDistance(of, s);
    if (distance <= range) out.push({ star: s, distance, onMap: Math.hypot(of.x - s.x, of.y - s.y) });
  }
  return out.sort((p, q) => p.distance - q.distance || (p.star.id < q.star.id ? -1 : 1));
}

/** The star nearest to a map position among those given, within `maxLy` light-years on the map (null if none). */
export function nearestStar(stars: Star[], x: number, y: number, maxLy: number): Star | null {
  let best: Star | null = null, bd = maxLy;
  for (const s of stars) {
    const d = Math.hypot(s.x - x, s.y - y);
    // Of stars at the same spot (a close pair), the brighter one answers.
    if (d < bd - 1e-9 || (best && Math.abs(d - bd) <= 1e-9 && s.absMag < best.absMag)) { best = s; bd = d; }
  }
  return best;
}

/** What distances on a map are measured from, in words: its centre star, or the centre itself when no star sits there. */
export function centreName(scene: Pick<StarScene, 'centre'>): string {
  return scene.centre ? (scene.centre.name === 'Sun' ? 'the Sun' : scene.centre.name) : 'the centre of the map';
}

/** "4.2 ly from the Sun", or from the centre of the map when no star sits there. */
export function distanceFromCentreText(scene: Pick<StarScene, 'centre'>, s: Star): string {
  if (scene.centre && scene.centre.id === s.id) return 'at the centre of the map';
  // (D507, starmap-12) In space: the map is flat, and a distance on it is said to be on the map.
  return `${s.distance.toFixed(1)} ly from ${centreName(scene)} in space`;
}

// ---------------------------------------------------------------- new stars

/** What is needed to add a star to a map; everything but its position has a default. */
export interface StarSeed {
  x: number; y: number; z?: number; name?: string; original_name?: string; designation?: string; numbered?: boolean;
  cls?: string; spectrum?: string; abs_mag?: number; system?: string; source?: string;
  rank?: number; visibility?: number; locked?: boolean; notes?: string;
  /** A row id to use instead of a new random one (the file upgrade uses fixed ids so it can be repeated). */
  id?: string;
}

/** A typical brightness (absolute magnitude) for a star of each class, for stars given a class and nothing more. */
export const TYPICAL_MAGNITUDE: Record<StarClass, number> = { O: -5, B: -1.5, A: 1.5, F: 3.2, G: 4.8, K: 6.5, M: 11, L: 17, T: 19, W: 12.5, '?': 9 };

export function seedToRow(seed: StarSeed, id: string, spaceId: string): StarRow {
  const cls = seed.cls && isStarClass(seed.cls) ? seed.cls : '?';
  const num = (v: number | undefined, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const name = (seed.name ?? '').trim();
  return {
    id, space_id: spaceId, name, original_name: seed.original_name ?? (seed.source === 'gen' ? name : ''), designation: seed.designation ?? '', numbered: seed.numbered ? 1 : 0,
    x: num(seed.x, 0), y: num(seed.y, 0), z: num(seed.z, 0), cls, spectrum: seed.spectrum ?? '', abs_mag: num(seed.abs_mag, TYPICAL_MAGNITUDE[cls]),
    system: seed.system ?? '', source: seed.source ?? 'own', rank: Math.max(0, Math.min(2, Math.round(num(seed.rank, 0)))),
    visibility: Math.max(0, Math.min(2, Math.round(num(seed.visibility, 0)))), locked: seed.locked ? 1 : 0, notes: seed.notes ?? '', style: '{}',
  };
}

// ---------------------------------------------------------------- the bundled catalogue of real stars

export interface StarFile {
  format: string; dataset: string; version: string; radiusLy: number; frame: string;
  /** [id, name, x, y, z, class, spectrum, absoluteMagnitude, systemId, designation] */
  stars: Array<[number, string, number, number, number, string, string, number, number, string]>;
}

export function checkStarFile(file: StarFile): void {
  if (!file || file.format !== 'mapmaker-stars-1' || file.frame !== 'galactic' || !Array.isArray(file.stars)) throw new Error('The star catalogue file is not in a format this version understands.');
}

/** Which of the catalogue's stars a map takes, and where they go on it. */
export interface CatalogueCut {
  /** Where the map sits (default: the Sun at the centre, seen from above the galactic plane with the galactic centre at the top). */
  frame?: StarMapFrame;
  /** Only stars within this many light-years of the map's centre, in space (default: all of them). */
  radiusLy?: number;
  /** Stars a map already has, by their `source` ('hyg:<n>'): left out. */
  skip?: ReadonlySet<string>;
}

const round4 = (v: number): number => Math.round(v * 1e4) / 1e4 || 0;

/**
 * The real stars as seeds for a map, exactly as catalogued: positions in light-years where the map's
 * frame puts them (by default seen from above the galactic plane with the galactic centre at the top,
 * with the Sun at the centre). Their positions start locked, so an accurate map stays accurate unless
 * the user decides otherwise. Positions are kept to the catalogue file's own 0.0001 light-years.
 */
export function seedsFromCatalogue(file: StarFile, cut: CatalogueCut = {}): StarSeed[] {
  checkStarFile(file);
  const frame = cut.frame ?? DEFAULT_FRAME;
  const out: StarSeed[] = [];
  for (const [id, name, gx, gy, gz, cls, spectrum, absMag, system, designation] of file.stars) {
    const source = `${file.dataset}:${id}`;
    if (cut.skip?.has(source)) continue;
    const [x, y, z] = frameGalacticToMap(frame, [gx, gy, gz]).map(round4);
    if (cut.radiusLy !== undefined && Math.hypot(x, y, z) > cut.radiusLy + 1e-9) continue;
    out.push({
      x, y, z, name, original_name: name, designation, numbered: id !== 0 && designation === '', cls, spectrum, abs_mag: absMag,
      system: `${file.dataset}:${system}`, source, rank: id === 0 || Math.hypot(x, y, z) < 1e-9 ? 1 : 0, locked: true,
    });
  }
  return out;
}

/** A catalogue star by its name or designation (any letter case; "Sol" is the Sun), or null. */
export function findCatalogueStar(file: StarFile, text: string): StarFile['stars'][number] | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!t) return null;
  if (t === 'sol' || t === 'the sun') return file.stars.find((x) => x[0] === 0) ?? null;
  return file.stars.find((x) => x[1].toLowerCase() === t) ?? file.stars.find((x) => x[9].toLowerCase() === t) ?? null;
}

/** The distance of a catalogue star from the Sun in light-years. */
export function catalogueDistance(star: StarFile['stars'][number]): number {
  return Math.hypot(star[2], star[3], star[4]);
}

/** How far the bundled catalogue reaches from the Sun, in light-years. */
export const CATALOGUE_REACH_LY = 100;
/** The catalogue as star maps of before file format 4 showed it (their upgrade copies exactly these stars in). */
export const OLD_CATALOGUE_FILE = 'hyg-50ly.json';
export const CATALOGUE_FILE = 'hyg-100ly.json';

let loading: Promise<StarFile> | null = null;

/** Load the bundled catalogue of real stars once from the interface's data folder. */
export function loadStarFile(url = `data/stars/${CATALOGUE_FILE}`): Promise<StarFile> {
  if (!loading) {
    loading = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error('The star catalogue could not be loaded.');
      const file = await res.json() as StarFile;
      checkStarFile(file);
      return file;
    });
    loading.catch(() => { loading = null; });
  }
  return loading;
}
