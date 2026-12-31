// How each design of a galaxy's 2D map is set (D3063): what a control may be, what is kept of it, and which systems show when.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DESIGNS, designOf } from '../src/space/galaxy-map-designs.ts';
import { knobsIn } from '../src/space/galaxy-map-ground.ts';
import { asItIs, grownAt, lookKey, lookOf, mapLooksOf, saysKnob, shareShown, withKnob } from '../src/space/galaxy-map-look.ts';

test('every design: its controls are told apart, each begins at its own best, and what the design writes for the card asks for no other', () => {
  for (const d of DESIGNS) {
    const keys = d.knobs.map((k) => k.key), look = lookOf(d, null); assert.equal(new Set(keys).size, keys.length, d.name); assert.equal(new Set(d.knobs.map((k) => k.name)).size, keys.length, `${d.name}: two of one name`);
    for (const k of ['systems', 'soon', 'names', 'galaxy', 'powers']) assert.ok(keys.includes(k), `${d.name}: ${k}`); for (const k of knobsIn(d.ground)) assert.ok(keys.includes(k), `${d.name} asks for ${k}`);
    for (const k of d.knobs) { assert.ok(k.best >= (k.least ?? 0) && k.best <= (k.most ?? 1), `${d.name}, ${k.name}: its best is out of its reach`); assert.ok(k.name.length <= 26 && k.hint.length > 10, `${d.name}: ${k.name}`); assert.equal(look[k.key], k.best); assert.ok(saysKnob(k, k.best)); }
  }
});

test('what is set is kept for that design alone, and only that; back at its best nothing is', () => {
  const a = DESIGNS[1], b = DESIGNS[4], best = lookOf(a, null).systems, other = best > 0.5 ? 0.1 : 0.9; let set = withKnob(null, a, 'systems', other); assert.deepEqual(set, { [a.id]: { systems: other } });
  assert.equal(lookOf(a, set).systems, other); assert.deepEqual(lookOf(b, set), lookOf(b, null)); assert.equal(asItIs(a.id, set), false); assert.equal(asItIs(b.id, set), true); assert.notEqual(lookKey(a, set), lookKey(a, null)); assert.equal(lookKey(b, set), lookKey(b, null));
  set = withKnob(set, b, 'galaxy', 0.5); set = withKnob(set, a, 'names', 1); assert.deepEqual(set, { [a.id]: { systems: other, names: 1 }, [b.id]: { galaxy: 0.5 } });
  assert.deepEqual(withKnob(withKnob(set, a, 'systems', best), a, 'names'), { [b.id]: { galaxy: 0.5 } }, 'the design\'s own best is not kept, nor what is taken back'); assert.deepEqual(withKnob(set, b), { [a.id]: { systems: other, names: 1 } }, 'all as the design has it'); assert.equal(withKnob({ [b.id]: { galaxy: 0.5 } }, b), undefined, 'nothing set: nothing kept');
});

test('what is kept is made whole when it is read, and no control goes beyond its reach', () => {
  assert.equal(mapLooksOf(null), undefined); assert.equal(mapLooksOf([1]), undefined); assert.equal(mapLooksOf({ atlas: {} }), undefined);
  assert.deepEqual(mapLooksOf({ atlas: { systems: 0.5, names: 'x', galaxy: NaN, 'a b': 1 }, 'No such name!': { systems: 1 }, relief: 3, later: { shine: 7 } }), { atlas: { systems: 0.5 }, later: { shine: 7 } }, 'of a design or a control there is not yet: kept as it is');
  const d = designOf('command'), l = lookOf(d, { command: { systems: 9, galaxy: -2, figures: 99, unknown: 1 } }); assert.equal(l.systems, 1); assert.equal(l.galaxy, 0); assert.equal(l.figures, d.knobs.find((k) => k.key === 'figures')!.most); assert.equal('unknown' in l, false);
});

test('single systems: the share set shows in the whole view, all of them from the nearness set on, and none goes again as the map is brought nearer', () => {
  for (const systems of [0, 0.25, 0.8, 1]) for (const soon of [0.5, 2, 5]) {
    const look = { systems, soon }; assert.equal(shareShown(look, 0), systems >= 1 ? 1 : systems); assert.equal(shareShown(look, soon), 1); assert.equal(shareShown(look, soon + 3), 1); assert.equal(shareShown(look, 0.05), systems, 'a map a little nearer is the whole galaxy still');
    let was = -1; for (let z = 0; z <= soon + 0.01; z += 0.05) { const now = shareShown(look, z); assert.ok(now >= was - 1e-12, `${systems}, ${soon}: fewer at ${z}`); was = now; }
  }
  // (one that has come in is whole; one whose turn has not come is not there)
  for (const at of [0.01, 0.4, 0.99]) { assert.equal(grownAt(at, 0), 0); assert.equal(grownAt(at, 1), 1); assert.ok(grownAt(at, at + 0.2) >= 1 || at + 0.2 > 1); }
});
