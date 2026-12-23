// (Map Studio, D4020) A planet's land in detail and its colours are one long job: its line counts on through both, and
// goes when that planet's colours are there, whoever asked for them and however the planet was read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReliefColouring } from '../src/ui/relief-colouring.ts';
import { startJob, jobFor, jobsNow, resetJobs } from '../src/ui/jobs.ts';
import { reliefKey } from '../src/ui/planet-relief.ts';
import { simOf } from '../src/world-model/world-settings.ts';
import { newDefinition } from '../src/planet/model/definition.ts';

/** A planet's map; `read` is what the app does at every drawing. */
const map = (seed: number) => ({ settings: JSON.stringify({ sim: { definition: newDefinition('earthlike', seed) } }), radius_m: 6_371_000, kind: 'sphere' as const });
const read = (m: ReturnType<typeof map>) => simOf(m)!;
/** Its land just made: the job at 85 %, waiting for the colours; what it says at its end is written down. */
function made(c: ReliefColouring, m: ReturnType<typeof map>, name: string, said: string[]) {
  const key = reliefKey(read(m)), job = startJob({ kind: 'relief', key, name, share: 0.85, projectId: 'p' });
  c.wait(key, { job, from: 0.85, ready: () => { said.push(`${name} ready`); job.done(`${name} ready.`); }, failed: () => { said.push(`${name} failed`); job.failed(`${name} failed.`); } });
}
const share = (m: ReturnType<typeof map>) => jobFor('relief', reliefKey(read(m)))?.share ?? null;

test('a planet read twice from its map is two objects with one key', () => {
  const m = map(11), a = read(m), b = read(m);
  assert.ok(a !== b);
  assert.equal(reliefKey(a), reliefKey(b));
  assert.notEqual(reliefKey(a), reliefKey(a, 'high'));
  assert.notEqual(reliefKey(a), reliefKey(read(map(12))));
});

test('the line counts on from the land to the colours and goes when they are there, begun before its job waited for them', () => {
  resetJobs();
  const c = new ReliefColouring(), m = map(11), said: string[] = [];
  c.at(reliefKey(read(m)), 0); // (the drawing began them: no job waits yet)
  made(c, m, 'A', said);
  assert.equal(share(m), 0.85);
  c.at(reliefKey(read(m)), 0.5);
  assert.ok(Math.abs(share(m)! - 0.925) < 1e-9);
  c.end(reliefKey(read(m)), true); c.end(reliefKey(read(m)), true);
  assert.equal(share(m), null);
  assert.deepEqual(said, ['A ready']);
});

test('two planets at once: each line counts and ends with its own colours', () => {
  resetJobs();
  const c = new ReliefColouring(), a = map(11), b = map(12), said: string[] = [];
  made(c, a, 'A', said); made(c, b, 'B', said);
  c.at(reliefKey(read(a)), 1);
  assert.deepEqual([share(a), share(b)], [1, 0.85]);
  c.end(reliefKey(read(b)), false);
  assert.deepEqual([share(a), share(b)], [1, null]);
  c.end(reliefKey(read(a)), true);
  assert.deepEqual([share(a), jobsNow().running.length], [null, 0]);
  assert.deepEqual(said, ['B failed', 'A ready']);
});

test('the project closed while the colours are on their way: the line goes and nothing is said, nor when they arrive', () => {
  resetJobs();
  const c = new ReliefColouring(), m = map(11), said: string[] = [];
  made(c, m, 'A', said);
  c.leave();
  assert.equal(jobsNow().running.length, 0);
  c.at(reliefKey(read(m)), 0.9); c.end(reliefKey(read(m)), true);
  assert.deepEqual([said, jobsNow().notes.length], [[], 0]);
});
