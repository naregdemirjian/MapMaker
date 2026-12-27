// The galaxy's part of the computer test (D900; the Galaxy Studio's plan, step 2b, and its section 5: "Help's computer
// test gains a galaxy part"). It times the graphics card for the studio's work as the studio does it, in slices, each
// waited for: a new kind of part (a drawing program built and used once), a new shape's face-on maps, the 3D's
// samples at the studio's size, the quick picture, a tile of a render; it checks that every slice kept within its
// time, asks for the most memory a studio beside a big picture would hold, and turns the times into "about N s here".
// The costs measured are kept for this card, so that the studio's first slices on it are the right size at once.
// (D3029) All that is of the look before look 6, which galaxies kept from before go on having. A new galaxy is made once,
// as the studio makes it, from letting go of a dial to its finished picture (`timeNewGalaxy`); (D3030) by an engine of
// its own, asked frame by frame as the studio asks: when each of its pictures is there, how long its programs were in the
// making, how smoothly it turns.
import type { Camera } from '../render-engine/camera.ts';
import { galaxyModel, type GalaxySettings } from './galaxy.ts';
import { newDesign } from './galaxy-design.ts';
import { DEFAULT_APPEARANCE } from './galaxy-content.ts';
import { keepCosts, SLICE_MOST } from './galaxy-slices.ts';
import { DETAIL, GalaxyVolume, galaxyVolume, type GalaxyCardTimes } from './galaxy-volume.ts';
import { galaxyLens } from './galaxy6-view-on.ts';
import { makeSpaceView } from './space-view.ts';

