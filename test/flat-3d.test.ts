// A flat map as a 3D file and as an OpenStreetMap file (D425).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, addLevel, type NewThing } from '../src/domain/flat.ts';
import { applyRecipe, heightsOf, heightAt } from '../src/domain/flat-ground.ts';
import { flatGltf, earClip, UNKNOWN_HEIGHT } from '../src/domain/flat-3d.ts';
import { flatOsm } from '../src/domain/flat-osm.ts';

const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
const THINGS: NewThing[] = [
  { kind: 'building', name: 'The hall', props: { cls: 'hall', height: 20 }, geom: rect(0, 0, 10, 10) },
  { kind: 'building', props: { cls: 'house' }, geom: [30, 0, 30, 10, 40, 10, 40, 5, 35, 5, 35, 0] }, // clockwise, an L
  { kind: 'building', props: { cls: 'house', floors: 3, built: 1900 }, geom: rect(60, 0, 70, 10) },
  { kind: 'road', name: 'High Street', props: { cls: 'street', straight: true }, geom: [-50, -20, 100, -20] },
  { kind: 'road', props: { cls: 'wall', height: 6 }, geom: [-50, 40, 0, 40, 0, 80] },
  { kind: 'area', props: { cover: 'park' }, geom: rect(-80, -80, -40, -40) },
  { kind: 'lake', name: 'The pond', props: {}, geom: rect(50, 50, 80, 80) },
  { kind: 'name', name: 'Old Town', props: { cls: 'district' }, geom: [5, 5] },
];
function town(ground: boolean) {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 400, height: 400, ground }).result;
  if (ground) applyRecipe(w, sp, 'hills', 2, 30);
  addThings(w, sp, THINGS, 'A town');
  return { w, sp };
}
/** The file's meshes with their numbers read back out of its buffer. */
function read(text: string) {
  const g = JSON.parse(text);
  const buf = Buffer.from(String(g.buffers[0].uri).split(',')[1], 'base64');
  assert.equal(buf.length, g.buffers[0].byteLength);
  const floats = (a: number) => { const ac = g.accessors[a], bv = g.bufferViews[ac.bufferView]; return new Float32Array(buf.buffer.slice(buf.byteOffset + bv.byteOffset, buf.byteOffset + bv.byteOffset + bv.byteLength)); };
  const ints = (a: number) => { const ac = g.accessors[a], bv = g.bufferViews[ac.bufferView]; return new Uint32Array(buf.buffer.slice(buf.byteOffset + bv.byteOffset, buf.byteOffset + bv.byteOffset + bv.byteLength)); };
  const meshes = new Map<string, { pos: Float32Array; nor: Float32Array; idx: Uint32Array; min: number[]; max: number[] }>();
  for (const m of g.meshes) { const p = m.primitives[0]; meshes.set(m.name, { pos: floats(p.attributes.POSITION), nor: floats(p.attributes.NORMAL), idx: ints(p.indices), min: g.accessors[p.attributes.POSITION].min, max: g.accessors[p.attributes.POSITION].max }); }
  return { g, meshes };
}
/** Every triangle is wound so that it looks the way its corners say (so no face is inside out). */
function facesAgree(m: { pos: Float32Array; nor: Float32Array; idx: Uint32Array }): boolean {
  for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [m.idx[i] * 3, m.idx[i + 1] * 3, m.idx[i + 2] * 3], p = m.pos;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
    if (L < 1e-9) continue;
    if ((nx * m.nor[a] + ny * m.nor[a + 1] + nz * m.nor[a + 2]) / L < 0.5) return false;
  }
  return true;
}

test('a ring cut into triangles: a square, an L, their whole area', () => {
  assert.equal(earClip(rect(0, 0, 4, 4)).length, 6);
  const L = [0, 0, 10, 0, 10, 5, 5, 5, 5, 10, 0, 10], t = earClip(L);
  assert.equal(t.length, 12);
  let area = 0;
  for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i] * 2, t[i + 1] * 2, t[i + 2] * 2]; const s = ((L[b] - L[a]) * (L[c + 1] - L[a + 1]) - (L[b + 1] - L[a + 1]) * (L[c] - L[a])) / 2; assert.ok(s > 0); area += s; }
  assert.equal(area, 75);
});

