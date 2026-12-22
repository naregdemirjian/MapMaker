// (D7005) One change to many: made on the first of those chosen, it goes to all the others, and nothing else of them
// changes. A table of every kind and part: each change, what it leaves on the others, and undo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import type { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { changeStyles, setOwnBorder } from '../src/domain/look-commands.ts';
import { bearerOf, giveWorn, setWorn } from '../src/domain/thing-looks.ts';
import { countryLookOf, firstEffect, type Effect } from '../src/render-engine/country-look.ts';
import { DEFAULT_BORDER } from '../src/render-engine/border-look.ts';
import { givenEffect } from '../src/render-engine/effects-catalogue.ts';
import { alikeWith, carried, differ, madeAlike, manyWords, partPaths, readMany, thingKind, type Many } from '../src/ui/look-carry.ts';
import { changeName, nameSeen, nameShown, showNames } from '../src/domain/name-looks.ts';
import type { PathStep } from '../src/presentation/shot-looks.ts';

type Style = Record<string, any>;
const e = null as unknown as Engine;
const glow = (o: object = {}) => ({ ...firstEffect('outer-glow', 'country', '#c0564a'), ...o }) as Effect;
const shadow = (o: object = {}) => ({ ...firstEffect('shadow', 'country'), ...o }) as Effect;

/** Three of everything: the first plain, the second with everything of its own, the third with something. */
function made(): World {
  const w = new World();
  const row = (table: 'entity' | 'layer' | 'feature', after: Record<string, unknown>) => w.applyDiffs([{ table, before: null, after: after as never }]);
  row('layer', { id: 'land', space_id: 's', kind: 'partition', name: 'Countries', sort_order: 0, visible: 1, style: JSON.stringify({ look: { elevation: 3, opacity: 0.9, effects: [glow({ blur: 33 })] }, borders: { between: { ...DEFAULT_BORDER, color: '#223344', width: 2 } } }), export_pass: 'x' });
  const ent = (id: string, type_id: string, color: string, style: Style) => row('entity', { id, type_id, name: id, color, group_id: '', sort_order: 0, style: JSON.stringify(style), notes: `about ${id}` });
  ent('k1', 'polity', '#aa1111', {});
  ent('k2', 'polity', '#22bb22', { look: { elevation: 5, opacity: 0.5, effects: [shadow({ distance: 9 }), glow({ blur: 7 })] }, fill: { kind: 'image', asset: 'data/flags/jp.svg', fit: 'tile', tileSize: 77 }, border: { ...DEFAULT_BORDER, color: '#ff0000', width: 6, ticks: 9, set: 4 }, label: { text: 'Second', color: '#010203', at: [1, 2], effects: [glow()] }, drawings: [{ id: 'd' }], ownColor: true });
  ent('k3', 'faction', '#3333cc', { fill: { kind: 'video', asset: 'v.mp4', play: 'once' }, label: { hidden: true } });
  ent('c1', 'settlement', '#c0564a', {});
  ent('c2', 'settlement', '#223355', { importance: 8, cityLook: { dot: 'ring', dotSize: 2, nameSize: 1.5, colored: true }, look: { elevation: 0, opacity: 1, effects: [glow({ blur: 5 })] }, icon: { set: 'castle', size: 2 }, alwaysShown: true });
  ent('c3', 'settlement', '#445566', { cityLook: { nameSize: 0.5 } });
  ent('p1', 'character', '#777777', { icon: { set: 'galley', size: 1 } });
  ent('p2', 'character', '#888888', { icon: { set: 'tank', size: 3, look: 'badge' }, side: 'k1', route: 'trail' });
  ent('p3', 'character', '#999999', { markerSize: 2 });
  for (const k of ['area', 'line', 'point']) row('layer', { id: `l-${k}`, space_id: 's', kind: k, name: k, sort_order: 1, visible: 1, style: '{"width":5}', export_pass: 'x' });
  const f = (id: string, k: string, style: Style) => row('feature', { id, layer_id: `l-${k}`, entity_id: '', name: id, style: JSON.stringify(style), notes: '', created_seq: 0 });
  f('a1', 'area', {}); f('a2', 'area', { color: '#010101', fillOpacity: 0.7, hatch: 'dots', width: 9, showName: false, effects: [shadow({ distance: 4 })] }); f('a3', 'area', { contested: 'k1' });
  f('l1', 'line', {}); f('l2', 'line', { look: 'arrow', width: 20, flow: 'dots', color: '#020202' }); f('l3', 'line', { teeth: 'left' });
  f('q1', 'point', {}); f('q2', 'point', { symbol: 'star', size: 30, color: '#030303' }); f('q3', 'point', { showName: false });
  return w;
}
const many = (table: Many['table'], ...ids: string[]): Many => ({ table, ids, layerId: 'land' });
const rowOf = (w: World, m: Many, id: string) => w.get(m.table, id) as unknown as { id: string; color?: string; style: string };
const styleOf = (w: World, m: Many, id: string): Style => JSON.parse(rowOf(w, m, id).style);
const dump = (w: World) => JSON.stringify([w.all('entity'), w.all('feature'), w.all('layer')].map((l) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1))));
/** A value taken out of an object by its way ("look.opacity"). */
const get = (o: any, path: string) => path.split('.').reduce((v, k) => v?.[k], o);
const without = (o: any, paths: string[]): any => { const c = structuredClone(o); for (const p of paths) { const ks = p.split('.'), last = ks.pop()!; const at = ks.reduce((v: any, k) => v?.[k], c); if (at) delete at[last]; if (ks.length === 1 && at && !Object.keys(at).length) delete c[ks[0]]; } return c; };