/** The six of the galaxy timed. */
const SIX: GalaxySettings = { kind: 'invented', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
/**
 * The galaxy and view timed: a new barred spiral of four arms, seen tilted, as the studio opens on it (since step 4b, a
 * studio galaxy, its star clouds laid on its maps in slices of their own: D904).
 */
export const CARD_TEST_GALAXY: GalaxySettings = { ...SIX, v: 2, design: newDesign(SIX, 1) };
export const CARD_TEST_CAMERA: Camera = { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' } as Camera;
/** The studio's picture at the user's window size, 1,916 × 1,118 (its left column and header aside; D491). */
export const CARD_TEST_SIZE: [number, number] = [1252, 1013];
/** The resting 3D's share of the picture's pixels each way without a graphics card (its fewest, D491). */
const SOFT_REST = 0.36;
/** How much memory a studio beside a big picture holds at most (MiB; the plan's section 4, "Memory and the graphics card"). */
export const CARD_TEST_MEMORY = 704;

/** What the galaxy's part of the computer test found. */
export interface GalaxyCardResult {
  /** False where this computer cannot draw galaxies in 3D (then `why`). */
  ok: boolean; why?: string;
  times?: GalaxyCardTimes;
  /** Seconds: a new kind of part; a new shape (its maps, and the 3D's first pass over them); one 3D sample at the studio's size; the studio's picture from at rest to sharp. */
  newPart?: number; newShape?: number; sample?: number; sharp?: number;
  /**
   * The slices: how many were timed, the longest and the middle one (ms); the longest but those of the first sample
   * over new maps (without a graphics card the card prepares its reading of new maps then, up to 1 s a slice: D900);
   * whether those kept within SLICE_MOST.
   */
  slices?: { count: number; most: number; middle: number; others: number; within: boolean };
  /** A render's pace: seconds for a million pixels at one sample a pixel, at render detail (stars included). */
  renderPace?: number;
  /**
   * (D3029) Seconds from letting go of a dial to a new galaxy's finished picture; `over`: longer than that, and left off. (Absent in results kept before it.)
   * (D3030) To its first, soft picture and to all its shapes; how long its programs were in the making meanwhile (once, when the first galaxy is made); its new pictures a second as it is turned.
   * (D3031) The same seen from near the disc's edge; how long after it was asked for such a picture is there, on a graphics card (ms: the middle one, one in ten).
   */
  finished?: { seconds: number; over: boolean; first?: number; shapes?: number; programs?: number; turning?: number; side?: number; late?: [number, number] };
}

/** (D3029) How long a new galaxy's finished picture is waited for (seconds): without a graphics card it takes minutes. (D3031) And for that from near the disc's edge, seen from so many degrees over it. */
const MOST_SECONDS = 120, SIDE_SECONDS = 20, SIDE = 6;
/** (D3029) A new galaxy made as the studio makes it, at the studio's size, and let go of again. `quick` (the interface's own tests): a small one, left off after two seconds. */
export async function timeNewGalaxy(o: { quick?: boolean; signal?: AbortSignal } = {}): Promise<GalaxyCardResult['finished']> {
  if (!galaxyVolume()) return undefined;
  const most = o.quick ? 2 : MOST_SECONDS, [w, h] = o.quick ? [320, 260] : CARD_TEST_SIZE, g = CARD_TEST_GALAXY, radius = galaxyModel(g).radiusLy;
  // (An engine of its own: the map or the studio behind the test is not in its way, and its programs are made as they are after the software was opened.)
  let vol: GalaxyVolume | null = null; const got: NonNullable<GalaxyCardResult['finished']> = { seconds: most, over: true };
  try {
    vol = new GalaxyVolume(true); const t0 = performance.now(), since = (): number => (performance.now() - t0) / 1000;
    const frame = (turned = 0, lat = CARD_TEST_CAMERA.lat): ReturnType<GalaxyVolume['design']> => vol!.design(g, DEFAULT_APPEARANCE, makeSpaceView({ ...CARD_TEST_CAMERA, lon: CARD_TEST_CAMERA.lon + turned, lat }, w, h, radius, false, galaxyLens(g)), 1);
    let last = 0, programs = 0;
    for (;;) {
      if (o.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const r = frame(), s = vol.look6State, now = since(); if (vol.making6) programs += now - last; last = now;
      if (s?.answered) { got.first ??= now; if (s.done >= 1 && /one there/.test(s.waits)) got.shapes ??= now; }
      if (r?.done && s?.done && s.done >= 2) { Object.assign(got, { seconds: now, over: false }); break; }
      if (now > most || s?.error || !vol.ok) break;
      await nextFrame();
    }
    if (programs > 0) got.programs = programs;
    if (got.over) return got;
    // (turned for two seconds as a hand does, 40 degrees a second; then the same from near the disc's edge, once the picture there is finished: at most so many seconds are waited for that)
    const late: number[] = [], turn = async (lat: number): Promise<number> => {
      const had = vol!.look6State?.pictures ?? 0, t = performance.now(), from = since(); while (since() - from < 2) { if (o.signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); frame(40 * (since() - from), lat); await nextFrame(); }
      const s = vol!.look6State; for (const [asked, there] of s?.live?.times ?? []) if (asked >= t) late.push(there - asked); return ((s?.pictures ?? 0) - had) / (since() - from);
    };
    got.turning = await turn(CARD_TEST_CAMERA.lat);
    for (const from = since(); since() - from < SIDE_SECONDS && vol!.ok && !o.signal?.aborted;) { if (frame(0, SIDE)?.done) { got.side = await turn(SIDE); break; } await nextFrame(); }
    if (late.length > 20) { late.sort((a, b) => a - b); got.late = [late[late.length >> 1], late[Math.floor(0.9 * late.length)]]; }
    return got;
  } catch (e) { if (o.signal?.aborted) throw e; console.warn('A new galaxy could not be timed:', e); return undefined; } finally { vol?.over(); }
}
/** The next frame of the page; soon, where it has none (a window out of sight). */
const nextFrame = (): Promise<void> => new Promise((then) => { const late = setTimeout(then, 100); requestAnimationFrame(() => { clearTimeout(late); then(); }); });

/**
 * The galaxy's part of the computer test. `quick` (the interface's own tests): a smaller picture, smaller maps and two
 * pieces of memory. The test's maps and targets are freed after it.
 */
export function runGalaxyCardTest(o: { quick?: boolean } = {}): GalaxyCardResult {
  const vol = galaxyVolume();
  if (!vol) return { ok: false, why: 'this computer cannot draw galaxies in three dimensions (the galaxy is drawn flat)' };
  const [w, h] = o.quick ? [320, 260] : CARD_TEST_SIZE;
  const view = makeSpaceView(CARD_TEST_CAMERA, w, h, galaxyModel(CARD_TEST_GALAXY).radiusLy);
  const t = vol.cardTest(CARD_TEST_GALAXY, DEFAULT_APPEARANCE, view, 1, o.quick ? { map: 512, memory: 128 } : { memory: CARD_TEST_MEMORY });
  if (!t) return { ok: false, why: 'the graphics card could not hold the test galaxy' };
  if (!o.quick) keepCosts(t.renderer, t.units);
  return { ok: true, ...estimates(t) };
}

const sum = (l: number[]): number => l.reduce((s, v) => s + v, 0);

/** The times turned into what the studio takes (seconds), and the slices' check. */
export function estimates(t: GalaxyCardTimes): Omit<GalaxyCardResult, 'ok' | 'why'> {
  const sample = sum(t.sample) / 1000;
  // (At rest the studio's 3D takes its samples at its resting pixels, its small copy its own, after the maps: D491.)
  const rest = t.soft ? SOFT_REST * SOFT_REST : 1;
  const starsShare = Math.min(1, (t.units.stars * t.stars) / 1000 / Math.max(sample, 1e-6));
  const restSample = sample * (starsShare + (1 - starsShare) * rest);
  const newShape = (sum(t.maps) + t.firstPass) / 1000;
  const sharp = newShape + DETAIL.work.samples * restSample + 24 * (sum(t.smallSample) / 1000);
  const all = [...t.maps, ...t.firstSample, ...t.sample, ...t.smallSample, ...t.render].sort((a, b) => a - b);
  const others = Math.max(0, ...t.maps, ...t.sample, ...t.smallSample, ...t.render);
  // (A render's tile: its pixels at render detail, and the stars over it each sample.)
  const renderPace = (sum(t.render) / 1000) / (512 * 512 / 1e6);
  return {
    times: t, newPart: t.program / 1000, newShape, sample, sharp,
    slices: { count: all.length, most: all[all.length - 1] ?? 0, middle: all[Math.floor(all.length / 2)] ?? 0, others, within: others <= SLICE_MOST },
    renderPace,
  };
}

/** Seconds in words: "0.4 s", "12 s", "3 min 20 s". */
const say = (s: number): string => (s >= 90 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : s >= 10 ? `${Math.round(s)} s` : `${s.toFixed(1)} s`);

type Finished = NonNullable<GalaxyCardResult['finished']>;
/** (D3030) The first picture and all its shapes, where they were timed; the programs' making and the turning. */
const onTheWay = (f: Finished): string => (f.first === undefined ? '' : `a soft picture after ${say(f.first)}, ${f.shapes === undefined ? '' : `all its shapes after ${say(f.shapes)}, `}`);
const besides = (f: Finished): string => [f.programs === undefined ? '' : `; its drawing programs were ${say(f.programs)} in the making, the first time`, f.turning === undefined ? '' : `; turned, ${Math.round(f.turning)} new pictures a second${f.side === undefined ? '' : ` (${Math.round(f.side)} from near its edge)`}${f.late ? `, each there ${Math.round(f.late[0])} ms after it was asked for, one in ten over ${Math.round(f.late[1])} ms` : ''}`].join('');
const newOne = (f: Finished): string => (f.over ? `more than ${f.seconds >= 60 ? `${Math.round(f.seconds / 60)} minutes` : say(f.seconds)}` : `about ${say(f.seconds)}`);

/** One line for the results' table: the studio's times on this computer. */
export function galaxyCardLine(r: GalaxyCardResult): string {
  if (!r.ok) return `Not timed: ${r.why}.`;
  if (r.finished) return `A new galaxy's finished picture ${newOne(r.finished)} after you let go, a soft one ${r.finished.first === undefined ? 'at once' : `after ${say(r.finished.first)}`}${r.finished.turning === undefined ? '' : `, ${Math.round(r.finished.turning)} pictures a second as you turn it${r.finished.side === undefined ? '' : ` (${Math.round(r.finished.side)} from near its edge)`}`}; one of a galaxy made before the new look about ${say(r.sharp!)} after`;
  return `A new kind of part about ${say(r.newPart!)} here, a new shape about ${say(r.newShape!)}, the picture sharp about ${say(r.sharp!)} after you let go`;
}

/** The results as plain text lines, to copy and send. */
export function galaxyCardText(r: GalaxyCardResult): string[] {
  if (!r.ok) return [`Galaxies in 3D: not timed (${r.why})`];
  const t = r.times!, s = r.slices!, ms = (v: number) => `${Math.round(v)} ms`;
  return [
    `Galaxies in 3D, on ${t.renderer || 'an unknown card'}${t.soft ? ' (drawn by the processor)' : ''}:`,
    ...(r.finished ? [`  A new galaxy at ${t.width} x ${t.height}, from letting go of a dial to its finished picture: ${onTheWay(r.finished)}${newOne(r.finished)}${besides(r.finished)}`, '  Galaxies made before the new look:'] : []),
    `  A new kind of part (a drawing program built and first used): ${say(r.newPart!)}`,
    `  A new shape: its maps (${t.map} x ${t.map}) ${say(sum(t.maps) / 1000)} in ${t.maps.length} slices; the 3D's first pass over them ${say(t.firstPass / 1000)}`,
    `  One 3D sample at ${t.width} x ${t.height}: ${say(r.sample!)} in ${t.sample.length} slices (the first sample ${t.firstSample.length} slices)`,
    `  The quick picture at that size, at once: ${ms(t.quick)}`,
    `  The studio's picture, from at rest to sharp: about ${say(r.sharp!)}`,
    `  A render: about ${say(r.renderPace!)} for a million pixels at one sample each`,
    `  Slices: ${s.count}, the middle one ${ms(s.middle)}, the longest ${ms(s.most)}${s.most > s.others ? ` (in the first sample over new maps; the others at most ${ms(s.others)})` : ''}: ${s.within ? `within ${SLICE_MOST} ms` : `some over ${SLICE_MOST} ms`}`,
    `  Memory: ${t.memory.held} of ${t.memory.asked} MB held${t.memory.held < t.memory.asked ? ' (the card could not give more)' : ''}`,
  ];
}
