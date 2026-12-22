// (D7006) Looks with names of countries, cities, people, areas, lines and points, worn part by part. A table of every
// kind and part: a look touches the parts it holds and nothing else, on what wears it there and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { changeStyles, setOwnBorder } from '../src/domain/look-commands.ts';
import { firstEffect, type Effect } from '../src/render-engine/country-look.ts';
import { DEFAULT_BORDER } from '../src/render-engine/border-look.ts';
import { PARTS, PART_LOOKS, partOf, partSeen, standIn, tidied, wornIn, wornWords, type LookedKind, type PartLook } from '../src/domain/part-looks.ts';
import { changeNamedLook, copyNamedLook, deleteNamedLook, lookNamed, looksOf, makeLook, renameLook, takeLookOff, wearLook, wearersOf, type Wearer } from '../src/domain/looks-store.ts';

type Style = Record<string, any>;
const glow = (o: object = {}) => ({ ...firstEffect('outer-glow', 'country', '#c0564a'), ...o }) as Effect;
const shadow = (o: object = {}) => ({ ...firstEffect('shadow', 'country'), ...o }) as Effect;
const FULL: Record<LookedKind, Style> = {
  country: { look: { elevation: 5, opacity: 0.5, effects: [shadow({ distance: 9 }), glow({ blur: 7 })] }, fill: { kind: 'image', asset: 'data/flags/jp.svg', fit: 'tile', tileSize: 77 }, border: { ...DEFAULT_BORDER, color: '#ff0000', width: 6, set: 4 }, coast: { ...DEFAULT_BORDER, width: 2, set: 2 }, label: { font: 'Georgia', color: '#010203', effects: [glow()] }, ownColor: true },
  city: { cityLook: { dot: 'ring', dotScale: 2, colored: true }, label: { font: 'Georgia', italic: true, color: '#3355aa', letterSpacing: 0.3, sizeScale: 1.6, effects: [shadow({ distance: 2 })] }, look: { elevation: 0, opacity: 1, effects: [glow({ blur: 5 })] }, icon: { set: 'castle', size: 2 }, alwaysShown: true },
  person: { icon: { set: 'tank', size: 3, look: 'badge' }, route: 'trail', markerSize: 2, label: { font: 'Georgia', italic: true, color: '#3355aa', letterSpacing: 0.3, sizeScale: 1.6, effects: [shadow({ distance: 2 })] }, look: { elevation: 0, opacity: 1, effects: [glow()] }, ownColor: true },
  area: { color: '#010101', fillOpacity: 0.7, hatch: 'dots', width: 9, dash: 'dashed', showName: false, label: { font: 'Georgia', italic: true, color: '#3355aa', letterSpacing: 0.3, sizeScale: 1.6, effects: [shadow({ distance: 2 })] }, effects: [shadow({ distance: 4 })] },
  line: { look: 'arrow', width: 20, dash: 'dotted', arrow: 'both', teeth: 'left', flow: 'dots', flowSpeed: 9, color: '#020202', showName: false, label: { font: 'Georgia', italic: true, color: '#3355aa', letterSpacing: 0.3, sizeScale: 1.6, effects: [shadow({ distance: 2 })] }, effects: [glow()] },
  point: { symbol: 'star', size: 30, color: '#030303', showName: false, label: { font: 'Georgia', italic: true, color: '#3355aa', letterSpacing: 0.3, sizeScale: 1.6, effects: [shadow({ distance: 2 })] }, effects: [glow()] },
};
/** What of each is no look, or each one's own: never touched. */
const OWN: Record<LookedKind, Style> = {
  country: { label: { text: 'Second', at: [1, 2] }, drawings: [{ id: 'd' }], locked: true }, city: { importance: 8, pictures: ['x'], label: { text: 'Second' } }, person: { side: 'country-full', pictures: ['x'], label: { text: 'Second' } }, area: { contested: 'country-full', label: { text: 'Second' } }, line: {}, point: {},
};
const TYPE: Partial<Record<LookedKind, string>> = { country: 'polity', city: 'settlement', person: 'character' };
const KINDS = Object.keys(PARTS) as LookedKind[];
/** Four of each kind: one with everything of its own, one with nothing, one with other things of its own, one more plain. */
function made(): World {
  const w = new World();
  const row = (table: 'entity' | 'entity_group' | 'layer' | 'feature', after: Record<string, unknown>) => w.applyDiffs([{ table, before: null, after: after as never }]);
  row('layer', { id: 'land', space_id: 's', kind: 'partition', name: 'Countries', sort_order: 0, visible: 1, style: JSON.stringify({ look: { elevation: 3, opacity: 0.9, effects: [glow({ blur: 33 })] }, borders: { between: { ...DEFAULT_BORDER, color: '#223344', width: 2 }, coast: null, pairs: [] } }), export_pass: 'x' });
  row('entity_group', { id: 'g', name: 'Allies', color: '#777777', style: '{}', sort_order: 0 });
  for (const k of KINDS) {
    const put = (n: string, color: string, style: Style) => TYPE[k] ? row('entity', { id: `${k}-${n}`, type_id: TYPE[k], name: `${k}-${n}`, color, group_id: '', sort_order: 0, style: JSON.stringify(style), notes: '' })
      : row('feature', { id: `${k}-${n}`, layer_id: `l-${k}`, entity_id: '', name: `${k}-${n}`, style: JSON.stringify(style), notes: '', created_seq: 0 });
    if (!TYPE[k]) row('layer', { id: `l-${k}`, space_id: 's', kind: k, name: k, sort_order: 1, visible: 1, style: '{"width":5}', export_pass: 'x' });
    put('full', '#22bb22', FULL[k]); put('plain', '#aa1111', {}); put('own', '#3333cc', OWN[k]); put('last', '#999999', {});
  }
  return w;
}
const on = (k: LookedKind, n: string): Wearer => ({ on: TYPE[k] ? 'entity' : 'feature', id: `${k}-${n}`, layer: 'land' });
const styleOf = (w: World, at: Wearer): Style => JSON.parse((w.get(at.on as 'entity', at.id) as { style: string }).style);
const colorOf = (w: World, at: Wearer) => (w.get(at.on as 'entity', at.id) as { color?: string }).color;
const dump = (w: World) => JSON.stringify([w.all('entity'), w.all('feature'), w.all('layer'), w.all('entity_group'), w.all('meta')].map((l) => [...l].map((r) => JSON.stringify(r)).sort()));
const allParts = (w: World, at: Wearer, k: LookedKind) => Object.fromEntries(Object.keys(PARTS[k]).map((p) => [p, partOf(w, at, p)]));
const lookOf = (w: World, at: Wearer, k: LookedKind, ...parts: string[]): PartLook => ({ parts: Object.fromEntries((parts.length ? parts : Object.keys(PARTS[k])).map((p) => [p, partSeen(w, at, p)])) });
const make = (w: World, k: LookedKind, name: string, at: Wearer, ...parts: string[]) => makeLook(w, PART_LOOKS[k], name, lookOf(w, at, k, ...parts), at).result;
const setIn = (w: World, id: string, some: Record<string, unknown>, at?: Wearer) => { const l = lookNamed<PartLook>(w, id)!; return changeNamedLook(w, id, PART_LOOKS[l.kind as LookedKind].over(l.value, some), at && { at, settings: Object.keys(some) }); };

