// Dust placed by hand (D6020): a region of the kind "Dust cloud". What can be proved without a picture: the kind
// is kept in a project and read back, it has settings of its own, every look has a colour for it, and its mask
// follows a long thin outline. (The pictures: `e2e/star-space-clouds.e2e.ts`.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { World } from '../src/world-model/world.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import { routeScene, REGION_KINDS, insideOutline } from '../src/world-model/routes.ts';
import { FIELD } from '../src/star-look/fields.ts';
import { THEMES } from '../src/star-look/themes.ts';
import { parseLook, resolveLook, withValues } from '../src/star-look/look.ts';
import { REGION_CLOUD, SPACE_ITEM_DEFAULTS, regionFieldFor } from '../src/star-look/space-fields.ts';
import { regionMask, slimSize, cloudSizeOf, cloudEdge, cloudTint, CLOUD_AMOUNT, type RegionMask } from '../src/star-look/space-math.ts';

test('the kind "Dust cloud": made as any region, kept in a project and read back, with its name and dates', () => {
  assert.deepEqual(REGION_KINDS.map((k) => k[0]), ['nebula', 'dust', 'hazard', 'rift', 'zone']);
  assert.equal(REGION_KINDS.find((k) => k[0] === 'dust')![1], 'Dust cloud');
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-dust-'));
  const regs: ProjectRegistry[] = [];
  try {
    const reg = new ProjectRegistry(dir); regs.push(reg);
    const info = reg.create('With dust');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r; };
    const spaceId = save(cmd.createStarMap(world, 'Nearby stars')).result;
    const [a, b] = save(cmd.addStars(world, spaceId, [{ x: 0, y: 0, name: 'One' }, { x: 5, y: 0, name: 'Two' }])).result;
    const drawn = save(cmd.addRegion(world, spaceId, { kind: 'dust', points: [[2, 2], [9, 2], [9, 6], [2, 6]], name: 'Ash Drift' }));
    assert.match(drawn.label, /dust cloud/i);
    const wrapped = save(cmd.addRegion(world, spaceId, { kind: 'dust', stars: [a, b], margin: 2, name: 'The Shroud' })).result;
    reg.closeAll();
    const reg2 = new ProjectRegistry(dir); regs.push(reg2);
    const w2 = World.fromSnapshot(reg2.get(info.id).snapshot());
    const regions = routeScene(w2, spaceId).regions;
    assert.deepEqual(regions.map((r) => [r.kind, r.name]).sort(), [['dust', 'Ash Drift'], ['dust', 'The Shroud']]);
    assert.equal(regions.find((r) => r.id === wrapped)!.margin, 2);
    assert.equal(regions.find((r) => r.id === drawn.result)!.points!.length, 4);
  } finally {
    for (const r of regs) r.closeAll();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a dust cloud’s own settings: amount, softness, raggedness, arrangement; a colour of its own only where one was given', () => {
  assert.deepEqual(REGION_CLOUD.dust, ['region.strength', 'region.soft', 'region.ragged', 'region.seed']);
  assert.ok(regionFieldFor('region.soft', 'dust') && !regionFieldFor('region.soft', 'nebula') && !regionFieldFor('region.glow', 'dust') && regionFieldFor('region.colour', 'dust'));
  const f = FIELD.get('region.soft')!;
  assert.ok(f.itemOnly && f.per === 'region' && SPACE_ITEM_DEFAULTS['region.soft'] === 1 && f.min === 0 && f.max === 2);
  const base = parseLook({ theme: 'deep-space' });
  const look = resolveLook(withValues(withValues(base, { level: 'region', id: 'd1' }, { 'region.soft': 0.4, 'region.strength': 1.6 }), { level: 'region', id: 'd2' }, { 'region.colour': '#a05030' }));
  assert.deepEqual([look.cloud('d1').soft, look.cloud('d1').strength, look.cloud('d2').soft, look.cloud('other').soft], [0.4, 1.6, 1, 1]);
  assert.deepEqual([look.regionOwnColour('d1'), look.regionOwnColour('d2'), look.regionOwnColour('other')], ['', '#a05030', '']);
  // The look's dust at nothing leaves the drawn clouds as they are: a cloud's amount is its own.
  const none = resolveLook(withValues(base, { level: 'map' }, { 'dust.amount': 0 }));
  assert.deepEqual([none.num('dust.amount'), none.cloud('d1').strength], [0, 1]);
  assert.ok(CLOUD_AMOUNT > 0);
  assert.match(FIELD.get('dust.amount')!.hint!, /only the clouds you drew yourself/);
});