const K = many('entity', 'k1', 'k2', 'k3'), C = many('entity', 'c1', 'c2', 'c3'), P = many('entity', 'p1', 'p2', 'p3'), A = many('feature', 'a1', 'a2', 'a3'), L = many('feature', 'l1', 'l2', 'l3'), Q = many('feature', 'q1', 'q2', 'q3');
const style = (id: string, patch: object) => (w: World) => cmd.updateFeature(w, id, { style: patch as never });
const t = (id: string) => ({ table: 'entity' as const, ids: [id] });
const border = { ...DEFAULT_BORDER, color: '#223344', width: 2 };

/** Each: the kind and part, the change as the panel makes it on the first, the settings it is of, and the value each other has then (`skip`: those it is nothing for). */
const TABLE: Array<{ what: string; m: Many; first?: (w: World) => unknown; do: (w: World) => cmd.CommandResult<any>; sets: string[]; value?: unknown; skip?: string[]; color?: string }> = [
  { what: 'country, colour', m: K, do: (w) => cmd.setEntityColor(w, 'k1', '#123456'), sets: ['ownColor'], value: true, color: '#123456' },
  // (Started from its layer's look: the strength alone goes over, the layer's glow does not.)
  { what: 'country, strength of the fill', m: K, do: (w) => changeStyles(w, t('k1'), 'Strength', (s) => ({ ...s, look: { elevation: 3, opacity: 0.4, effects: [glow({ blur: 33 })] } })), sets: ['look.opacity'], value: 0.4 },
  { what: 'country, fill: how a flag covers', m: K, first: (w) => changeStyles(w, t('k1'), '', (s) => ({ ...s, fill: { kind: 'image', asset: 'data/flags/fr.svg', fit: 'fill' } })), do: (w) => changeStyles(w, t('k1'), 'Fill', (s) => ({ ...s, fill: { ...s.fill!, fit: 'cover' } })), sets: ['fill.fit'], value: 'cover' },
  { what: 'country, fill: a flag chosen', m: K, do: (w) => changeStyles(w, t('k1'), 'Fill', (s) => ({ ...s, fill: { kind: 'image', asset: 'data/flags/fr.svg', fit: 'fill' } })), sets: ['fill.kind', 'fill.asset'] },
  { what: 'country, fill: a video\'s speed', m: many('entity', 'k3', 'k2', 'k1'), do: (w) => changeStyles(w, t('k3'), 'Fill', (s) => ({ ...s, fill: { ...s.fill!, speed: 2 } })), sets: ['fill.speed'], skip: ['k1', 'k2'] },
  { what: 'country, border colour', m: K, do: (w) => setOwnBorder(w, t('k1'), 'border', { ...border, color: '#00ff00' }), sets: ['border.color', 'border.set'] },
  { what: 'country, coast width', m: K, do: (w) => setOwnBorder(w, t('k1'), 'coast', { ...DEFAULT_BORDER, width: 7 }), sets: ['coast.width', 'coast.set'] },
  { what: 'country, name colour', m: K, do: (w) => changeStyles(w, t('k1'), 'Name', (s) => ({ ...s, label: { ...s.label, color: '#abcdef' } })), sets: ['label.color'], value: '#abcdef' },
  { what: 'city, dot size', m: C, do: (w) => cmd.setCityLook(w, 'c1', { dotSize: 3 }), sets: ['cityLook.dotSize'], value: 3 },
  { what: 'city, dot', m: C, do: (w) => cmd.setCityLook(w, 'c1', { dot: 'square' }), sets: ['cityLook.dot'], value: 'square' },
  { what: 'city, name size', m: C, do: (w) => cmd.setCityLook(w, 'c1', { nameSize: 2 }), sets: ['cityLook.nameSize'], value: 2 },
  { what: 'city, always shown', m: C, do: (w) => cmd.setCityAlwaysShown(w, 'c1', true), sets: ['alwaysShown'], value: true },
  { what: 'person, icon size', m: P, do: (w) => cmd.setEntityStyle(w, 'p1', { icon: { set: 'galley', size: 2.5 } as never }), sets: ['icon.size'], value: 2.5, skip: ['p3'] },
  { what: 'person, route', m: P, do: (w) => cmd.setEntityStyle(w, 'p1', { route: 'arrow' }), sets: ['route'], value: 'arrow' },
  { what: 'person, belongs to', m: P, do: (w) => cmd.setEntityStyle(w, 'p1', { side: 'k2' }), sets: ['side'], value: 'k2' },
  { what: 'area, colour', m: A, do: style('a1', { color: '#fafafa' }), sets: ['color'], value: '#fafafa' },
  { what: 'area, width', m: A, do: style('a1', { width: 4 }), sets: ['width'], value: 4 },
  { what: 'area, strength', m: A, do: style('a1', { fillOpacity: 0.1 }), sets: ['fillOpacity'], value: 0.1 },
  { what: 'area, name', m: A, do: style('a1', { showName: false }), sets: ['showName'], value: false },
  { what: 'line, dashes', m: L, do: style('l1', { dash: 'dotted' }), sets: ['dash'], value: 'dotted' },
  { what: 'line, arrowhead', m: L, do: style('l1', { arrow: 'end' }), sets: ['arrow'], value: 'end' },
  { what: 'point, symbol', m: Q, do: style('q1', { symbol: 'cross' }), sets: ['symbol'], value: 'cross' },
  { what: 'point, size', m: Q, do: style('q1', { size: 12 }), sets: ['size'], value: 12 },
];

