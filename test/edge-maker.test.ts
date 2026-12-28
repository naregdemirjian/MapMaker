// (D2001) What the maker of the Earth's finer heights asks for (detail-maker.ts): a tile's parts together, none that is
// not used; the edges' land from its own source, with the old land as before where that cannot be had, and asked for
// again a minute later; that a tile has nothing is an answer, not a lack.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadTile, setTileDecoder, forgetTiles, always, make, makerIdle } from '../src/terrain/detail-maker.ts';
import { detailNeed, detailHeightAt, tileXY, TILE } from '../src/terrain/detail.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';

const W = 720, H = 360, flat = (h: number): ElevationGrid => ({ width: W, height: H, step: 1, data: new Int16Array(W * H).fill(h) });
let asked: string[] = [], lost = new Set<string>(), old = 100;
/** Each part's "picture": one byte; the old tiles' heights `old`, the edges' 700, but nothing east of 0° there. */
setTileDecoder(async () => new Float32Array(TILE * TILE).fill(old), async () => new Float32Array(4 * TILE * TILE).fill(700));
const realFetch = globalThis.fetch, realNow = Date.now;
globalThis.fetch = (async (url: string) => {
  const m = /^api\/(edge|terrain)-tiles\/(\d+)\?t=([^&]*)/.exec(String(url));
  if (!m) throw new Error(`unexpected ${url}`);
  const kind = m[1] === 'edge' ? 'm' : '', z = Number(m[2]), list = m[3].split(','), head = Buffer.alloc(4 * list.length), body: Buffer[] = [];
  list.forEach((t, i) => {
    asked.push(`${kind}${z}/${t.replace('.', '/')}`);
    if (lost.has(kind || 'old') || lost.has(`${kind}${z}`)) return;
    if (kind && Number(t.split('.')[0]) >= 2 ** (z - 1)) { head.writeUInt32LE(0xffffffff, 4 * i); return; }
    head.writeUInt32LE(1, 4 * i); body.push(Buffer.from([1]));
  });
  return new Response(Buffer.concat([head, ...body]));
}) as typeof fetch;
after(() => { globalThis.fetch = realFetch; Date.now = realNow; });
beforeEach(() => { forgetTiles(); asked = []; lost = new Set(); old = 100; });
const at = (z: number, lon: number, lat: number): [number, number, number] => { const [x, y] = tileXY(lon, lat, z); return [z, Math.floor(x), Math.floor(y)]; };
const get = (t: [number, number, number], sea = false) => loadTile(...t, 0, always(), false, () => sea);

test('a tile of dry land asks for itself alone; one by the sea for zoom 8\'s with it; kept once put together', async () => {
  const alps = at(10, 8.1, 46.5);
  assert.ok((await get(alps))!.every((h) => h === 100));
  assert.deepEqual(asked, [alps.join('/')]);
  assert.ok((await get(alps)) && asked.length === 1, 'kept');
  // Where the bundled heights say there may be sea, its floor's tiles in the same go; else once the tile shows some.
  old = -200;
  const shore = at(10, 100.3, 5.3), eight = `8/${shore[1] >> 2}/${shore[2] >> 2}`;
  for (const told of [true, false]) {
    forgetTiles(); asked = [];
    const [t] = await Promise.all([get(shore, told)]);
    assert.ok(t!.every((h) => h === -200) && asked.includes(eight), asked.join(' '));
    assert.equal(new Set(asked).size, asked.length, 'each part once');
  }
  forgetTiles(); asked = [];
  await Promise.all([get(at(10, 100.3, 5.3)), get(at(10, 100.6, 5.3)), get(shore)]);
  assert.equal(asked.filter((k) => k === eight).length, 1, 'neighbours share theirs');
});

test('far north and south the old tiles are not asked for; between, both; where the edges\' source has nothing it is all sea', async () => {
  const ice = at(8, -40, 72);
  assert.ok((await get(ice))!.every((h) => h === 700));
  assert.deepEqual(asked, [`m7/${ice[1] >> 1}/${ice[2] >> 1}`]);
  asked = [];
  const sea = at(8, 30, 80);
  assert.ok((await get(sea))!.every((h) => h < 0 && (h & 1) === 1), 'nothing there');
  assert.equal(asked.length, 1);
  asked = [];
  const shetland = at(9, -1.2, 60.2);
  assert.ok(await get(shetland));
  assert.deepEqual(asked.slice(0, 2).sort(), [shetland.join('/'), `m8/${shetland[1] >> 1}/${shetland[2] >> 1}`].sort());
});

test('the edges\' land out of reach: the old land as before, the ice left to the bundled heights; the grid is made again a minute later', async () => {
  lost = new Set(['m']);
  const norway = at(8, 14, 66.5);
  assert.ok((await get(norway))!.every((h) => h === 100));
  assert.deepEqual(asked, [`m7/${norway[1] >> 1}/${norway[2] >> 1}`, norway.join('/')], 'then the old tile');
  const region = { west: -41, south: 71.8, east: -39, north: 72.2 }, need = detailNeed(region, 300)!, base = { grid: flat(3000), key: 'b' };
  const first = (await make(need, base, 1024, 0, always(), 0, [-40, 72]))!;
  assert.ok(first.holes && first.grid.whole === false && detailHeightAt(first.grid, -40, 72) === 3000);
  lost = new Set(); asked = [];
  assert.ok((await make(need, base, 1024, 0, always(), 0, [-40, 72]))!.holes && asked.length === 0, 'not asked for again within the minute');
  const later = realNow() + 61_000;
  Date.now = () => later;
  try {
    const again = (await make(need, base, 1024, 0, always(), 0, [-40, 72]))!;
    assert.ok(!again.holes && again.grid.whole === true && detailHeightAt(again.grid, -40, 72) === 700);
  } finally { Date.now = realNow; }
  assert.ok(makerIdle());
});

test('what is no longer wanted is not asked for', async () => {
  const wish = always(), p = loadTile(...at(9, -40, 72), 0, wish), q = loadTile(...at(9, 8, 46), 0, wish);
  wish.alive = false;
  assert.deepEqual([await p, await q], [undefined, undefined]);
  assert.deepEqual(asked, []);
});
