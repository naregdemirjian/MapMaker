// (D4027) The Planet Studio's gases: set to what they are, the description is the same to the last byte; never more than
// the whole air together; what follows from them (warmth, the methane haze); how a change of them is named.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { definitionProblems, newDefinition, PRESETS, type PresetId } from '../src/planet/model/definition.ts';
import { derive, opticalDepth } from '../src/planet/model/physics.ts';
import { settingsChanged } from '../src/planet/why.ts';
import { inventedAir, methaneHaze } from '../src/globe3d/air.ts';
import { GAS_LEAST, nitrogenOf, setGas, type Gas } from '../src/ui/planet-air.ts';

const GASES: Gas[] = ['co2', 'ch4', 'o2', 'ar'];

test('every kind of world: each gas set to what it is leaves its description as it was, to the last byte', () => {
  for (const id of Object.keys(PRESETS) as PresetId[]) {
    const d = newDefinition(id, 5), was = JSON.stringify(d);
    for (const g of GASES) setGas(d, g, d.atmosphere[g]);
    assert.equal(JSON.stringify(d), was, id);
    // Changed and set back again: the same too.
    for (const g of GASES) { const v = d.atmosphere[g]; setGas(d, g, 0.01); setGas(d, g, v); }
    assert.equal(JSON.stringify(d), was, `${id}, there and back`);
  }
});

test('the gases are never more than the whole air: one goes up as far as the others leave room, and moves none of them', () => {
  const d = newDefinition('earthlike');
  setGas(d, 'co2', 0.97);
  assert.ok(Math.abs(d.atmosphere.co2 - (1 - 0.2095 - 0.0093 - 1.9e-6)) < 1e-12);
  assert.deepEqual([d.atmosphere.o2, d.atmosphere.ar, d.atmosphere.ch4], [0.2095, 0.0093, 1.9e-6]);
  assert.ok(nitrogenOf(d) < 1e-12); assert.deepEqual(definitionProblems(d), []);
  setGas(d, 'ch4', 0.5);
  assert.ok(d.atmosphere.ch4 < 1e-5, 'no room for more');
  // Any order, any amounts.
  let seed = 7;
  const lot = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) { setGas(d, GASES[Math.floor(lot() * 4)], 10 ** (-8 + 8 * lot())); assert.deepEqual(definitionProblems(d), []); assert.ok(nitrogenOf(d) >= 0 && nitrogenOf(d) <= 1); }
});

test('the slider\'s lowest place is none; what was typed is kept', () => {
  const d = newDefinition('earthlike');
  setGas(d, 'o2', GAS_LEAST); assert.equal(d.atmosphere.o2, 0);
  setGas(d, 'ch4', 1200 / 1e6); assert.equal(d.atmosphere.ch4, 0.0012);
  setGas(d, 'o2', 209500 / 1e6); assert.equal(d.atmosphere.o2, 0.2095);
  assert.deepEqual(settingsChanged(newDefinition('earthlike'), d).map((c) => c.name), ['Methane']);
  setGas(d, 'o2', 0); setGas(d, 'ar', 0.02);
  assert.deepEqual(settingsChanged(newDefinition('earthlike'), d).slice(1), [{ name: 'Oxygen', before: '21.0 %', after: 'none' }, { name: 'Argon', before: '0.930 %', after: '2.0 %' }]);
});

test('what follows: methane warms; without oxygen it makes the globe\'s orange haze, with it none', () => {
  const d = newDefinition('earthlike'), hold = opticalDepth(d, 288).total;
  setGas(d, 'ch4', 0.001);
  assert.ok(opticalDepth(d, 288).total > hold + 0.3);
  const haze = () => methaneHaze(d.atmosphere, d.atmosphere.pressureBar);
  assert.equal(haze(), 0, 'with the Earth\'s oxygen');
  setGas(d, 'o2', GAS_LEAST);
  assert.ok(haze() > 0.99, `without: ${haze()}`);
  const a = d.atmosphere, air = (gases: typeof a) => inventedAir(a.pressureBar, 1, 8.5, a.pressureBar * gases.o2, { gases });
  assert.notDeepEqual(air(a), air(newDefinition('earthlike').atmosphere));
  // Argon alone changes no warmth, but how high the air reaches.
  const e = newDefinition('earthlike'), was = derive(e); setGas(e, 'ar', 0.5);
  assert.equal(opticalDepth(e, 288).total, hold);
  assert.ok(derive(e).air.scaleHeightKm < was.air.scaleHeightKm);
});
