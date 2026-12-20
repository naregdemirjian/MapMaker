// A flat map as an OpenStreetMap file (D425): .osm XML, for the city importers of 3D tools (Blender's Blosm,
// Houdini's Labs) and for anything else that reads OSM. The plan's metres are laid at latitude 0, longitude 0
// (a degree is 111,319.49 m there both ways), so a city keeps its shape and size. Each thing carries the tag the
// importers know for what its kind counts as (a building, a road, water…), its own numbers (height, floors, width,
// years), and its kind's name of the user's under `mapmaker:kind`. Only what stands in the year asked and is shown.
import type { World } from '../world-model/world.ts';
import { flatOf, eachThingIn, shownThing, standsIn, type Thing } from './flat.ts';
import { useKinds, roadClass, coverOf, buildingClass, heightOf, levelOf, type RoadClass } from './flat-kinds.ts';

const DEG = 111319.49079327357;
/** What a built-in cover counts as on OpenStreetMap; covers of the user's own carry their name alone. */
const COVER_TAGS: Record<string, Array<[string, string]>> = {
  wood: [['natural', 'wood']], pine: [['natural', 'wood'], ['leaf_type', 'needleleaved']], orchard: [['landuse', 'orchard']], scrub: [['natural', 'scrub']],
  field: [['landuse', 'farmland']], meadow: [['landuse', 'meadow']], marsh: [['natural', 'wetland']], park: [['leisure', 'park']], garden: [['leisure', 'garden']],
  sand: [['natural', 'sand']], rock: [['natural', 'bare_rock']], built: [['landuse', 'residential']], yard: [['highway', 'pedestrian'], ['area', 'yes']],
  pitch: [['leisure', 'pitch']], parking: [['amenity', 'parking']], cemetery: [['landuse', 'cemetery']],
};
const ROAD_TAGS: Record<string, Array<[string, string]>> = {
  main: [['highway', 'primary']], road: [['highway', 'secondary']], street: [['highway', 'residential']], lane: [['highway', 'service']], track: [['highway', 'track']], path: [['highway', 'path']],
  rail: [['railway', 'rail']], wall: [['barrier', 'wall']], hedge: [['barrier', 'hedge']], trees: [['natural', 'tree_row']],
};
/** What a line counts as: its built-in kind's tag, else by how its kind is drawn and how wide it is. */
function roadTags(k: RoadClass, width: number): Array<[string, string]> {
  if (ROAD_TAGS[k.id]) return ROAD_TAGS[k.id];
  if (k.style === 'rail') return [['railway', 'rail']];
  if (k.style === 'wall') return [['barrier', 'wall']];
  if (k.style === 'hedge') return [['barrier', 'hedge']];
  if (k.style === 'dash') return [['highway', width >= 3 ? 'track' : 'path']];
  return [['highway', width >= 20 ? 'primary' : width >= 12 ? 'secondary' : width >= 8 ? 'tertiary' : width >= 4.5 ? 'residential' : width >= 2.5 ? 'service' : 'footway']];
}
const esc = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const num = (v: number) => String(Math.round(v * 100) / 100);

export interface FlatOsm { text: string; nodes: number; ways: number; buildings: number; lines: number; areas: number; waters: number; names: number }

/** The most buildings, lines, areas and waters written into one file (some 600 bytes each: a text cannot be longer). */
export const OSM_MOST = 500_000;

/**
 * The flat map as it stands in a year (null: every year's things), as an .osm file's text; with `box` (plan metres)
 * only the things that meet it.
 */
