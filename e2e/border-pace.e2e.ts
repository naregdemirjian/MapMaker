// The pace of border moves, measured from the picture (docs/research/borders/PLAN.md, section 4, points 3, 6 and 7;
// D9006). The yardstick (`border-moves.e2e.ts`) has no rule for pace: stop and go in a run of steps, and steps too
// quick for the eye, are measured here. Small histories (a country taking another in strips), each on land and dates
// of its own, built with the app's own commands, played as a film or as History's Play, drawn small and off screen by
// the app's renderer frame after frame; each strip's share that shows its new owner is read from the colours.
//
//   node --disable-warning=ExperimentalWarning e2e/border-pace.e2e.ts              the table (after a build)
//   ... --pictures      also the moving pictures and the sheets of stills (e2e/output/border-pace/; needs ffmpeg)
//
// The Play rows give the renderer the clock of History's Play (`playTransitions`) off screen, at one speed: they measure the
// pace of the picture under that clock, not History's player itself. The real Play button and Space key are held by
// `border-moves-ui.e2e.ts`.
//
// Each scene is played three ways in the same run:
//   before   the software before step 5 (the renderer's `pacing` off; a film "on the dates"; Play as it was)
//   dates    step 5 with fast films "on the dates" (every move exactly on its date)
//   flow     step 5 as it is by default (fast films in one steady flow, a little behind the dates)
// The measures, over a run (from the first land taken to the last):
//   uneven   how uneven the front's speed is: the spread of the land gained from frame to frame, as a share of its
//            mean (0: perfectly steady; a run that happens within one frame has none); the gain is taken over three
//            frames, so that the picture's own grain does not count
//   still    seconds within the run in which the front stands (gains under a seventh of its mean), and the longest
//   unseen   moves never seen under way (no frame shows them between a twentieth and nineteen twentieths taken)
//   behind   how long after it was due a move arrives at most (due: when the next step sets off by its date; the
//            last: 3 s after its own date, the longest the planner lets it take to keep the run's pace)
//   last     the last step's speed as a share of the run's before it (1: it keeps the run's pace)
// It fails when a mark of the kept table (`border-pace.score.json`) gets worse by more than a little; `--keep` keeps anew.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Harness } from './harness.ts';

const here = dirname(fileURLToPath(import.meta.url));
const KEPT = join(here, 'border-pace.score.json');
const keep = process.argv.includes('--keep');
const pictures = process.argv.includes('--pictures');

