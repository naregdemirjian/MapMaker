// D3033: nothing in look 6 waits for ever. Apple's cards never tell of a mark whose work they broke off; a map's finished picture then never came, or no frame of a moving view was ever drawn again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { done6, LOST_MS, lost6, mark6 } from '../src/space/galaxy6-marks.ts';
import { Way6, Pacer6 } from '../src/space/galaxy6-live-pace.ts';
import { GalaxyVolume } from '../src/space/galaxy-volume.ts';

/** A card that tells of the marks in `told` alone, and a clock that goes as the test says. */
function deaf(): { gl: WebGL2RenderingContext; told: Set<object>; waited: { n: number } } {
  const told = new Set<object>(), waited = { n: 0 };
  return { told, waited, gl: { SIGNALED: 1, SYNC_STATUS: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, TIMEOUT_EXPIRED: 4, WAIT_FAILED: 5, ALREADY_SIGNALED: 6, fenceSync: () => ({}), deleteSync: () => {}, flush: () => {}, finish: () => { waited.n++; }, isContextLost: () => false,
    getSyncParameter: (f: object) => (told.has(f) ? 1 : 0), clientWaitSync: (f: object) => (told.has(f) ? 6 : 4) } as unknown as WebGL2RenderingContext };
}
async function at<T>(clock: { now: number }, f: () => T | Promise<T>): Promise<T> { const was = performance.now; performance.now = () => clock.now; try { return await f(); } finally { performance.now = was; } }

test('a mark the card never tells of counts as done after a while', async () => {
  const clock = { now: 1000 }; await at(clock, () => {
    const { gl, told } = deaf(), f = mark6(gl), g = mark6(gl); assert.equal(done6(gl, f), false); told.add(g); assert.equal(done6(gl, g), true); assert.equal(done6(gl, null), true);
    clock.now += LOST_MS - 1; assert.equal(done6(gl, f), false); clock.now += 2; assert.equal(done6(gl, f), true); assert.equal(lost6(f), true);
  });
});

test('frames whose marks are lost do not keep a moving view from being drawn, and teach nothing', async () => {
  const clock = { now: 0 }; await at(clock, () => {
    const { gl } = deaf(), pacer = new Pacer6(), way = new Way6(gl, pacer), learned: number[] = []; pacer.took = (ms) => { learned.push(ms); };
    way.sent(10); way.sent(10); assert.equal(way.many(), 2); clock.now += LOST_MS + 1; assert.equal(way.many(), 0); assert.deepEqual(learned, []); way.free();
  });
});

test('the engine goes on after slices whose marks are lost: all the card has is waited for once, and nothing learned', async () => {
  const clock = { now: 0 }; await at(clock, () => {
    const { gl, waited } = deaf(), learned: unknown[] = [];
    const v = Object.assign(Object.create(GalaxyVolume.prototype), { gl, tick: 1, batch: null, under: null, wanting: new Map(), opened: 0, ended: 0, six: { still: true, card: { firsts: 0 } }, firsts: 0, behind: 1, watching: 1, frameAt: -1e9, learn: (...a: unknown[]) => { learned.push(a); } }) as unknown as { tick: number; allow(who: string, now?: number, six?: boolean): number; sent(p: unknown[]): void };
    const part = { kind: 'work', est: 100, units: 1, six: 'rays' }; assert.ok(v.allow('six', undefined, true) > 0); v.sent([part]); v.tick++;
    // (at rest a second batch waits behind the first)
    assert.ok(v.allow('six', undefined, true) > 0); v.sent([part]); v.tick++; assert.equal(v.allow('six', undefined, true), 0);
    clock.now += LOST_MS + 1; let ms = 0, n = 0; for (; n < 8 && !(ms > 0); n++) { v.tick++; ms = v.allow('six', undefined, true); }
    assert.ok(ms > 0, 'the work goes on'); assert.ok(waited.n > 0 && waited.n <= 2); assert.deepEqual(learned, []);
  });
});

test('nothing of look 6 asks the card about its work but with such a limit', () => {
  for (const f of readdirSync(new URL('../src/space/', import.meta.url))) if (/^galaxy6-.*\.ts$/.test(f) && f !== 'galaxy6-marks.ts') {
    const s = readFileSync(new URL(`../src/space/${f}`, import.meta.url), 'utf8'); assert.ok(!/fenceSync\(|getSyncParameter\(/.test(s), `${f}: mark6 and done6, galaxy6-marks.ts`);
  }
});