test('a flat map as a 3D file: each kind a mesh under its name, buildings raised to their heights, faces the right way out', () => {
  const { w, sp } = town(false);
  const made = flatGltf(w, sp, null);
  const { g, meshes } = read(made.text);
  assert.equal(g.asset.version, '2.0');
  assert.deepEqual([made.buildings, made.lines, made.areas, made.waters, made.unknown], [3, 2, 1, 1, 1]);
  assert.deepEqual([...meshes.keys()].sort(), ['Areas: Park', 'Buildings: Hall', 'Buildings: House', 'Lines: Street', 'Lines: Wall', 'Water: Lakes']);
  assert.deepEqual(made.names.slice().sort(), [...meshes.keys()].sort());
  const hall = meshes.get('Buildings: Hall')!;
  assert.equal(hall.pos.length / 3, 20, 'four walls of four corners, and the roof');
  assert.equal(hall.idx.length, 30);
  assert.deepEqual([hall.min, hall.max], [[0, 0, -10], [10, 20, 0]], 'y is up; north is -z');
  const houses = meshes.get('Buildings: House')!;
  assert.deepEqual([houses.min[1], houses.max[1]], [0, 9], 'three floors are 9 m; the one of no known height is lower');
  assert.ok(UNKNOWN_HEIGHT < 9);
  assert.equal(meshes.get('Lines: Wall')!.max[1], 6);
  assert.ok(Math.abs(meshes.get('Lines: Street')!.max[1] - 0.15) < 1e-6);
  for (const [name, m] of meshes) assert.ok(facesAgree(m), `${name}: no face inside out`);
  assert.equal(g.materials.length, meshes.size);
  assert.equal(g.scenes[0].nodes.length, meshes.size);
  // In 1850 the house of 1900 is not there.
  assert.equal(flatGltf(w, sp, 1850).buildings, 2);
});

test('a flat map as a 3D file, on hilly ground: the ground is a mesh; buildings stand on it', () => {
  const { w, sp } = town(true);
  const lv = addLevel(w, sp, 'Deck', 12).result;
  addThings(w, sp, [{ kind: 'building', props: { cls: 'tower', height: 30, lvl: lv }, geom: rect(-100, 100, -90, 110) }], 'On the deck');
  const { meshes } = read(flatGltf(w, sp, null).text);
  const ground = meshes.get('Ground')!, hs = heightsOf(w, sp)!;
  assert.ok(ground && ground.idx.length > 1000);
  assert.ok(facesAgree(ground));
  assert.ok(Math.abs(ground.min[1] - hs.min) < 0.5 && Math.abs(ground.max[1] - hs.max) < 0.5);
  const hall = meshes.get('Buildings: Hall')!;
  assert.ok(Math.abs(hall.max[1] - (heightAt(hs, 5, 5) + 20)) < 0.01, 'its top is its height above the ground at its middle');
  assert.ok(hall.min[1] <= heightAt(hs, 5, 5));
  const tower = meshes.get('Buildings: Tower')!;
  assert.ok(Math.abs(tower.max[1] - (heightAt(hs, -95, 105) + 12 + 30)) < 0.01, 'on its level, 12 m up');
  for (const [name, m] of meshes) assert.ok(facesAgree(m), `${name}: no face inside out`);
});

