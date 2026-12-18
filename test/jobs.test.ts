// The rules of long jobs (D502): the time left (its own pace, the guess before it, its own word), its words, when Stop
// asks first, the pace remembered, and a job's life: shown, ended here or elsewhere (a note), stopped, asked about
// before its project closes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { secondsLeft, leftWords, timeWords, progressWords, stopAsks, stopQuestion, underWay, learnPace, paceOf, startJob, jobsNow, jobFor, endOf, stopJob, leaveProjectOk, sayJobsThrough, resetJobs, jobsForWindow } from '../src/ui/jobs.ts';

test('time left: its own pace once a twentieth is done, the guess before, its own word first (longwork-3, -25)', () => {
  // 10 % done in 60 s: 540 s left.
  assert.equal(Math.round(secondsLeft({ share: 0.1, started: 0 }, 60000)!), 540);
  // Too early to tell from the pace: the guess made before it started, less the time gone (never below half a minute).
  assert.equal(secondsLeft({ share: 0.01, guess: 780, started: 0 }, 40000), 740);
  assert.equal(secondsLeft({ share: 0.01, guess: 60, started: 0 }, 50000), 30);
  assert.equal(secondsLeft({ share: 0.01, started: 0 }, 40000), null);
  assert.equal(secondsLeft({ share: 0.5, left: 12, started: 0 }, 1000), 12);
});

test('time and how far in words', () => {
  assert.equal(timeWords(20), 'about 20 s');
  assert.equal(timeWords(70), 'about a minute');
  assert.equal(timeWords(240), 'about 4 min');
  assert.equal(timeWords(4800), 'about 80 min');
  assert.equal(timeWords(7500), 'about 2 h 5 min');
  assert.equal(leftWords(30), 'less than a minute left');
  assert.equal(leftWords(null), '');
  assert.equal(progressWords({ share: 0.37, started: 0 }, 100000), '37 %, about 3 min left');
});

test('Stop asks first only past a minute of work that would be lost (longwork-9)', () => {
  assert.equal(stopAsks({ losesWork: true, started: 0 }, 59000), false);
  assert.equal(stopAsks({ losesWork: true, started: 0 }, 61000), true);
  assert.equal(stopAsks({ losesWork: false, started: 0 }, 600000), false);
  assert.equal(stopQuestion('Land of Veyra', 370), 'Stop Land of Veyra and lose 6 minutes of work? Nothing of it is kept.');
  assert.equal(underWay([{ name: 'Land of Veyra', share: 0.374 }, { name: 'Render of The Milky Way', share: null }]), 'Land of Veyra (37 %) and Render of The Milky Way');
});

test('the pace of a kind of job is remembered, half old and half new (longwork-31)', () => {
  const kept = new Map<string, string>();
  const st = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  assert.equal(paceOf('film', st), null);
  learnPace('film', 10, 100, st);
  assert.equal(paceOf('film', st), 10);
  learnPace('film', 10, 300, st);
  assert.equal(paceOf('film', st), 20);
  learnPace('film', 10, 1, st);
  assert.equal(paceOf('film', st), 20, 'a job of a moment teaches nothing');
});

test('a job: shown while it runs; its end said in place, or left as a note when it ends elsewhere (longwork-1, -2)', () => {
  resetJobs();
  const said: string[] = [];
  sayJobsThrough({ result: (t) => said.push(`result:${t}`), failure: (t) => said.push(`failure:${t}`), note: (t) => said.push(`note:${t}`), log: (t, k) => said.push(`log-${k}:${t}`) });
  let here = true;
  const a = startJob({ kind: 'film', key: 'shot1', name: 'Film “A”', share: 0, projectId: 'p', here: () => here });
  assert.equal(jobsNow().running.length, 1);
  a.update({ share: 0.5, step: 'Frame 5 of 10' });
  assert.equal(jobFor('film', 'shot1')?.step, 'Frame 5 of 10');
  a.done('Film “A”: 10 frames saved.', undefined, { dir: '/x' });
  assert.equal(jobsNow().running.length, 0);
  assert.deepEqual(endOf('film', 'shot1')?.result, { dir: '/x' });
  // (In Node the window counts as seen.)
  assert.deepEqual(said, ['result:Film “A”: 10 frames saved.']);
  here = false;
  const b = startJob({ kind: 'relief', key: 'k', name: 'Land of Veyra', share: 0, projectId: 'p', here: () => here });
  b.failed('The land in detail of Veyra could not be made.', { label: 'Try again', run: () => undefined });
  assert.equal(jobsNow().notes.length, 1, 'a note left at the right of the status bar');
  assert.equal(jobsNow().notes[0].how, 'failed');
  assert.match(said[said.length - 1], /^log-error:/);
  resetJobs();
});

test('a job that ends within its quiet time says nothing', async () => {
  resetJobs();
  const j = startJob({ kind: 'history', key: 'h', name: 'History of Veyra', share: 0, projectId: 'p', quietFor: 50 });
  assert.equal(jobsNow().running.length, 0);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(jobsNow().running.length, 1);
  j.gone();
  assert.equal(jobsNow().running.length, 0);
});

test('Stop really stops; closing a project asks first, Keep working keeps it (continuity-6, longwork-30)', async () => {
  resetJobs();
  let stopped = 0;
  const j = startJob({ kind: 'render', key: 'g', name: 'Render of The Milky Way', share: 0.2, projectId: 'p', stop: () => { stopped++; } });
  assert.equal(await stopJob(j.id), true);
  assert.equal(stopped, 1);
  // Another project's jobs, or none: nothing asked.
  assert.equal(await leaveProjectOk('other'), true);
  const asking = leaveProjectOk('p');
  assert.match(jobsNow().question!.text, /^Render of The Milky Way \(20 %\) is under way in this project\./);
  jobsNow().question!.answer(false);
  assert.equal(await asking, false);
  assert.equal(stopped, 1, 'kept working');
  const again = leaveProjectOk('p');
  jobsNow().question!.answer(true);
  assert.equal(await again, true);
  assert.equal(stopped, 2, 'stopped, then closed');
  assert.equal(jobsForWindow(false).count, 1);
  j.stopped();
  assert.equal(jobsForWindow(false).count, 0);
  resetJobs();
});
