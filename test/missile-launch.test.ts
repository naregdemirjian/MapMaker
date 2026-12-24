// The plain way by hand (D13010): lines drawn as missiles have no flight, so they are never seen; launched, each flies
// from its first point to its last and can end in a strike there, with its name, its look and its colour kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian } from '../src/core-time/index.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { launchMissiles, missileFlies, setMissileLooks } from '../src/domain/missile-look-commands.ts';
import { missilesOn } from '../src/domain/missile-looks.ts';
import { disasterThings } from '../src/domain/disaster-things.ts';
import { defaultLook, strikeLook } from '../src/domain/disasters.ts';

const T = (h: number, m = 0) => gregorian.fromCivil({ year: 2156, month: 5, day: 1, hour: h, minute: m });
function drawn() {
  const world = new World(), { spaceId } = cmd.seedProject(world, 'Test').result;
  const layer = cmd.createLayer(world, spaceId, 'Missiles', 'line').result as string;
  const ids = [[[30, 50], [20, 51], [10, 52]], [[31, 48], [2.3, 48.9]]].map((line, i) => cmd.createFeature(world, { layerId: layer, name: `M ${i + 1}`, parts: [line as Array<[number, number]>], mode: { kind: 'change', t: T(9) }, style: { look: 'missile', missile: 'symbol', color: '#ff0000' } as never }).result as string);
  return { world, spaceId, layer, ids };
}

test('a missile drawn by hand has no flight; launched it flies from its first point to its last, its look kept', () => {
  const { world, spaceId, layer, ids } = drawn();
  assert.deepEqual(ids.map((id) => missileFlies(world, id)), [false, false]);
  setMissileLooks(world, [ids[0]], { missile: 'realistic' });
  const made = launchMissiles(world, ids, { t: T(10), minutes: 30 }).result;
  assert.equal(made.length, 2);
  assert.ok(ids.every((id) => !world.get('feature', id)), 'the drawn lines gave way');
  const now = missilesOn(world, spaceId);
  assert.deepEqual(now.map((m) => [m.name, m.look, missileFlies(world, m.id)]), [['M 1', 'realistic', true], ['M 2', 'symbol', true]]);
  assert.match(world.get('feature', made[1])!.style, /#ff0000/);
  const engine = new Engine(world);
  assert.equal(engine.featuresAt(layer, T(9, 59)).length, 0, 'not before the launch');
  const mid = engine.featuresAt(layer, T(10, 15));
  assert.ok(mid.length === 2 && mid.every((f) => f.progress! > 0.3 && f.progress! < 0.7), 'half way after a quarter of an hour');
  const p = mid.find((f) => f.feature === made[0])!.parts[0];
  assert.deepEqual([Math.round(p[0]), Math.round(p[1])], [30, 50]);
  assert.equal(disasterThings(world).size, 0, 'no strike unless asked for');
  assert.throws(() => launchMissiles(world, made, { t: T(11), minutes: 30 }), /already fly/);
});

test('launched to end in strikes: a strike as any other where each lands, as it lands; the missiles without their ring', () => {
  const { world, ids } = drawn();
  const look = strikeLook({ ...defaultLook('nuclear'), ground: 'nature', ways: 4 }, 'realistic');
  const made = launchMissiles(world, ids, { t: T(10), minutes: 20, yieldKt: 300, strikeLook: look }).result;
  const things = [...disasterThings(world).values()];
  assert.deepEqual(things.map((t) => [t.kind, t.size, t.look?.appearance, t.at.map((v) => Math.round(v * 10) / 10)]).sort(), [['nuclear', 300, 'realistic', [10, 52]], ['nuclear', 300, 'realistic', [2.3, 48.9]]].sort());
  assert.ok(things.every((t) => t.t && gregorian.toCivil(t.t).hour === 10 && gregorian.toCivil(t.t).minute === 20));
  assert.ok(made.every((id) => /"ring":false/.test(world.get('feature', id)!.style)));
});
