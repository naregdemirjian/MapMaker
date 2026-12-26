// The Galaxy Studio with look 6 (D3020): its soft picture's light, what is kept from dial to dial, the exposure from a
// small picture, workers that stay, the view from above that follows the map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as cmd from '../src/domain/commands.ts';
import { WorkerPool, type WorkerLike } from '../src/planet/worker/pool.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import { DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign, type GalaxyDesign, type GalaxyFace } from '../src/space/galaxy-design.ts';
import { galaxyShapeKey } from '../src/space/galaxy-look.ts';
import { near, twoFields, keptFields } from '../src/space/galaxy6-fields.ts';
import { foundation6 } from '../src/space/galaxy6-foundation.ts';
import type { Eye6 } from '../src/space/galaxy6-photo.ts';
import { plan6Of, TINY } from '../src/space/galaxy6-view-on.ts';
import { EXT } from '../src/space/galaxy6-settings.ts';
import { Card6 } from '../src/space/galaxy6-card.ts';
import { Galaxy6 } from '../src/space/galaxy6-ready.ts';
import { givenBy, softLot, softTop, SOFT } from '../src/space/galaxy6-soft.ts';
import { heightsAbout, measured, METERED } from '../src/space/galaxy6-view-eye.ts';
import { askGround } from '../src/space/galaxy6-view-work.ts';
import { liftKind } from '../src/space/galaxy6-lifted.ts';
import { addRing } from '../src/space/galaxy-rings.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { addTouch, type Touch } from '../src/space/galaxy-touches.ts';
import { World } from '../src/world-model/world.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';

const SIX: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'invented', seed: 7 }, STUDIO: GalaxySettings = { ...SIX, v: 2, design: newDesign(SIX, 5) };

test('what hangs on a galaxy\'s lot alone is the same made anew or kept, and another lot\'s is another', () => {
  const one = near(1), two = near(3), fresh = twoFields(64, 11, one, two), kept = keptFields(64, 11, one, two), again = keptFields(64, 11, one, two);
  assert.deepEqual(kept[0], fresh[0]); assert.deepEqual(kept[1], fresh[1]); assert.equal(again[0], kept[0], 'the very same list');
  assert.notDeepEqual(keptFields(64, 12, one, two)[0], kept[0]);
});

/** With a ring of stars laid by hand, and an arm of them painted. */
const ringed = (d: GalaxyDesign): GalaxyDesign => addRing(d, 1), painted = (d: GalaxyDesign): GalaxyDesign => addTouch(d, { what: 'birth', size: 3000, strength: 0.6, soft: 0.5, pts: [9000, -20000, 20000, -9000] } as Touch), byHand = (d: GalaxyDesign): GalaxyDesign => painted(ringed(d));
const madeOf = (d: GalaxyDesign): GalaxySettings => ({ ...STUDIO, design: d });

test('a foundation worked out by several workers, a part each, is the one worked out whole, to the last bit (D3030)', async () => {
  const d = STUDIO.design!, all: Array<[string, GalaxyDesign]> = [['as it starts', d], ['barred', applyStart(d, startById('ngc1300')!)], ['without a bar', applyStart(d, startById('m51')!)], ['of a disc aside, with shells', applyStart(d, startById('ragged')!)], ['with a ring and a stroke by hand', byHand(d)]];
  for (const [name, design] of all) {
    const { s, courses } = plan6Of(madeOf(design)), whole = await askGround(s, courses, 64), parts = await askGround(s, courses, 64, undefined, true);
    assert.deepEqual(Object.keys(parts).sort(), Object.keys(whole).sort()); for (const k of ['plan', 'sheet', 'more', 'lights', 'bends', 'ask'] as const) assert.deepEqual(parts[k], whole[k], `${name}: ${k}`);
  }
});

test('the layer above the disc has broad patches only where stars are put in by hand: every other galaxy is the one it was (D3030)', () => {
  const d = STUDIO.design!, kind = (e: GalaxyDesign) => liftKind(plan6Of(madeOf(e)).s);
  for (const id of ['m51', 'ngc1300', 'ngc891', 'starburst', 'ragged']) assert.equal(kind(applyStart(d, startById(id)!)).broad, undefined, id);
  for (const by of [ringed, painted, byHand]) assert.equal(kind(by(d)).broad, true);
});

test('the soft picture\'s light is that of the clusters to be expected, on a foundation of few cells', () => {
  const { s, courses } = plan6Of(STUDIO), t0 = performance.now(), f = foundation6(s, courses, SOFT.ground), g = givenBy(s, (2 * EXT) / SOFT.lights), top = softTop(s, f);
  assert.ok(top > 0 && Number.isFinite(top)); assert.ok(g.born > 0);
  for (let n = 0; n < g.n; n++) { assert.ok(g.time[4 * n + 1] > 0 && g.time[4 * n + 1] < 300 && g.time[4 * n + 2] >= 0, 'an age, a level of the map'); assert.ok(g.give[3 * n] > 0); }
  // (a cluster's light fades: a million years of the young give more than one of the old)
  assert.ok(g.give[0] > 0 && f.plan.length === 4 * SOFT.ground ** 2 && performance.now() - t0 < 20000);
  assert.deepEqual(softLot(s.lot).map((a) => a.length), [4, 4, 4].map((k) => k * 256 * 256));
});