for (const k of KINDS) for (const part of Object.keys(PARTS[k])) test(`${k}, ${part}: a look of it alone touches that part and nothing else`, () => {
  const w = made(), full = on(k, 'full'), plain = on(k, 'plain'), own = on(k, 'own'), was = [full, own].map((a) => allParts(w, a, k)), st = styleOf(w, full), begun = dump(w);
  const r = makeLook(w, PART_LOOKS[k], 'A', lookOf(w, full, k, part), full), id = r.result;
  // Made: nothing of the thing is other, but for the mark.
  const { wears, ...rest } = styleOf(w, full);
  assert.deepEqual([wears, rest], [{ [part]: id }, st]);
  assert.deepEqual(wornIn(w, full, part), { look: lookNamed(w, id), changed: [] });
  // Given: the others have that part, and only it.
  const colours = [plain, own].map((a) => colorOf(w, a)), g = wearLook(w, id, [plain, own]);
  for (const a of [plain, own]) assert.deepEqual(partOf(w, a, part), partOf(w, full, part), a.id);
  for (const p of Object.keys(PARTS[k])) if (p !== part && !(k === 'country' && ['fill', 'effects'].includes(p))) assert.deepEqual(partOf(w, own, p), was[1][p], p);
  if (part !== 'colour') assert.deepEqual([plain, own].map((a) => colorOf(w, a)), colours, 'its colour is its own');
  for (const [key, v] of Object.entries(OWN[k])) assert.deepEqual(key === 'label' ? Object.fromEntries(Object.keys(v).map((x) => [x, styleOf(w, own).label[x]])) : styleOf(w, own)[key], v, `${key} is no look`);
  assert.deepEqual(allParts(w, on(k, 'last'), k), allParts(made(), on(k, 'last'), k), 'one not given it is untouched');
  assert.equal(wearersOf(w, id).length, 3);
  // Taken off again: none of its own there, the rest as it was.
  takeLookOff(w, id, plain);
  assert.equal(wornIn(w, plain, part), undefined);
  if (part !== 'colour' || !TYPE[k] || k === 'city') assert.equal(partOf(w, plain, part), null);
  assert.equal(styleOf(w, plain).wears, undefined);
  void g; void begun;
});