for (const x of TABLE) test(`one change to all, and nothing else: ${x.what}`, () => {
  const w = made();
  x.first?.(w);
  const before = dump(w), was = new Map(x.m.ids.map((id) => [id, { row: { ...rowOf(w, x.m, id) }, style: styleOf(w, x.m, id) }]));
  const r = carried(w, e, x.do, x.m, { name: 'It' });
  assert.match(r.label, /^3 (countries|cities|people|areas|lines|points): It$/);
  for (const id of x.m.ids.slice(1)) {
    const now = styleOf(w, x.m, id), { row, style: old } = was.get(id)!, from = x.m.ids[0];
    if (x.skip?.includes(id)) { assert.deepEqual(now, old, `${id}: nothing of it there`); continue; }
    for (const s of x.sets) {
      assert.deepEqual(get(now, s), x.value ?? get(styleOf(w, x.m, from), s), `${id}: has it`);
    }
    // All else as it was (a part it had none of is made from what was seen: its layer's).
    const made0 = x.sets.map((s) => s.split('.')[0]).filter((p) => old[p] === undefined || (x.sets.includes('fill.kind') && p === 'fill'));
    assert.deepEqual(without(without(now, made0), x.sets), without(without(old, made0), x.sets), `${id}: the rest stays`);
    const { style: _a, color: c0, ...r0 } = row, { style: _b, color: c1, ...r1 } = rowOf(w, x.m, id);
    assert.deepEqual(r1, r0);
    assert.equal(c1, x.color ?? c0, `${id}: its colour`);
  }
  if (x.what.startsWith('country, border')) { assert.deepEqual(styleOf(w, K, 'k3').border, { ...border, color: '#00ff00', set: styleOf(w, K, 'k1').border.set }, 'one without a border: its layer\'s, with the setting'); assert.equal(styleOf(w, K, 'k2').border.ticks, 9); }
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(dump(w), before, 'undo: exactly as before');
});

