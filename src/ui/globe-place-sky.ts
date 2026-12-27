// (D1186) The sky of the place where a solar system of the user's own stands, the app's side of it. The links the user made
// say where that is (globe-outward.ts): in a galaxy, among the stars of a star map, or nowhere. In a galaxy its worlds see
// that galaxy from their own place in it: a sky made once, in the background, by workers beside the page (sky-worker.ts),
// and kept on this computer; until it is there they see the app's own. On a star map they see its stars where these stand
// from there. Without a link nothing here is asked for, and the sky is the app's own as before.
import type { GlobeView } from '../globe3d/view.ts';
import type { PlaceJob } from '../globe3d/sky-place.ts';
import type { NearAsk, SkyAsk, SkyTell } from '../globe3d/sky-worker.ts';
import type { SeenStar } from '../globe3d/sky-near.ts';
import { galaxyModel, noiseSeedOf } from '../space/galaxy.ts';
import { paintedArms } from '../space/galaxy-picture.ts';
import { SUN_FROM_CENTRE_LY } from '../space/legacy/galaxy-v1.ts';
import { spaceSettingsOf } from '../world-model/world-settings.ts';
import type { Outward } from './globe-outward.ts';

/** The size of the sky's picture (the app's own is as large), and of the pieces it is made in. */
const W = 4096, H = 2048, PIECE = 128;
/** The laws a sky is made by: another number, and the skies kept are made again. */
const LAWS = 2;

/** What a system sees: the galaxy about it (what its sky is made from, and the name it is kept under); its neighbours; which of the app's own bright stars. */
export interface SkyWanted { galaxy: { key: string; job: PlaceJob } | null; near: { key: string; ask: NearAsk } | null; bright: 'invented' | 'real' }

