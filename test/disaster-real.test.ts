// The Realistic look of every kind of disaster but the nuclear strike (D13007, the overhaul's step 5, part B): what it
// is made of and its true sizes, its seconds and its days; how a plan shows it; that a set's members keep to the sizes
// chosen; what a slow one is on the screen when it is placed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDisaster, defaultLook, DISASTERS, type DisasterId, type DisasterLook } from '../src/domain/disasters.ts';
import { gregorian } from '../src/core-time/index.ts';

const real = (id: DisasterId, more: Partial<DisasterLook> = {}): DisasterLook => ({ ...defaultLook(id), appearance: 'realistic', ...more });
async function project() {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const world = new World();
  return { world, cmd, spaceId: cmd.seedProject(world, 'Realistic').result.spaceId, t: gregorian.fromCivil({ year: 2031, month: 3, day: 14 }) };
}

test('a set\'s least and largest take their sizes from the same condition, though a great one has more of them (a wave round the world)', async () => {
  const { world, cmd, spaceId, t } = await project();
  const { disasterThings } = await import('../src/domain/disaster-things.ts');
  for (const [kind, least, most] of [['volcano', 3, 6], ['volcano', 5, 8], ['meteor', 500, 2000], ['earthquake', 5.5, 8.5], ['wildfire', 5, 80], ['flood', 50, 700], ['accident', 500, 9000]] as const) for (const appearance of ['symbol', 'realistic'] as const) {
    const id = cmd.addDisasterScatter(world, { spaceId, disaster: kind, least, most, path: [[20, 45]], widthKm: 500, count: 40, spreadDays: 0, t, seed: 3, look: { ...real(kind), appearance } }).result;
    const th = [...disasterThings(world).values()].find((x) => x.eventId === id)!, hi = planDisaster(kind, most, 90, { ...real(kind), appearance }), lo = planDisaster(kind, least, 90, { ...real(kind), appearance });
    assert.ok(th.parts.length > 0, `${kind}: its conditions are there`);
    for (const p of th.parts) {
      const same = (plan: typeof hi) => plan.sources.find((s) => s.type === p.type && p.name.toLowerCase().endsWith(s.name.toLowerCase()))?.source.radiusKm, sc = p.source.scatter!;
      const largest = p.source.radiusKm * sc.reach[1], smallest = p.source.radiusKm * sc.reach[0];
      if (same(hi) !== undefined) assert.ok(Math.abs(largest / same(hi)! - 1) < 1e-3, `${kind}, ${p.name}: the largest reaches ${same(hi)} km, not ${largest}`);
      if (same(lo) !== undefined) assert.ok(Math.abs(smallest / same(lo)! - 1) < 1e-3, `${kind}, ${p.name}: the least reaches ${same(lo)} km, not ${smallest}`);
    }
  }
});