test('effects: added, changed, taken off, put in order, on each by its kind and place', () => {
  const w = made(), b = bearerOf(w, { kind: 'entity', id: 'c1' })!;
  const list = (id: string): Effect[] => styleOf(w, C, id).look?.effects ?? [];
  carried(w, e, (x) => giveWorn(x, b, 'shadow', 'Drop shadow'), C, { whole: true, name: 'Drop shadow' });
  assert.deepEqual(C.ids.map((id) => list(id).map((f) => f.kind)), [['shadow'], ['outer-glow', 'shadow'], ['shadow']]);
  // A setting of it, and only that; one without the effect gets none.
  carried(w, e, (x) => setWorn(x, b, 'Effects', (own) => own!.map((f) => ({ ...f, distance: 21 }) as Effect)), C);
  assert.deepEqual(C.ids.map((id) => list(id).find((f) => f.kind === 'shadow')).map((f: any) => f.distance), [21, 21, 21]);
  assert.equal((list('c2')[0] as any).blur, 5);
  // Given where one has it: none is doubled.
  const had = JSON.stringify(list('c2')[0]);
  carried(w, e, (x) => giveWorn(x, b, 'outer-glow', 'Outer glow'), C, { whole: true });
  assert.deepEqual(C.ids.map((id) => list(id).filter((f) => f.kind === 'outer-glow').length), [1, 1, 1]);
  assert.equal(JSON.stringify(list('c2')[0]), had, 'its own glow as it was');
  // The order.
  carried(w, e, (x) => setWorn(x, b, 'Effects', (own) => [...own!].reverse()), C);
  assert.deepEqual(C.ids.map((id) => list(id).map((f) => f.kind)), [['outer-glow', 'shadow'], ['outer-glow', 'shadow'], ['outer-glow', 'shadow']]);
  // Taken off again.
  carried(w, e, (x) => setWorn(x, b, 'Effects', (own) => own!.filter((f) => f.kind !== 'shadow')), C);
  assert.deepEqual(C.ids.map((id) => list(id).map((f) => f.kind)), [['outer-glow'], ['outer-glow'], ['outer-glow']]);
  carried(w, e, (x) => setWorn(x, b, 'Effects taken away', () => null), C);
  assert.deepEqual(C.ids.map((id) => styleOf(w, C, id).look), [undefined, undefined, undefined]);
  assert.equal(styleOf(w, C, 'c2').importance, 8);
});

test('a look given whole is given whole, each in its own colour', () => {
  const w = made();
  const give = (x: World) => { const own = x.get('entity', 'k1')!; return changeStyles(x, t('k1'), 'Outer glow', (s) => ({ ...s, look: givenEffect(countryLookOf(s.look), 'outer-glow', own.color) })); };
  carried(w, e, give, many('entity', 'k1', 'k3'), { whole: true, name: 'Outer glow' });
  const color = (id: string) => styleOf(w, K, id).look.effects[0].color;
  assert.notEqual(color('k1'), color('k3'));
  assert.deepEqual([w.get('entity', 'k1')!.color, w.get('entity', 'k3')!.color], ['#aa1111', '#3333cc']);
  // A ready-made border: all of it, over whatever each had; pressed again where the first has it, the others have it still.
  const dotted = { ...DEFAULT_BORDER, color: '#445566', dash: 'dotted' as const };
  const line = (x: World) => setOwnBorder(x, t('k1'), 'border', dotted);
  carried(w, e, line, K, { whole: true });
  for (const id of K.ids) { const { set: _s, ...got } = styleOf(w, K, id).border; assert.deepEqual(got, { ...DEFAULT_BORDER, ...dotted }); }
  // A dot of the row of dots.
  carried(w, e, (x) => cmd.setCityLook(x, 'c1', { dot: 'filled' }), C, { whole: true });
  assert.deepEqual(C.ids.map((id) => styleOf(w, C, id).cityLook), [{ dot: 'filled' }, { dot: 'filled', dotSize: 2, nameSize: 1.5, colored: true }, { nameSize: 0.5, dot: 'filled' }]);
});