/** A scene: West holds the box's first two degrees; the rest (Middle's, to 12) falls to it in strips, at these bounds, on these days. */
interface Scene {
  name: string; title: string;
  bounds: number[]; days: number[];
  /** (D9020) Its strips are drawn slanting, wide at one end and narrow at the other by turns: so many degrees between a bound's two ends. */
  slant?: number;
  /** Recorded as stages of one lasting event (moving through it), else plain changes, each an event of its own. */
  stages?: { end: number };
  play: { clock: 'film'; dps: number; mode: 'all' | 'recorded' } | { clock: 'play'; rate: number } | { clock: 'dates'; dps: number };
  /** The moving picture it is a row of. */
  gif?: 'a' | 'b' | 'c';
}
const even = (n: number) => Array.from({ length: n + 1 }, (_, i) => 2 + (10 * i) / n);
const every = (n: number, gap: number) => Array.from({ length: n }, (_, i) => i * gap);
const SCENES: Scene[] = [
  { name: 'run-2s', title: 'A film: four steps, 2 seconds apart', bounds: even(4), days: every(4, 60), play: { clock: 'film', dps: 30, mode: 'all' }, gif: 'a' },
  { name: 'run-1s', title: 'A film: four steps, 1 second apart', bounds: even(4), days: every(4, 60), play: { clock: 'film', dps: 60, mode: 'all' } },
  { name: 'run-uneven', title: 'A film: four uneven steps, 1.5 seconds apart', bounds: [2, 3.5, 7.5, 9, 12], days: every(4, 60), play: { clock: 'film', dps: 40, mode: 'all' }, gif: 'a' },
  { name: 'run-stages', title: 'A film: four stages of one lasting event, 1.5 seconds each', bounds: even(4), days: every(4, 60), stages: { end: 240 }, play: { clock: 'film', dps: 40, mode: 'recorded' } },
  { name: 'run-stages-dates', title: 'History, the date dragged evenly: the same four stages', bounds: even(4), days: every(4, 60), stages: { end: 240 }, play: { clock: 'dates', dps: 40 } },
  { name: 'fast-one-frame', title: 'A fast film: four steps within one frame', bounds: even(4), days: every(4, 1), play: { clock: 'film', dps: 300, mode: 'all' }, gif: 'b' },
  { name: 'fast-8', title: 'A fast film: eight steps, a tenth of a second apart', bounds: even(8), days: every(8, 30), play: { clock: 'film', dps: 300, mode: 'all' }, gif: 'b' },
  { name: 'fast-12', title: 'A fast film: twelve steps, a quarter of a second apart', bounds: even(12), days: every(12, 30), play: { clock: 'film', dps: 120, mode: 'all' } },
  { name: 'play-1y', title: 'Play in History: four steps a year apart (0.2 s each)', bounds: even(4), days: every(4, 365), play: { clock: 'play', rate: 5 }, gif: 'c' },
  { name: 'play-10y', title: 'Play in History: four steps ten years apart (2 s each)', bounds: even(4), days: every(4, 3652), play: { clock: 'play', rate: 5 }, gif: 'c' },
  { name: 'run-slant', title: 'A film: five steps wide at one end and narrow at the other by turns, 1.5 seconds apart', bounds: even(5), slant: 1.5, days: every(5, 60), play: { clock: 'film', dps: 40, mode: 'all' } },
];
const WAYS = ['before', 'dates', 'flow'] as const;
type Way = typeof WAYS[number];
interface Mark { uneven: number | null; still: number; longest: number; unseen: number; behind: number; last: number | null; took: number; moves: number }

