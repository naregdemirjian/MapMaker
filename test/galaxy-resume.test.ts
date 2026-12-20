// (D911, the Galaxy Studio's step 6d) Stop and Resume for a galaxy's long pictures: a job that can be held keeps its
// work (its Stop asks nothing), says how far it came, leaves the time held out of its pace, and is thrown away only by
// its × (asked first past a minute, in its own words); closing the project asks about it as about any job. And a map of
// space's export offers the realms, lanes and names it draws apart (before: only the background and the texts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startJob, jobsNow, jobFor, stopJob, holdJob, progressWords, throwQuestion, leaveProjectOk, resetJobs } from '../src/ui/jobs.ts';
import { passDefsFor, PASS_DEFS, SPACE_PASS_DEFS, STAR_PASS_DEFS } from '../src/presentation/export-driver.ts';
import { defaultShot } from '../src/presentation/sequence.ts';
import { instant } from '../src/core-time/index.ts';

test('a job that can be held: Stop keeps its work and asks nothing; Resume carries on; the words say how far it came', async () => {
  resetJobs();
  const calls: string[] = [];
  let stopped = 0;
  const h = startJob({
    kind: 'render', key: 'g', name: 'Render of The Far Spiral', share: 0.37, projectId: 'p', losesWork: true,
    stop: () => { stopped++; }, hold: { pause: () => { calls.push('pause'); h.update({ paused: true }); }, resume: () => { calls.push('resume'); h.update({ paused: false }); } },
  });
  holdJob(h.id, true);
  holdJob(h.id, true);
  assert.deepEqual(calls, ['pause'], 'held once');
  assert.equal(jobFor('render', 'g')!.paused, true);
  assert.equal(progressWords(jobFor('render', 'g')!, performance.now()), 'stopped at 37 %');
  holdJob(h.id, false);
  assert.deepEqual(calls, ['pause', 'resume']);
  assert.equal(jobFor('render', 'g')!.paused, false);
  assert.equal(stopped, 0, 'nothing thrown away');
  h.stopped();
  resetJobs();
});

test('the time held is left out of its pace', async () => {
  resetJobs();
  const h = startJob({ kind: 'poster', key: 'poster', name: 'Poster of The Far Spiral', share: 0.5, projectId: 'p', hold: { pause: () => undefined, resume: () => undefined } });
  const before = jobFor('poster')!.started;
  h.update({ paused: true });
  await new Promise((r) => setTimeout(r, 60));
  h.update({ paused: false });
  const moved = jobFor('poster')!.started - before;
  assert.ok(moved >= 50 && moved < 1000, `started ${moved.toFixed(0)} ms later`);
  h.stopped();
  resetJobs();
});

test('a held job is thrown away by its ×, asked first past a minute in its own words; closing the project asks too', async () => {
  resetJobs();
  let stopped = 0;
  const h = startJob({ kind: 'render', key: 'g', name: 'Render of The Far Spiral', share: 0.37, projectId: 'p', losesWork: true, stop: () => { stopped++; }, hold: { pause: () => undefined, resume: () => undefined } });
  h.update({ paused: true });
  // (A job begun more than a minute ago.)
  jobsNow().running[0].started -= 120000;
  const asked = stopJob(h.id);
  assert.equal(jobsNow().question!.title, 'Throw it away?');
  assert.equal(jobsNow().question!.text, 'Throw away render of The Far Spiral (37 % done)? Nothing of it is kept.');
  jobsNow().question!.answer(false);
  assert.equal(await asked, false);
  assert.equal(stopped, 0, 'kept');
  const leaving = leaveProjectOk('p');
  assert.match(jobsNow().question!.text, /^Render of The Far Spiral \(37 %\) is under way in this project\./);
  jobsNow().question!.answer(true);
  assert.equal(await leaving, true);
  assert.equal(stopped, 1, 'thrown away on closing');
  assert.equal(throwQuestion('Poster of M', null), 'Throw away poster of M? Nothing of it is kept.');
  h.stopped();
  resetJobs();
});

test('a map of space exports its realms, lanes and names apart; Earth maps and star maps as before', () => {
  const shot = defaultShot('m', { lon: 0, lat: 30, zoom: 0, rotation: 0, projection: 'equirectangular' }, instant(0), instant(365));
  const worldOf = (row: Record<string, unknown> | null) => ({ get: () => row, all: () => [] }) as never;
  const space = passDefsFor(worldOf({ id: 'm', kind: 'space', unit: null, name: 'G', settings: '{}' }), shot);
  assert.equal(space, SPACE_PASS_DEFS);
  assert.deepEqual(space.map((d) => d.name), ['all', 'background', 'fills', 'features', 'labels', 'overlays']);
  assert.deepEqual(space.map((d) => d.label), ['All', 'Background', 'Realms', 'Lanes', 'Names', 'Texts (the date, title, text boxes and callouts)']);
  // (Each draws the parts the space map's frame looks for: the same pass names as the Earth maps'.)
  for (const d of space) assert.deepEqual(d.passes, PASS_DEFS.find((x) => x.name === d.name)!.passes);
  assert.equal(passDefsFor(worldOf({ id: 'm', kind: 'plane', unit: 'ly', name: 'S', settings: '{}' }), shot), STAR_PASS_DEFS);
});