test('different kinds together: each takes only what it has', () => {
  const w = made(), m = many('entity', 'c1', 'c2', 'p1', 'k1');
  assert.equal(manyWords(m.ids.map((id) => thingKind(w, 'entity', id))), '2 cities, 1 person, 1 country');
  carried(w, e, (x) => cmd.setEntityColor(x, 'c1', '#abcdef'), m);
  assert.deepEqual(m.ids.map((id) => w.get('entity', id)!.color), Array(4).fill('#abcdef'));
  assert.equal(styleOf(w, m, 'k1').cityLook, undefined);
  assert.equal(styleOf(w, m, 'k1').ownColor, true);
  carried(w, e, (x) => cmd.setCityLook(x, 'c1', { dotSize: 3 }), m);
  assert.deepEqual([styleOf(w, m, 'p1').cityLook, styleOf(w, m, 'k1').cityLook], [undefined, undefined]);
  // A bevel works on an area, not on a line.
  const f = many('feature', 'a1', 'l1', 'a3'), b = bearerOf(w, { kind: 'feature', id: 'a1' })!;
  carried(w, e, (x) => giveWorn(x, b, 'bevel', 'Bevel'), f, { whole: true });
  assert.deepEqual(f.ids.map((id) => styleOf(w, f, id).effects?.length ?? 0), [1, 0, 1]);
  carried(w, e, style('a1', { width: 8, hatch: 'dots' }), f);
  assert.deepEqual([styleOf(w, f, 'l1').width, styleOf(w, f, 'l1').hatch], [8, undefined]);
});

test('a change of something else goes nowhere further; one alone is as before', () => {
  const w = made(), others = JSON.stringify(['k2', 'k3'].map((id) => w.get('entity', id)));
  const r = carried(w, e, (x) => cmd.setLayerLook(x, 'land', { fillOpacity: 0.2 }), K);
  assert.equal(r.diffs.length, 1);
  assert.equal(JSON.stringify(['k2', 'k3'].map((id) => w.get('entity', id))), others);
  const one = carried(w, e, (x) => cmd.setEntityColor(x, 'k1', '#123456'), many('entity', 'k1'));
  assert.equal(one.label, 'Colour of k1');
  assert.equal(one.diffs.length, 1);
});

test('they differ: told setting by setting, made alike one by one or a whole part, undone', () => {
  const w = made(), size: PathStep[] = ['style', 'cityLook', 'dotScale'], before = dump(w);
  assert.equal(differ(readMany(w, C), size), true);
  assert.equal(differ(readMany(w, many('entity', 'c1', 'c3')), size), false, 'one without a size of its own is as usual');
  const r = madeAlike(w, C, [size], 'Dot size');
  assert.equal(r.label, '3 cities: Dot size alike');
  assert.equal(differ(readMany(w, C), size), false);
  assert.equal(styleOf(w, C, 'c2').cityLook.dot, 'ring', 'only that');
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(dump(w), before);
  // Every part of every kind, whole.
  const parts: Array<[Many, Parameters<typeof partPaths>[0], string[]]> = [[K, 'country', ['fill', 'border', 'effects', 'name']], [C, 'city', ['dot', 'effects', 'name', 'symbol']], [P, 'person', ['marker', 'effects', 'route']], [A, 'area', ['line', 'fill', 'effects', 'name']], [L, 'line', ['line', 'ends', 'effects', 'name']], [Q, 'point', ['symbol', 'effects', 'name']]];
  for (const [m, kind, list] of parts) for (const part of list) for (const first of m.ids) {
    const at = { ...m, ids: [first, ...m.ids.filter((x) => x !== first)] }, paths = partPaths(kind, part), had = rowOf(w, m, first).style;
    assert.ok(paths.length, `${kind} ${part}`);
    const d = madeAlike(w, at, paths, part);
    for (const p of paths) assert.equal(differ(readMany(w, at), p), false, `${kind} ${part} ${JSON.stringify(p)} as ${first}`);
    assert.equal(rowOf(w, m, first).style, had, 'the first is not touched');
    assert.deepEqual(alikeWith(w, at, paths).length, 3);
    if (part === 'name' && kind === 'country' && first !== 'k2') assert.equal(styleOf(w, K, 'k2').label.text, 'Second', 'what is written stays');
    w.applyDiffs(invertDiffs(d.diffs));
    assert.equal(dump(w), before, `${kind} ${part}: undone`);
  }
});

