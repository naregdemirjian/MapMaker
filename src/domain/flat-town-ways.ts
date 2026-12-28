// Ways of building (D8033, step T2 of `docs/research/flat-maps/land-and-towns/BUILD-PLAN.md`): a part of a town is
// given a name, and the name calls a way of building: each way lists the words that call it. A way is a recipe
// (Fill's numbers, measured in real cities) and the town builder's numbers. Four plain controls move many numbers
// at once; at their middle they change nothing. The user's own ways, and the words the user taught, belong to the
// project (rows of its library).
import type { World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { fillTemplate, recipeFrom, type Recipe } from './flat-fill.ts';
import { townDefaults, townNumbersFrom, type TownNumbers } from './flat-town.ts';

export interface Way { id: string; name: string; hint: string; /** The words that call it. */ words: string[]; recipe: Recipe; numbers: TownNumbers; /** One of the user's own. */ mine: boolean }

// (The modern ways first: the user's priority of 28 December.)
const APP: Array<{ id: string; name: string; hint: string; words: string[] }> = [
  { id: 'towers', name: 'Towers', hint: 'Towers and big buildings wall to wall, filling the blocks of a grid', words: ['centre', 'city centre', 'town centre', 'downtown', 'towers', 'tower', 'skyscrapers', 'high rise', 'business', 'business district', 'financial', 'financial district', 'offices', 'cbd', 'midtown', 'core', 'commercial', 'finance'] },
  { id: 'courts', name: 'Blocks round courtyards', hint: 'Buildings of four to seven storeys wall to wall round every block, courtyards inside', words: ['blocks', 'city blocks', 'courtyards', 'courts', 'apartments', 'apartment blocks', 'flats', 'perimeter blocks', 'inner city', 'tenements', 'mixed', 'shops', 'shopping'] },
  { id: 'rows', name: 'Row houses', hint: 'Narrow houses wall to wall along both sides of long blocks, yards behind', words: ['row houses', 'rows', 'row', 'terraces', 'terraced', 'terraced houses', 'townhouses', 'town houses', 'brownstones'] },
  { id: 'lots', name: 'Houses with gardens', hint: 'A house on each plot, set back from the street, a garden behind', words: ['houses', 'house', 'gardens', 'garden city', 'suburb', 'suburban', 'outskirts', 'residential', 'homes', 'villas', 'detached', 'plots', 'lots', 'bungalows', 'neighbourhood', 'neighborhood'] },
  { id: 'closes', name: 'Houses in closes', hint: 'Bigger houses on bent streets, many of the streets ending as closes', words: ['closes', 'close', 'cul de sac', 'culs de sac', 'winding', 'gated'] },
  { id: 'lanes', name: 'Small houses on lanes', hint: 'Small houses close together on narrow lanes', words: ['lanes', 'lane', 'alleys', 'alley', 'small houses', 'dense houses', 'informal', 'shanty', 'village'] },
  { id: 'slabs', name: 'Slabs in open ground', hint: 'Long slabs and towers standing free in open ground', words: ['estates', 'estate', 'slabs', 'housing estate', 'housing estates', 'tower blocks', 'projects', 'panel', 'microdistrict', 'blocks of flats', 'campus', 'science park', 'business park'] },
  { id: 'old', name: 'Old centre', hint: 'Small blocks between narrow bent streets, built up wall to wall', words: ['old centre', 'old quarter', 'old city', 'historic', 'historic centre', 'historic quarter', 'medieval', 'bazaar', 'souk'] },
  { id: 'walled', name: 'Old town', hint: 'Small blocks between narrow bent lanes, as inside a town wall (the wall itself is drawn with Roads)', words: ['old town', 'walled town', 'walled city', 'citadel', 'kasbah'] },
];
/** The app's ways, the modern ones first. */
export const APP_WAYS: readonly Way[] = APP.map((w) => ({ ...w, recipe: fillTemplate(w.id).recipe, numbers: townDefaults(w.id), mine: false }));

const WAY_BLOCK = 'way', WORDS_BLOCK = 'way-words';
let kept: { world: World; rev: number; ways: Way[]; words: Record<string, string> } | null = null;
function library(world: World) {
  const rev = world.tableRevision('flat_kind');
  if (kept && kept.world === world && kept.rev === rev) return kept;
  const mine: Way[] = [];
  let words: Record<string, string> = {};
  for (const r of [...world.rows('flat_kind')].sort((a, b) => a.created_seq - b.created_seq)) {
    if (r.gone || (r.block !== WAY_BLOCK && r.block !== WORDS_BLOCK)) continue;
    try {
      const j = JSON.parse(r.props) as Record<string, unknown>;
      if (r.block === WORDS_BLOCK) { if (j.words && typeof j.words === 'object') words = Object.fromEntries(Object.entries(j.words as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string')); continue; }
      const recipe = recipeFrom(j.recipe);
      if (recipe) mine.push({ id: `my:${r.kind_id}`, name: r.name, hint: 'A way of your own', words: [r.name, ...(Array.isArray(j.words) ? j.words.filter((v): v is string => typeof v === 'string') : [])], recipe, numbers: townNumbersFrom(j.numbers), mine: true });
    } catch { /* (a row that cannot be read is left out) */ }
  }
  return (kept = { world, rev, ways: [...mine, ...APP_WAYS], words });
}
/** Every way there is: the user's own first, then the app's. */
export const waysOf = (world: World | null | undefined): readonly Way[] => (world ? library(world).ways : APP_WAYS);
/** A way by its id (one that is no longer there: null). */
export const wayById = (world: World | null | undefined, id: string): Way | null => waysOf(world).find((w) => w.id === id) ?? null;

// ------------------------------------------------------------------------------------------------ words

const SAME: Record<string, string> = { center: 'centre', neighborhood: 'neighbourhood' };
/** A name as plain words: small letters, no accents or signs, one spelling, no plurals. */
export function plainWords(name: string): string[] {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => {
    const s = w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
    return SAME[s] ?? s;
  });
}
const holds = (all: readonly string[], part: readonly string[]): boolean => { for (let i = 0; i + part.length <= all.length; i++) if (part.every((w, k) => all[i + k] === w)) return true; return false; };
/**
 * The way a name calls (null: none): the words the user taught first, then the longest of the ways' own words found
 * in the name ("Old centre" is not a centre of towers). `word`: what called it.
 */
export function wayCalled(world: World | null | undefined, name: string): { way: Way; word: string } | null {
  const all = plainWords(name);
  if (!all.length) return null;
  const best = (list: Array<[string, Way | null]>): { way: Way; word: string } | null => {
    let out: { way: Way; word: string } | null = null, score = 0;
    for (const [word, way] of list) { const p = plainWords(word); if (!way || !p.length || !holds(all, p)) continue; const sc = p.length * 100 + p.join('').length; if (sc > score) { score = sc; out = { way, word }; } }
    return out;
  };
  const taught = world ? Object.entries(library(world).words).map(([w, id]): [string, Way | null] => [w, wayById(world, id)]) : [];
  return best(taught) ?? best(waysOf(world).flatMap((w) => w.words.map((x): [string, Way] => [x, w])));
}
/** The words the user taught, each with its way's id. */
export const taughtWords = (world: World): Readonly<Record<string, string>> => library(world).words;
/** Remember a name with the way picked for it (nothing to do when the name calls that way already). */
export function teachWord(world: World, name: string, way: string): CommandResult<void> | null {
  const word = plainWords(name).join(' ');
  if (!word || !wayById(world, way) || wayCalled(world, name)?.way.id === way) return null;
  return run(world, `"${name.trim()}" calls ${wayById(world, way)!.name}`, (tx) => {
    const id = `${WORDS_BLOCK}:words`, was = tx.world.get('flat_kind', id), props = JSON.stringify({ words: { ...library(world).words, [word]: way } });
    if (was) tx.update('flat_kind', { ...was, props, gone: 0 });
    else tx.insert('flat_kind', { id, block: WORDS_BLOCK, kind_id: 'words', name: 'Words for ways of building', props, gone: 0, into_id: '', created_seq: tx.world.rows('flat_kind').reduce((m, x) => Math.max(m, x.created_seq), 0) + 1 });
  });
}

// ------------------------------------------------------------------------------------------------ the user's own ways

/** Keep a way under a name (the same name again: written over). Returns its id. */
export function saveWay(world: World, name: string, recipe: Recipe, numbers: TownNumbers): CommandResult<string> {
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 60), whole = recipeFrom({ ...recipe, gateAt: undefined });
  if (!n) throw new Error('A way needs a name.');
  if (!whole) throw new Error('There is nothing to keep.');
  // (A middle belongs to the place it was put on, not to the way.)
  const props = JSON.stringify({ recipe: whole, numbers: { ...numbers, centre: null } });
  return run(world, `Save the way ${n}`, (tx) => {
    const rows = tx.world.rows('flat_kind'), was = rows.find((x) => x.block === WAY_BLOCK && !x.gone && x.name.toLowerCase() === n.toLowerCase());
    if (was) { tx.update('flat_kind', { ...was, props }); return `my:${was.kind_id}`; }
    const base = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'way';
    let id = base;
    for (let k = 2; tx.world.get('flat_kind', `${WAY_BLOCK}:${id}`); k++) id = `${base}-${k}`;
    tx.insert('flat_kind', { id: `${WAY_BLOCK}:${id}`, block: WAY_BLOCK, kind_id: id, name: n, props, gone: 0, into_id: '', created_seq: rows.reduce((m, x) => Math.max(m, x.created_seq), 0) + 1 });
    return `my:${id}`;
  });
}
export function deleteWay(world: World, id: string): CommandResult<void> {
  const row = world.get('flat_kind', `${WAY_BLOCK}:${id.replace(/^my:/, '')}`);
  if (!row) throw new Error('That way is no longer there.');
  return run(world, `Delete the way ${row.name}`, (tx) => { tx.remove('flat_kind', row.id); });
}

// ------------------------------------------------------------------------------------------------ the four plain controls

/** The four plain controls, 0 to 100 each; at 50 the way's own numbers stand. */
export interface Dials { dense: number; tangle: number; plot: number; tall: number }
export const MIDDLE: Dials = { dense: 50, tangle: 50, plot: 50, tall: 50 };
export const DIALS: Array<{ id: keyof Dials; name: string; /** In a narrow panel. */ short?: string; low: string; high: string; hint: string }> = [
  { id: 'dense', name: 'Density', low: 'open', high: 'packed', hint: 'How closely it is built: the plots left open, the gaps, the width between the fronts, how much of the open ground is built on' },
  { id: 'tangle', name: 'Order to tangle', short: 'Tangle', low: 'order', high: 'tangle', hint: 'From straight streets and square plots to bent streets and crooked ones' },
  { id: 'plot', name: 'Plot size', low: 'small', high: 'large', hint: 'The size of the buildings and their plots, and of the blocks with them' },
  { id: 'tall', name: 'Height', low: 'low', high: 'tall', hint: 'How many storeys' },
];
export function dialsFrom(json: unknown): Dials {
  const j = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>, n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 50);
  return { dense: n(j.dense), tangle: n(j.tangle), plot: n(j.plot), tall: n(j.tall) };
}
export const atMiddle = (d: Dials) => d.dense === 50 && d.tangle === 50 && d.plot === 50 && d.tall === 50;
/** From `lo` at 0 through 1 at 50 to `hi` at 100, by equal steps of size. */
const times = (v: number, lo: number, hi: number) => (v < 50 ? Math.pow(lo, 1 - v / 50) : Math.pow(hi, (v - 50) / 50));
const r1 = (v: number) => Math.round(v * 10) / 10;

/** A way's numbers with the four controls set: at the middle the very numbers given. */
export function dialled(recipe: Recipe, numbers: TownNumbers, d: Dials): { recipe: Recipe; numbers: TownNumbers } {
  if (atMiddle(d)) return { recipe, numbers };
  const r: Recipe = { ...recipe }, n: TownNumbers = { ...numbers };
  if (d.dense !== 50) {
    const up = Math.max(0, d.dense - 50) / 50, down = Math.max(0, 50 - d.dense) / 50;
    r.open = Math.round(r.open * (1 - up) + (45 - Math.min(45, r.open)) * down);
    r.gap = r1(r.gap * times(d.dense, 2.4, 0.35) + (r.stand === 'lot' ? 2 * down : 0));
    r.fronts = r1(r.fronts * times(d.dense, 1.3, 0.8));
    if (r.stand === 'free') r.cover = Math.round(Math.min(60, (r.cover ?? 20) * times(d.dense, 0.45, 2)));
    else r.depth = r1(r.depth * times(d.dense, 0.88, r.stand === 'court' ? 1.35 : 1.15));
  }
  if (d.tangle !== 50) {
    const up = Math.max(0, d.tangle - 50) / 50, keep = Math.min(1, d.tangle / 50), to = (v: number, most: number) => v * keep + Math.max(0, most - v) * up;
    r.bent = Math.round(to(r.bent ?? 0, 75)); r.askew = r1(to(r.askew ?? 0, r.stand === 'row' ? 8 : 18)); r.closes = Math.round(to(r.closes ?? 0, 30));
    n.bend = Math.round(to(n.bend, 100));
    if (up > 0.6 && n.pattern === 'grid') n.pattern = 'tangled';
    if (keep < 0.5 && (n.pattern === 'tangled' || n.pattern === 'closes')) n.pattern = 'grid';
  }
  if (d.plot !== 50) {
    const k = times(d.plot, 0.6, 1.8);
    r.width = r1(r.width * k); r.depth = r1(r.depth * Math.pow(k, 0.6)); r.gap = r1(r.gap * Math.pow(k, 0.5));
    r.short = Math.round(r.short * Math.pow(k, 0.6)); r.long = Math.round(r.long * Math.pow(k, 0.5));
  }
  if (d.tall !== 50 && n.floors[1] > 0) { const k = times(d.tall, 0.3, 2.8); n.floors = [Math.max(1, Math.round(n.floors[0] * k)), Math.max(1, Math.round(n.floors[1] * k))]; }
  return { recipe: r, numbers: n };
}