const h = new Harness('border-pace', 4466);
try {
  await h.open();
  const { page } = h;
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Border pace');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-earth').check();
  await page.getByTestId('new-map-create').click();
  await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
  await page.getByTestId('studio-history').click();
  await page.getByTestId('map-canvas').waitFor();
  await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);

  page.on('console', (msg) => { if (msg.text().includes(': ')) console.log(msg.text()); });
  const got = await page.evaluate(async ({ SCENES, WAYS, pictures, dump }) => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench;
    const DAY = 86400000, YEAR = 365.2425;
    const START = { day: -Infinity, ms: 0 };
    const instant = (day: number) => { const d = Math.floor(day); return { day: d, ms: Math.min(DAY - 1, Math.max(0, Math.round((day - d) * DAY))) }; };
    const spaceId: string = s.spaceId, layerId: string = s.layerId;
    const exec = (fn: (w: any, e: any) => any) => s.execute(fn);
    const BLUE = '#3b6fb5', GREY = '#9aa08a';
    const rgbOf = (c: string) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    const cW = rgbOf(BLUE), cM = rgbOf(GREY);

    /** How far a bound's upper end leans east, and its lower one west (degrees). */
    const leanOf = (sc: any, k: number): number => (sc.slant && k > 0 && k < sc.bounds.length - 1 ? ((k % 2 ? 1 : -1) * sc.slant) / 2 : 0);

    // ---- building: each scene on land and dates of its own
    interface Built { sc: any; lon0: number; lat0: number; base: number; west: string }
    const built: Built[] = SCENES.map((sc: any, i: number) => {
      const lon0 = -160 + (i % 8) * 40, lat0 = 20 - Math.floor(i / 8) * 30;
      const base = B.gregorian.fromCivil({ year: 300 + 60 * i, month: 3, day: 1 }).day;
      const ring = (x0: number, x1: number, lean0 = 0, lean1 = 0) => {
        const c: Array<[number, number]> = [[x0 - lean0, 0], [x1 - lean1, 0], [x1 + lean1, 5], [x0 + lean0, 5]], pts: any[] = [];
        for (let k = 0; k < 4; k++) { const [ax, ay] = c[k], [bx, by] = c[(k + 1) % 4], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5)); for (let j = 0; j < n; j++) pts.push(B.lonLatToVec(lon0 + ax + ((bx - ax) * j) / n, lat0 + ay + ((by - ay) * j) / n)); }
        return pts;
      };
      const west = exec((w) => B.commands.createEntity(w, { type_id: 'polity', name: `West ${i}`, color: BLUE }));
      const middle = exec((w) => B.commands.createEntity(w, { type_id: 'polity', name: `Middle ${i}`, color: GREY }));
      exec((w, e) => B.commands.paintTerritory(w, e, { spaceId, layerId, rings: [ring(0, 2)], value: west, snap: 1e-7, mode: { kind: 'correct', t: START }, transition: null }));
      exec((w, e) => B.commands.paintTerritory(w, e, { spaceId, layerId, rings: [ring(2, 12)], value: middle, snap: 1e-7, mode: { kind: 'correct', t: START }, transition: null }));
      const ev = sc.stages ? exec((w) => B.commands.createEvent(w, { name: `${sc.name}`, start: instant(base), end: instant(base + sc.stages.end) })) : null;
      sc.days.forEach((d: number, k: number) => {
        const mode = ev ? { kind: 'new', eventId: ev, at: instant(base + d) } : { kind: 'new', eventId: exec((w) => B.commands.createEvent(w, { name: `${sc.name} ${k + 1}`, start: instant(base + d), end: null })) };
        exec((w, e) => B.commands.paintTerritory(w, e, { spaceId, layerId, rings: [ring(sc.bounds[k], sc.bounds[k + 1], leanOf(sc, k), leanOf(sc, k + 1))], value: west, snap: 1e-7, mode, transition: ev ? { style: 'border', easing: 'smooth', inTurn: true } : null }));
      });
      return { sc, lon0, lat0, base, west };
    });
    await s.flush();

    // ---- a scene's frames, one of the three ways
    const SHOW = 1.5;
    interface Clock { fps: number; frames: number; dateFrame: number[]; draw: (cx: OffscreenCanvasRenderingContext2D, f: number, w: number, hh: number, pretty: boolean) => void; label: (f: number) => string }
    const clockOf = (b: Built, way: string): Clock => {
      const sc = b.sc, last = sc.days[sc.days.length - 1], before = way === 'before';
      const cam = (w: number) => ({ lon: b.lon0 + 6, lat: b.lat0 + 2.5, zoom: Math.log2((360 * (w / 13)) / (0.96 * w)), rotation: 0, projection: 'equirectangular' });
      const r = new B.MapRenderer(); r.caching = 'off';
      if (before && 'pacing' in r) r.pacing = false;
      const prettyPasses = new Set(['background', 'land', 'fills', 'borders']);
      if (sc.play.clock === 'film') {
        const dps = sc.play.dps, from = -2 * dps, to = last + 4.5 * dps, seconds = (to - from) / dps;
        const shots = new Map<number, any>();
        const shotOf = (w: number, hh: number) => {
          let shot = shots.get(w);
          if (!shot) {
            shot = B.defaultShot(spaceId, cam(w), instant(b.base + from), instant(b.base + to), 24, seconds);
            shot.width = w; shot.height = hh; shot.overlays = [];
            shot.transitions = { ...(shot.transitions ?? {}), mode: sc.play.mode, style: 'border', angle: 0, timing: sc.play.mode === 'recorded' ? 'event' : 'seconds', seconds: SHOW, easing: 'smooth', restyleRecorded: false, front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 }, look: 'clean', roughness: 0, soft: 0, wake: 0, terrain: 0, inTurn: true, fast: way === 'flow' ? 'flow' : 'dates' };
            shots.set(w, shot);
          }
          return shot;
        };
        r.quality = { ...B.EXPORT_QUALITY };
        const frames = shotOf(390, 180).frames;
        const fills = { ...B.PASS_DEFS.find((d: any) => d.name === 'fills') }, all = { ...B.PASS_DEFS.find((d: any) => d.name === 'all'), passes: [...prettyPasses], overlays: false };
        return {
          fps: 24, frames, dateFrame: sc.days.map((d: number) => ((d - from) / (to - from)) * (frames - 1)),
          draw: (cx, f, w, hh, pretty) => B.renderFrame(cx, r, s.world, s.engine, shotOf(w, hh), f, pretty ? all : fills, w, hh, null),
          label: (f) => `${(f / 24).toFixed(2)} s`,
        };
      }
      const fps = 30;
      const dps = sc.play.clock === 'play' ? sc.play.rate * YEAR : sc.play.dps;
      const from = -1 * dps, to = last + 4 * dps, frames = Math.round(((to - from) / dps) * fps) + 1;
      const dayAt = (f: number) => from + (f / fps) * dps;
      const playing = sc.play.clock === 'play' && !before && B.borderPlay;
      return {
        fps, frames, dateFrame: sc.days.map((d: number) => ((d - from) / dps) * fps),
        draw: (cx, f, w, hh, pretty) => {
          const t = instant(b.base + dayAt(f));
          const transitions = playing ? B.borderPlay(s.world, spaceId, t, sc.play.rate, instant(b.base + from), { fast: way === 'flow' ? 'flow' : 'dates' }) : undefined;
          cx.clearRect(0, 0, w, hh);
          r.render(cx, B.makeView(cam(w), w, hh), s.world, s.engine, spaceId, t, { passes: pretty ? prettyPasses : new Set(['fills']), transparent: !pretty, layerIds: [layerId], ...(transitions ? { transitions } : {}) });
        },
        label: (f) => { const c = B.gregorian.toCivil(instant(b.base + dayAt(f))); return `year ${c.year}, month ${c.month}`; },
      };
    };

    // ---- measuring
    const W = 390, H = 180, PX = 30;
    const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
    const measure = (b: Built, way: string) => {
      const sc = b.sc, K = sc.days.length, c = clockOf(b, way);
      // The points of each strip, a pixel in from its edges.
      const strips: number[][] = [];
      for (let k = 0; k < K; k++) {
        const pts: number[] = [];
        // (The picture is 13 degrees wide, the box in its middle: half a degree at each side; and 6 high around the box's 5.)
        for (let y = 24; y < H - 24; y += 2) {
          const up = 1 - (2 * (y - 15)) / 150, x0 = Math.ceil((0.5 + sc.bounds[k] + up * leanOf(sc, k)) * PX) + 1, x1 = Math.floor((0.5 + sc.bounds[k + 1] + up * leanOf(sc, k + 1)) * PX) - 2;
          for (let x = x0; x <= x1; x++) pts.push(y * W + x);
        }
        strips.push(pts);
      }
      const area = strips.map((p) => p.length), total = area.reduce((x, y) => x + y, 0);
      const share: number[][] = [];
      for (let f = 0; f < c.frames; f++) {
        cx.clearRect(0, 0, W, H);
        c.draw(cx, f, W, H, false);
        const d = cx.getImageData(0, 0, W, H).data;
        share.push(strips.map((pts) => {
          let n = 0;
          for (const p of pts) { const q = p * 4; const dw = (d[q] - cW[0]) ** 2 + (d[q + 1] - cW[1]) ** 2 + (d[q + 2] - cW[2]) ** 2, dm = (d[q] - cM[0]) ** 2 + (d[q + 1] - cM[1]) ** 2 + (d[q + 2] - cM[2]) ** 2; if (dw < dm) n++; }
          return n / pts.length;
        }));
      }
      const G = share.map((sh) => sh.reduce((x, v, k) => x + v * area[k], 0) / total);
      const firstAt = (ok: (f: number) => boolean) => { for (let f = 0; f < c.frames; f++) if (ok(f)) return f; return c.frames - 1; };
      const f0 = Math.max(0, firstAt((f) => G[f] > 0.005) - 1), f1 = firstAt((f) => G[f] >= 0.995);
      const n = Math.max(1, f1 - f0), mean = (G[f1] - G[f0]) / n;
      let varsum = 0, still = 0, longest = 0, run = 0;
      for (let f = f0 + 1; f <= f1; f++) { const lo = Math.max(f0, f - 2), hi = Math.min(f1, f + 1), dG = (G[hi] - G[lo]) / (hi - lo); varsum += (dG - mean) ** 2; if (dG < 0.15 * mean) { still++; run++; longest = Math.max(longest, run); } else run = 0; }
      const startOf = (k: number) => firstAt((f) => share[f][k] > 0.03), arriveOf = (k: number) => firstAt((f) => share[f][k] >= 0.97);
      let unseen = 0, behind = 0;
      for (let k = 0; k < K; k++) {
        if (!share.some((sh) => sh[k] > 0.05 && sh[k] < 0.95)) unseen++;
        const due = k + 1 < K ? Math.ceil(c.dateFrame[k + 1] - 1e-6) : Math.ceil(c.dateFrame[k] + 2 * SHOW * c.fps);
        behind = Math.max(behind, (arriveOf(k) - due) / c.fps);
      }
      const sK = startOf(K - 1), aK = arriveOf(K - 1), s1 = startOf(0);
      const lastRate = area[K - 1] / Math.max(1, aK - sK + 1), runRate = (total - area[K - 1]) / Math.max(1, sK - s1);
      if (dump && sc.name.includes(dump)) console.log(`${sc.name} ${way}: ` + share.map((sh, f) => `${f}:${sh.map((v) => Math.round(v * 100)).join(',')}`).filter((_, f) => f >= f0 - 1 && f <= f1 + 1).join('  '));
      return { mark: { uneven: n > 1 ? Math.sqrt(varsum / n) / mean : null, still: still / c.fps, longest: longest / c.fps, unseen, behind, last: n > 1 && sK > s1 ? lastRate / runRate : null, took: n / c.fps, moves: K }, f0, f1, clock: c };
    };

    const table: Array<{ name: string; title: string; marks: Record<string, any> }> = [];
    const spans = new Map<string, { f0: number; f1: number }>();
    for (const b of built) {
      const marks: Record<string, any> = {};
      for (const way of WAYS) {
        // (Play in History and the date dragged have no "on the dates" of their own but for Play's fast steps.)
        if (way === 'dates' && b.sc.play.clock === 'dates') continue;
        const got = measure(b, way);
        marks[way] = got.mark;
        const sp = spans.get(b.sc.name);
        spans.set(b.sc.name, { f0: Math.min(sp?.f0 ?? Infinity, got.f0), f1: Math.max(sp?.f1 ?? 0, got.f1) });
      }
      table.push({ name: b.sc.name, title: b.sc.title, marks });
    }

    // ---- the moving pictures: rows of two panels, the same frames two ways
    const gifs: Array<{ name: string; frames: string[]; sheet: string; fps: number }> = [];
    if (pictures) {
      const PW = 400, PH = 180, pad = 10, head = 30, cap = 20, rowHead = 20;
      const png = async (c: OffscreenCanvas) => { const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(bin); };
      const plans: Array<{ gif: string; name: string; title: string; ways: [string, string]; heads: [string, string] }> = [
        { gif: 'a', name: 'step5-a-a-run-of-steps', title: 'A run of steps in a film that animates every change', ways: ['before', 'flow'], heads: ['Before: each step eases in and out, and stands', 'After: one advance, a steady pace'] },
        { gif: 'b', name: 'step5-b-fast-film-both-ways', title: 'A fast film, both ways (a switch on the film)', ways: ['dates', 'flow'], heads: ['On the dates: every move exactly on its date', 'Steady flow: at most 1.5 s behind the dates'] },
        { gif: 'c', name: 'step5-c-play-in-history', title: 'Play in History (5 years a second)', ways: ['before', 'flow'], heads: ['Before: a plain change happens at once', 'After: it moves while History plays'] },
      ];
      for (const plan of plans) {
        const rows = built.filter((b) => b.sc.gif === plan.gif);
        if (!rows.length) continue;
        const wide = 2 * PW + 3 * pad, high = head + rows.length * (rowHead + PH + cap + pad) + pad;
        const clocks = rows.map((b) => plan.ways.map((way) => clockOf(b, way)));
        // Every row from a second before its first land moves to a second after its last arrives, at 12 pictures a second.
        const stepOf = (c: any) => c.fps / 12;
        const spanOf = (b: Built, c: any) => { const sp = spans.get(b.sc.name)!; return { from: Math.max(0, sp.f0 - Math.round(0.7 * c.fps)), to: Math.min(c.frames - 1, sp.f1 + Math.round(1 * c.fps)) }; };
        const counts = rows.map((b, j) => { const c = clocks[j][0], sp = spanOf(b, c); return Math.floor((sp.to - sp.from) / stepOf(c)) + 1; });
        const count = Math.max(...counts);
        const panel = new OffscreenCanvas(PW, PH), pc = panel.getContext('2d') as OffscreenCanvasRenderingContext2D;
        const frameAt = async (i: number): Promise<OffscreenCanvas> => {
          const out = new OffscreenCanvas(wide, high), o = out.getContext('2d') as OffscreenCanvasRenderingContext2D;
          o.fillStyle = '#ffffff'; o.fillRect(0, 0, wide, high);
          o.fillStyle = '#111'; o.font = '600 16px sans-serif'; o.textBaseline = 'middle'; o.fillText(plan.title, pad, head / 2 + 1);
          rows.forEach((b, j) => {
            const y = head + j * (rowHead + PH + cap + pad);
            plan.ways.forEach((_, w) => {
              const c = clocks[j][w], sp = spanOf(b, c), f = Math.min(sp.to, sp.from + i * stepOf(c));
              pc.clearRect(0, 0, PW, PH);
              c.draw(pc, f, PW, PH, true);
              const x = pad + w * (PW + pad);
              o.fillStyle = '#333'; o.font = '600 13px sans-serif'; o.fillText(plan.heads[w], x + 2, y + rowHead / 2);
              o.drawImage(panel, x, y + rowHead);
              o.strokeStyle = '#888'; o.strokeRect(x + 0.5, y + rowHead + 0.5, PW - 1, PH - 1);
              o.fillStyle = '#111'; o.font = '12px sans-serif';
              o.fillText(w === 0 ? `${b.sc.title.replace(/^[^:]*: /, '')}` : c.label(f), x + 2, y + rowHead + PH + cap / 2 + 1);
            });
          });
          return out;
        };
        const frames: string[] = [];
        for (let i = 0; i < count; i++) frames.push(await png(await frameAt(i)));
        // The sheet of stills: six frames of the first row, both ways, in a row each.
        const b = rows[0], n = 6, sw = 300, sh = 135;
        const sheet = new OffscreenCanvas(n * (sw + pad) + pad, head + 2 * (rowHead + sh + cap + pad) + pad), so = sheet.getContext('2d') as OffscreenCanvasRenderingContext2D;
        so.fillStyle = '#ffffff'; so.fillRect(0, 0, sheet.width, sheet.height);
        so.fillStyle = '#111'; so.font = '600 16px sans-serif'; so.textBaseline = 'middle'; so.fillText(`${plan.title}: ${b.sc.title.replace(/^[^:]*: /, '')} (frames in a row)`, pad, head / 2 + 1);
        const small = new OffscreenCanvas(sw, sh), sc2 = small.getContext('2d') as OffscreenCanvasRenderingContext2D;
        plan.ways.forEach((_, w) => {
          const c = clocks[0][w], sp = spans.get(b.sc.name)!, y = head + w * (rowHead + sh + cap + pad);
          so.fillStyle = '#333'; so.font = '600 13px sans-serif'; so.fillText(plan.heads[w], pad + 2, y + rowHead / 2);
          for (let i = 0; i < n; i++) {
            const f = Math.round(sp.f0 + ((sp.f1 - sp.f0) * (i + 0.5)) / n);
            sc2.clearRect(0, 0, sw, sh);
            c.draw(sc2, f, sw, sh, true);
            const x = pad + i * (sw + pad);
            so.drawImage(small, x, y + rowHead);
            so.strokeStyle = '#888'; so.strokeRect(x + 0.5, y + rowHead + 0.5, sw - 1, sh - 1);
            so.fillStyle = '#111'; so.font = '12px sans-serif'; so.fillText(c.label(f), x + 2, y + rowHead + sh + cap / 2 + 1);
          }
        });
        gifs.push({ name: plan.name, frames, sheet: await png(sheet), fps: 12 });
      }
    }
    return { table, gifs };
  }, { SCENES, WAYS: [...WAYS], pictures, dump: process.argv.find((a) => a.startsWith('--dump='))?.slice(7) ?? '' });

  // ---- the table
  const fmt = (v: number | null, d = 2) => (v === null || v === undefined ? '–' : v.toFixed(d));
  const md: string[] = ['# The pace of border moves', '', 'Made by `e2e/border-pace.e2e.ts` (its head says what each measure is). Seconds are seconds of film or of playing.', ''];
  md.push('| Scene | Way | Uneven | Stands (s), longest | Never seen under way | Behind at most (s) | Last step\'s pace | The run takes (s) |', '|---|---|---|---|---|---|---|---|');
  const score: Record<string, Mark> = {};
  for (const row of got.table) for (const way of WAYS) {
    const k = row.marks[way] as Mark | undefined;
    if (!k) continue;
    score[`${row.name}|${way}`] = k;
    md.push(`| ${row.title} | ${way} | ${fmt(k.uneven)} | ${fmt(k.still)}, ${fmt(k.longest)} | ${k.unseen} of ${k.moves} | ${fmt(Math.max(0, k.behind))} | ${fmt(k.last)} | ${fmt(k.took)} |`);
  }
  mkdirSync(h.out, { recursive: true });
  writeFileSync(join(h.out, 'score.md'), md.join('\n') + '\n');
  writeFileSync(join(h.out, 'score.json'), JSON.stringify(score, null, 1) + '\n');
  console.log(md.join('\n'));

  for (const g of got.gifs) {
    const dir = join(h.out, `${g.name}-frames`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    g.frames.forEach((f, i) => writeFileSync(join(dir, `${String(i).padStart(4, '0')}.png`), Buffer.from(f, 'base64')));
    writeFileSync(join(h.out, `${g.name}-stills.png`), Buffer.from(g.sheet, 'base64'));
    const gif = join(h.out, `${g.name}.gif`);
    try {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(g.fps), '-i', join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none', '-loop', '0', gif]);
      console.log(`${gif} (${g.frames.length} frames)`);
    } catch (e) { console.log(`no moving picture (${(e as Error).message}); the frames are in ${dir}`); }
    rmSync(dir, { recursive: true, force: true });
  }

  // ---- against the kept table: step 5's way must not get worse
  let worse = 0;
  if (keep) { writeFileSync(KEPT, JSON.stringify(score, null, 1) + '\n'); console.log(`kept: ${KEPT}`); }
  else if (existsSync(KEPT)) {
    const kept = JSON.parse(readFileSync(KEPT, 'utf8')) as Record<string, Mark>;
    for (const [key, was] of Object.entries(kept)) {
      if (key.endsWith('|before')) continue;
      const now = score[key];
      if (!now) continue;
      const bad: string[] = [];
      if ((now.uneven ?? 0) > (was.uneven ?? 0) + 0.15) bad.push(`uneven ${fmt(was.uneven)} to ${fmt(now.uneven)}`);
      if (now.longest > was.longest + 0.1) bad.push(`stands ${fmt(was.longest)} s to ${fmt(now.longest)} s`);
      if (now.unseen > was.unseen) bad.push(`never seen under way ${was.unseen} to ${now.unseen}`);
      if (now.behind > Math.max(0, was.behind) + 0.1) bad.push(`behind ${fmt(was.behind)} s to ${fmt(now.behind)} s`);
      if (bad.length) { worse++; console.log(`WORSE ${key}: ${bad.join('; ')}`); }
    }
    console.log(worse ? `${worse} marks worse than kept` : 'no mark worse than kept');
  }
  await h.finish(worse ? new Error(`${worse} marks of the pace worse than kept`) : undefined);
} catch (e) {
  await h.finish(e);
}