test('the exposure from a picture four times smaller is the same picture\'s', () => {
  // (a galaxy seen at an angle: a broad light, a bright middle; smooth, as the soft picture is)
  const at = (w: number, h: number): Float32Array => {
    const a = new Float32Array(4 * w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = ((x + 0.5) / w - 0.5) * 2, v = ((y + 0.5) / h - 0.5) * 2, r = Math.hypot(u, 2 * v), l = 0.9 * Math.exp(-3 * r) + 2 * Math.exp(-((r / 0.08) ** 2)); a.set([l, 0.85 * l, 0.7 * l, 1], 4 * (y * w + x)); }
    return a;
  };
  const big = measured(at(479, 280), 479, 280), small = measured(at(120, 70), 120, 70, undefined, 4);
  assert.ok(Math.abs(small.level / big.level - 1) < 0.02, `${small.level} ${big.level}`); assert.ok(Math.abs(small.share - big.share) < 0.03, `${small.share} ${big.share}`);
});

test('a view asks for the exposure from the two heights it lies between', () => {
  const eye = (lat: number): Eye6 => ({ forward: [0, 0, -Math.sin((lat * Math.PI) / 180)] } as unknown as Eye6);
  for (const lat of [0, 3, 28.5, 60, 90]) { const [a, b] = heightsAbout(eye(lat)); assert.equal(b, a + 1); assert.ok(METERED[a] <= lat + 1e-6 && lat <= METERED[b] + 1e-6, `${lat}`); }
});

test('a short task no longer wanted is left to finish, its worker stays; another\'s is stopped as before', async () => {
  const made: Array<{ ended: boolean; send: (m: unknown) => void }> = [];
  const pool = new WorkerPool(() => { const w = { ended: false, send: (_: unknown): void => undefined } as (typeof made)[0]; made.push(w); return { postMessage: () => undefined, terminate: () => { w.ended = true; }, set onmessage(f: (e: { data: unknown }) => void) { w.send = (m) => f({ data: m }); } } as unknown as WorkerLike; }, 1);
  const soft = new AbortController(), hard = new AbortController();
  const a = pool.run('a', {}, { signal: soft.signal, gently: true }); soft.abort(); await assert.rejects(a); assert.equal(made.length, 1); assert.equal(made[0].ended, false);
  const b = pool.run('b', {}, { signal: hard.signal }); await Promise.resolve(); hard.abort(); await assert.rejects(b);
  pool.dispose();
});

test('a galaxy\'s view from above made after its map was opened: shown while it is of its shape, and no step of Undo', () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-face-'));
  try {
    const reg = new ProjectRegistry(root), db = reg.get(reg.create('Faces').id), w = World.fromSnapshot(db.snapshot());
    const run = <T>(r: cmd.CommandResult<T>): T => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const id = run(cmd.createSpaceMap(w, 'A galaxy', 'galaxy', undefined, STUDIO as never)) as string, of = (): GalaxySettings => spaceSettingsOf(World.fromSnapshot(db.snapshot()).get('map_space', id))!.galaxy!, head = db.journalState();
    const face: GalaxyFace = { file: 'a.png', size: 2048, extent: 60000, shape: galaxyShapeKey(of()), look: 6, at: '2026-12-24T00:00:00.000Z' };
    run(cmd.setGalaxyFace(w, id, face)); assert.deepEqual(of().design!.face, face); assert.deepEqual(db.journalState(), head, 'no step was made');
    // another shape does not have it, and taken back it is there again
    const g = of(); run(cmd.setGalaxy(w, id, { ...g, pitch: g.pitch + 4 } as never)); assert.notEqual(galaxyShapeKey(of()), face.shape); assert.equal(of().design!.face, undefined);
    w.applyDiffs(db.undo()!.diffs); assert.deepEqual(of().design!.face, face);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/** A graphics card that says yes to everything and draws nothing. */
function yesCard(): Card6 {
  const names = new Map<string, number>(), says: Record<string, (...a: unknown[]) => unknown> = {
    isContextLost: () => false, getError: () => 0, getParameter: () => 16384, getExtension: () => ({}), checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE, clientWaitSync: () => gl.ALREADY_SIGNALED,
    getProgramParameter: (_, what) => (what === gl.ACTIVE_UNIFORMS ? 0 : true), getShaderParameter: () => true,
  };
  const gl = new Proxy({}, { get: (_, k) => { const n = String(k); if (/^[A-Z][A-Z0-9_]*$/.test(n)) { if (!names.has(n)) names.set(n, names.size + 1); return names.get(n); } return says[n] ?? (n.startsWith('create') || n === 'fenceSync' ? () => ({}) : () => undefined); } }) as unknown as WebGL2RenderingContext;
  return new Card6(gl);
}

test('a soft picture is finished however little of its work fits into a slice', async () => {
  // (D3023: its last small jobs, the tint's among them, that did not fit into the slice it was made in were never done: the map waited for ever)
  const tinted: GalaxySettings = { ...STUDIO, design: { ...STUDIO.design!, touches: [{ id: 1, what: 'tint', tint: '#46c8c0', size: 8000, strength: 0.5, soft: 0.5, pts: [0, 0, 20000, 0] }] } };
  for (const g of [STUDIO, tinted]) {
    const one = new Galaxy6(yesCard(), 'one', plan6Of(g), { soft: SOFT, ...TINY }, false, false, 'soft');
    while (!one.times.softGround) await new Promise((r) => setTimeout(r, 20));
    for (let n = 0; n < 20000 && !one.now; n++) one.work(40, () => 1e-3);
    assert.ok(one.now, `${one.waits}`); one.free();
  }
});