test('each step undone to the letter, whatever the kind', () => {
  for (const k of KINDS) {
    const w = made(), steps: Array<[string, { diffs: never[] }]> = [], step = <T>(fn: () => { diffs: any[]; result: T }): T => { const before = dump(w), r = fn(); steps.push([before, r as never]); return r.result; };
    const id = step(() => makeLook(w, PART_LOOKS[k], 'A', lookOf(w, on(k, 'full'), k), on(k, 'full'))), first = Object.keys(PARTS[k])[0];
    step(() => wearLook(w, id, ['plain', 'own', 'last'].map((n) => on(k, n))) as any);
    step(() => changeNamedLook(w, id, PART_LOOKS[k].over(lookNamed<PartLook>(w, id)!.value, { 'colour/color': '#fedcba' })) as any);
    step(() => changeNamedLook(w, id, PART_LOOKS[k].only!(lookNamed<PartLook>(w, id)!.value, first)) as any);
    step(() => takeLookOff(w, id, on(k, 'own')) as any);
    step(() => renameLook(w, id, 'B') as any);
    step(() => copyNamedLook(w, id) as any);
    step(() => deleteNamedLook(w, id) as any);
    for (const [before, r] of steps.reverse()) { w.applyDiffs(invertDiffs(r.diffs)); assert.equal(dump(w), before, k); }
  }
});

test('a look changed goes to all that wear it, setting by setting; what one has by hand stays', () => {
  const w = made(), K = (n: string) => on('country', n), id = make(w, 'country', 'Contested frontier', K('full'), 'border');
  wearLook(w, id, [K('plain'), K('own')]);
  const sets = ['full', 'plain', 'own'].map((n) => styleOf(w, K(n)).border.set);
  assert.deepEqual([sets[0], sets[1] === sets[2], sets[1] > 4], [4, true, true], 'the last given is drawn over a neighbour\'s');
  // One made wider by hand.
  setOwnBorder(w, { table: 'entity', ids: ['country-plain'] }, 'border', { ...styleOf(w, K('plain')).border, width: 11 });
  assert.deepEqual(wornIn(w, K('plain'), 'border')!.changed, ['border/width']);
  const kept = styleOf(w, K('plain')).border.set;
  const r = setIn(w, id, { 'border/color': '#ff8800', 'border/width': 3 });
  assert.match(r.label, /changed, on all 3/);
  assert.deepEqual(['full', 'plain', 'own'].map((n) => [styleOf(w, K(n)).border.color, styleOf(w, K(n)).border.width]), [['#ff8800', 3], ['#ff8800', 11], ['#ff8800', 3]]);
  assert.equal(styleOf(w, K('plain')).border.set, kept, 'no border comes over a neighbour\'s by it');
  // As the look again.
  wearLook(w, id, [{ ...K('plain'), part: 'border' }]);
  assert.deepEqual(wornIn(w, K('plain'), 'border')!.changed, []);
  // Changed on one that has it otherwise: it takes what was changed.
  setOwnBorder(w, { table: 'entity', ids: ['country-own'] }, 'border', { ...styleOf(w, K('own')).border, width: 9, color: '#000000' });
  setIn(w, id, { 'border/width': 5 }, K('own'));
  assert.deepEqual([styleOf(w, K('own')).border.width, styleOf(w, K('own')).border.color, styleOf(w, K('full')).border.width], [5, '#000000', 5]);
});