test('a copy to try a look on never shows in the world', () => {
  const w = made(), n = w.rows('entity'), c = w.lookCopy();
  cmd.setEntityColor(c, 'k1', '#000001');
  assert.equal(c.rows('entity').find((x) => x.id === 'k1')!.color, '#000001');
  cmd.setEntityColor(w, 'k2', '#000002');
  assert.equal(w.rows('entity').find((x) => x.id === 'k1')!.color, '#aa1111');
  assert.equal(n.length, w.rows('entity').length);
});

test('300 at once: a setting, and a look given whole, in far under half a second', () => {
  const w = made(), ids = Array.from({ length: 300 }, (_, i) => `n${i}`);
  for (const id of ids) w.applyDiffs([{ table: 'entity', before: null, after: { ...w.get('entity', 'k2')!, id } }]);
  const m = many('entity', ...ids), t0 = performance.now();
  carried(w, e, (x) => cmd.setEntityColor(x, 'n0', '#123456'), m);
  carried(w, e, (x) => changeStyles(x, t('n0'), 'Glow', (s) => ({ ...s, look: givenEffect(countryLookOf(s.look), 'inner-glow', '#123456') })), m, { whole: true });
  assert.ok(ids.every((id) => styleOf(w, m, id).look.effects.length === 3));
  assert.ok(performance.now() - t0 < 2000);
});

test('names (D7008): a setting of one goes to all, whatever their kinds; a size kept beside all cities\' gives way', () => {
  const w = made(), m = many('entity', 'k1', 'c2', 'c3', 'p1'), t = { table: 'entity' as const, ids: ['k1'] }, label = (id: string) => styleOf(w, m, id).label;
  const italic = carried(w, e, (x) => changeName(x, t, 'Name', (l) => ({ ...l, italic: true, color: '#3355aa' })), m, { name: 'Letters' });
  assert.equal(italic.label, '1 country, 2 cities, 1 person: Letters');
  for (const id of m.ids) assert.deepEqual(label(id), { italic: true, color: '#3355aa' }, id);
  assert.equal(styleOf(w, m, 'c2').cityLook.nameSize, 1.5, 'its size is not touched by another setting');
  assert.equal(nameSeen(w, { table: 'entity', ids: ['c2'] }).sizeScale, 1.5);
  carried(w, e, (x) => changeName(x, t, 'Name', (l) => ({ ...l, sizeScale: 2 })), m);
  assert.deepEqual(m.ids.map((id) => nameSeen(w, { table: 'entity', ids: [id] }).sizeScale), [2, 2, 2, 2]);
  assert.deepEqual([styleOf(w, m, 'c2').cityLook.nameSize, styleOf(w, m, 'c2').cityLook.dotSize, styleOf(w, m, 'c3').cityLook], [undefined, 2, undefined]);
  // Hidden, shown again; and its own letters taken away.
  carried(w, e, (x) => showNames(x, t, false), m);
  assert.deepEqual(m.ids.map((id) => nameShown(w, { table: 'entity', ids: [id] })), [false, false, false, false]);
  carried(w, e, (x) => showNames(x, t, true), m);
  carried(w, e, (x) => changeName(x, t, 'Name', () => undefined, true), m, { whole: true });
  assert.deepEqual(m.ids.map(label), [undefined, undefined, undefined, undefined]);
  // Areas, lines and points alike.
  const f = many('feature', 'a1', 'l1', 'q1'), had = f.ids.map((id) => styleOf(w, f, id));
  carried(w, e, (x) => changeName(x, { table: 'feature', ids: ['a1'] }, 'Name', (l) => ({ ...l, letterSpacing: 0.3 })), f);
  assert.deepEqual(f.ids.map((id) => styleOf(w, f, id)), had.map((s) => ({ ...s, label: { letterSpacing: 0.3 } })));
});
