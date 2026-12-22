// The Looks page, one part at a time (D7001): the parts of each kind of thing, and which one opens. Pure: the panel
// (panels/LookPanel.tsx) draws them, the map (look-press.ts) opens them.
import type { World } from '../world-model/world.ts';

/** What is designed, by kind. */
export type LookKind =
  | 'country' | 'several' | 'mixed' | 'group'
  | 'layer' | 'layer-field' | 'layer-area' | 'layer-line' | 'layer-point'
  | 'city' | 'character' | 'thing'
  | 'area' | 'line' | 'point' | 'event'
  | 'map' | 'cities' | 'people' | 'changes' | 'strike-symbol' | 'strike-realistic' | 'strike-rings' | 'space' | 'solar' | 'galaxy' | 'flat' | 'river' | 'body';

/** A part: its name on the strip, its sign (LookSign), and the name tests find its button by. */
export interface PartTab { id: string; name: string; testId: string }
const tab = (id: string, name: string, testId = `part-${id}`): PartTab => ({ id, name, testId });

const FILL = tab('fill', 'Fill'), BORDER = tab('border', 'Border'), EFFECTS = tab('effects', 'Effects'), NAME = tab('name', 'Name', 'part-label'), DRAWINGS = tab('drawings', 'Drawings');
const TABS: Record<LookKind, PartTab[]> = {
  country: [FILL, BORDER, EFFECTS, NAME, DRAWINGS],
  several: [FILL, BORDER, EFFECTS, NAME],
  mixed: [tab('colour', 'Colour'), EFFECTS],
  group: [FILL, BORDER, EFFECTS, NAME],
  layer: [FILL, tab('border', 'Borders', 'part-borders'), tab('coast', 'Coasts'), EFFECTS, DRAWINGS],
  'layer-field': [tab('strength', 'Strength')],
  'layer-area': [tab('line', 'Line'), FILL, EFFECTS, NAME, DRAWINGS],
  'layer-line': [tab('line', 'Line'), EFFECTS, NAME, DRAWINGS],
  'layer-point': [FILL, EFFECTS, NAME, DRAWINGS],
  city: [tab('dot', 'Dot'), EFFECTS, NAME, tab('symbol', 'Symbol')],
  character: [tab('marker', 'Marker'), EFFECTS, NAME, tab('route', 'Route')],
  thing: [FILL],
  area: [tab('line', 'Line'), FILL, EFFECTS, NAME],
  line: [tab('line', 'Line'), tab('ends', 'Ends and marks'), EFFECTS, NAME],
  point: [tab('symbol', 'Symbol'), EFFECTS, NAME],
  event: [tab('move', 'Movement'), tab('front', 'Front line'), tab('edge', 'Edge'), tab('behind', 'Land behind')],
  changes: [tab('move', 'Movement'), tab('front', 'Front line'), tab('edge', 'Edge'), tab('behind', 'Land behind')],
  // (D7007) A nuclear strike, by its look.
  'strike-symbol': [tab('sign', 'Sign'), tab('come', 'Coming'), tab('waves', 'Waves'), tab('stays', 'What stays')],
  'strike-realistic': [tab('play', 'Play'), tab('ball', 'Fireball'), tab('shock', 'Shock wave'), tab('cloud', 'Cloud'), tab('ground', 'Ground'), tab('stays', 'What stays')],
  'strike-rings': [tab('rings', 'Rings'), tab('line', 'Line'), tab('come', 'Coming'), tab('stays', 'What stays')],
  map: [tab('name', 'Names', 'part-label'), tab('cities', 'Cities'), tab('people', 'People'), tab('border', 'Borders', 'part-borders'), tab('changes', 'Border changes'), tab('strikes', 'Nuclear strikes'), tab('shown', 'Shown'), tab('terrain', 'Terrain')],
  // (D7008) All cities, all people: things of their own.
  cities: [tab('dot', 'Dot'), EFFECTS, NAME],
  people: [tab('marker', 'Marker'), NAME],
  space: [tab('ready', 'Ready-made'), tab('seen', 'Seen as'), tab('stars', 'Stars'), tab('sky', 'Sky'), tab('lines', 'Lines'), tab('realms', 'Realms')],
  solar: [tab('ready', 'Ready-made'), tab('planets', 'Planets'), tab('seen', 'Seen as'), tab('stars', 'Stars'), tab('sky', 'Sky'), tab('lines', 'Lines'), tab('realms', 'Realms')],
  galaxy: [tab('look', 'Look')],
  flat: [tab('kind', 'Its kind'), tab('own', 'This one')],
  river: [tab('look', 'Look')],
  body: [tab('look', 'Look')],
};
export const partTabs = (kind: LookKind): PartTab[] => TABS[kind];
/** (D7005) The parts that things of different kinds chosen together all have. */
export function sharedTabs(kinds: Iterable<string>): PartTab[] {
  const k = new Set(kinds), only = (...of: string[]) => [...k].every((x) => of.includes(x)), [colour] = TABS.mixed;
  if (only('area', 'line')) return [tab('line', 'Line'), EFFECTS, NAME];
  if (only('area', 'line', 'point')) return [colour, EFFECTS, NAME];
  if (k.has('thing')) return [colour];
  return only('city', 'person') ? [colour, EFFECTS, NAME, tab('symbol', 'Symbol')] : [colour, EFFECTS, NAME];
}

