// The yardstick of border moves (docs/research/borders/PLAN.md, sections 2 and 8; D9001): for each scenario of
// `border-moves.scenarios.ts`, which of the plan's seven rules, and the eighth of step 7, the software breaks. The picture is the judge: every
// scenario is built with the app's own commands on land and dates of its own, drawn small and off screen by the app's
// renderer at many moments (standing on dates, and as a film's frames), and each point's owner is read from its colour.
//
//   node --disable-warning=ExperimentalWarning e2e/border-moves.e2e.ts            the score, against the kept one
//   node --disable-warning=ExperimentalWarning e2e/border-moves.e2e.ts --keep     and keep it as the new score
//   ... --before     with the timing of before the planner (D9002): films not in turn, changes without the marker
//   ... --old        the kept test of old work (D9003): every scenario made the old way (no marker, films not in
//                    turn), drawn frame after frame as a film is, and each point's owner compared with the kept ones
//                    (`border-moves.old-work.json.gz`; with --keep: kept anew). It fails when old work is drawn otherwise.
//                    Points on an edge in the picture (a border at rest, a front's own line) are left out: a pixel
//                    there is two owners' at once. Dissolves are left out: their patches are drawn by lot anew each run.
//   ... --new        the pin of new work (D9004): the same pictures of every scenario made the new way, compared with
//                    the kept ones of step 2 (`border-moves.new-work.json.gz`). A scenario may be drawn otherwise only
//                    when one of its pictures says two moves were under way on the same land, or one waited for another
//                    (the renderer's `lastMoveNotes`: 'over', 'again', 'waits long', 'overrules'): what step 3 is for; or that
//                    a film did not move a change a second time after its recorded move ('once'), or that a country
//                    gaining land while losing all it has set off from the land it still shows ('last land'): faults mended in D9004; or
//                    (D9006) that a step keeps its run's pace ('pace'), or that a fast film is drawn in its steady flow,
//                    a little behind the dates ('behind'); or (D9008) that a recorded change too short to be seen in a
//                    film that moves every change is given the film's time ('quick'). Any other scenario drawn otherwise
//                    fails. With --keep: kept anew. (D9013: kept anew by name for the 89 scenarios in which land is taken
//                    from across the sea, or with no border on its taker's land: the landing's straight front.)
//   ... --full       (D9008) with "Each change arrives before the next one sets off" switched off, for the map and for
//                    every film: rule 3 is then not asked for (each takes its full time, the next one waits at the
//                    border); all the others are, "at rest" when the picture has nothing under way. Its own kept score
//                    (`border-moves.full-score.json`).
//   ... --part=1/3   (D9008) every third batch (those by hand, then six times 50 by lot), from the first: three such
//                    runs side by side (each has a service, a project and pictures of its own) are the whole yardstick.
//   ... --part=1/7 --share=1/3   (D9015) of those batches every third scenario only, from the first (all are built, so each
//                    stands on the map as in the whole run). `border-all.mjs` runs everything so, side by side.
//   ... --worst=8    (D9010) the sheets show the worst cases of that rule alone, those by lot too (`worst-<batch>.png`).
//   ... --only='a name;another' --strip=30 --from=40 --to=70   picture after picture of these scenarios alone (days on the
//                    dates, pictures of a film): strip-<name>.png. A scenario may also be a playing (`play: true`, step 8):
//                    History's Play by its own clock, picture by picture, as the window shows it.
//   ... --no-pace    with the renderer's `pacing` off (step 4's drawing): with --new, every scenario without a note of
//                    D9004 must then be drawn exactly as kept.
//
// It fails when a scenario breaks a rule that the kept score (`border-moves.score.json`) says it kept, and when a
// pinned scenario (nothing in it follows on closely) is not drawn to the pixel as with the timing of before. Written to
// e2e/output/border-moves/: score.json, score.md (the table) and worst.png (small frames of the worst cases).
//
// The rules, as measured (a point's owner is the nearest owner's colour; points on a line or a highlight are left out):
//  1 no jump: between two moments, land changing owner that does not shrink as the moments are taken closer;
//  2 it starts at the border: the first land a move takes touches land its owner showed when it set off (with no
//    shared border on record: the part of its land nearest to that owner's; a country that held none has none to come from: D9023);
//  3 arrived before the next: when a move that follows on from it sets off, all its land shows its owner; one told by hand
//    that is still under way when its follower sets off (step 8, D9026) is asked when it has been shown for its time, and
//    at six tenths of that more than a tenth of its land must still be to come: a length told is not cut short (nor is
//    an event's own time on the screen, D9028, by another event's step; D9030: nor in a row of such events, where the
//    next one waits and is asked from when it sets off; and all its land has shown its owner by the end of it, also
//    where that changes hands again before);
//  4 only forward: land that came to show its owner does not show another before its next recorded change;
//  5 at rest, the record: with nothing under way, and on a film's first and last frame, the picture is the record;
//  6 one routine: a frame drawn afresh, the same frame drawn after others (kept pictures), and a film "as recorded"
//    against the working view at the same instant, agree;
//  7 what is clicked is what is seen: what a click asks (`ownerShown` of the renderer that drew the picture, then the
//    record; D9018) against the picture, on dates and in films (not of land that fades: it shows two colours at once);
//  8 one line, no islands (step 7, D9010): a piece of an owner's land that stands apart from the rest of it in the
//    picture stands apart in the record too, before the first change or after one of those begun by then, or is what its
//    own move's front leaves last (at a jagged coast); and no later move of an owner runs on behind land that an earlier
//    one has still to take (where everything that moves is an advancing front: patches, fades and expansions from a
//    place are islands by their nature). Another country's land taken on the same day may fall by itself, before the
//    land between them has: that is no island (D9015).
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Harness } from './harness.ts';
import { named, byLot, OWNERS, type Scenario } from './border-moves.scenarios.ts';

const here = dirname(fileURLToPath(import.meta.url));
const allTime = process.argv.includes('--full');
const KEPT = join(here, allTime ? 'border-moves.full-score.json' : 'border-moves.score.json');
const keep = process.argv.includes('--keep');
const newWork = process.argv.includes('--new');
const oldWork = process.argv.includes('--old') || newWork;
const asBefore = process.argv.includes('--before') || (oldWork && !newWork);
const OLD = join(here, newWork ? 'border-moves.new-work.json.gz' : 'border-moves.old-work.json.gz');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const worstOf = Number(process.argv.find((a) => a.startsWith('--worst='))?.slice(8) ?? 0);
// `--strip[=30]`, with `--only`: each scenario chosen, picture after picture (from day `--from=` to `--to=`): strip-<its name>.png.
const stripN = process.argv.find((a) => a === '--strip' || a.startsWith('--strip=')), numberOf = (name: string): number | undefined => { const a = process.argv.find((x) => x.startsWith(`--${name}=`)); return a ? Number(a.slice(name.length + 3)) : undefined; };
const strip = stripN ? { n: Number(stripN.slice(8)) || 30, from: numberOf('from'), to: numberOf('to') } : null;
const lotCount = Number(process.argv.find((a) => a.startsWith('--lot='))?.slice(6) ?? 300);
// (Step 7's own scenarios have no marks from before it: old work and the pin of new work are asked of the others.)
let scenarios: Scenario[] = [...named(), ...byLot(20261222, lotCount)].filter((s) => !oldWork || !s.step7);
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7).split('/').map(Number);
const share = process.argv.find((a) => a.startsWith('--share='))?.slice(8).split('/').map(Number);
const some = !!only || !!part;
if (only) scenarios = scenarios.filter((s) => only.split(';').some((x) => s.name.includes(x)));

type Mark = 'ok' | 'broken' | 'na';
interface Row { name: string; kind: string; hand: boolean; rules: Mark[]; values: number[]; over: number[]; notes: string[]; pin?: number; atOnce?: number; held?: number }