test('every look has a colour for a dust cloud, its own and not its nebula’s', () => {
  for (const t of THEMES) {
    const look = resolveLook(parseLook({ theme: t.id }));
    const dust = look.region('x', 'dust').colour, nebula = look.region('x', 'nebula').colour;
    assert.match(dust, /^#[0-9a-f]{6}$/i, t.id);
    assert.notEqual(dust.toLowerCase(), nebula.toLowerCase(), t.id);
    // Duller than the nebula: less colour in it (the spread between its strongest and weakest channel).
    const spread = (hex: string) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return (Math.max(...v) - Math.min(...v)) / Math.max(1, Math.max(...v)); };
    assert.ok(spread(dust) < spread(nebula) + 1e-9, `${t.id}: ${dust} is duller than ${nebula}`);
    assert.equal(look.region('mine', 'dust').colour, dust);
  }
});

const at = (m: RegionMask, x: number, y: number): number => m.data[Math.min(m.rows - 1, Math.floor(((y - m.y) / m.h) * m.rows)) * m.cols + Math.min(m.cols - 1, Math.floor(((x - m.x) / m.w) * m.cols))];

test('a long thin dust cloud stays whole: its mask goes by its width, a round one’s as before', () => {
  // A square: nothing changes (the width of a square is its side).
  const sq: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.ok(Math.abs(slimSize(100, 40) - 8.8625) < 1e-3 && slimSize(100, 0) === 10);
  const a = regionMask(sq)!, b = regionMask(sq, 96, false)!;
  assert.deepEqual([a.cols, a.rows, a.size, Array.from(a.data.slice(0, 500))], [b.cols, b.rows, b.size, Array.from(b.data.slice(0, 500))]);
  // A ribbon 60 long and 3 wide: by its area it would be blurred to a faint smear, by its width it is whole along its middle.
  const ribbon: [number, number][] = [[0, 0], [60, 0], [60, 3], [0, 3]];
  const plain = regionMask(ribbon)!, slim = regionMask(ribbon, 96, true)!;
  assert.ok(slim.size < 5.5 && plain.size > 13, `${slim.size} against ${plain.size}`);
  assert.ok(slim.cols <= 288 && slim.rows <= 288);
  for (const x of [5, 20, 30, 45, 55]) assert.ok(at(slim, x, 1.5) > 0.7, `whole along its middle at ${x}: ${at(slim, x, 1.5)}`);
  assert.ok(at(plain, 30, 1.5) < at(slim, 30, 1.5) - 0.2);
  assert.ok(at(slim, 30, -3) < 0.02 && at(slim, 30, 6) < 0.02, 'and nothing well outside it');
  assert.ok(insideOutline(30, 1.5, ribbon) && !insideOutline(30, 5, ribbon));
});

test('the clouds inside a dust cloud suit its size; softness widens its edge; its own colour tints and never puts it out', () => {
  assert.deepEqual([cloudSizeOf(100, 24), cloudSizeOf(10, 24), cloudSizeOf(1, 24), cloudSizeOf(100, 0.2)], [24, 9, 1.5, 1.5]);
  const [a0, a1] = cloudEdge(0), [b0, b1] = cloudEdge(1), [c0, c1] = cloudEdge(2), [d0, d1] = cloudEdge(9);
  assert.ok(a1 - a0 < b1 - b0 && b1 - b0 < c1 - c0 && a0 > 0 && c0 > -0.1 && a1 > a0);
  assert.deepEqual([d0, d1], [c0, c1]);
  assert.ok(Math.abs((b0 + b1) / 2 - (a0 + a1) / 2) < 1e-9, 'the edge stays where it is');
  assert.deepEqual(cloudTint(''), [0, 0, 0]);
  assert.deepEqual(cloudTint('#000000'), [0, 0, 0]);
  const red = cloudTint('#c04020'), grey = cloudTint('#808080');
  assert.ok(red[0] > red[1] && red[1] > red[2] && red[2] > -0.6, 'a red cloud keeps some of every colour');
  assert.ok(Math.abs(grey[0] - grey[1]) < 1e-9 && Math.abs(grey[1] - grey[2]) < 1e-9);
});
