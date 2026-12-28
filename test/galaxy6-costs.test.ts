// A picture at rest always comes to its end (D3036): what look 6's work costs is learned from slices that take a beat of the
// screen whatever is in them, on cards that are busy elsewhere now and then or all the time, fast ones and slow ones.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doJobs, type MakeJob } from '../src/space/galaxy6-card.ts';
import { Costs6 } from '../src/space/galaxy6-view-costs.ts';

type Kind = 'rays' | 'stars' | 'tone' | 'sky';
/** A picture at rest as GitHub's Mac had it: kinds, units, steps, what a unit truly costs (ms); its last stars in lists of a few. */
const PICTURE: ReadonlyArray<readonly [Kind, number, number, number]> = [['rays', 2592 * 1590, 2592, 1.2e-4], ['stars', 2, 1, 5e-5], ['stars', 3.6e5, 1, 5e-5], ['stars', 3, 1, 1e-4], ['stars', 1.4e6, 1, 5e-5], ['stars', 40, 1, 2e-4], ['stars', 4223984, 1, 6e-5], ['stars', 7, 1, 1e-4], ['sky', 1, 1, 3], ['tone', 4.1e6, 4.1e6, 1e-6]];
/** As long as nearly empty slices took there (ms). */
const IDLE = [3.7, 5.7, 6.1, 10, 11.4, 11.8, 14.7, 15.4, 15.8, 16, 16.4, 16.9, 17.4, 17.5, 18.2, 19.7, 20.1, 21.7];
const lot = (seed: number) => (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fresh = (): Costs6<Kind> => new Costs6<Kind>({ rays: 4.5e-4, stars: 3.3e-4, tone: 2e-6, sky: 30 }, true);
/** Its slices by this book, how long all of them took, and the most work in one (ms); the card so many times as slow; `more`: how much longer a slice took, at this time, a program used for the first time or not. */
function picture(c: Costs6<Kind>, rnd: () => number, from: number, slow: number, more: (t: number, first: boolean) => number): { slices: number; ms: number; most: number } {
  let t = from, slices = 0, most = 0, work = 0, first = false; const used = new Set<number>(), at = { n: 0 };
  const jobs = PICTURE.map(([kind, units, step, cost], i): MakeJob<Kind> => ({ kind, units, step, weight: 1, draw: (a, n) => { const y = (a + n / 2) / units; work += slow * n * cost * (kind !== 'rays' ? 1 : y < 0.35 || y > 0.65 ? 0.05 : 3); if (!used.has(i)) { used.add(i); first = true; } } }));
  while (jobs.length && slices < 5000) { work = 0; first = false; const parts = doJobs(jobs, at, t - from < 1500 ? 14 : 24, (k) => c.unit(k)), under = work + more(t, first), ms = under + IDLE[Math.floor(rnd() * IDLE.length)]; c.learn(parts, ms, 0, under < 4 ? 0 : under - 2 * rnd()); t += ms; slices++; most = Math.max(most, work); }
  return { slices, ms: t - from, most };
}

test('a picture at rest comes to its end on any card: calm, slow at a program\'s first use, busy now and then or all the time, fast or slow', () => {
  // (how many times as slow as GitHub's Mac; seconds a picture may take in the middle of all and at the most, and the most work in one slice, ms; before: never done, or minutes)
  const cards: Array<[string, number, (rnd: () => number) => (t: number, first: boolean) => number, number, number, number]> = [
    ['calm', 1, () => () => 0, 2.5, 3, 200], ['ten times as fast', 0.1, () => () => 0, 0.6, 1.2, 60], ['twenty times as slow', 20, () => () => 0, 28, 32, 1600],
    ['a program\'s first use', 1, (rnd) => (_, first) => (first ? 200 * rnd() : 0), 4, 6, 200], ['a hiccup now and then', 1, (rnd) => () => (rnd() < 0.08 ? 150 * rnd() : 0), 5, 15, 200], ['busy a second in three', 1, (rnd) => (t) => (t % 3000 < 1000 ? 40 + 40 * rnd() : 0), 4, 6, 350],
    ['each slice up to 30 ms longer', 1, (rnd) => () => 30 * rnd(), 5, 12, 250], ['each 30 to 90 ms longer', 1, (rnd) => () => 30 + 60 * rnd(), 20, 60, 250],
  ];
  for (const [name, slow, of, middle, longest, most] of cards) {
    const all: Array<{ slices: number; ms: number; most: number }> = [];
    for (let seed = 1; seed <= 12; seed++) { const rnd = lot(seed * 7919), more = of(rnd), c = fresh(); let t = 0; for (let n = 0; n < 6; n++) { const p = picture(c, rnd, t, slow, more); all.push(p); t += p.ms + 2000; } }
    const s = all.map((p) => p.ms / 1000).sort((a, b) => a - b), told = `${name}: ${s[s.length >> 1].toFixed(1)} s in the middle, ${s[s.length - 1].toFixed(1)} at the most, ${Math.max(...all.map((p) => p.slices))} slices, ${Math.round(Math.max(...all.map((p) => p.most)))} ms of work in one`;
    assert.ok(s[s.length >> 1] < middle && s[s.length - 1] < longest && all.every((p) => p.most < most), told);
  }
});

test('a hiccup while two stars are drawn does not make a star dear, and one once held far too dear is learned anew at once', () => {
  // (as it stood on GitHub's Mac: a slice of two stars took 100 ms, and from then on each held a single one)
  const c = fresh(); for (let i = 0; i < 8; i++) c.learn([{ kind: 'stars', est: 100000 * c.unit('stars'), units: 100000 }], 22, 0, 0); const was = c.unit('stars'); assert.ok(was < 4e-4, `${was}`);
  c.learn([{ kind: 'stars', est: 2 * was, units: 2 }], 118, 0, 100); assert.ok(c.unit('stars') < 1.1 * was, `the hiccup: ${c.unit('stars')}`);
  // (a hiccup with some work beside it does, for a few slices, and never more than twenty times the first guess)
  c.learn([{ kind: 'stars', est: 9500 * c.unit('stars'), units: 9500 }], 400, 0, 380); assert.ok(c.unit('stars') <= 20.01 * 3.3e-4, `${c.unit('stars')}`);
  const p = picture(c, lot(5), 0, 1, () => 0); assert.ok(p.slices < 150, `${p.slices} slices`); assert.ok(c.unit('stars') < 1e-3, `${c.unit('stars')}`);
});