test('worn part by part: another look in one part takes that part alone', () => {
  const w = made(), K = (n: string) => on('country', n), whole = make(w, 'country', 'Khanates', K('full')), front = make(w, 'country', 'Frontier', K('last'), 'border');
  wearLook(w, whole, [K('plain'), K('own')]);
  const before = allParts(w, K('own'), 'country');
  wearLook(w, front, [K('own')]);
  const after = allParts(w, K('own'), 'country');
  assert.deepEqual({ ...after, border: 0 }, { ...before, border: 0 });
  assert.deepEqual([wornIn(w, K('own'), 'border')!.look.name, wornIn(w, K('own'), 'name')!.look.name, wearersOf(w, whole).length], ['Frontier', 'Khanates', 3]);
  setIn(w, whole, { 'border/width': 1, 'name/font': 'Impact', 'effects/shadow:0.distance': 40 });
  assert.deepEqual([styleOf(w, K('own')).border.width, styleOf(w, K('own')).label.font, styleOf(w, K('own')).look.effects[0].distance], [2, 'Impact', 40]);
  assert.equal(styleOf(w, K('own')).label.text, 'Second');
  // Only its border.
  wearLook(w, whole, [{ ...K('last'), part: 'border' }]);
  assert.deepEqual(styleOf(w, K('last')).wears, { border: whole });
});

test('fills at 40 % without the colour: each keeps its colour, its flag and the effects of its layer; with it, all alike', () => {
  const w = made(), K = (n: string) => on('country', n), id = makeLook(w, PART_LOOKS.country, 'Faint', { parts: { fill: { opacity: 0.4 } } }).result;
  wearLook(w, id, [K('plain'), K('full')]);
  assert.deepEqual([colorOf(w, K('plain')), colorOf(w, K('full')), styleOf(w, K('plain')).look, styleOf(w, K('full')).fill.asset], ['#aa1111', '#22bb22', { elevation: 3, opacity: 0.4, effects: [glow({ blur: 33 })] }, 'data/flags/jp.svg']);
  changeNamedLook(w, id, { parts: { fill: { opacity: 0.4 }, colour: { color: '#5a6a7a' } } });
  assert.deepEqual([colorOf(w, K('plain')), colorOf(w, K('full')), wornIn(w, K('plain'), 'colour')!.look.id], ['#5a6a7a', '#5a6a7a', id], 'a part it holds from now on goes to those that wear it whole');
  takeLookOff(w, id, K('plain'));
  assert.equal(styleOf(w, K('plain')).look, undefined, 'its layer\'s again');
});

test('a picture or a symbol is replaced whole, and effects with their order', () => {
  const w = made(), P = (n: string) => on('person', n);
  cmd.setEntityStyle(w, 'person-plain', { icon: { asset: 'mine.png', size: 0.7 } });
  const id = make(w, 'person', 'Army', P('full'), 'marker', 'effects');
  wearLook(w, id, [P('plain')]);
  assert.deepEqual(styleOf(w, P('plain')).icon, { set: 'tank', size: 3, look: 'badge' });
  // One with an effect more by hand: the look's is changed on it, its own stays.
  changeStyles(w, { table: 'entity', ids: ['person-plain'] }, '', (s) => ({ ...s, look: { ...s.look!, effects: [...s.look!.effects, shadow({ distance: 4 })] } }));
  setIn(w, id, { 'effects/outer-glow:0.color': '#00ff00' });
  assert.deepEqual(styleOf(w, P('plain')).look.effects.map((x: Style) => [x.kind, x.color, x.distance]), [['outer-glow', '#00ff00', undefined], ['shadow', '#000000', 4]]);
});

test('back to none of its own by hand: the look is worn there no more; a look no longer there is none', () => {
  const w = made(), K = on('country', 'full'), id = make(w, 'country', 'A', K, 'border', 'name');
  tidied(w, setOwnBorder(w, { table: 'entity', ids: [K.id] }, 'border', null));
  assert.deepEqual(styleOf(w, K).wears, { name: id });
  deleteNamedLook(w, id);
  assert.deepEqual([styleOf(w, K).wears, styleOf(w, K).label], [undefined, FULL.country.label]);
});

