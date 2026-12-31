// The tools that draw on a galaxy's 2D map by hand (D3060), and the grid of sectors as its designs draw it (D3059): where the
// tools are offered and in what words, whose ground a place is, between which two powers a line runs; the grid's lines and codes.
// docs/research/galaxy-map-2d/PLAN.md part 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as cmd from '../src/domain/commands.ts';
import { DEFAULT_GALAXY } from '../src/space/galaxy.ts';
import { newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { type MapGrounds, mapGrounds, powerAt, twoBeside } from '../src/space/galaxy-map-borders.ts';
import type { Marked } from '../src/space/galaxy-map-design.ts';
import { DESIGNS } from '../src/space/galaxy-map-designs.ts';
import { gridCodes, gridLines, sight } from '../src/space/galaxy-map-grid.ts';
import { layNames } from '../src/space/galaxy-map-names.ts';
import { codeOf, type MapSectors, middleOf, type SectorGrid, sectorOf, sectorsOf } from '../src/space/galaxy-map-sectors.ts';
import { moreOf } from '../src/space/galaxy-map-states.ts';
import { DEFAULT_SKY } from '../src/space/sky-look.ts';
import { drawnOn, handKeysOf, HAND_TOOLS, toolForKey, toolsFor } from '../src/ui/tools.ts';
import { World } from '../src/world-model/world.ts';

const R = 60000, GRIDS: SectorGrid[] = [{ kind: 'rings', size: 10000, wedges: 12 }, { kind: 'squares', size: 10000 }, { kind: 'hexes', size: 10000 }];

test('the brush, the shape and the treaty line are offered on a galaxy seen as its 2D map, in words of their own; elsewhere all is as it was', () => {
  const world = new World(); cmd.seedProject(world, 'Tools'); const lands = world.all('map_space')[0].id, galaxy = cmd.createSpaceMap(world, 'Galaxy', 'galaxy', undefined, { ...DEFAULT_GALAXY, ...newMilkyWay() }).result as string, stars = cmd.createSpaceMap(world, 'Stars', 'nearby').result as string, ids = (space: string): string[] => toolsFor(world, space, 'history').map((t) => t.id), before = [lands, galaxy, stars].map(ids), said = toolsFor(world, lands, 'history');
  assert.ok(HAND_TOOLS.every((t) => !before[1].includes(t) && !before[2].includes(t)), 'in 3D there is nothing to draw on'); assert.ok(before[0].includes('lasso') && !before[0].includes('treaty'));
  const was = drawnOn.galaxy; drawnOn.galaxy = (id) => id === galaxy; try {
    assert.deepEqual(ids(galaxy).filter((t) => !before[1].includes(t)).sort(), [...HAND_TOOLS].sort()); assert.deepEqual([lands, stars].map(ids), [before[0], before[2]]); assert.deepEqual(toolsFor(world, lands, 'history'), said, 'the maps of lands keep their words');
    const here = toolsFor(world, galaxy, 'history'); assert.match(here.find((t) => t.id === 'lasso')!.hint, /power/); assert.doesNotMatch(here.filter((t) => HAND_TOOLS.includes(t.id)).map((t) => t.hint).join(' '), /countr|land/i); assert.ok(HAND_TOOLS.every((t) => handKeysOf(t, galaxy)) && HAND_TOOLS.every((t) => handKeysOf(t, lands) === null) && handKeysOf('lanes', galaxy) === null);
    assert.deepEqual(toolsFor(world, galaxy, 'map').filter((t) => HAND_TOOLS.includes(t.id)), [], 'History alone has them'); assert.equal(toolForKey('l', world, galaxy, 'history')?.id, 'treaty'); assert.notEqual(toolForKey('l', world, lands, 'history')?.id, 'treaty');
  } finally { drawnOn.galaxy = was; }
});

test('whose ground a place is; a treaty line is between the two it runs beside', () => {
  // (three powers side by side, each 20 cells wide with one between them, the first at the left; a cell is 100 light-years)
  const field = (from: number): MapGrounds['grounds'][number] => { const nx = 60, ny = 40, f = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[j * nx + i] = Math.min(i - 20, 40 - i, j - 10, 30 - j) * 0.5; return { id: 'abc'[from], rings: [], area: 1, anchor: [0, 0], depth: 5, bbox: [0, 0, 1, 1], win: { i0: from * 21 - 20, j0: -20, nx, ny }, field: f } as never; };
  const g = { unit: 200, h: 0.5, grounds: [field(0), field(1), field(2)] } as unknown as MapGrounds;
  assert.deepEqual([1000, 3100, 5200, 9000, -500].map((x) => powerAt(g, x, 0)), ['a', 'b', 'c', null, null]); assert.equal(powerAt(null, 0, 0), null); assert.equal(powerAt(g, 1000, 5000), null, 'above them all');
  assert.deepEqual(twoBeside(g, [2050, -800, 2050, 800])!.sort(), ['a', 'b']); assert.deepEqual(twoBeside(g, [4150, 0])!.sort(), ['b', 'c']); assert.deepEqual(twoBeside(g, [2050, -800, 2050, 800, 2600, 900])!.sort(), ['a', 'b'], 'though it goes a little into one of them');
  assert.equal(twoBeside({ ...g, grounds: [g.grounds[0]] }, [0, 0, 1, 1]), null); assert.equal(twoBeside(null, [0, 0, 1, 1]), null);
});

test('a power\'s name stays by its systems when ground is painted for it elsewhere, unless it would be far smaller there; one that holds none has it on what is painted', () => {
  // (a realm of systems at the left, 26,000 light-years long, or a small one; a broad strip painted at the right, longer)
  const held = (n: number) => Array.from({ length: n * 5 }, (_, i) => ({ id: String(i), x: -46000 + (i % n) * 2600, y: -5200 + Math.floor(i / n) * 2600, power: 'a' })), hand = { layers: [{ id: 'g', who: 'a', parts: [{ p: [6000, 0, 50000, 0], r: 8000 }] }], lines: [] };
  const middle = (systems: ReturnType<typeof held>, home: boolean): { x: number; size: number } => {
    const grounds = mapGrounds(systems, 2200, [], { hand }), measure = (t: string, font: string): number => 0.56 * Number(/([\d.]+)px/.exec(font)![1]) * t.length;
    const { bent } = layNames({ scale: 1 / 90, turn: 0, radius: R, size: 1, signs: [], powers: [{ id: 'a', name: 'Aurel Reach', ...(home ? { home: systems.map((s) => [s.x, s.y] as const) } : {}) }], grounds, arms: [], lanes: [], ring: null, letters: DESIGNS[0].letters, measure }), [n] = bent; assert.equal(bent.length, 1);
    return { x: n.letters.reduce((q, l) => q + l.x, 0) / n.letters.length, size: n.size };
  };
  assert.ok(middle(held(11), false).x > 6000, 'the strip has the most room'); const own = middle(held(11), true); assert.ok(own.x > -47000 && own.x < -19000, `by its systems (${Math.round(own.x)})`); assert.ok(own.size > 0.55 * middle(held(11), false).size);
  assert.ok(middle(held(2), true).x > 6000, 'too small a realm for it'); assert.ok(middle([], false).x > 6000);
});

/** A canvas that notes what is drawn on it: the points of its lines, its arcs, its words with their places. */
function noting(): { ctx: Marked['ctx']; lines: Array<[number, number]>; arcs: Array<[number, number, number]>; words: Array<[string, number, number]> } {
  const lines: Array<[number, number]> = [], arcs: Array<[number, number, number]> = [], words: Array<[string, number, number]> = [], own: Record<string, unknown> = { moveTo: (x: number, y: number) => lines.push([x, y]), lineTo: (x: number, y: number) => lines.push([x, y]), arc: (x: number, y: number, r: number) => arcs.push([x, y, r]), fillText: (t: string, x: number, y: number) => words.push([t, x, y]), measureText: (t: string) => ({ width: 6 * t.length }) };
  return { ctx: new Proxy(own, { get: (o, k) => o[k as string] ?? (() => undefined), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as Marked['ctx'], lines, arcs, words };
}
const seen = (o: Partial<Marked> = {}): Marked & { lines: Array<[number, number]>; arcs: Array<[number, number, number]>; words: Array<[string, number, number]> } => { const n = noting(); return { scale: 0.0085, turn: 0, middle: [958, 559], width: 1916, height: 1118, size: 1, radius: R, few: false, ...o, ...n } as never; };

test('a grid of sectors: every design draws its lines only where they are in sight, and each code within its own sector, clear of what is taken and of the borders', () => {
  for (const g of GRIDS) for (const d of DESIGNS) for (const [scale, middle, turn] of [[0.0085, [958, 559], 0], [0.037, [400, 900], 0.6], [0.3, [-5000, 7000], -1.1]] as const) {
    const o = seen({ scale, middle: [...middle], turn }), what = `${d.id}, ${g.kind}, ${scale}`; gridLines(o, g, d.grid); assert.ok(o.lines.length + o.arcs.length > 0, what); for (const [x, y] of o.lines) assert.ok(x > -1200 && y > -1200 && x < 3200 && y < 2400, `${what}: a line goes on far out of sight (${x}, ${y})`); assert.ok(o.lines.length < 6000, `${what}: ${o.lines.length} points`);
    // (a border along x = 9,000 light-years; the upper left quarter of the picture is taken)
    const taken = (l: number, t: number): boolean => l < 700 && t < 400; gridCodes(o, g, d.grid, (l, t) => !taken(l, t), (x) => Math.abs(x - 9000)); assert.ok(scale > 0.1 || o.words.length > 3, `${what}: ${o.words.length} codes`);
    for (const [code, px, py] of o.words) { const dx = (px - middle[0]) / scale, dy = (py - middle[1]) / scale, x = dx * Math.cos(turn) + dy * Math.sin(turn), y = dx * Math.sin(turn) - dy * Math.cos(turn); assert.equal(codeOf(g, sectorOf(g, x, y), R), code, `${what}: ${code} stands in its own sector`); assert.ok(!taken(px - 12, py - 6), `${what}: ${code} stands on nothing`); }
  }
  // (sectors too small to be read have no codes; a small map none at all)
  const far = seen({ scale: 0.0008 }); gridCodes(far, GRIDS[1], DESIGNS[0].grid, () => true, () => 1e9); assert.equal(far.words.length, 0);
});

test('what of the rings is in sight: all of it where the middle is, else from the nearest to the farthest, and the bearings between', () => {
  const o = { middle: [958, 559] as const, width: 1916, height: 1118, turn: 0 }; assert.deepEqual(sight(o), { near: 0, far: Math.hypot(958, 559), from: 0, to: 2 * Math.PI });
  const right = sight({ ...o, middle: [-1000, 559] }); assert.equal(right.near, 1000); assert.ok(right.from < 0 && right.to > 0 && right.to - right.from < 1.2); for (const [x, y] of [[0, 0], [1916, 1118], [900, 300]]) { const a = Math.atan2(559 - y, x + 1000), r = Math.hypot(x + 1000, y - 559); assert.ok(a >= right.from - 1e-9 && a <= right.to + 1e-9 && r >= right.near && r <= right.far); }
});

test('the borders are asked for a grid only where they run along it; a map with nothing set asks for what it always did', () => {
  const look = (sectors?: MapSectors) => ({ ...DEFAULT_SKY, galaxyMap: { design: 'atlas', ...(sectors ? { sectors } : {}) } }), plain = JSON.stringify(moreOf(look() as never, null, R)); assert.equal(plain, '{}'); assert.equal(JSON.stringify(moreOf(look(GRIDS[0]) as never, null, R)), plain, 'a grid that is only seen'); assert.deepEqual(moreOf(look({ ...GRIDS[0], by: true }) as never, null, R).sectors, { grid: { ...GRIDS[0], by: true }, radius: R });
  for (const g of GRIDS) for (const c of sectorsOf(g, R)) assert.deepEqual(sectorOf(g, ...middleOf(g, c)), c);
});
