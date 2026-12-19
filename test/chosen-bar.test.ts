// (flatcity-42, D574) The small bar beside what is chosen on a flat map: under it, or over it when there is no room;
// never off the map; the kind it offers is the one the settings' kind chooser sets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barPlace, kindOf, BAR_TURN } from '../src/ui/chosen-bar.ts';
import type { Thing } from '../src/domain/flat.ts';

test('the bar stands under what is chosen, over it near the foot of the map, and inside the map', () => {
  assert.deepEqual(barPlace([400, 300, 500, 360], 1600, 1000, 200), { middle: 450, top: 378 });
  // (Near the foot: above the thing and its turn handle.)
  const up = barPlace([400, 900, 500, 980], 1600, 1000, 200);
  assert.ok(up.top + 30 < 900 - 25, `over it (${up.top})`);
  // (At the left edge, or larger than the map: kept inside.)
  assert.equal(barPlace([-300, 100, 20, 200], 1600, 1000, 200).middle, 104);
  const big = barPlace([-100, -100, 2000, 1200], 1600, 1000, 200);
  assert.ok(big.top >= 4 && big.top + 30 <= 996 && big.middle - 100 >= 4);
  assert.equal(BAR_TURN, 15);
});

test('the kind offered is the road\'s class, the land\'s cover, the building\'s class, the name\'s kind; none for others', () => {
  const t = (kind: Thing['kind'], props: Record<string, unknown>) => ({ id: 'x', kind, props, geom: [0, 0, 1, 1], name: '', layer: 'l' }) as unknown as Thing;
  assert.equal(kindOf(t('road', { cls: 'street' }))?.prop, 'cls');
  assert.equal(kindOf(t('area', {}))?.prop, 'cover');
  assert.equal(kindOf(t('building', {}))?.block, 'building');
  assert.equal(kindOf(t('name', {}))?.prop, 'nk');
  assert.equal(kindOf(t('symbol', {})), null);
  assert.equal(kindOf(t('river', {})), null);
});