test('a group, a layer, all names and all cities wear one too', () => {
  const w = made(), id = make(w, 'country', 'A', on('country', 'full')), cap = make(w, 'city', 'Capital', on('city', 'full'));
  wearLook(w, id, [{ on: 'group', id: 'g' }, { on: 'layer', id: 'land' }, { on: 'names', id: '' }]);
  wearLook(w, cap, [{ on: 'cities', id: '' }]);
  const layer = JSON.parse(w.get('layer', 'land')!.style), g = JSON.parse(w.get('entity_group', 'g')!.style);
  assert.deepEqual([layer.borders.between.color, layer.borders.between.set, layer.look.effects.length, layer.look.opacity, layer.wears], ['#ff0000', undefined, 2, 0.9, { border: id, coast: id, effects: id }]);
  assert.deepEqual([g.label.font, g.colorMembers, g.fill.asset, w.get('entity_group', 'g')!.color], ['Georgia', true, 'data/flags/jp.svg', '#22bb22']);
  assert.deepEqual([cmd.generalLabelStyle(w).font, cmd.cityStyle(w).dotStyle, cmd.cityStyle(w).dotSize, cmd.cityStyle(w).effects?.length], ['Georgia', 'ring', 2, 1]);
  assert.equal(wornWords(w, lookNamed(w, id)!), '1 country, the group Allies, the layer Countries, all names');
  // A group's looks changed by hand keep its marks.
  cmd.setGroupStyle(w, 'g', { label: { font: 'Arial' } });
  assert.deepEqual(wornIn(w, { on: 'group', id: 'g' }, 'name')!.changed.includes('name/font'), true);
  setIn(w, id, { 'name/font': 'Impact', 'border/color': '#0000ff' });
  assert.deepEqual([cmd.generalLabelStyle(w).font, JSON.parse(w.get('layer', 'land')!.style).borders.between.color], ['Impact', '#0000ff']);
  takeLookOff(w, id, { on: 'names', id: '' }); takeLookOff(w, cap, { on: 'cities', id: '' });
  assert.deepEqual([cmd.generalLabelStyle(w), cmd.cityStyle(w).dotStyle, wearersOf(w, id).length], [{}, 'map', 3]);
});

test('the looks saved before are looks of countries: seen at once, taken over when first used, no map changed', () => {
  const w = made(), saved = cmd.saveLookPreset(w, 'Raised', { elevation: 4, opacity: 0.6, effects: [shadow()] }).result, other = cmd.saveLookPreset(w, 'Plain', { elevation: 0, opacity: 1, effects: [glow()] }).result, before = dump(w);
  assert.deepEqual(looksOf(w, PART_LOOKS.country).map((l) => [l.name, Object.keys(l.value.parts)]), [['Plain', ['effects']], ['Raised', ['fill', 'effects']]].map(([n, p]) => [n, n === 'Raised' ? ['effects', 'fill'] : p]));
  assert.equal(dump(w), before, 'reading changes nothing');
  const r = wearLook(w, saved, [on('country', 'plain')]);
  assert.deepEqual(styleOf(w, on('country', 'plain')).look, { elevation: 4, opacity: 0.6, effects: [shadow()] });
  assert.deepEqual([cmd.lookPresets(w).map((p) => p.id), lookNamed(w, saved)!.name, looksOf(w, PART_LOOKS.country).length], [[other], 'Raised', 2]);
  w.applyDiffs(invertDiffs(r.diffs)); assert.equal(dump(w), before);
  renameLook(w, other, 'Glowing'); assert.deepEqual([lookNamed(w, other)!.name, cmd.lookPresets(w).length], ['Glowing', 1]);
  deleteNamedLook(w, saved); assert.equal(cmd.lookPresets(w).length, 0);
});

test('names are of one kind, a look of another kind is refused, a stand-in shows a look and leaves the project alone', () => {
  const w = made(), id = make(w, 'country', 'A', on('country', 'full')); make(w, 'city', 'A', on('city', 'full'));
  assert.throws(() => make(w, 'country', 'a', on('country', 'full')), /already/);
  assert.throws(() => wearLook(w, id, [on('city', 'plain')]), /for countries/);
  const before = dump(w);
  for (const k of KINDS) { const look = { id: 'x', name: 'X', kind: k, value: lookOf(w, on(k, 'full'), k), used: 1 }, st = standIn(w, look); for (const p of Object.keys(PARTS[k])) assert.deepEqual(partOf(st.world, st.at, p), look.value.parts[p], `${k} ${p}`); }
  assert.equal(dump(w), before);
});

test('300 things in a look changed on all: well under half a second', () => {
  for (const k of ['country', 'city', 'area'] as const) {
    const w = made(), row = (w.get(TYPE[k] ? 'entity' : 'feature', `${k}-full`) ?? {}) as object, ids = Array.from({ length: 300 }, (_, i) => `n${i}`);
    w.applyDiffs(ids.map((id) => ({ table: TYPE[k] ? 'entity' : 'feature', before: null, after: { ...row, id, name: id } }) as never));
    const id = make(w, k, 'A', on(k, 'full')); wearLook(w, id, ids.map((x) => ({ on: TYPE[k] ? 'entity' : 'feature', id: x })));
    const t0 = performance.now(); setIn(w, id, { 'colour/color': '#123123' }); const ms = performance.now() - t0;
    assert.ok(ms < 500, `${k}: ${ms.toFixed(0)} ms`); assert.equal(wearersOf(w, id).length, 301);
  }
});