/** Parts that do the same work under another name: a border kept open goes on to a layer's borders, a dot to a marker. */
const ALIKE: string[][] = [['border', 'coast', 'line'], ['dot', 'marker', 'symbol', 'fill', 'colour']];

/** The part that opens: the one wanted where the thing has it, else the one alike, else its first. */
export function partOpen(kind: LookKind, want: string, tabs: PartTab[] = TABS[kind]): string {
  if (tabs.some((t) => t.id === want)) return want;
  for (const set of ALIKE) if (set.includes(want)) { const t = tabs.find((x) => set.includes(x.id)); if (t) return t.id; }
  return tabs[0].id;
}

type Sel = { kind: string; id?: unknown } | null;
/** The kind of what is chosen, for its parts (null: nothing with looks). `several`: how many countries are chosen together. */
export function lookKindOf(w: World, sel: Sel, several = 0): LookKind | null {
  if (!sel) return null;
  const id = typeof sel.id === 'string' ? sel.id : '';
  switch (sel.kind) {
    case 'entity': {
      const t = w.get('entity', id)?.type_id;
      if (!t) return null;
      if (t === 'polity' || t === 'faction') return several > 1 ? 'several' : 'country';
      return t === 'settlement' ? 'city' : t === 'character' ? 'character' : 'thing';
    }
    case 'group': return w.get('entity_group', id) ? 'group' : null;
    case 'layer': {
      const k = w.get('layer', id)?.kind;
      return !k ? null : k === 'field' ? 'layer-field' : k === 'area' ? 'layer-area' : k === 'line' ? 'layer-line' : k === 'point' ? 'layer-point' : 'layer';
    }
    case 'feature': {
      const f = w.get('feature', id), k = f ? w.get('layer', f.layer_id)?.kind : undefined;
      return k === 'area' || k === 'line' || k === 'point' ? k : null;
    }
    case 'event': return w.get('event', id) ? 'event' : null;
    case 'flat': return 'flat';
    case 'river': return 'river';
    default: return null;
  }
}

/** Which border a country's Border part sets: with one neighbour, all its own, its coasts, or all on the layer. */
export type WhichBorder = 'all' | 'coast' | 'layer' | `pair:${string}`;
/** The border kept from one country to the next: a pair only where the two can be one (not a country with itself). */
export function whichBorder(want: WhichBorder, id: string, exists: (other: string) => boolean): WhichBorder {
  if (!want.startsWith('pair:')) return want;
  const other = want.slice(5);
  return other !== id && exists(other) ? want : 'all';
}