test('a flat map as an OpenStreetMap file: ways with the tags importers know, the kinds\' names, true sizes', () => {
  const { w, sp } = town(false);
  const made = flatOsm(w, sp, null);
  assert.deepEqual([made.buildings, made.lines, made.areas, made.waters, made.names, made.ways], [3, 2, 1, 1, 1, 7]);
  const x = made.text;
  assert.ok(x.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<osm version="0.6" generator="Map Maker">'));
  const nodes = new Map([...x.matchAll(/<node id="(\d+)"[^>]* lat="([-\d.]+)" lon="([-\d.]+)"/g)].map((m) => [m[1], [Number(m[2]), Number(m[3])]]));
  assert.equal(nodes.size, made.nodes);
  const ways = [...x.matchAll(/<way id="(\d+)"[^>]*>\n([\s\S]*?) <\/way>/g)].map((m) => ({ refs: [...m[2].matchAll(/<nd ref="(\d+)"\/>/g)].map((r) => r[1]), tags: Object.fromEntries([...m[2].matchAll(/<tag k="([^"]+)" v="([^"]*)"\/>/g)].map((r) => [r[1], r[2]])) }));
  assert.equal(ways.length, 7);
  for (const wy of ways) for (const r of wy.refs) assert.ok(nodes.has(r), 'every corner of a way is a node of the file');
  const hall = ways.find((v) => v.tags.name === 'The hall')!;
  assert.deepEqual(hall.tags, { building: 'yes', name: 'The hall', height: '20', 'mapmaker:kind': 'Hall' });
  assert.equal(hall.refs.length, 5);
  assert.equal(hall.refs[0], hall.refs[4], 'a building is a closed way');
  // 10 m is 10 / 111,319.49 of a degree, both ways.
  const far = nodes.get(hall.refs[2])!;
  assert.ok(Math.abs(far[0] * 111319.49079 - 10) < 0.01 && Math.abs(far[1] * 111319.49079 - 10) < 0.01);
  assert.deepEqual(ways.find((v) => v.tags.name === 'High Street')!.tags, { highway: 'residential', name: 'High Street', width: String(ways.find((v) => v.tags.name === 'High Street')!.tags.width), 'mapmaker:kind': 'Street' });
  assert.equal(ways.find((v) => v.tags['mapmaker:kind'] === 'Wall')!.tags.barrier, 'wall');
  assert.equal(ways.find((v) => v.tags['mapmaker:kind'] === 'Park')!.tags.leisure, 'park');
  assert.equal(ways.find((v) => v.tags.name === 'The pond')!.tags.natural, 'water');
  const third = ways.find((v) => v.tags['building:levels'] === '3')!;
  assert.equal(third.tags.start_date, '1900');
  assert.ok(/<tag k="place" v="locality"\/>\n\s*<tag k="name" v="Old Town"\/>/.test(x));
  assert.equal(flatOsm(w, sp, 1850).buildings, 2);
});

test('a part of a flat map (D430): the three files hold what meets the part, on its ground; a city by the square alike', async () => {
  const { flatLayers } = await import('../src/domain/flat-gpkg.ts');
  const box = [-10, -30, 45, 15] as const; // the hall, the L house, a stretch of High Street, the name; not the rest
  const { w, sp } = town(true);
  const osm = flatOsm(w, sp, null, box);
  assert.deepEqual([osm.buildings, osm.lines, osm.areas, osm.waters, osm.names], [2, 1, 0, 0, 1]);
  assert.ok(/<way[\s\S]*High Street/.test(osm.text), 'a line that reaches into the part is written whole');
  const b = /<bounds minlat="([-\d.]+)" minlon="([-\d.]+)" maxlat="([-\d.]+)" maxlon="([-\d.]+)"/.exec(osm.text)!.slice(1).map((v) => Number(v) * 111319.49079);
  assert.ok(Math.abs(b[0] + 30) < 0.02 && Math.abs(b[1] + 10) < 0.02 && Math.abs(b[2] - 15) < 0.02 && Math.abs(b[3] - 45) < 0.02, 'the file says the part it holds');
  const whole = read(flatGltf(w, sp, null).text).meshes, part = read(flatGltf(w, sp, null, box).text).meshes;
  assert.deepEqual([...part.keys()].sort(), ['Buildings: Hall', 'Buildings: House', 'Ground', 'Lines: Street'].sort());
  const hs = heightsOf(w, sp)!, g = part.get('Ground')!, all = whole.get('Ground')!;
  assert.ok(g.min[0] >= box[0] - 2 * hs.cell && g.max[0] <= box[2] + 2 * hs.cell && g.min[0] <= box[0] && g.max[0] >= box[2], `the ground under the part (${g.min[0]} to ${g.max[0]})`);
  assert.ok(g.idx.length < all.idx.length / 10 && g.idx.length >= 6);
  assert.ok(facesAgree(g));
  assert.ok(Math.abs(part.get('Buildings: Hall')!.max[1] - whole.get('Buildings: Hall')!.max[1]) < 1e-6, 'a building stands as high as in the whole');
  const layers = flatLayers(w, sp, null, box);
  assert.deepEqual([layers.things, layers.buildings, layers.lines, layers.areas, layers.waters], [4, 2, 1, 0, 0]);
  assert.ok(layers.contours <= flatLayers(w, sp, null).contours);
  // A city kept by the square: the same things as when they are kept singly.
  const houses: NewThing[] = [];
  for (let y = -1400; y < 1400; y += 90) for (let x = -1400; x < 1400; x += 90) houses.push({ kind: 'building', props: { cls: 'house' }, geom: rect(x, y, x + 20, y + 20) });
  const counts = [false, true].map((packed) => {
    const c = new World();
    cmd.seedProject(c, 'C');
    const id = createFlatPlan(c, { name: 'City', width: 3000, height: 3000 }).result;
    addThings(c, id, houses, 'Houses', { packed });
    const at = [-250, 180, 1130, 640] as const;
    return [flatOsm(c, id, null, at).buildings, flatLayers(c, id, null, at).buildings, flatGltf(c, id, null, at).buildings, flatOsm(c, id, null).buildings];
  });
  const want = houses.filter((h) => h.geom[0] <= 1130 && h.geom[2] >= -250 && h.geom[1] <= 640 && h.geom[5] >= 180).length;
  assert.deepEqual(counts[0], [want, want, want, houses.length]);
  assert.deepEqual(counts[1], counts[0]);
});