export function flatOsm(world: World, spaceId: string, year: number | null, box: readonly [number, number, number, number] | null = null, toLonLat: ((x: number, y: number) => [number, number]) | null = null): FlatOsm {
  // (D643) Placed on a planet map: at its real place there (toLonLat), not at latitude 0, longitude 0.
  const ll = toLonLat ?? ((x: number, y: number): [number, number] => [x / DEG, y / DEG]);
  useKinds(world);
  const sp = world.get('map_space', spaceId), f = flatOf(sp);
  if (!sp || !f) throw new Error('That is not a flat map.');
  const zOf = new Map(f.levels.map((l) => [l.id, l.z]));
  const out: FlatOsm = { text: '', nodes: 0, ways: 0, buildings: 0, lines: 0, areas: 0, waters: 0, names: 0 };
  const nodes: string[] = [], ways: string[] = [];
  let id = 0;
  const at = (x: number, y: number, tags = '') => { const n = ++id, [lo, la] = ll(x, y); out.nodes++; nodes.push(` <node id="${n}" visible="true" version="1" lat="${la.toFixed(7)}" lon="${lo.toFixed(7)}"${tags ? `>\n${tags} </node>` : '/>'}`); return n; };
  const tagsOf = (list: Array<[string, unknown]>) => list.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `  <tag k="${esc(k)}" v="${esc(v)}"/>\n`).join('');
  const way = (g: number[], closed: boolean, tags: Array<[string, unknown]>) => {
    const refs: number[] = [];
    for (let i = 0; i + 1 < g.length; i += 2) refs.push(at(g[i], g[i + 1]));
    if (closed) { if (g.length >= 4 && g[0] === g[g.length - 2] && g[1] === g[g.length - 1]) { refs.pop(); nodes.pop(); id--; out.nodes--; } refs.push(refs[0]); }
    if (++out.ways > OSM_MOST) throw new Error(`More than ${OSM_MOST.toLocaleString('en')} things: too many for one OpenStreetMap file. Tick “Only the part of the map in view” (zoom in to the part first), or hide layers you do not need, and export again.`);
    ways.push(` <way id="${++id}" visible="true" version="1">\n${refs.map((r) => `  <nd ref="${r}"/>\n`).join('')}${tagsOf(tags)} </way>`);
  };
  const years = (t: Thing): Array<[string, unknown]> => [['start_date', typeof t.props.built === 'number' ? t.props.built : undefined], ['end_date', typeof t.props.gone === 'number' ? t.props.gone : undefined]];
  const levelTags = (z: number): Array<[string, unknown]> => (z > 0 ? [['bridge', 'yes'], ['layer', 1]] : z < 0 ? [['tunnel', 'yes'], ['layer', -1]] : []);
  eachThingIn(world, spaceId, box, (t: Thing) => {
    if (!shownThing(f, t) || !standsIn(t, year)) return;
    const z = zOf.get(levelOf(f, t)) ?? 0, g = t.geom;
    if (t.kind === 'building' && g.length >= 6) {
      const k = buildingClass(t.props.cls), h = heightOf(t), floors = t.props.floors ?? (k as { floors?: number }).floors;
      out.buildings++;
      way(g, true, [['building', 'yes'], ['name', t.name], ['height', h === null ? undefined : num(h + Math.max(0, z))], ['min_height', z > 0 ? num(z) : undefined], ['building:levels', typeof floors === 'number' ? floors : undefined], ['mapmaker:kind', k.name], ...years(t)]);
    } else if (t.kind === 'road' && g.length >= 4) {
      const k = roadClass(t.props.cls), width = Number(t.props.width ?? k.width), h = heightOf(t);
      out.lines++;
      way(g, false, [...roadTags(k, width), ['name', t.name], ['width', num(width)], ['height', h === null ? undefined : num(h)], ...levelTags(z), ['mapmaker:kind', k.name], ...years(t)]);
    } else if (t.kind === 'area' && g.length >= 6) {
      const k = coverOf(t.props.cover);
      out.areas++;
      way(g, true, [...(COVER_TAGS[k.id] ?? [['area', 'yes']]), ['name', t.name], ['mapmaker:kind', k.name], ...years(t)]);
    } else if (t.kind === 'lake' && g.length >= 6) {
      out.waters++;
      way(g, true, [['natural', 'water'], ['name', t.name], ...years(t)]);
    } else if (t.kind === 'river' && g.length >= 4) {
      out.waters++;
      way(g, false, [['waterway', 'river'], ['name', t.name], ['width', typeof t.props.mouth === 'number' ? num(t.props.mouth) : undefined], ...years(t)]);
    } else if (t.kind === 'name' && g.length >= 2 && t.name) {
      out.names++;
      at(g[0], g[1], tagsOf([['place', 'locality'], ['name', t.name]]));
    }
  });
  if (!out.ways && !out.names) throw new Error('Nothing on this map to write: no building, line, area, water or name that is shown.');
  const w = f.width / 2, h = f.height / 2;
  const bx = box ? [Math.max(-w, box[0]), Math.max(-h, box[1]), Math.min(w, box[2]), Math.min(h, box[3])] : [-w, -h, w, h];
  const corners = [ll(bx[0], bx[1]), ll(bx[2], bx[1]), ll(bx[2], bx[3]), ll(bx[0], bx[3])];
  const b = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))].map((v) => v.toFixed(7));
  out.text = `<?xml version="1.0" encoding="UTF-8"?>\n<osm version="0.6" generator="Map Maker">\n <bounds minlat="${b[1]}" minlon="${b[0]}" maxlat="${b[3]}" maxlon="${b[2]}"/>\n${nodes.join('\n')}\n${ways.join('\n')}\n</osm>\n`;
  return out;
}