const REAL_STARS = 'data/globe/sky-stars-earth.bin';
/** The sky that the links of a system lead to (null: they lead to none, and it sees the app's own). */
export function skyWanted(out: Outward): SkyWanted | null {
  // (The links read once give the same answer: `out` is made anew when the project changes.)
  if (!known.has(out)) known.set(out, wantedOf(out));
  return known.get(out)!;
}
const known = new WeakMap<Outward, SkyWanted | null>();
function wantedOf(out: Outward): SkyWanted | null {
  const g = out.maps.find((m) => m.level.kind === 'galaxy'), maps = out.maps.filter((m) => m.level.kind === 'stars'), of = g && spaceSettingsOf(g.map)?.galaxy, real = maps.some((m) => spaceSettingsOf(m.map)?.catalogue === 'nearby');
  if (!out.maps.length) return null;
  // (At the Sun's own place in the Milky Way, or among the real stars about it with no other galaxy round them: the real sky's band.)
  const sun = of?.kind === 'milkyway' && Math.hypot(g!.star[0] + SUN_FROM_CENTRE_LY, g!.star[1], g!.star[2]) < 100, home = of ? sun : real;
  let galaxy: SkyWanted['galaxy'] = null;
  if (of && !sun) {
    const model = galaxyModel(of);
    // (Plain numbers alone go to the workers. What names there are, and where its own home is, are no part of its light.)
    const job = JSON.parse(JSON.stringify({ model, arms: paintedArms(model), seed: noiseSeedOf(of), ours: of.kind === 'milkyway', at: g!.star }, (k, v) => (k === 'name' || k === 'home' ? undefined : v))) as PlaceJob;
    galaxy = { key: `v${LAWS}|${W}|${hashed(JSON.stringify(job))}`, job };
  }
  const near = maps.length ? {
    maps: maps.map((m) => { const own = m.cat.byId.get(m.body)!; return { stars: m.cat.stars.map(({ id, name, x, y, z, absmag, spect }) => ({ id, name, x, y, z, absmag, spect })), from: m.here, own: m.cat.stars.filter((s) => s.id === own.id || (s.system !== 0 && s.system === own.system && Math.hypot(s.x - own.x, s.y - own.y, s.z - own.z) < 0.02)).map((s) => s.id) }; }),
    real: home && real ? new URL(REAL_STARS, typeof document === 'undefined' ? 'file:///' : document.baseURI).href : null,
  } : null;
  return { galaxy, near: near && { key: hashed(JSON.stringify([maps.map((m) => [m.map.id, spaceSettingsOf(m.map), m.body, m.here]), !!near.real])), ask: near }, bright: home ? 'real' : 'invented' };
}
/** A long text's short name (two ways of mixing its letters: 64 bits). */
function hashed(s: string): string {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** The sky under way: whose, what for; the worker that reads, tells of the near stars and keeps; those that make it, and how many pieces each has before it (none before it is ready); how far it has got. */
interface Under {
  v: GlobeView; at: string; wanted: SkyWanted; first: Worker | null; pool: Worker[]; has: Map<Worker, number>;
  stage: 'looking' | 'none kept' | 'making' | 'keeping' | 'there' | 'failed'; next: ReturnType<typeof handOut> | null; made: number; timer: number; from: number; took: { ready: number; made: number; work: number; kept: number; bytes: number };
}
let now: Under | null = null;
/** The neighbours in the sky, the brightest first (for their names). */
let seen: SeenStar[] = [];
export const neighbours = (): SeenStar[] => seen;
/** How the sky under way stands (for tests, and for whoever measures): its stage, how much of it is made, and what it took (milliseconds: until the first worker was ready, from the start to the last piece, the workers' own work all together, the keeping; bytes kept), and the neighbours, the brightest first. */
export const skyUnder = (): { stage: Under['stage']; made: number; workers: number; key: string | null; took: Under['took']; near: SeenStar[] } | null => (now ? { stage: now.stage, made: now.made / ((W / PIECE) * (H / PIECE)), workers: now.pool.length, key: now.wanted.galaxy?.key ?? null, took: now.took, near: seen } : null);

const worker = (hear: (m: SkyTell, w: Worker) => void, failed: () => void): Worker | null => {
  try {
    const w = new Worker(new URL('sky-worker.js', document.baseURI), { type: 'module' });
    w.onmessage = (e: MessageEvent<SkyTell>) => hear(e.data, w);
    w.onerror = failed;
    return w;
  } catch { return null; }
};
const ask = (w: Worker | null, m: SkyAsk, give: Transferable[] = []): void => { w?.postMessage(m, give); };

/** The globe is in a system, linked outward as said, or in none (null): its sky is looked for on this computer, or let go. */
export function skyHere(v: GlobeView, out: Outward | null): void {
  const wanted = out && skyWanted(out), at = wanted ? `${wanted.galaxy?.key ?? ''}|${wanted.near?.key ?? ''}|${wanted.bright}` : '';
  if (now && now.v === v && now.at === at) return;
  const was = now, same = !!was && was.v === v && was.wanted.galaxy?.key === wanted?.galaxy?.key;
  // (Another place on the same star map: its galaxy's sky stays, or goes on being made.)
  if (!same) stop();
  if (!wanted) { if (v.hasSky) { v.skyField.begin(null); v.skyField.setNear(null, 1, 'invented'); v.skyChanged(); } seen = []; now = null; return; }
  if (same) { was!.wanted = wanted; was!.at = at; } else {
    now = { v, at, wanted, first: null, pool: [], has: new Map(), stage: wanted.galaxy ? 'looking' : 'there', next: null, made: 0, timer: 0, from: performance.now(), took: { ready: 0, made: 0, work: 0, kept: 0, bytes: 0 } };
    v.skyField.begin(wanted.galaxy?.key ?? null, W, H);
  }
  const u = now!;
  if (!wanted.near) { seen = []; v.skyField.setNear(null, 1, wanted.bright); v.skyChanged(); }
  if (wanted.near || (wanted.galaxy && !same)) u.first ??= worker((m, w) => heard(u, m, w), () => failed(u));
  if (!u.first) { u.stage = 'failed'; return; }
  if (wanted.near) ask(u.first, { near: wanted.near.ask });
  if (wanted.galaxy && !same) ask(u.first, { kept: wanted.galaxy.key });
}
function stop(): void {
  if (!now) return;
  window.clearInterval(now.timer);
  for (const w of new Set([now.first, ...now.pool])) w?.terminate();
  now.first = null; now.pool = []; now.has.clear();
}
function failed(u: Under): void {
  if (u !== now) return;
  // (No worker, or one that broke: the app's own sky stays, and nothing is said: it is a sky.)
  stop(); u.stage = 'failed'; u.v.skyField.begin(null); u.v.skyChanged();
}

function heard(u: Under, m: SkyTell, w: Worker): void {
  if (u !== now) return;
  const f = u.v.skyField, key = u.wanted.galaxy?.key ?? '';
  if ('near' in m) { seen = m.seen; f.setNear(m.near, NEAR_TEXEL, u.wanted.near?.ask.real ? 'none' : u.wanted.bright); u.v.skyChanged(); rest(u); return; }
  if ('none' in m) { u.stage = 'none kept'; return; }
  if ('ready' in m) { u.took.ready ||= m.ms; u.has.set(w, 0); feed(u); return; }
  if ('kept' in m) { u.took.kept = m.ms; u.took.bytes = m.kept; u.stage = 'there'; stop(); return; }
  f.lay(key, m.at, m.points);
  if (m.whole) { whole(u); u.stage = 'there'; rest(u); return; }
  if (!m.made || !m.at) return;
  // (Laid on the card, the piece goes to the one who keeps the whole.)
  ask(u.first, { put: { x: m.at.x, y: m.at.y, size: m.made.size, rgba: m.at.rgba, stars: m.made.stars } }, [m.at.rgba.buffer as ArrayBuffer, m.made.stars.buffer as ArrayBuffer]);
  u.made++; u.took.work += m.made.ms; u.has.set(w, u.has.get(w)! - 1);
  if (u.made < (W / PIECE) * (H / PIECE)) { feed(u); return; }
  u.took.made = performance.now() - u.from; u.stage = 'keeping';
  whole(u);
  for (const x of u.pool) if (x !== u.first) x.terminate();
  u.pool = []; u.has.clear(); window.clearInterval(u.timer);
  ask(u.first, { keep: key, W, H });
}
/** All of the sky has come: it passes over the app's own. */
function whole(u: Under): void { u.v.skyField.finish(u.wanted.galaxy!.key); u.v.skyChanged(); }
/** The first worker has no more to do, once the sky is there: it goes. */
function rest(u: Under): void { if (u.stage === 'there') { u.first?.terminate(); u.first = null; } }
/**
 * The pieces of a sky's picture, `size` dots a side, handed out to some workers: each has its own part of the sky, as whole rows as may be (whoever comes to a cloud works
 * out all of it, once: neighbours in different hands cost it twice), and who is done takes from the end of the longest part left.
 */
export function handOut(W: number, H: number, size: number, workers: number): (worker: number) => [number, number] | null {
  const n = (W / size) * (H / size), across = W / size, at = (i: number): [number, number] => [(i % across) * size, Math.floor(i / across) * size], parts = Array.from({ length: workers }, (_, i) => [Math.floor((n * i) / workers), Math.floor((n * (i + 1)) / workers)]);
  return (worker) => {
    const own = parts[worker];
    if (own[0] < own[1]) return at(own[0]++);
    const most = parts.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
    return most[0] < most[1] ? at(--most[1]) : null;
  };
}
/** The next pieces given out: to all workers while the globe is at rest, to half of them while it moves; each has some waiting, so that none stands idle while the page draws. */
function feed(u: Under): void {
  const v = u.v, quiet = v.resting && !v.settings.speed && performance.now() - v.movedAt > 500, hands = [...u.has.keys()].slice(0, quiet ? u.pool.length : Math.max(1, u.pool.length >> 1));
  for (let before = 0; before < AHEAD; before++) for (const w of hands) {
    if (u.has.get(w) !== before) continue;
    const piece = u.next?.(u.pool.indexOf(w));
    if (!piece) return;
    u.has.set(w, before + 1);
    ask(w, { piece, size: PIECE });
  }
}
/** How many pieces a worker has before it (a quarter of a second's work): a page busy with its picture answers late, and what is begun when the hand comes to the globe is still finished. */
const AHEAD = 3;
/** The sky that is not kept yet is made, in a quiet moment, by all processors but two. True while it is being looked for or made. */
export function skyInQuiet(): boolean {
  const u = now;
  if (!u?.wanted.galaxy || u.stage === 'there' || u.stage === 'failed') return false;
  if (u.stage !== 'none kept') return u.stage !== 'keeping';
  // (Six at most: each takes some 130 MB while it works. D1254: two processors are left, for the page and for the browser's clearing up after the workers: with one left, four
  // were all taken for half a minute, and the sky was there no sooner.)
  const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2));
  u.stage = 'making'; u.from = performance.now();
  u.next = handOut(W, H, PIECE, n);
  for (let i = 0; i < n; i++) { const w = i === 0 ? u.first : worker((m, x) => heard(u, m, x), () => failed(u)); if (w) { u.pool.push(w); ask(w, { job: u.wanted.galaxy.job, W, H }); } }
  u.timer = window.setInterval(() => feed(u), 250);
  return true;
}
/** Whether a film would begin before the sky under way is there; and that sky waited for, made at once. */
export const skyWaits = (): boolean => !!now?.wanted.galaxy && !now.v.skyField.whole && now.stage !== 'failed';
export async function skyReady(): Promise<void> {
  const u = now;
  while (u && now === u && skyWaits()) { skyInQuiet(); await new Promise((r) => window.setTimeout(r, 100)); }
}
/** A dot's share of the sky the near stars' light is told by (sky-worker.ts NEAR_TEXEL). */
const NEAR_TEXEL = ((2 * Math.PI) / 4096) * (Math.PI / 2048);
