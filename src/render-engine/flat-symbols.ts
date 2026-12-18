// The flat maps' symbols (D381): about 220 free ones (Maki, Temaki: CC0), by meaning ("a church"); a look draws
// them, and the user can give their own picture for any of them.
import { SYMBOL_DATA, type SymbolDef } from './flat-symbols-data.ts';

export const SYMBOLS: readonly SymbolDef[] = SYMBOL_DATA;
const byId = new Map(SYMBOL_DATA.map((s) => [s.id, s]));
const pathCache = new Map<string, string[]>();
/** The SVG path data of a symbol (15 × 15), or a plain marker for one not known. */
export function symbolPaths(id: string): string[] {
  let p = pathCache.get(id);
  if (p) return p;
  const s = byId.get(id) ?? byId.get('marker') ?? SYMBOL_DATA[0];
  p = [...s.svg.matchAll(/\sd="([^"]*)"/g)].map((m) => m[1]);
  pathCache.set(id, p);
  return p;
}
/** (flatcity-65) Plain names where the icon set's file names read oddly ("Religious christian" is a church). */
const PLAIN: Record<string, string> = {
  'religious-christian': 'Church', 'religious-jewish': 'Synagogue', 'religious-muslim': 'Mosque', 'religious-buddhist': 'Buddhist temple', 'religious-shinto': 'Shinto shrine',
  harbor: 'Harbour', 'rail-light': 'Tram', 'rail-metro': 'Metro', 'tree-broadleaved': 'Broadleaf tree', 'tree-needleleaved': 'Conifer', 'tree-palm': 'Palm tree', 'tree-leafless': 'Bare tree',
  'anchor-medal': 'Anchor', 'pier-fixed': 'Pier', 'mineshaft-profile': 'Mine shaft', 'well-pump-manual': 'Well', 'racetrack-boat': 'Rowing', 'racetrack-cycling': 'Cycle track', 'racetrack-horse': 'Horse racing',
  bbq: 'Barbecue', 'restaurant-bbq': 'Barbecue restaurant', 'parking-paid': 'Paid parking', 'cliff-falling-rocks': 'Falling rocks', 'island-trees-building': 'Island with a house', 'islet-tree': 'Islet', landuse: 'Land use', marker: 'Pin',
};
export const symbolName = (id: string) => PLAIN[id] ?? byId.get(id)?.name ?? id;
export const symbolSvg = (id: string, colour = '#222') => { const s = byId.get(id) ?? byId.get('marker')!; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.vb}" width="15" height="15" fill="${colour}">${s.svg}</svg>`; };

/** The symbols in groups, for the Library panel. */
export const SYMBOL_GROUPS: Array<{ name: string; ids: string[] }> = [
  { name: 'Landmarks', ids: ['castle', 'ruins', 'monument', 'obelisk', 'statue', 'landmark', 'historic', 'town-hall', 'tower', 'domed-tower', 'lighthouse', 'windmill', 'watermill', 'windmill-2', 'water-tower', 'observation-tower', 'museum', 'gate', 'wall', 'fountain'] },
  { name: 'Worship', ids: ['place-of-worship', 'religious-christian', 'religious-jewish', 'religious-muslim', 'religious-buddhist', 'religious-shinto', 'cemetery', 'cross'] },
  { name: 'Nature', ids: ['mountain', 'volcano', 'viewpoint', 'waterfall', 'wetland', 'natural', 'park', 'park-alt1', 'garden', 'tree-broadleaved', 'tree-needleleaved', 'tree-palm', 'tree-leafless', 'tree-row', 'tree-stump', 'beach', 'hot-spring', 'cliff-falling-rocks', 'islet-tree', 'island-trees-building', 'spring', 'water', 'logging'] },
  { name: 'War and history', ids: ['army-tent', 'tents', 'bunker', 'archery', 'campfire', 'danger', 'caution', 'barrier', 'roadblock', 'prison', 'star', 'flag'] },
  { name: 'Water and harbours', ids: ['harbor', 'ferry', 'boat', 'sailboat', 'anchor-medal', 'buoy', 'pier-fixed', 'slipway', 'dam', 'lock', 'crane', 'bridge', 'racetrack-boat'] },
  { name: 'Town', ids: ['town', 'village', 'city', 'home', 'building', 'building-alt1', 'residential-community', 'shop', 'marketplace', 'bakery', 'restaurant', 'cafe', 'bar', 'beer', 'lodging', 'hospital', 'doctor', 'pharmacy', 'school', 'college', 'library', 'theatre', 'cinema', 'post', 'police', 'fire-station', 'bank', 'embassy', 'information', 'toilet', 'stadium', 'playground', 'zoo', 'aquarium'] },
  { name: 'Country', ids: ['farm', 'barn', 'silo', 'hut', 'cabin', 'shelter', 'campsite', 'picnic-site', 'horse-riding', 'well-pump-manual', 'mineshaft-profile', 'industry', 'warehouse', 'slaughterhouse', 'landuse', 'garden-centre'] },
  { name: 'Travel', ids: ['rail', 'rail-metro', 'rail-light', 'bus', 'car', 'airport', 'airfield', 'heliport', 'fuel', 'parking', 'aerialway', 'tunnel', 'entrance', 'toll', 'bicycle', 'highway-rest-area'] },
];
/** Every symbol not in a group above, under "More". */
export function symbolGroups(): Array<{ name: string; ids: string[] }> {
  const known = new Set(SYMBOL_DATA.map((s) => s.id));
  const groups = SYMBOL_GROUPS.map((g) => ({ name: g.name, ids: g.ids.filter((id) => known.has(id)) }));
  const used = new Set(groups.flatMap((g) => g.ids));
  groups.push({ name: 'More', ids: SYMBOL_DATA.map((s) => s.id).filter((id) => !used.has(id)) });
  return groups;
}