// (Runs of different kinds can go on side by side: each has its own service, projects and pictures.)
const [runName, runPort] = allTime ? ['border-moves-full', 4500] : newWork ? (process.argv.includes('--no-pace') ? ['border-moves-new-no-pace', 4510] : ['border-moves-new', 4520]) : oldWork ? ['border-moves-old', 4530] : ['border-moves', 4463];
const h = new Harness(part ? `${runName}-${part[0]}${share ? `-${share[0]}` : ''}` : runName, part ? (runPort === 4463 ? 4540 : runPort) + (share && share[0] > 1 ? 6 + share[0] : part[0]) : runPort);
try {
  await h.open();
  const { page } = h;
  let projects = 0;
  /** A new project with an Earth map, in History (each batch of scenarios has its own: a map with thousands of parcels is slow to play). */
  const project = async (): Promise<void> => {
    if (projects++) await page.reload();
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(`Border moves ${projects}`);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
  };

  type Out = { rows: Row[]; sheet: string; seconds: number; film: { changes: number; frames: number; meanMs: number; maxMs: number; underWay: number } | null; dumped?: string[]; old?: Record<string, string[]>; layered?: string[]; strips?: Array<{ name: string; png: string }> };
  const out: Out = { rows: [], sheet: '', seconds: 0, film: null };
  // The named ones together (the sheet of the worst cases and the film's timing are made in their project), then those by lot, fifty at a time.
  const batches: Scenario[][] = [scenarios.filter((x) => x.kind !== 'By lot')];
  for (let lot = scenarios.filter((x) => x.kind === 'By lot'); lot.length; lot = lot.slice(50)) batches.push(lot.slice(0, 50));
  // (`--part`: whole batches, so that each scenario stands on the map and in its project exactly as in the whole run.)
  const mine = (bi: number): boolean => !part || bi % part[1] === part[0] - 1;
  /** A batch built, played and measured in a project of its own. */
  const measured = async (batch: Scenario[], first: boolean): Promise<Out> => {
    await project();
    const scenarios = batch;
    if (process.argv.includes('--dump')) await page.evaluate(() => { (window as any).__dump = true; });
    const got: Out = await page.evaluate(async ({ scenarios, OWNERS, strip, timeFilm, sheet, asBefore, oldWork, noPace, allTime, worstOf, share }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const started = performance.now();
      const W = 130, H = 60, N = W * H, PX = 10, EDGE = 0.5, DAY = 86400000;
      const START = { day: -Infinity, ms: 0 };
      const names = Object.keys(OWNERS);
      const rgb = names.map((k) => { const v = parseInt(OWNERS[k].slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; });
      const instant = (day: number) => { const d = Math.floor(day); return { day: d, ms: Math.min(DAY - 1, Math.max(0, Math.round((day - d) * DAY))) }; };
      const daysOf = (t: { day: number; ms: number }) => t.day + t.ms / DAY;
      const exec = <T,>(fn: (w: any, e: any) => any): T => s.execute(fn);
      const layerId: string = s.layerId, spaceId: string = s.spaceId;
      if (allTime) exec((w) => B.borderMoves.set(w, spaceId, { full: true }, 'Border moves: each takes its full time'));

      // ---- building
      interface Built { sc: any; i: number; lon0: number; lat0: number; base: number; ids: Record<string, string>; events: string[]; own: Array<{ eventId: string | null; effects: string[] }>; cam: any; view: any }
      let lines = 0;
      const place = (sc: any, i: number): [number, number] => (sc.dateLine ? [174, -60 + 7 * (lines++)] : [-160 + (i % 23) * 14, -60 + Math.floor(i / 23) * 7]);
      const ringOf = (b: Built, piece: number[]): Array<[number, number]> => {
        let c: Array<[number, number]> = [];
        if (piece.length === 4) { const [x0, y0, x1, y1] = piece; c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
        else for (let k = 0; k + 1 < piece.length; k += 2) c.push([piece[k], piece[k + 1]]);
        let area = 0;
        for (let k = 0; k < c.length; k++) { const [x0, y0] = c[k], [x1, y1] = c[(k + 1) % c.length]; area += x0 * y1 - x1 * y0; }
        if (area < 0) c.reverse();
        const pts: Array<[number, number]> = [];
        for (let k = 0; k < c.length; k++) {
          const [x0, y0] = c[k], [x1, y1] = c[(k + 1) % c.length];
          const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
          for (let j = 0; j < n; j++) pts.push([b.lon0 + x0 + ((x1 - x0) * j) / n, b.lat0 + y0 + ((y1 - y0) * j) / n]);
        }
        return pts;
      };
      const vecs = (b: Built, piece: number[]) => ringOf(b, piece).map(([x, y]) => B.lonLatToVec(x, y));
      const specOf = (b: Built, tr: any) => {
        if (!tr) return null;
        const o: any = { style: tr.style };
        if (tr.easing) o.easing = tr.easing;
        if (tr.forDays) o.for = { n: tr.forDays, unit: 'day' };
        if (tr.until !== undefined) o.until = [b.base + tr.until, 0];
        if (tr.next) o.next = true;
        if (tr.origin) o.origin = [b.lon0 + tr.origin[0], b.lat0 + tr.origin[1]];
        // (D9002) Recorded now, it says so itself; with the timing of before, it says nothing.
        if (!asBefore) o.inTurn = true;
        return o;
      };
      const record = (b: Built, c: any): { eventId: string | null; effects: string[] } => {
        const before = new Set(s.world.all('effect').map((e: any) => e.id));
        let eventId: string | null = null, mode: any;
        if (c.ev !== undefined) mode = { kind: 'new', eventId: b.events[c.ev], at: instant(b.base + c.at) };
        else { eventId = exec<string>((w) => B.commands.createEvent(w, { name: `${b.sc.name} · day ${c.at}`, start: instant(b.base + c.at), end: null })); mode = { kind: 'new', eventId }; }
        if (c.divide) exec((w, e) => B.commands.divideLand(w, e, { spaceId, layerId, from: b.ids[c.divide.from], zones: c.divide.zones.map((z: any) => ({ owner: b.ids[z.owner], polygons: z.land.map((p: number[]) => [ringOf(b, p)]) })), mode, transition: specOf(b, c.tr), label: 'Divide' }));
        else exec((w, e) => B.commands.paintTerritory(w, e, { spaceId, layerId, rings: c.land.map((p: number[]) => vecs(b, p)), value: c.owner ? b.ids[c.owner] : null, snap: 1e-7, mode, transition: specOf(b, c.tr) }));
        return { eventId, effects: s.world.all('effect').map((e: any) => e.id).filter((id: string) => !before.has(id)) };
      };
      const build = (sc: any, i: number): Built => {
        const [lon0, lat0] = place(sc, i);
        const base = B.gregorian.fromCivil({ year: 200 + 12 * i, month: 3, day: 1 }).day;
        const b: Built = { sc, i, lon0, lat0, base, ids: {}, events: [], own: [], cam: { lon: lon0 + 6, lat: lat0 + 2.5, zoom: Math.log2((360 * PX) / (0.96 * W)), rotation: 0, projection: 'equirectangular' }, view: null };
        b.view = B.makeView(b.cam, W, H);
        const used = new Set<string>();
        for (const st of sc.start) used.add(st.owner);
        const note = (c: any) => { if (c.owner) used.add(c.owner); for (const z of c.divide?.zones ?? []) used.add(z.owner); };
        for (const c of sc.changes) note(c);
        for (const e of sc.edits ?? []) if (e.op === 'insert') note(e.change);
        for (const k of used) b.ids[k] = exec<string>((w) => B.commands.createEntity(w, { type_id: 'polity', name: `${k} ${i}`, color: OWNERS[k] }));
        for (const st of sc.start) exec((w, e) => B.commands.paintTerritory(w, e, { spaceId, layerId, rings: st.land.map((p: number[]) => vecs(b, p)), value: b.ids[st.owner], snap: 1e-7, mode: { kind: 'correct', t: START }, transition: null }));
        for (const ev of sc.events ?? []) {
          const id = exec<string>((w) => B.commands.createEvent(w, { name: `${sc.name} · event`, start: instant(base + ev.start), end: ev.end === null ? null : instant(base + ev.end) }));
          if (ev.seconds) exec((w) => B.commands.setEventScreenSeconds(w, id, ev.seconds));
          b.events.push(id);
        }
        for (const c of sc.changes) b.own.push(record(b, c));
        return b;
      };

      // ---- reading a picture
      const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
      const fills = { ...B.PASS_DEFS.find((d: any) => d.name === 'fills') };
      const passes = new Set(['fills']);
      interface Pic { own: Uint8Array; raw: Uint8ClampedArray; waits?: boolean; waiting?: Set<string>; /** (D9030) What has not set off yet: an event's own time on the screen goes on where it goes. */ until?: Set<string>; moving?: boolean; /** Rule 7: the points a click answers another owner at than the picture. */ missed?: number }
      /** Each point's owner (1 and up: the scenario's owners in OWNERS' order; 0 nobody; 255 not told), and its colour with its opacity worked in. */
      let palette: number[] = names.map((_, j) => j);
      const read = (): Pic => {
        const d = cx.getImageData(0, 0, W, H).data;
        const own = new Uint8Array(N), raw = new Uint8ClampedArray(N * 4);
        for (let p = 0, q = 0; p < N; p++, q += 4) {
          const a = d[q + 3], k = a / 200;
          raw[q] = d[q] * k; raw[q + 1] = d[q + 1] * k; raw[q + 2] = d[q + 2] * k; raw[q + 3] = a;
          if (a < 40) { own[p] = 0; continue; }
          let best = 255, bd = 75 * 75;
          for (const j of palette) { const c = rgb[j], dr = d[q] - c[0], dg = d[q + 1] - c[1], db = d[q + 2] - c[2], dd = dr * dr + dg * dg + db * db; if (dd < bd) { bd = dd; best = j + 1; } }
          own[p] = best;
        }
        return { own, raw };
      };
      /** (`--full`) Each takes its full time, the next one waits for it: the film goes on until the last of them can have arrived. */
      const longer = (sc: any, play: any, first: number, lastEnd: number): number => (allTime ? sc.changes.length * Math.max(1, play.seconds ?? 0, ...(sc.events ?? []).map((e: any) => e.seconds ?? 0)) * play.dps + (play.timing === 'event' || play.mode === 'recorded' ? lastEnd - first : 0) : 0);
      const filmSettings = (b: Built, play: any, from: number, to: number) => {
        const seconds = Math.max(0.5, (to - from) / play.dps);
        const shot = B.defaultShot(spaceId, b.cam, instant(b.base + from), instant(b.base + to), 24, seconds);
        shot.width = W; shot.height = H; shot.overlays = [];
        const last = shot.frames - 1;
        if (play.ease === 'smooth') shot.time = shot.time.map((k: any) => ({ ...k, ease: 'smooth' }));
        if (play.ease === 'hold') {
          const mid = instant(b.base + (from + to) / 2), j = (t: any) => [t.day, t.ms];
          shot.time = [{ ...shot.time[0] }, { frame: Math.round(last * 0.4), at: j(mid), ease: 'hold' }, { frame: Math.round(last * 0.6), at: j(mid), ease: 'linear' }, { ...shot.time[shot.time.length - 1] }];
        }
        if (asBefore && shot.transitions) shot.transitions = { ...shot.transitions, inTurn: false };
        shot.transitions = { ...(shot.transitions ?? {}), mode: play.mode, style: play.style ?? 'border', angle: 0, timing: play.timing, seconds: play.seconds, easing: 'smooth', restyleRecorded: !!play.restyle, ...(allTime ? { full: true } : {}), front: { show: true, color: '#ffe9a6', width: 2.2, glow: 10 }, look: 'clean', roughness: 0, soft: 0, wake: 0, terrain: 0 };
        return shot;
      };

      /** (D9026) A film's clock at a frame; or that of History's Play, at the film's speed and from its first day. */
      const clockOf = (s: any, play: any, shot: any, pos: number): any => (play.play ? B.borderPlay(s.world, spaceId, B.timeAt(shot, pos), play.dps / 365.2425, B.timeAt(shot, 0), allTime ? { full: true } : {}) : B.transitionOptions(shot, pos));

      // ---- measuring one scenario as it stands
      const RULES = 8;
      interface Case { rule: number; value: number; note: string; play: number; at: number[] }
      /** (D9003) The moves the pictures said they could make no front for ('at once'), and those held past their own time. */
      let atOnce = new Set<string>(), heldUp = new Set<string>(), layered = new Set<string>();
      const LAYERED = ['over', 'again', 'waits long', 'overrules', 'once', 'last land', /* D9006 */ 'pace', 'behind', /* D9008 */ 'quick', /* D9030 */ 'until over'];
      const noted = (r: any) => { for (const n of r.lastMoveNotes ?? []) if (n.note === 'at once') atOnce.add(n.effectId); else if (n.note === 'held') heldUp.add(n.effectId); else if (LAYERED.includes(n.note)) layered.add(n.effectId); };
      const measure = (b: Built, phase: string): { marks: number[]; values: number[]; overs: number[]; cases: Case[] } => {
        const sc = b.sc, arr = s.world.arrangement(spaceId), engine = s.engine;
        // 0 not judged, 1 kept, 2 broken
        const marks = new Array(RULES).fill(0), values = new Array(RULES).fill(0), overs = new Array(RULES).fill(0), cases: Case[] = [];
        /** `over`: the measure as a share of its pass mark (1 and above: broken). */
        const judge = (rule: number, over: number, value: number, note: string, play: number, at: number[]) => {
          const broken = over >= 1;
          marks[rule - 1] = Math.max(marks[rule - 1], broken ? 2 : 1);
          if (broken) overs[rule - 1] = Math.max(overs[rule - 1], over);
          if (broken) { values[rule - 1] = Math.max(values[rule - 1], value); cases.push({ rule, value, note: phase ? `${note} (${phase})` : note, play, at }); }
        };
        const order = names.filter((k) => b.ids[k]);
        palette = order.map((k) => names.indexOf(k));
        const idx = new Map<string, number>(order.map((k) => [b.ids[k], names.indexOf(k) + 1]));
        const vec: any[] = new Array(N), face = new Int32Array(N);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; vec[p] = B.lonLatToVec(b.lon0 - EDGE + (x + 0.5) / PX, b.lat0 + 5 + EDGE - (y + 0.5) / PX); face[p] = arr.locate(vec[p]); }
        const recordAt = (day: number): Uint8Array => {
          const t = instant(b.base + day), o = new Uint8Array(N), seen = new Map<number, number>();
          for (let p = 0; p < N; p++) { let v = seen.get(face[p]); if (v === undefined) { const a = engine.latest(spaceId, layerId, face[p], t); v = a && a.value ? idx.get(a.value) ?? 255 : 0; seen.set(face[p], v); } o[p] = v; }
          return o;
        };
        const EPS = 1 / DAY;
        /**
         * (D9010) The pieces each owner's land lies in. In a picture points that meet at a side or a corner hang together,
         * and up to two points not told (an edge) do not part them; in a record (`strict`) land that meets at a corner
         * alone does not hang together. `solid`: it has a point with its four neighbours its own (not a line's width
         * where two colours mix).
         */
        const piecesOf = (own: Uint8Array, strict = false): { of: Int32Array; size: Array<{ g: number; n: number; solid: boolean }> } => {
          const of = new Int32Array(N).fill(-1), size: Array<{ g: number; n: number; solid: boolean }> = [], gap = new Uint8Array(N), stamp = new Int32Array(N).fill(-1);
          const round = (p: number): number[] => { const x = p % W, y = (p - x) / W, l: number[] = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !(strict && dx && dy) && x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H) l.push(p + dy * W + dx); return l; };
          let told = true;
          for (let p = 0; p < N; p++) if (own[p] === 255) told = false;
          if (!told) for (let r = 0; r < 2; r++) { const was = gap.slice(); for (let p = 0; p < N; p++) if (own[p] === 255) for (const q of round(p)) gap[p] |= own[q] === 255 ? was[q] : own[q] ? 1 << own[q] : 0; }
          for (let p0 = 0; p0 < N; p0++) {
            const g = own[p0];
            if (!g || g === 255 || of[p0] >= 0) continue;
            const j = size.length, stack = [p0], it = { g, n: 0, solid: false };
            size.push(it); of[p0] = j;
            while (stack.length) {
              const p = stack.pop()!;
              if (own[p] === g) { it.n++; if (!it.solid && inside(own, p)) it.solid = true; }
              for (const q of round(p)) { if (own[q] === g) { if (of[q] < 0) { of[q] = j; stack.push(q); } } else if (own[q] === 255 && (gap[q] & (1 << g)) && stamp[q] !== j) { stamp[q] = j; stack.push(q); } }
            }
          }
          return { of, size };
        };
        /** An island is worth the name from eight points on (0.08 square degrees); a line run on round land still to be taken, from a degree on. */
        const ISLAND = 8, HOOK = 10;
        /** A point well inside one owner's land by the record (not on a border, where a pixel is two owners' at once). */
        const inside = (rec: Uint8Array, p: number): boolean => { const x = p % W, y = (p - x) / W; return x > 0 && y > 0 && x < W - 1 && y < H - 1 && rec[p - 1] === rec[p] && rec[p + 1] === rec[p] && rec[p - W] === rec[p] && rec[p + W] === rec[p]; };
        // The moves, from the record itself: at each date, the land that changes owner, by its new owner.
        const dates = [...new Set<number>(sc.changes.map((c: any) => c.at))].sort((x, y) => x - y);
        interface Move { d: number; g: number; mask: Uint8Array; inner: Uint8Array; innerN: number; n: number; nextAt: Float64Array; follower: Move | null; changes: any[] }
        const moves: Move[] = [];
        const changedAt: Array<{ d: number; diff: Uint8Array }> = [];
        const beforeOf = new Map<number, Uint8Array>();
        for (const d of dates) {
          const rb = recordAt(d - EPS), ra = recordAt(d);
          beforeOf.set(d, rb);
          // Which change gave each point (the record's latest one there).
          const t = instant(b.base + d), given = new Map<number, number>();
          const changeOf = (f: number): number => { let v = given.get(f); if (v === undefined) { const a = engine.latest(spaceId, layerId, f, t); v = a ? b.own.findIndex((o) => o.effects.includes(a.effectId)) : -1; given.set(f, v); } return v; };
          const diff = new Uint8Array(N), by = new Map<string, Move & { change: number }>();
          for (let p = 0; p < N; p++) if (ra[p] !== rb[p]) {
            diff[p] = 1;
            const ch = changeOf(face[p]), key = `${ra[p]}|${ch}`;
            let mv = by.get(key);
            if (!mv) by.set(key, (mv = { d, g: ra[p], change: ch, mask: new Uint8Array(N), inner: new Uint8Array(N), innerN: 0, n: 0, nextAt: new Float64Array(N).fill(Infinity), follower: null, changes: [] }));
            mv.mask[p] = 1; mv.n++;
          }
          changedAt.push({ d, diff });
          // One move: what one change gives one owner, in one piece (pieces apart, or meeting at a corner only, are
          // moves of their own, each with its own change that follows on).
          for (const all of by.values()) {
            const letter = all.g ? names[all.g - 1] : null;
            const changes = all.change >= 0 && sc.changes[all.change] ? [sc.changes[all.change]] : sc.changes.filter((c: any) => c.at === d && (c.divide ? c.divide.zones.some((z: any) => z.owner === letter) : c.owner === letter));
            const done = new Uint8Array(N);
            for (let p0 = 0; p0 < N; p0++) if (all.mask[p0] && !done[p0]) {
              const mv: Move = { ...all, mask: new Uint8Array(N), inner: new Uint8Array(N), nextAt: new Float64Array(N).fill(Infinity), n: 0, changes };
              const stack = [p0]; done[p0] = 1;
              while (stack.length) {
                const p = stack.pop()!, x = p % W;
                mv.mask[p] = 1; mv.n++;
                for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < N && all.mask[q] && !done[q]) { done[q] = 1; stack.push(q); }
              }
              if (mv.n >= 12) moves.push(mv);
            }
          }
        }
        /** (D9010) The records a moment may have behind it: before the first change, and after each date; with their pieces, and the last move of each point. */
        const recs = [{ d: -Infinity, rec: beforeOf.get(dates[0])! }, ...dates.map((d) => ({ d, rec: recordAt(d) }))].map((r) => {
          const by = new Int16Array(N).fill(-1);
          for (const [i, mv] of moves.entries()) if (mv.d <= r.d) for (let p = 0; p < N; p++) if (mv.mask[p] && (by[p] < 0 || moves[by[p]].d <= mv.d)) by[p] = i;
          return { ...r, of: piecesOf(r.rec, true).of, by };
        });
        /**
         * (D9015) An owner's moves of one day on the lands of several countries: each country's may fall by itself, so the
         * record of the day before with only some of them done may be behind a moment too. Moves side by side that part
         * one country's land (or nobody's) hang together: those wait for each other.
         */
        const some: Array<{ d: number; rec: Uint8Array; of: Int32Array }> = [];
        for (const d of dates) for (const g of new Set(moves.filter((mv) => mv.d === d && mv.g).map((mv) => mv.g))) {
          const its = moves.filter((mv) => mv.d === d && mv.g === g), rb = beforeOf.get(d)!, group = its.map((_, i) => i);
          const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
          const whose = new Int16Array(N).fill(-1);
          its.forEach((mv, i) => { for (let p = 0; p < N; p++) if (mv.mask[p]) whose[p] = i; });
          for (let p = 0; p < N; p++) for (const q of [p % W < W - 1 ? p + 1 : -1, p + W]) if (q >= 0 && q < N && whose[p] >= 0 && whose[q] >= 0 && rb[p] === rb[q]) group[Math.max(find(whose[p]), find(whose[q]))] = Math.min(find(whose[p]), find(whose[q]));
          const groups = [...new Set(its.map((_, i) => find(i)))];
          if (groups.length < 2) continue;
          // (All ways of some of them done; with more than five, each alone, and all but each.)
          const ways = groups.length <= 5 ? Array.from({ length: (1 << groups.length) - 2 }, (_, k) => groups.filter((_, i) => (k + 1) & (1 << i))) : groups.flatMap((x) => [[x], groups.filter((y) => y !== x)]);
          for (const w of ways) { const rec = rb.slice(); for (let p = 0; p < N; p++) if (whose[p] >= 0 && w.includes(find(whose[p]))) rec[p] = g; some.push({ d, rec, of: piecesOf(rec, true).of }); }
        }
        /** Is there a move with a later one of the same owner anywhere (only then can a later one run on behind it)? */
        const behindOthers = moves.some((A) => moves.some((Z) => Z.d > A.d && Z.g === A.g));
        for (const mv of moves) for (const { d, diff } of changedAt) if (d > mv.d) for (let p = 0; p < N; p++) if (mv.mask[p] && diff[p] && d < mv.nextAt[p]) mv.nextAt[p] = d;
        const near = (mask: Uint8Array, r: number): Uint8Array => {
          const o = new Uint8Array(N);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) o[yy * W + xx] = 1; }
          return o;
        };
        for (const A of moves) {
          const wide = near(A.mask, 2);
          { const out = new Uint8Array(N); for (let p = 0; p < N; p++) out[p] = A.mask[p] ? 0 : 1; const o2 = near(out, 2); A.inner = new Uint8Array(N); A.innerN = 0; for (let p = 0; p < N; p++) if (A.mask[p] && !o2[p]) { A.inner[p] = 1; A.innerN++; } }
          for (const Bm of moves) {
            if (!(Bm.d > A.d) || (A.follower && Bm.d >= A.follower.d)) continue;
            // Another owner takes some of its land; or its own owner gains land along it (more than a corner's worth).
            let hit = 0;
            if (Bm.g !== A.g) { for (let p = 0; p < N && !hit; p++) hit = A.mask[p] && Bm.mask[p] ? 10 : 0; }
            else for (let p = 0; p < N && hit < 10; p++) if (wide[p] && Bm.mask[p]) hit++;
            if (hit >= 10) A.follower = Bm;
          }
        }
        /** When a change is surely over by the record: its own end, or its event's. */
        const endOf = (c: any): number => {
          if (!c.tr) return c.at;
          if (c.tr.until !== undefined) return c.tr.until;
          if (c.tr.forDays) return c.at + c.tr.forDays;
          const ev = c.ev !== undefined ? sc.events[c.ev] : null;
          return ev && ev.end !== null ? Math.max(c.at, ev.end) : c.at;
        };
        const lastEnd = Math.max(...sc.changes.map(endOf), ...sc.changes.map((c: any) => c.at));
        const first = dates[0];
        /** The distance of every point to a set of points (two passes, city blocks with diagonals). */
        const distTo = (set: (p: number) => boolean): Float32Array => {
          const d = new Float32Array(N).fill(1e6);
          for (let p = 0; p < N; p++) if (set(p)) d[p] = 0;
          const rel = (p: number, q: number, w: number) => { if (d[q] + w < d[p]) d[p] = d[q] + w; };
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (x) rel(p, p - 1, 1); if (y) { rel(p, p - W, 1); if (x) rel(p, p - W - 1, 1.41); if (x < W - 1) rel(p, p - W + 1, 1.41); } }
          for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const p = y * W + x; if (x < W - 1) rel(p, p + 1, 1); if (y < H - 1) { rel(p, p + W, 1); if (x < W - 1) rel(p, p + W + 1, 1.41); if (x) rel(p, p + W - 1, 1.41); } }
          return d;
        };

        sc.plays.forEach((play: any, pi: number) => {
          const isFilm = play.clock === 'film';
          const fresh = new B.MapRenderer(), r0 = new B.MapRenderer(); fresh.caching = 'off'; if (noPace) fresh.pacing = false;
          // The clock: a place on it is a day (standing on dates) or a frame (a film).
          let shot: any = null, lo: number, hi: number;
          if (isFilm) {
            const pad = Math.max(3, 2 * play.dps);
            shot = filmSettings(b, play, play.from ?? first - pad, (play.to ?? lastEnd + pad) + longer(sc, play, first, lastEnd));
            fresh.quality = { ...B.EXPORT_QUALITY };
            lo = 0; hi = shot.frames - 1;
          } else { lo = first - 10; hi = lastEnd + 10; }
          // (D9006) In a fast film's steady flow the borders are drawn by a clock a little behind the film's own (at most
          // 1.5 s; `border-pace.e2e.ts` measures how far): the rules are judged by the dates that clock shows.
          const behind = (pos: number): number => (isFilm && B.transitionOptions && fresh.flowBehindAt ? fresh.flowBehindAt(s.world, engine, spaceId, layerId, clockOf(s, play, shot, pos)) * shot.fps : 0);
          const dayAt = (pos: number): number => (isFilm ? daysOf(B.timeAt(shot, Math.max(0, pos - behind(pos)))) - b.base : pos);
          const posOf = (day: number): number | null => {
            if (!isFilm) return day;
            if (dayAt(lo) > day || dayAt(hi) < day) return null;
            let a = lo, z = hi;
            for (let i = 0; i < 40 && z - a > 1e-5; i++) { const mid = (a + z) / 2; if (dayAt(mid) < day) a = mid; else z = mid; }
            return z;
          };
          const draw = (r: any, pos: number): Pic => {
            cx.clearRect(0, 0, W, H);
            if (isFilm && !play.play) B.renderFrame(cx, r, s.world, engine, shot, pos, fills, W, H, null);
            else r.render(cx, b.view, s.world, engine, spaceId, isFilm ? B.timeAt(shot, pos) : instant(b.base + pos), { passes, transparent: true, layerIds: [layerId], ...(play.play ? { transitions: clockOf(s, play, shot, pos) } : {}) });
            noted(r);
            const pic = read();
            // (D9004) A move that waits long behind a kept length is under way beyond its own recorded end.
            pic.waiting = new Set((r.lastMoveNotes ?? []).filter((n: any) => n.note === 'waits long').map((n: any) => n.effectId));
            pic.waits = pic.waiting.size > 0;
            pic.until = new Set((r.lastMoveNotes ?? []).filter((n: any) => n.note === 'until over').map((n: any) => n.effectId));
            if (allTime) pic.moving = r.movesAt(s.world, engine, spaceId, [layerId], isFilm ? B.timeAt(shot, pos) : instant(b.base + pos), isFilm ? clockOf(s, play, shot, pos) : undefined).length > 0;
            return pic;
          };
          const pics = new Map<number, Pic>();
          // Rule 7 asks what a click asks (D9018): the renderer that drew the picture, while it is the last one it drew; then the record.
          const clicked = new Set<number>();
          const missed = (pic: Pic, t: any): number => {
            let bad = 0, asked = 0;
            // (Land that fades from one owner's colour into another's shows both at once: not asked.)
            const fades = new Set<number>([...(fresh.onTheWay.get(layerId)?.groups.values() ?? [])].filter((g: any) => !g.advance).flatMap((g: any) => g.faces));
            // (Which parcel a place lies in is known here for every point: looked up anew in every picture, real outlines took a minute.)
            fresh.parcelAt = () => face[asked];
            for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
              const p = y * W + x, o = pic.own[p];
              if (o === 255 || fades.has(face[p]) || pic.own[p - 1] !== o || pic.own[p + 1] !== o || pic.own[p - W] !== o || pic.own[p + W] !== o) continue;
              asked = p;
              const seen = fresh.ownerShown(engine, spaceId, layerId, b.lon0 - EDGE + (x + 0.5) / PX, b.lat0 + 5 + EDGE - (y + 0.5) / PX, isFilm ? undefined : t), v = seen !== undefined ? seen : engine.valueAtPoint(spaceId, layerId, vec[p], t, face[p]);
              if ((v ? idx.get(v) ?? 255 : 0) !== o) bad += 4;
            }
            delete fresh.parcelAt;
            return bad;
          };
          const at = (pos: number): Pic => { let pic = pics.get(pos); if (!pic) { pics.set(pos, (pic = draw(fresh, pos))); if (clicked.has(pos)) pic.missed = missed(pic, isFilm ? B.timeAt(shot, pos) : instant(b.base + pos)); } return pic; };
          // The moments looked at: evenly through, and round every date and every end.
          const set = new Set<number>([lo, hi]);
          const even = isFilm ? Math.min(hi - lo, 110) : 100;
          for (let k = 0; k <= even; k++) set.add(isFilm ? Math.round(lo + ((hi - lo) * k) / even) : lo + ((hi - lo) * k) / even);
          for (const d of [...dates, ...sc.changes.map(endOf)]) {
            const p = posOf(d);
            if (p === null) continue;
            if (isFilm) { for (const f of [Math.floor(p) - 1, Math.floor(p), Math.ceil(p), Math.ceil(p) + 1, Math.ceil(p) + 3]) if (f >= lo && f <= hi) set.add(f); }
            else { set.add(p); set.add(p - EPS * 1000); }
          }
          const pos = [...set].sort((x, y) => x - y);
          for (let k = 0; k < pos.length; k += 2) clicked.add(pos[k]);
          const days = pos.map(dayAt);
          /** The place on the clock just before a day: where the map stands when a change of that day sets off. */
          const justBefore = (day: number): number | null => { const p = posOf(day); return p === null ? null : isFilm ? Math.max(lo, p - 1e-4) : p - EPS * 1000; };
          if ((window as any).__dump) { const L: string[] = []; for (let k = 0; k < pos.length; k++) { const pic = at(pos[k]); let ln = ''; for (let x = 0; x < W; x += 2) { const o = pic.own[25 * W + x]; ln += o === 255 ? '?' : o === 0 ? '.' : names[o - 1]; } L.push(`${pos[k].toFixed(3).padStart(9)} d${days[k].toFixed(2).padStart(8)} ${ln}`); } const rec = recordAt(days[0]); let ln = ''; for (let x = 0; x < W; x += 2) { const o = rec[25 * W + x]; ln += o === 255 ? '?' : o === 0 ? '.' : names[o - 1]; } L.push('record at start      ' + ln); let col = ''; for (let y = 0; y < H; y += 2) { const o = at(pos[0]).own[y * W + 30]; col += o === 255 ? '?' : o === 0 ? '.' : names[o - 1]; } L.push('column x=30 picture ' + col); col = ''; for (let y = 0; y < H; y += 2) { const o = rec[y * W + 30]; col += o === 255 ? '?' : o === 0 ? '.' : names[o - 1]; } L.push('column x=30 record  ' + col); { const pic = at(pos[0]), rec = recordAt(days[0]); for (let y = 0; y < H; y += 2) { let l1 = '', l2 = ''; for (let x = 0; x < W; x += 2) { const o = pic.own[y * W + x], r2 = rec[y * W + x]; l1 += o === 255 ? '?' : o === 0 ? '.' : names[o - 1]; l2 += o === 255 || o === r2 ? ' ' : (inside(rec, y * W + x) ? '#' : '+'); } L.push(l1 + '   ' + l2); } } ((window as any).__dumped ??= []).push(L.join('\n')); }
          // (D9004) A stage of an event without an end has no length in the history: its length is one for showing,
          // which shows when playing, not when standing on a date (plan 4.6). Standing on dates it is not meant to move.
          const noLength = (c: any): boolean => !isFilm && c.tr && c.tr.until === undefined && !c.tr.forDays && c.ev !== undefined && sc.events[c.ev].end === null;
          const meant = (mv: Move): boolean => (isFilm && play.mode === 'all') || mv.changes.some((c: any) => (c.tr && !noLength(c) && (!isFilm || play.mode !== 'instant')) || (isFilm && c.ev !== undefined && sc.events[c.ev].seconds));
          const frontOf = (mv: Move): boolean => {
            const st = isFilm && (play.mode === 'all' || play.restyle) && !mv.changes.some((c: any) => c.tr && !play.restyle) ? play.style ?? 'border' : mv.changes.find((c: any) => c.tr)?.tr.style ?? (play.style ?? 'border');
            return st === 'border';
          };
          const inPlay = (mv: Move): boolean => { const p = posOf(mv.d); return p !== null && (!isFilm || dayAt(lo) < mv.d); };
          const label = play.play ? `Play, ${play.dps / 365.2425 < 2 ? 'a year' : `${Math.round(play.dps / 365.2425)} years`} a second` : isFilm ? `film, ${play.mode === 'all' ? 'every change animated' : 'as recorded'}${play.timing === 'event' ? ', lengths through events' : ''}` : 'standing on dates';

          // Rule 1: no jump.
          {
            const quiet = moves.filter((mv) => !meant(mv));
            const amount = (pa: number, pb: number): number => {
              const A = at(pa), Bp = at(pb), da = dayAt(pa), db = dayAt(pb);
              const skip = quiet.filter((mv) => mv.d > da - EPS && mv.d <= db + EPS);
              let sum = 0;
              for (let p = 0, q = 0; p < N; p++, q += 4) {
                if (skip.length && skip.some((mv) => mv.mask[p])) continue;
                const dr = A.raw[q] - Bp.raw[q], dg = A.raw[q + 1] - Bp.raw[q + 1], db2 = A.raw[q + 2] - Bp.raw[q + 2], dal = (A.raw[q + 3] - Bp.raw[q + 3]) * 0.5;
                const dd = Math.sqrt(dr * dr + dg * dg + db2 * db2 + dal * dal);
                if (dd > 30 && A.own[p] !== 255 && Bp.own[p] !== 255 && A.own[p] !== Bp.own[p]) sum++;
              }
              return sum;
            };
            if (moves.some((mv) => meant(mv) && inPlay(mv))) {
              const stepsBy: Array<{ k: number; a: number }> = [];
              for (let k = 0; k + 1 < pos.length; k++) { const a = amount(pos[k], pos[k + 1]); if (a >= 40) stepsBy.push({ k, a }); }
              stepsBy.sort((x, y) => y.a - x.a);
              let worst = 0, where: number[] = [];
              for (const { k } of stepsBy.slice(0, 8)) {
                let a = pos[k], z = pos[k + 1], am = 0;
                for (let i = 0; i < 14; i++) {
                  const mid = (a + z) / 2, left = amount(a, mid), right = amount(mid, z);
                  if (left >= right) { z = mid; am = left; } else { a = mid; am = right; }
                  if (am < 40) break;
                }
                if (am >= 40 && am > worst) { worst = am; where = [a, z]; }
              }
              judge(1, worst / 40, worst / PX / PX, `${label}: ${(worst / PX / PX).toFixed(1)} square degrees change owner in no time`, pi, where);
            }
          }
          for (const A of moves) {
            if (!meant(A) || !inPlay(A)) continue;
            const p0 = justBefore(A.d)!, k0 = pos.findIndex((x) => x >= p0), pic0 = at(p0);
            const who = A.g ? names[A.g - 1] : 'nobody';
            // Rule 2: it starts at the border.
            if (A.g && frontOf(A)) {
              const gained = (pic: Pic): number => { let n = 0; for (let p = 0; p < N; p++) if (A.mask[p] && pic.own[p] === A.g && pic0.own[p] !== A.g) n++; return n / A.n; };
              let k = k0;
              while (k < pos.length && gained(at(pos[k])) < 0.015) k++;
              if (k < pos.length && k > 0) {
                let a = pos[Math.max(k0, k - 1)], z = pos[k];
                // (`--full`: the land its owner shows is itself on the move just then, so the two pictures must be of nearly the same moment.)
                for (let i = 0; i < 14 && (gained(at(z)) > 0.3 || (allTime && z - a > 0.2)); i++) { const mid = (a + z) / 2; if (gained(at(mid)) >= 0.015) z = mid; else a = mid; }
                const g = gained(at(z));
                if (g <= 0.3 && g >= 0.015) {
                  // (D9003) The land its owner shows just before the move's first land is taken (a move may wait at the
                  // border of land its owner is still taking): outside the move as it then is, inside as it was at set-off.
                  const pic = at(z), picA = at(a), rb = beforeOf.get(A.d)!, wide = near(A.mask, 2);
                  const theirs = (p: number): boolean => (A.mask[p] ? pic0.own[p] === A.g : picA.own[p] === A.g);
                  // A shared border is more than a corner's touch: ten points of the owner's land beside the move.
                  let touch = 0, shown = false;
                  for (let p = 0; p < N; p++) { if (theirs(p)) shown = true; if (wide[p] && !A.mask[p] && (rb[p] === A.g || picA.own[p] === A.g)) touch++; }
                  const adj = touch >= 10;
                  // (D9023) A country that showed no land when it set off has none to come from: of several pieces given it at once the largest starts from its middle.
                  if (shown && (adj || pic0.own.includes(A.g))) {
                    const dist = distTo(theirs);
                    let ds = 1e6, dm = 1e6;
                    for (let p = 0; p < N; p++) if (A.mask[p]) { if (dist[p] < dm) dm = dist[p]; if (pic.own[p] === A.g && pic0.own[p] !== A.g && dist[p] < ds) ds = dist[p]; }
                    const far = adj ? ds - 1 : ds - dm;
                    judge(2, far / 3.51, far / PX, `${label}: ${who}'s move of day ${A.d} starts ${(far / PX).toFixed(1)}° from ${adj ? 'the land it shows as its own' : 'the nearest part of its land'}`, pi, [p0, z]);
                    // (D9003) Overseas: from the stretch of coast nearest to its owner's land, not a corner. When it has
                    // taken three times that stretch's worth of land, the stretch itself must be taken.
                    if (!adj) {
                      const S: number[] = [];
                      for (let p = 0; p < N; p++) if (A.mask[p] && dist[p] <= dm + 1.5) S.push(p);
                      const want = Math.max(3 * S.length, 0.015 * A.n) / A.n;
                      let k2 = k0;
                      while (k2 < pos.length && gained(at(pos[k2])) < want) k2++;
                      if (S.length && want <= 0.3 && k2 < pos.length && k2 > 0) {
                        let a2 = pos[Math.max(k0, k2 - 1)], z2 = pos[k2];
                        for (let i = 0; i < 14 && gained(at(z2)) > 1.6 * want; i++) { const mid = (a2 + z2) / 2; if (gained(at(mid)) >= want) z2 = mid; else a2 = mid; }
                        if (gained(at(z2)) <= 1.6 * want) {
                          const pz = at(z2);
                          // A front that leaves from a long stretch has not gone deep yet: a point of the stretch counts
                          // as missed only when the land taken is not right beside it either.
                          const got = new Uint8Array(N);
                          for (let p = 0; p < N; p++) if (A.mask[p] && pz.own[p] === A.g && pic0.own[p] !== A.g) got[p] = 1;
                          const by = near(got, 3);
                          let miss = 0;
                          for (const p of S) if (pz.own[p] !== A.g && pz.own[p] !== 255 && !by[p]) miss++;
                          judge(2, miss / S.length / 0.3, miss / S.length, `${label}: ${who}'s move of day ${A.d} leaves from a corner: ${Math.round((100 * miss) / S.length)}% of the coast nearest to its owner's land is not taken first`, pi, [p0, z2]);
                        }
                      }
                    }
                  }
                }
              }
            }
            // (D9030: one that waits for an event's own time to be over is asked from when it sets off.)
            const waitsAt = (p: number): boolean => (A as any).change >= 0 && !!b.own[(A as any).change]?.effects.some((id) => at(p).until?.has(id));
            const setsOff = (pA: number): number => { let a1 = Math.ceil(pA) + 1; if (a1 >= hi || !waitsAt(a1)) return pA; let z1 = hi; while (z1 - a1 > 1) { const mid = (a1 + z1) >> 1; if (waitsAt(mid)) a1 = mid; else z1 = mid; } return z1; };
            // Rule 3, of an event's own time on the screen where its land changes hands again before that is over (D9030): all of it has shown its owner by then.
            if (isFilm && !allTime && !play.restyle && play.timing !== 'event' && play.mode === 'all' && posOf(A.d) !== null && !A.follower?.changes.some((c: any) => c.ev !== undefined && A.changes.some((q: any) => q.ev === c.ev))) {
              const ownS = Math.max(0, ...A.changes.map((c: any) => (c.ev !== undefined && sc.events[c.ev].seconds) || 0)), pE = ownS && Math.min(hi, Math.floor(setsOff(posOf(A.d)!) + ownS * 24) - 1), pic = ownS ? at(pE) : null;
              let el = 0, un = 0;
              if (pic) for (let p = 0; p < N; p++) if (A.inner[p] && A.nextAt[p] < dayAt(pE)) { el++; if (pic.own[p] !== 255 && pic.own[p] !== A.g) un++; }
              if (el >= 12) judge(3, un / (0.03 * el + 0.01), un / el, `${label}: ${Math.round((100 * un) / el)}% of the land of ${who}'s move of day ${A.d} that changes hands again does not show its owner when the event's own ${ownS} s are over`, pi, [pE]);
            }
            // Rule 3: arrived before the next sets off.
            if (A.follower && !allTime) {
              const pB = justBefore(A.follower.d);
              // (In a film, two set-offs less than a frame apart: no frame shows the first one under way, so there is nothing to judge.)
              const pA = posOf(A.d), pF = posOf(A.follower.d);
              // (D9004) A length that is part of the history, still under way when the next sets off, is kept (plan 4.5):
              // the move has not arrived then and is not meant to. What the plan asks is that it arrives at its own
              // recorded end, on the land the record still gives its owner then. (That the next neither jumps over it
              // nor sets off away from land shown as its owner's is rules 1, 2 and 4.) Films that give their own lengths
              // are judged as before.
              const endA = Math.max(-Infinity, ...A.changes.filter((c: any) => c.tr && (c.tr.until !== undefined || c.tr.forDays)).map(endOf));
              // (D9010: so does a film that moves every change by its own seconds, since D9008, when the length can be seen in it.)
              // (D9026: in such a film, and in Play, always: it has arrived when it has been shown for the film's seconds and half
              // of its own, or for its own when that is longer; and it is not over long before, unless its next step is told by hand as well: a run.)
              // (D9028: or for its event's own time on the screen, unless its next step is one of the same event.)
              const bySeconds = isFilm && !play.restyle && play.timing !== 'event' && play.mode === 'all', ownOf = (m: any): number => (bySeconds ? Math.max(0, ...m.changes.map((c: any) => (c.ev !== undefined && sc.events[c.ev].seconds) || 0)) : 0);
              const ownS = A.follower.changes.some((c: any) => c.ev !== undefined && A.changes.some((q: any) => q.ev === c.ev)) ? 0 : ownOf(A);
              const takes = ownS || (bySeconds ? Math.max((endA - A.d) / play.dps, play.seconds + (endA - A.d) / play.dps / 2) : 0);
              const keptLength = ownS > 0 || (endA > A.follower.d + EPS && A.changes.some((c: any) => c.tr) && (!isFilm || bySeconds || (!play.restyle && play.timing !== 'event' && play.mode === 'recorded')));
              const off = pA !== null && keptLength && bySeconds ? setsOff(pA) : pA;
              if (keptLength) {
                // (D9030: an event's own time is whole in a row of such events too.)
                if (bySeconds && off !== null && (ownS || !ownOf(A.follower)) && !A.follower.changes.some((c: any) => c.tr && (c.tr.until !== undefined || c.tr.forDays))) {
                  const p6 = Math.min(hi, off + 0.6 * takes * 24), pic = at(p6), day6 = dayAt(p6);
                  let el = 0, un = 0;
                  for (let p = 0; p < N; p++) if (A.inner[p] && day6 < A.nextAt[p]) { el++; if (pic.own[p] !== 255 && pic.own[p] !== A.g) un++; }
                  if (el >= 12) judge(3, un / el > 0.1 ? 0 : 1.5, un / el, `${label}: only ${Math.round((100 * un) / el)}% of ${who}'s move of day ${A.d} (told ${ownS ? `${ownS} s` : `${endA - A.d} days`}) is still to come when it has been shown for six tenths of its ${takes.toFixed(2)} s`, pi, [p6]);
                }
                const pE = bySeconds ? (off === null ? null : off + takes * 24) : posOf(endA);
                const pEnd = pE === null ? null : isFilm ? Math.min(hi, Math.ceil(pE) + 1) : pE + EPS * 1000;
                if (pEnd !== null) {
                  const pic = at(pEnd), rec = recordAt(dayAt(pEnd));
                  // (D9010: one that waits behind a longer one still on its way arrives later than its own end.)
                  const held = (A as any).change >= 0 && !!b.own[(A as any).change]?.effects.some((id) => pic.waiting?.has(id));
                  let el = 0, un = 0;
                  for (let p = 0; p < N; p++) if (A.inner[p] && rec[p] === A.g) { el++; if (pic.own[p] !== 255 && pic.own[p] !== A.g) un++; }
                  if (el >= 12 && !held) judge(3, Math.min(un / (0.03 * el + 0.01), un / 12), un / el, `${label}: ${Math.round((100 * un) / el)}% of ${who}'s move of day ${A.d} (a kept length) not arrived at its own recorded end, day ${endA}`, pi, [pEnd]);
                }
              } else if (pB !== null && !(isFilm && pA !== null && pF !== null && pF - pA < 1) && !(A.follower.g === A.g && at(pB).waits)) {
                // (Not judged, D9004: a move that itself waits behind a kept length when its own owner records the land again: it goes on.)
                const pic = at(pB), rb = beforeOf.get(A.follower.d)!;
                let el = 0, un = 0;
                for (let p = 0; p < N; p++) if (A.inner[p] && rb[p] === A.g) { el++; if (pic.own[p] !== 255 && pic.own[p] !== A.g) un++; }
                if (el >= 12) judge(3, Math.min(un / (0.03 * el + 0.01), un / 12), un / el, `${label}: ${Math.round((100 * un) / el)}% of ${who}'s move of day ${A.d} not arrived when the next sets off on day ${A.follower.d}`, pi, [pB]);
              }
            }
            // Rule 4: only forward.
            {
              const reached = new Float64Array(N).fill(-1);
              let back = 0, when = -1, whenReached = -1;
              const gone = new Uint8Array(N);
              // (`--full`: land an earlier change is still to reach when this one sets off shows that change's front first, then
              // this one's: no turning back. Only land with nothing earlier on its way is judged.)
              if (allTime) {
                const before = new Set(r0.movesAt(s.world, engine, spaceId, [layerId], isFilm ? B.timeAt(shot, p0) : instant(b.base + p0), isFilm ? clockOf(s, play, shot, p0) : undefined).map((m: any) => m.effectId));
                for (const E of moves) if (E.d < A.d && (E as any).change >= 0 && b.own[(E as any).change]?.effects.some((id) => before.has(id))) for (let p = 0; p < N; p++) if (E.mask[p]) gone[p] = 1;
              }
              for (let k = Math.max(0, k0); k < pos.length; k++) {
                const pic = at(pos[k]), day = days[k];
                // (D9030: nothing of it is shown while it waits for an event's own time to be over where it goes.)
                if (pic.until?.size && (A as any).change >= 0 && b.own[(A as any).change]?.effects.some((id) => pic.until!.has(id))) continue;
                for (let p = 0; p < N; p++) {
                  if (!A.inner[p] || day >= A.nextAt[p] - EPS || gone[p]) continue;
                  const o = pic.own[p];
                  if (o === A.g) { if (reached[p] < 0) reached[p] = pos[k]; }
                  else if (o !== 255 && reached[p] >= 0) { gone[p] = 1; back++; if (when < 0) { when = pos[k]; whenReached = reached[p]; } }
                }
              }
              judge(4, Math.min(back / (0.02 * A.innerN + 0.01), back / 12), back / Math.max(1, A.innerN), `${label}: ${Math.round((100 * back) / Math.max(1, A.innerN))}% of ${who}'s move of day ${A.d} turns back after it was taken`, pi, when >= 0 ? [whenReached, when] : []);
            }
          }
          // Rule 5: at rest, the record.
          {
            const secondsOf = (c: any) => Math.max(play.seconds ?? 0, c.ev !== undefined ? sc.events[c.ev].seconds ?? 0 : 0);
            // (D9030: what waits for events with a time of their own, one after the other, is over when all of theirs is and its own.)
            const inRow = (sc.events ?? []).reduce((n: number, e: any) => n + (e.seconds ?? 0), 0);
            let worst = 0, where = -1, what = '';
            for (let k = 0; k < pos.length; k++) {
              const day = days[k];
              const rest = k === pos.length - 1 || (allTime ? !at(pos[k]).moving : sc.changes.every((c: any) => {
                if (day < c.at - EPS) return true;
                if (day < endOf(c)) return false;
                if (!isFilm) return true;
                const p = posOf(c.at);
                // (D9006) A step of a run lasts until the next step when that comes within two and a half times the
                // film's seconds, and a run's last step up to twice them: only then is it surely over.
                return p === null || (pos[k] - p) / 24 >= (asBefore ? secondsOf(c) : Math.max(2.5 * secondsOf(c), inRow && 2.5 * play.seconds + inRow)) + 0.25;
              }));
              if (!rest) continue;
              let pic = at(pos[k]), rec = recordAt(day);
              // (D9004) Something is under way after all: a move that had to wait for a kept length. Standing on dates,
              // "after everything" is then later: when it has arrived. (A film's last frame is judged as it is.)
              if (pic.waits && k < pos.length - 1) continue;
              if (!isFilm && k === pos.length - 1) for (let i = 1, pl = pos[k]; i <= 6 && pic.waits; i++) { pl += Math.max(10, (hi - lo) / 2); pic = at(pl); rec = recordAt(pl); }
              let bad = 0;
              for (let p = 0; p < N; p++) if (pic.own[p] !== 255 && pic.own[p] !== rec[p] && inside(rec, p)) bad++;
              if (bad > worst) { worst = bad; where = pos[k]; what = k === pos.length - 1 ? (isFilm ? 'on the film\'s last frame' : 'after everything') : 'with nothing under way'; }
            }
            judge(5, worst / (0.005 * N + 0.01), worst / PX / PX, `${label}: ${(worst / PX / PX).toFixed(1)} square degrees differ from the record ${what}`, pi, where >= 0 ? [where] : []);
          }
          // Rule 6: one routine.
          {
            const differ = (a: Pic, z: Pic): number => { let n = 0; for (let p = 0; p < N; p++) if (a.own[p] !== 255 && z.own[p] !== 255 && a.own[p] !== z.own[p]) n++; return n; };
            const kept = new B.MapRenderer();
            if (isFilm) kept.quality = { ...B.EXPORT_QUALITY };
            let worst = 0, where = -1, what = '';
            for (let k = pos.length - 1; k >= 0; k -= 2) { const n = differ(at(pos[k]), draw(kept, pos[k])); if (n > worst) { worst = n; where = pos[k]; what = 'drawn after other frames (going backward)'; } }
            if ((window as any).__dump) { const k2 = new B.MapRenderer(); if (isFilm) k2.quality = { ...B.EXPORT_QUALITY }; let fw = 0, fwAt = -1; for (let k = 0; k < pos.length; k += 2) { const n = differ(at(pos[k]), draw(k2, pos[k])); if (n > fw) { fw = n; fwAt = pos[k]; } } const k3 = new B.MapRenderer(); k3.caching = 'off'; if (isFilm) k3.quality = { ...B.EXPORT_QUALITY }; let again = 0; for (let k = pos.length - 1; k >= 0; k -= 2) again = Math.max(again, differ(at(pos[k]), draw(k3, pos[k]))); const fr = at(where), kp = draw(new B.MapRenderer(), where); const one = differ(fr, kp); ((window as any).__dumped ??= []).push(`RULE6 backward worst ${worst} at ${where} (day ${dayAt(where)}); forward worst ${fw} at ${fwAt}; uncached backward ${again}; a new keeping renderer at that place alone ${one}`); }
            // A film as recorded, against the working view at the same instant.
            const plain = !(sc.events ?? []).some((e: any) => e.seconds);
            if (plain && (!isFilm || (play.mode === 'recorded' && !play.restyle))) {
              const other = new B.MapRenderer(); other.caching = 'off';
              const sh = isFilm ? null : filmSettings(b, { mode: 'recorded', timing: 'seconds', seconds: 1.5, dps: (hi - lo) / 10 }, lo, hi);
              if (sh) other.quality = { ...B.EXPORT_QUALITY };
              for (let k = 0; k < 14; k++) {
                const f = isFilm ? pos[Math.floor(((pos.length - 1) * k) / 13)] : Math.round(((sh.frames - 1) * k) / 13);
                cx.clearRect(0, 0, W, H);
                let mine: Pic, theirs: Pic;
                if (isFilm) { mine = at(f); other.render(cx, b.view, s.world, engine, spaceId, B.timeAt(shot, f), { passes, transparent: true, layerIds: [layerId] }); theirs = read(); }
                else { const t = B.timeAt(sh, f); B.renderFrame(cx, other, s.world, engine, sh, f, fills, W, H, null); theirs = read(); mine = draw(fresh, daysOf(t) - b.base); }
                const n = differ(mine, theirs);
                if (n > worst) { worst = n; where = isFilm ? f : daysOf(B.timeAt(sh, f)) - b.base; what = 'between a film as recorded and the working view'; }
              }
            }
            judge(6, worst / (0.005 * N + 0.01), worst / PX / PX, `${label}: ${(worst / PX / PX).toFixed(1)} square degrees differ ${what}`, pi, where >= 0 ? [where] : []);
          }
          // Rule 8 (D9010): one line, no islands.
          if (moves.some((mv) => meant(mv) && inPlay(mv)) && moves.every((mv) => !meant(mv) || !inPlay(mv) || frontOf(mv))) {
            let island = 0, isleAt = -1, whose = '', isles = 0, hook = 0, hookAt = -1;
            for (let k = 0; k < pos.length; k++) {
              const pic = at(pos[k]), { of, size } = piecesOf(pic.own), so = recs.filter((r) => r.d <= days[k] + EPS), by = so[so.length - 1].by;
              // Land a move under way has still to take, with land of a later move of the same owner beside it (two
              // points): is most of what lies there taken already, and does it lie behind it, seen from where the
              // earlier move's own front stands (not beside it: two moves side by side keep each its own pace)?
              const ahead = new Uint8Array(N);
              if (behindOthers) for (let p = 0; p < N; p++) {
                const A = by[p] >= 0 ? moves[by[p]] : null;
                if (!A || pic.own[p] === A.g || pic.own[p] === 255) continue;
                const x = p % W, y = (p - x) / W;
                let fallen = 0, stands = 0, ux = 0, uy = 0;
                for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H) { const q = p + dy * W + dx, B2 = by[q] >= 0 ? moves[by[q]] : null; if (B2 && B2.g === A.g && B2.d > A.d && meant(B2) && pic.own[q] !== 255) { if (pic.own[q] === A.g) { fallen++; ux += dx; uy += dy; } else stands++; } }
                if (!(fallen + stands)) continue;
                ahead[p] = 1;
                if (fallen <= stands) continue;
                let best = Infinity, wx = 0, wy = 0;
                for (let q = 0; q < N; q++) if (pic.own[q] === A.g && (by[q] < 0 || moves[by[q]].d <= A.d)) { const qx = q % W, dx = x - qx, dy = y - (q - qx) / W, d = dx * dx + dy * dy; if (d < best) { best = d; wx = dx; wy = dy; } }
                if (best < Infinity && wx * ux + wy * uy > 0.5 * Math.hypot(wx, wy) * Math.hypot(ux, uy)) ahead[p] = 2;
              }
              let most = 0, who = 0;
              for (let j = 0; j < size.length; j++) {
                const it = size[j];
                if (it.n < ISLAND || !it.solid || it.n <= most || !size.some((z, i) => i !== j && z.g === it.g && z.n > it.n)) continue;
                // It stands apart in a record too, when the piece of that record it lies on holds nothing of a larger piece shown.
                const apart = [...so, ...some.filter((r) => r.d <= days[k] + EPS)].some((r) => {
                  const on = new Map<number, number>(), other = new Map<number, number>();
                  for (let p = 0; p < N; p++) if (of[p] >= 0 && r.rec[p] === it.g && pic.own[p] === it.g) { if (of[p] === j) on.set(r.of[p], (on.get(r.of[p]) ?? 0) + 1); else if (size[of[p]].n > it.n) other.set(r.of[p], (other.get(r.of[p]) ?? 0) + 1); }
                  return [...on].some(([c, n]) => n >= 4 && (other.get(c) ?? 0) < 4);
                });
                if (apart) continue;
                // The rest of a land still to be taken may come apart by its own move's front (at a jagged coast, between
                // two fronts): that is no fault. It is one when what lies behind it was taken before it.
                // (Nor is land that a change recorded at once has given its owner in one go.)
                // (D9030: land that a change will give back which still waits has its earlier move's front to come.)
                const waits = (mv: any): boolean => !!pic.until?.size && mv.change >= 0 && !!b.own[mv.change]?.effects.some((id) => pic.until!.has(id));
                let rest = 0, beside = 0, before = 0, atOnceN = 0;
                for (let p = 0; p < N; p++) if (of[p] === j && pic.own[p] === it.g) { if (so[so.length - 1].rec[p] !== it.g || (by[p] >= 0 && waits(moves[by[p]]))) rest++; else if (by[p] >= 0 && !meant(moves[by[p]])) atOnceN++; if (ahead[p]) { beside++; if (ahead[p] === 2) before++; } }
                if (rest > it.n / 2 ? !(before >= 2 && before > beside / 3) : atOnceN > it.n / 2) continue;
                most = it.n; who = it.g;
              }
              if (most) isles++;
              if (most > island) { island = most; isleAt = pos[k]; whose = names[who - 1]; }
              if (behindOthers) {
                const { of: hung, size: runs } = piecesOf(ahead.map((v) => (v === 2 ? 1 : 0)));
                let len = 0;
                if (runs.length) { const box = runs.map(() => [W, 0, H, 0]); for (let p = 0; p < N; p++) if (hung[p] >= 0) { const b4 = box[hung[p]], x = p % W, y = (p - x) / W; b4[0] = Math.min(b4[0], x); b4[1] = Math.max(b4[1], x); b4[2] = Math.min(b4[2], y); b4[3] = Math.max(b4[3], y); } for (const [x0, x1, y0, y1] of box) len = Math.max(len, Math.hypot(x1 - x0 + 1, y1 - y0 + 1)); }
                if (len > hook) { hook = len; hookAt = pos[k]; }
              }
            }
            judge(8, island / ISLAND, island / PX / PX, `${label}: ${(island / PX / PX).toFixed(2)} square degrees of ${whose}'s land stand as an island on day ${isleAt >= 0 ? dayAt(isleAt).toFixed(1) : ''} (islands in ${isles} of ${pos.length} pictures)`, pi, isleAt >= 0 ? [isleAt] : []);
            judge(8, hook / HOOK, hook / PX, `${label}: a later move has run on behind ${(hook / PX).toFixed(1)}° of land that is still to be taken, on day ${hookAt >= 0 ? dayAt(hookAt).toFixed(1) : ''}`, pi, hookAt >= 0 ? [hookAt] : []);
          }
          // Rule 7: what is clicked is what is seen.
          {
            let worst = 0, where = -1;
            for (let k = 0; k < pos.length; k += 2) { const bad = at(pos[k]).missed ?? 0; if (bad > worst) { worst = bad; where = pos[k]; } }
            judge(7, worst / (0.02 * N + 0.01), worst / PX / PX, `${label}: a click answers another owner than the picture over ${(worst / PX / PX).toFixed(1)} square degrees`, pi, where >= 0 ? [where] : []);
          }
        });
        return { marks, values, overs, cases };
      };

      // ---- the pin: a scenario in which nothing follows on closely, drawn with the planner's timing and with the
      // timing of before: every frame the same, to the pixel. Returns the number of pixels that differ.
      const pinned = (b: Built): number => {
        const sc = b.sc, first = Math.min(...sc.changes.map((c: any) => c.at)), last = Math.max(...sc.changes.map((c: any) => c.at), ...(sc.events ?? []).map((e: any) => e.end ?? 0), ...sc.changes.map((c: any) => c.at + (c.tr?.forDays ?? 0)));
        const frames = (old: boolean): Uint8ClampedArray[] => {
          const outF: Uint8ClampedArray[] = [];
          for (const play of sc.plays) {
            const r = new B.MapRenderer(); r.caching = 'off';
            // (D9006) The pin is of the planner's timing (D9002): the pace of a run, which rightly lets a step last
            // until the next one within two and a half times the film's seconds, is left out of it.
            r.pacing = false;
            if (play.clock === 'film') {
              const pad = Math.max(3, 2 * play.dps), shot = filmSettings(b, play, play.from ?? first - pad, play.to ?? last + pad);
              shot.transitions = { ...shot.transitions, inTurn: !old };
              r.quality = { ...B.EXPORT_QUALITY };
              for (let k = 0; k <= 60; k++) { cx.clearRect(0, 0, W, H); B.renderFrame(cx, r, s.world, s.engine, shot, Math.round(((shot.frames - 1) * k) / 60), fills, W, H, null); outF.push(cx.getImageData(0, 0, W, H).data); }
            } else for (let k = 0; k <= 60; k++) { cx.clearRect(0, 0, W, H); r.render(cx, b.view, s.world, s.engine, spaceId, instant(b.base + first - 5 + ((last - first + 10) * k) / 60), { passes, transparent: true, layerIds: [layerId] }); outF.push(cx.getImageData(0, 0, W, H).data); }
          }
          return outF;
        };
        const now = frames(false);
        // The changes' own word taken away (as recorded before the planner), then given back.
        const was: Array<[string, string]> = [];
        for (const o of b.own) for (const id of o.effects) { const tr = s.world.get('effect', id)?.transition; if (tr && tr.includes('inTurn')) { was.push([id, tr]); const sp = JSON.parse(tr); sp.inTurn = false; exec((w) => B.commands.setEffectTransition(w, id, sp)); } }
        const before = frames(true);
        for (const [id, tr] of was) exec((w) => B.commands.setEffectTransition(w, id, JSON.parse(tr)));
        let n = 0;
        for (let k = 0; k < now.length; k++) { const a = now[k], z = before[k]; for (let q = 0; q < a.length; q += 4) if (a[q] !== z[q] || a[q + 1] !== z[q + 1] || a[q + 2] !== z[q + 2] || a[q + 3] !== z[q + 3]) n++; }
        return n;
      };

      // ---- the edits of a scenario
      const edit = async (b: Built, stack: any[]): Promise<void> => {
        const sc = b.sc;
        for (const e of sc.edits) {
          if (e.op === 'undo') { await s.undo(); await s.flush(); const was = stack.pop(); sc.changes = was.changes; sc.events = was.events; b.own = was.own; continue; }
          stack.push({ changes: sc.changes.map((c: any) => ({ ...c })), events: (sc.events ?? []).map((x: any) => ({ ...x })), own: b.own.slice() });
          if (e.op === 'move') { exec((w) => B.commands.updateEvent(w, b.own[e.change].eventId, { start: instant(b.base + e.to) })); sc.changes[e.change].at = e.to; }
          else if (e.op === 'delete') { for (const id of b.own[e.change].effects) exec((w) => B.commands.deleteEffect(w, id)); sc.changes.splice(e.change, 1); b.own.splice(e.change, 1); }
          else if (e.op === 'insert') { b.own.push(record(b, e.change)); sc.changes.push(e.change); }
          else if (e.op === 'eventEnd') { exec((w) => B.commands.updateEvent(w, b.events[e.ev], { end: e.to === null ? null : instant(b.base + e.to) })); sc.events[e.ev].end = e.to; }
        }
        await s.flush();
      };

      // ---- old work (D9003): what each scenario, made the old way, draws at each sampled moment. One renderer a play,
      // its frames drawn in order as a film's are; each point's owner as a letter ('.' nobody, '?' on an edge or not
      // told), every second point each way, runs of the same letter counted.
      const oldWorkOf = (b: Built): string[] => {
        const sc = b.sc, lines: string[] = [];
        const order = names.filter((k) => b.ids[k]);
        palette = order.map((k) => names.indexOf(k));
        const dates = [...new Set<number>(sc.changes.map((c: any) => c.at))].sort((x, y) => x - y);
        const endOf = (c: any): number => { if (!c.tr) return c.at; if (c.tr.until !== undefined) return c.tr.until; if (c.tr.forDays) return c.at + c.tr.forDays; const ev = c.ev !== undefined ? sc.events[c.ev] : null; return ev && ev.end !== null ? Math.max(c.at, ev.end) : c.at; };
        const first = dates[0], lastEnd = Math.max(...sc.changes.map(endOf), ...sc.changes.map((c: any) => c.at));
        sc.plays.forEach((play: any, pi: number) => {
          const isFilm = play.clock === 'film';
          const r = new B.MapRenderer(); r.caching = 'off'; if (noPace) r.pacing = false;
          let shot: any = null, lo: number, hi: number;
          if (isFilm) { const pad = Math.max(3, 2 * play.dps); shot = filmSettings(b, play, play.from ?? first - pad, play.to ?? lastEnd + pad); r.quality = { ...B.EXPORT_QUALITY }; lo = 0; hi = shot.frames - 1; }
          else { lo = first - 10; hi = lastEnd + 10; }
          const dayAt = (pos: number): number => (isFilm ? daysOf(B.timeAt(shot, pos)) - b.base : pos);
          const set = new Set<number>([lo, hi]);
          for (let k = 0; k <= 24; k++) set.add(isFilm ? Math.round(lo + ((hi - lo) * k) / 24) : Math.round((lo + ((hi - lo) * k) / 24) * 64) / 64);
          for (const d of dates) {
            if (isFilm) { let a = lo, z = hi; if (dayAt(lo) > d || dayAt(hi) < d) continue; for (let i = 0; i < 40 && z - a > 1e-5; i++) { const mid = (a + z) / 2; if (dayAt(mid) < d) a = mid; else z = mid; } for (const f of [Math.ceil(z), Math.ceil(z) + 2, Math.ceil(z) + 6, Math.ceil(z) + 14]) if (f >= lo && f <= hi) set.add(f); }
            else for (const p of [d, d + 0.5, d + 2, d + 7]) if (p <= hi) set.add(p);
          }
          for (const pos of [...set].sort((x, y) => x - y)) {
            cx.clearRect(0, 0, W, H);
            if (isFilm) B.renderFrame(cx, r, s.world, s.engine, shot, pos, fills, W, H, null);
            else r.render(cx, b.view, s.world, s.engine, spaceId, instant(b.base + pos), { passes, transparent: true, layerIds: [layerId] });
            noted(r);
            const own = read().own;
            let line = '', run = 0, last = '';
            for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
              const p = y * W + x, o = own[p];
              const ch = o === 255 || own[p - 1] !== o || own[p + 1] !== o || own[p - W] !== o || own[p + W] !== o ? '?' : o === 0 ? '.' : names[o - 1];
              if (ch === last) run++; else { if (run) line += (run > 1 ? run : '') + last; last = ch; run = 1; }
            }
            line += (run > 1 ? run : '') + last;
            lines.push(`${pi}@${pos}:${line}`);
          }
        });
        return lines;
      };

      // ---- all of them
      let built: Built[] = scenarios.map((sc: any, i: number) => build(sc, i));
      await s.flush();
      if (share) built = built.filter((b) => b.i % share[1] === share[0] - 1);
      if (oldWork) {
        const old: Record<string, string[]> = {};
        const lot = (sc: any) => sc.changes.some((c: any) => c.tr?.style === 'dissolve') || sc.plays.some((p: any) => p.style === 'dissolve');
        const over: string[] = [];
        for (const b of built) if (!lot(b.sc)) { layered = new Set(); old[b.sc.name] = oldWorkOf(b); if (layered.size) over.push(b.sc.name); }
        return { rows: [], sheet: '', seconds: (performance.now() - started) / 1000, film: null, old, layered: over };
      }
      const rows: any[] = [], all: Array<{ b: Built; c: Case }> = [];
      for (const b of built) {
        atOnce = new Set(); heldUp = new Set();
        const r = measure(b, '');
        if (b.sc.edits) {
          await edit(b, []);
          const r2 = measure(b, 'after the edit');
          for (let k = 0; k < RULES; k++) { r.marks[k] = Math.max(r.marks[k], r2.marks[k]); r.values[k] = Math.max(r.values[k], r2.values[k]); r.overs[k] = Math.max(r.overs[k], r2.overs[k]); }
          r.cases.push(...r2.cases);
        }
        const pin = b.sc.pin && !asBefore ? pinned(b) : undefined;
        rows.push({ name: b.sc.name, kind: b.sc.kind, hand: !!b.sc.hand, ...(pin !== undefined ? { pin } : {}), atOnce: atOnce.size, held: heldUp.size, rules: r.marks.map((x) => (x === 2 ? 'broken' : x === 1 ? 'ok' : 'na')), values: r.values.map((v) => Math.round(v * 100) / 100), over: r.overs.map((v) => Math.round(v * 100) / 100), notes: r.cases.map((c) => `rule ${c.rule}: ${c.note}`) });
        for (const c of r.cases) all.push({ b, c });
      }

      // ---- a sheet of small frames: the worst case of each rule in each named scenario, the worst first
      const pick: Array<{ b: Built; c: Case }> = [];
      if (sheet) {
        const best = new Map<string, { b: Built; c: Case }>();
        for (const x of all) { if (!x.c.at.length || (worstOf ? x.c.rule !== worstOf : x.b.sc.kind === 'By lot')) continue; const k = `${x.b.i}|${x.c.rule}`; const o = best.get(k); if (!o || x.c.value > o.c.value) best.set(k, x); }
        const byRule = new Map<number, Array<{ b: Built; c: Case }>>();
        for (const x of best.values()) { if (!byRule.has(x.c.rule)) byRule.set(x.c.rule, []); byRule.get(x.c.rule)!.push(x); }
        for (const l of byRule.values()) l.sort((x, y) => y.c.value - x.c.value);
        for (let round = 0; pick.length < 36 && round < (worstOf ? 36 : 12); round++) for (let rule = 1; rule <= RULES && pick.length < 36; rule++) { const x = byRule.get(rule)?.[round]; if (x) pick.push(x); }
        pick.sort((x, y) => x.c.rule - y.c.rule || y.c.value - x.c.value);
      }
      /** One small picture: a film's frame, Play's, or the map on a date. */
      const small = (tx: OffscreenCanvasRenderingContext2D, r: any, b: Built, play: any, shot: any, view: any, pos: number): void => {
        if (shot && !play.play) B.renderFrame(tx, r, s.world, s.engine, shot, pos, { name: 'x', label: '', blend: 'Normal', passes: ['fills', 'borders'], overlays: false, background: false }, FW, FH, null);
        else r.render(tx, view, s.world, s.engine, spaceId, shot ? B.timeAt(shot, pos) : instant(b.base + pos), { passes: new Set(['fills', 'borders']), transparent: true, layerIds: [layerId], ...(shot ? { transitions: clockOf(s, play, shot, pos) } : {}) });
      };
      const FW = 260, FH = 120, pad = 8, cap = 30, colsN = 3, cellW = 2 * (FW + 4) + pad * 2;
      const rowsN = Math.ceil(pick.length / colsN);
      const sheetCv = new OffscreenCanvas(colsN * cellW + pad, 40 + rowsN * (FH + cap + pad) + pad), o = sheetCv.getContext('2d') as OffscreenCanvasRenderingContext2D;
      o.fillStyle = '#ffffff'; o.fillRect(0, 0, sheetCv.width, sheetCv.height);
      o.fillStyle = '#111'; o.font = '600 16px sans-serif'; o.textBaseline = 'middle';
      o.fillText('Border moves: the worst case of each rule, two frames each (the software\'s own drawing; blue West, grey Middle, red East, green North)', pad, 20);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      pick.forEach(({ b, c }, n) => {
        const play = b.sc.plays[c.play], isFilm = play.clock === 'film';
        const x0 = pad + (n % colsN) * cellW, y0 = 40 + Math.floor(n / colsN) * (FH + cap + pad);
        const r = new B.MapRenderer(); r.caching = 'off';
        const view = B.makeView(b.cam, FW, FH);
        let shot: any = null;
        if (isFilm) { const first = Math.min(...b.sc.changes.map((q: any) => q.at)), lastEnd = Math.max(...b.sc.changes.map((q: any) => q.at), ...(b.sc.events ?? []).map((e: any) => e.end ?? 0)); const padD = Math.max(3, 2 * play.dps); shot = filmSettings(b, play, play.from ?? first - padD, (play.to ?? lastEnd + padD) + longer(b.sc, play, first, lastEnd)); shot.width = FW; shot.height = FH; r.quality = { ...B.EXPORT_QUALITY }; }
        const at = c.at.length > 1 ? [c.at[0], c.at[c.at.length - 1]] : [c.at[0]];
        at.forEach((pos, j) => {
          const fc = new OffscreenCanvas(FW, FH), fx = fc.getContext('2d') as OffscreenCanvasRenderingContext2D;
          fx.fillStyle = '#39443a'; fx.fillRect(0, 0, FW, FH);
          const tc = new OffscreenCanvas(FW, FH), tx = tc.getContext('2d') as OffscreenCanvasRenderingContext2D;
          small(tx, r, b, play, shot, view, pos);
          fx.drawImage(tc, 0, 0);
          const fxp = x0 + j * (FW + 4);
          o.drawImage(fc, fxp, y0);
          o.strokeStyle = '#888'; o.strokeRect(fxp + 0.5, y0 + 0.5, FW - 1, FH - 1);
          const t = isFilm ? B.timeAt(shot, pos) : instant(b.base + pos), civ = B.gregorian.toCivil(t), rel = (isFilm ? daysOf(t) - b.base : pos);
          o.fillStyle = '#fff'; o.font = '11px sans-serif';
          o.fillText(isFilm ? `frame ${pos.toFixed(pos % 1 ? 2 : 0)} · day ${rel.toFixed(1)}` : `day ${rel.toFixed(rel % 1 ? 2 : 0)} (${civ.day} ${months[civ.month - 1]})`, fxp + 4, y0 + 9);
        });
        o.fillStyle = '#111'; o.font = '600 12px sans-serif';
        o.fillText(`Rule ${c.rule} · ${b.sc.name}`.slice(0, 84), x0, y0 + FH + 9);
        o.font = '11px sans-serif'; o.fillStyle = '#333';
        o.fillText(c.note.slice(0, 96), x0, y0 + FH + 22);
      });
      const textOf = async (cv: OffscreenCanvas): Promise<string> => {
        const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer());
        let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return btoa(bin);
      };
      // (`--strip`: each scenario chosen, picture after picture, to look at.)
      const strips: Array<{ name: string; png: string }> = [];
      if (strip) for (const b of built) for (const [pi, play] of b.sc.plays.entries()) {
        const isFilm = play.clock === 'film', first = Math.min(...b.sc.changes.map((q: any) => q.at)), lastEnd = Math.max(...b.sc.changes.map((q: any) => (q.tr?.until ?? (q.tr?.forDays ? q.at + q.tr.forDays : q.at))), ...(b.sc.events ?? []).map((e: any) => e.end ?? 0));
        const r = new B.MapRenderer(); r.caching = 'off';
        const view = B.makeView(b.cam, FW, FH), padD = Math.max(3, 2 * (play.dps ?? 1));
        let shot: any = null, lo = strip.from ?? first - 1, hi = strip.to ?? lastEnd + 0.3 * (lastEnd - first);
        if (isFilm) { shot = filmSettings(b, play, play.from ?? first - padD, (play.to ?? lastEnd + padD) + longer(b.sc, play, first, lastEnd)); shot.width = FW; shot.height = FH; r.quality = { ...B.EXPORT_QUALITY }; lo = strip.from ?? 0; hi = strip.to ?? shot.frames - 1; }
        const cv = new OffscreenCanvas(6 * (FW + 4) + 4, 24 + Math.ceil(strip.n / 6) * (FH + 4)), g = cv.getContext('2d') as OffscreenCanvasRenderingContext2D;
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#111'; g.font = '600 13px sans-serif'; g.textBaseline = 'middle';
        g.fillText(`${b.sc.name} · ${play.play ? `Play, ${Math.round(play.dps / 365.2425)} years a second` : isFilm ? 'a film' : 'standing on dates'}`, 6, 12);
        for (let k = 0; k < strip.n; k++) {
          const pos = lo + ((hi - lo) * k) / (strip.n - 1), tc = new OffscreenCanvas(FW, FH), tx = tc.getContext('2d') as OffscreenCanvasRenderingContext2D, x = 4 + (k % 6) * (FW + 4), y = 24 + Math.floor(k / 6) * (FH + 4);
          small(tx, r, b, play, shot, view, isFilm ? Math.round(pos) : pos);
          g.fillStyle = '#39443a'; g.fillRect(x, y, FW, FH); g.drawImage(tc, x, y);
          const said = [...new Set((r.lastMoveNotes ?? []).map((q: any) => q.note))].join(', ');
          g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(`${isFilm ? `frame ${Math.round(pos)}, day ${(daysOf(B.timeAt(shot, Math.round(pos))) - b.base).toFixed(1)}` : `day ${pos.toFixed(1)}`} ${said}`, x + 4, y + 9);
        }
        strips.push({ name: `${b.sc.name}${b.sc.plays.length > 1 ? ` (${pi + 1})` : ''}`, png: await textOf(cv) });
      }
      const bin = await textOf(sheetCv);
      const seconds = (performance.now() - started) / 1000;

      // ---- once, for later comparison: the time a frame takes in a Whole-history film of this history
      let film: any = null;
      if (timeFilm) {
        const id = s.shotOfWholeHistory();
        await s.flush();
        const row = id ? s.world.get('sequence', id) : null;
        if (row) {
          const shot = JSON.parse(row.settings);
          const FWd = 1920, FHd = 1080;
          const big = new OffscreenCanvas(FWd, FHd), bx = big.getContext('2d') as OffscreenCanvasRenderingContext2D;
          const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY };
          const def = B.PASS_DEFS.find((d: any) => d.name === 'all');
          const f0 = Math.round(shot.frames * 0.3), times: number[] = [];
          let under = 0;
          for (let f = f0; f < f0 + 72; f++) {
            const t0 = performance.now();
            B.renderFrame(bx, r, s.world, s.engine, shot, f, def, FWd, FHd, s.basemap);
            bx.getImageData(0, 0, 1, 1);
            times.push(performance.now() - t0);
            under += (r.lastFronts?.length ?? 0);
          }
          const warm = times.slice(8);
          film = { changes: s.world.all('effect').length, frames: warm.length, meanMs: Math.round(warm.reduce((x, y) => x + y, 0) / warm.length), maxMs: Math.round(Math.max(...warm)), underWay: under };
        }
      }
      return { rows, sheet: bin, seconds, film, dumped: (window as any).__dumped, strips };
    }, { scenarios, OWNERS, strip, timeFilm: first && !some && !oldWork && !allTime, sheet: (first || !!worstOf) && !oldWork, asBefore, oldWork, noPace: process.argv.includes('--no-pace'), allTime, worstOf, share: batch.length > 1 ? share : undefined });
    return got;
  };
  for (const [bi, batch] of batches.entries()) if (batch.length && mine(bi)) await h.step(`${batch.length} scenarios built, played and measured (${bi ? 'by lot' : 'named'})`, async () => {
    const first = bi === 0, got = await measured(batch, first);
    out.rows.push(...got.rows); out.seconds += got.seconds;
    if (got.old) out.old = { ...(out.old ?? {}), ...got.old };
    if (got.layered) out.layered = [...(out.layered ?? []), ...got.layered];
    if (first) { out.sheet = got.sheet; out.film = got.film; }
    if (worstOf && got.sheet) writeFileSync(join(h.out, `worst-${bi}.png`), Buffer.from(got.sheet, 'base64'));
    for (const x of got.strips ?? []) writeFileSync(join(h.out, `strip-${x.name.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 60)}.png`), Buffer.from(x.png, 'base64'));
    if (got.dumped) out.dumped = [...(out.dumped ?? []), ...got.dumped];
  });

  if (out.dumped) writeFileSync(join(h.out, 'dump.txt'), out.dumped.join('\n\n'));
  // ---- old work, held to what it drew when its marks were kept
  if (oldWork) {
    const now = out.old ?? {};
    const expand = (line: string): string => line.slice(line.indexOf(':') + 1).replace(/(\d+)(.)/g, (_, n, ch) => ch.repeat(Number(n)));
    const layered = new Set(newWork ? out.layered ?? [] : []);
    await h.step(`${newWork ? 'New work with no two moves on the same land is drawn as step 2 drew it' : 'Old work is drawn as it was'} (${Object.keys(now).length} scenarios, ${Object.values(now).reduce((n, l) => n + l.length, 0)} pictures)`, async () => {
      writeFileSync(join(h.out, 'old-work.json'), JSON.stringify(now, null, 0).replace(/"\],"/g, '"],\n"') + '\n');
      if (keep || !existsSync(OLD)) { if (!some) writeFileSync(OLD, gzipSync(Buffer.from(JSON.stringify(now)), { level: 9 })); return; }
      const was = JSON.parse(gunzipSync(readFileSync(OLD)).toString('utf8')) as Record<string, string[]>;
      const off: string[] = [];
      let points = 0, told = 0;
      for (const [name, lines] of Object.entries(now)) {
        const kept = was[name];
        if (layered.has(name)) continue;
        if (!kept) { if (!some) off.push(`${name}: not among the kept ones`); continue; }
        if (kept.length !== lines.length) { off.push(`${name}: ${lines.length} pictures, ${kept.length} kept`); continue; }
        let worst = 0, where = '', fewer = 0;
        for (let k = 0; k < lines.length; k++) {
          const head = lines[k].slice(0, lines[k].indexOf(':'));
          if (!kept[k].startsWith(head + ':')) { worst = Infinity; where = `${head} against ${kept[k].slice(0, kept[k].indexOf(':'))}`; break; }
          const a = expand(lines[k]), z = expand(kept[k]);
          let n = 0, both = 0, zt = 0;
          for (let q = 0; q < z.length; q++) { if (z[q] !== '?') zt++; if (a[q] === '?' || z[q] === '?') continue; both++; if (a[q] !== z[q]) n++; }
          points += z.length; told += both;
          // (A point told before and on an edge now: a few may be, where a shade tips; many mean the picture moved.)
          if (zt - both > 0.02 * z.length) fewer++;
          if (n > worst) { worst = n; where = `play ${head.replace('@', ', at ')}: ${n} points show another owner`; }
        }
        if (worst > 0) off.push(`${name}: ${where}`);
        else if (fewer) off.push(`${name}: ${fewer} pictures with many more points on an edge than before`);
      }
      for (const name of Object.keys(was)) if (!some && !(name in now)) off.push(`${name}: kept, not drawn now`);
      console.log(`${told} of ${points} points compared (the rest on an edge in one of the two pictures).`);
      if (newWork) console.log(`${layered.size} scenarios left out, two moves on the same land in one of their pictures: ${[...layered].join('; ')}`);
      if (off.length) throw new Error(`${newWork ? 'New' : 'Old'} work is drawn otherwise than kept, in ${off.length} scenarios:\n${off.slice(0, 40).join('\n')}`);
    });
    await h.finish();
    process.exit(Number(process.exitCode ?? 0));
  }
  // ---- the score
  const rows = out.rows;
  const total = (k: number, mark: Mark, of: Row[] = rows) => of.filter((r) => r.rules[k] === mark).length;
  const md: string[] = [];
  md.push(`${rows.length} scenarios (${rows.filter((r) => r.kind !== 'By lot').length} named, ${rows.filter((r) => r.kind === 'By lot').length} by lot), measured in ${Math.round(out.seconds)} s.`, '');
  md.push('| Rule | Broken in | Kept in | Not judged |', '|---|---|---|---|');
  const ruleNames = ['1 no jump', '2 starts at the border', '3 arrived before the next', '4 only forward', '5 at rest, the record', '6 one routine', '7 clicked is seen', '8 one line, no islands'];
  ruleNames.forEach((n, k) => md.push(`| ${n} | ${total(k, 'broken')} | ${total(k, 'ok')} | ${total(k, 'na')} |`));
  const noHand = rows.filter((r) => !r.hand);
  md.push('', `Scenarios that break at least one rule: ${rows.filter((r) => r.rules.includes('broken')).length} of ${rows.length}. Rule 3 where no length is set by hand: broken in ${total(2, 'broken', noHand)} of ${noHand.filter((r) => r.rules[2] !== 'na').length} judged.`);
  const once = rows.filter((r) => r.atOnce), late = rows.filter((r) => r.held);
  md.push('', `Moves shown at once because no front could be made (none is allowed): ${once.reduce((n, r) => n + (r.atOnce ?? 0), 0)}${once.length ? ` (${once.slice(0, 8).map((r) => r.name).join('; ')})` : ''}. Moves that set off by themselves because the front beside them comes too late for their own time (since D9004 only behind a move of their own day; behind a kept length they wait): ${late.reduce((n, r) => n + (r.held ?? 0), 0)} in ${late.length} scenarios.`);
  if (out.film) md.push('', `A frame of the Whole-history film of the named scenarios together (${out.film.changes} changes, 1920 × 1080, in the test browser without a graphics card): ${out.film.meanMs} ms on average, ${out.film.maxMs} ms at most, over ${out.film.frames} frames.`);
  md.push('', '| Scenario | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |', '|---|---|---|---|---|---|---|---|---|');
  const sign = (x: Mark) => (x === 'broken' ? '**X**' : x === 'ok' ? '·' : '');
  for (const r of rows.filter((x) => x.kind !== 'By lot')) md.push(`| ${r.kind}: ${r.name}${r.hand ? ' (by hand)' : ''} | ${r.rules.map(sign).join(' | ')} |`);
  const lot = rows.filter((x) => x.kind === 'By lot');
  md.push(`| By lot: ${lot.length} scenarios, broken in | ${ruleNames.map((_, k) => total(k, 'broken', lot)).join(' | ')} |`);
  md.push('', 'X: broken · a dot: kept · empty: not judged (nothing in the scenario for the rule to judge).', '', 'What each breaks, in the named scenarios:', '');
  for (const r of rows.filter((x) => x.kind !== 'By lot' && x.notes.length)) { md.push(`- **${r.name}**`); for (const n of [...new Set(r.notes)].slice(0, 6)) md.push(`  - ${n}`); }
  writeFileSync(join(h.out, 'score.md'), md.join('\n') + '\n');
  const score = Object.fromEntries(rows.map((r) => [r.name, r.rules.map((x) => (x === 'broken' ? 'X' : x === 'ok' ? '.' : '-')).join('')]));
  writeFileSync(join(h.out, 'score.json'), JSON.stringify({ rows, film: out.film }, null, 1));
  if (out.sheet) writeFileSync(join(h.out, 'worst.png'), Buffer.from(out.sheet, 'base64'));
  console.log(md.slice(0, 17).join('\n'));

  await h.step('No scenario breaks a rule it kept before', async () => {
    if (asBefore) return;
    if (keep || !existsSync(KEPT)) { if (!some) writeFileSync(KEPT, JSON.stringify(score, null, 0).replace(/","/g, '",\n"') + '\n'); return; }
    const was = JSON.parse(readFileSync(KEPT, 'utf8')) as Record<string, string>;
    // Clearly broken: half again over the pass mark, and so again when measured twice more by itself. (A dissolve's
    // patches are drawn by lot anew in every run, so a measure beside one wavers: the same scenario scores
    // differently from run to run. Step 8: up to six times more then; one held a rule in 5 of 6 with any software
    // and was broken three times in a row all the same.)
    const clear = (r: Row): number[] => r.rules.flatMap((x, k) => (x === 'broken' && r.over[k] >= 1.5 && was[r.name]?.[k] === '.' ? [k] : []));
    const worse: string[] = [];
    for (const r of rows.filter((x) => clear(x).length).slice(0, 12)) {
      let still = clear(r);
      const sc = scenarios.find((x) => x.name === r.name)!;
      const byLots = sc.changes.some((c) => c.tr?.style === 'dissolve') || sc.plays.some((p) => p.clock === 'film' && p.style === 'dissolve');
      for (let again = 0; again < (byLots ? 6 : 2) && still.length; again++) { const one = (await measured([sc], false)).rows[0]; const now = clear(one); still = still.filter((k) => now.includes(k)); }
      for (const k of still) worse.push(`${r.name}: rule ${k + 1} (${r.notes.find((n) => n.startsWith(`rule ${k + 1}`)) ?? ''})`);
    }
    if (worse.length) throw new Error(`${worse.length} rules kept before are broken now:\n${worse.slice(0, 40).join('\n')}`);
  });
  await h.step('No move is shown at once for want of a front', async () => {
    const once = rows.filter((r) => r.atOnce);
    if (once.length) throw new Error(`Shown at once, no front could be made: ${once.map((r) => r.name).join('; ')}`);
  });
  await h.step('Pinned scenarios are drawn to the pixel as before the planner', async () => {
    const off = rows.filter((r) => r.pin);
    if (off.length) throw new Error(`Drawn otherwise than before: ${off.map((r) => `${r.name} (${r.pin} pixels over its frames)`).join('; ')}`);
    console.log(`${rows.filter((r) => r.pin === 0).length} pinned scenarios, each the same to the pixel.`);
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
