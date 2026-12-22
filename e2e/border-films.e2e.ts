// What a film made with the software's own buttons shows of its border changes, measured from its pictures
// (docs/research/borders/PLAN.md, section 9 step 6; D9008). Small histories, each in a project of its own; every kind of
// film the software makes of them, each made by a click on its real button; each film's frames drawn by the routine
// exports use, small and off screen, and the land of every change read from their colours.
//
//   node --disable-warning=ExperimentalWarning e2e/border-films.e2e.ts           the table, held to the kept one (after a build)
//   ... --keep            keeps the table anew (`border-films.score.json`)
//   ... --table           the table alone, held to nothing (to run on an older build)
//   ... --frames=<dir>    also the frames of two of the films (for the moving pictures of the step's records)
//
// The measures, in seconds of film:
//   stands   how long the borders stand before the first one moves (– : nothing is seen to change)
//   last     how long the last change takes, from its first land to its last (0: it is done at once)
//   rests    how long the finished map is then shown
//   unseen   changes on the film's dates that no frame shows under way (between a twentieth and nineteen twentieths taken)
// And of a fast war (twelve steps in two years of twenty), with a general marching along and a town founded with every third step:
//   ahead    how far the general stands beyond his side's land, at most (degrees; a step is 2)
//   towns    how long a town stands on land its side has not taken yet, at most (seconds)
//   apart    how far he stands from his place in the whole picture when his pass is exported alone (pixels)
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const KEPT = join(dirname(fileURLToPath(import.meta.url)), 'border-films.score.json');
const keep = process.argv.includes('--keep'), table = process.argv.includes('--table'), framesTo = process.argv.find((a) => a.startsWith('--frames='))?.slice(9);
interface Mark { seconds: number; stands: number | null; last: number; rests: number; changes: number; unseen: number }
interface War { ahead: number; towns: number; apart: number }
interface Score { films: Record<string, Mark>; war: War | null }

/** A change: its date, its land (degrees from the history's corner), who gains it, how it is recorded as moving, the end of its event. */
interface Change { at: [number, number, number]; box: [number, number, number, number]; to: string; how?: unknown; end?: [number, number, number] }
interface History { name: string; size: [number, number]; start: Array<{ owner: string; color: string; box: [number, number, number, number] }>; changes: Change[] }
const BLUE = '#3b6fb5', GREY = '#9aa08a', RED = '#b5483b';
const HISTORIES: History[] = [
  {
    // (The measure of step 5: six plain changes two years apart.)
    name: 'Six changes, two years apart', size: [36, 12],
    start: [{ owner: 'West', color: BLUE, box: [0, 0, 6, 12] }, { owner: 'Middle', color: GREY, box: [6, 0, 30, 12] }, { owner: 'East', color: RED, box: [30, 0, 36, 12] }],
    changes: [0, 1, 2, 3, 4, 5].map((i) => { const k = Math.floor(i / 2) * 8, south = i % 2 === 0; return { at: [1940 + 2 * i, 3, 1], box: [6 + k, south ? 0 : 6, 14 + k, south ? 6 : 12], to: 'West' }; }),
  },
  {
    // A century with two wars in it: a few changes years apart, and crowds of them weeks and months apart.
    name: 'A century with two wars', size: [36, 12],
    start: [{ owner: 'West', color: BLUE, box: [0, 0, 6, 12] }, { owner: 'Middle', color: GREY, box: [6, 0, 30, 12] }, { owner: 'East', color: RED, box: [30, 0, 36, 12] }],
    changes: ([[1905, 5, 1], [1912, 10, 8], [1914, 8, 4], [1914, 9, 12], [1914, 10, 20], [1915, 5, 2], [1916, 7, 1], [1918, 3, 21], [1939, 9, 1], [1939, 9, 17], [1940, 4, 9], [1940, 5, 10], [1940, 6, 14], [1941, 6, 22], [1955, 5, 9], [1990, 10, 3]] as Array<[number, number, number]>)
      .map((at, i) => { const k = Math.floor(i / 2) * 3, south = i % 2 === 0; return { at, box: [6 + k, south ? 0 : 6, 9 + k, south ? 6 : 12], to: 'West' }; }),
  },
  {
    // Changes recorded as moving: over a stage of their event, "later by", for a time of their own; and a plain one that waits.
    name: 'Changes recorded as moving', size: [36, 12],
    start: [{ owner: 'West', color: BLUE, box: [0, 0, 6, 12] }, { owner: 'Middle', color: GREY, box: [6, 0, 30, 12] }, { owner: 'East', color: RED, box: [30, 0, 36, 12] }],
    changes: [
      { at: [1940, 3, 1], end: [1940, 6, 1], box: [6, 0, 14, 12], to: 'West', how: { style: 'border', easing: 'smooth', inTurn: true } },
      { at: [1941, 3, 1], box: [14, 0, 22, 6], to: 'West', how: { style: 'border', easing: 'smooth', inTurn: true, later: { n: 4, unit: 'month' } } },
      { at: [1941, 4, 1], box: [22, 0, 30, 6], to: 'West' },
      { at: [1943, 3, 1], box: [22, 6, 30, 12], to: 'East', how: { style: 'border', easing: 'smooth', inTurn: true, for: { n: 2, unit: 'year' } } },
    ],
  },
];
/** A war of two years in twenty: twelve steps two months apart; a first and a last change years away from it. */
const WAR: History = {
  name: 'A war of two years', size: [36, 12],
  start: [{ owner: 'West', color: BLUE, box: [0, 0, 5, 12] }, { owner: 'Middle', color: GREY, box: [5, 0, 34, 12] }, { owner: 'East', color: RED, box: [34, 0, 36, 12] }],
  changes: [{ at: [1941, 5, 1], box: [5, 0, 6, 12], to: 'West' }, ...Array.from({ length: 12 }, (_, i) => ({ at: [1950 + Math.floor(i / 6), ((2 * i) % 12) + 1, 10] as [number, number, number], box: [6 + 2 * i, 0, 8 + 2 * i, 12] as [number, number, number, number], to: 'West' })), { at: [1961, 5, 1], box: [30, 0, 34, 12], to: 'West' }],
};

const h = new Harness('border-films', Number(process.env.MAPMAKER_E2E_PORT ?? 4475));
const score: Record<string, Mark> = {};
let war: War | null = null;
try {
  await h.open();
  const { page } = h;

  let projects = 0;
  /** A new project with a map of the Earth and a history on it, in History. */
  const begin = async (hist: History) => {
    if (projects++) await page.reload();
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(hist.name);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    return page.evaluate((H) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, LON = 84, LAT = 56;
      const when = ([year, month, day]: number[]) => B.gregorian.fromCivil({ year, month, day }), START = { day: -Infinity, ms: 0 };
      const ring = ([x0, y0, x1, y1]: number[]) => {
        const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], pts: any[] = [];
        for (let k = 0; k < 4; k++) { const [ax, ay] = c[k], [bx, by] = c[(k + 1) % 4], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.5)); for (let j = 0; j < n; j++) pts.push(B.lonLatToVec(LON + ax + ((bx - ax) * j) / n, LAT + ay + ((by - ay) * j) / n)); }
        return pts;
      };
      const ids: Record<string, string> = {};
      const paint = (box: number[], owner: string, mode: unknown, transition: unknown = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: ids[owner], snap: 1e-7, mode, transition }));
      for (const o of H.start) { ids[o.owner] = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name: o.owner, color: o.color })); paint(o.box, o.owner, { kind: 'correct', t: START }); }
      const evs = H.changes.map((c: any, i: number) => {
        const ev = s.execute((w: any) => B.commands.createEvent(w, { name: `Change ${i + 1}`, start: when(c.at), end: c.end ? when(c.end) : null }));
        paint(c.box, c.to, { kind: 'new', eventId: ev, ...(c.end ? { at: when(c.at) } : {}) }, c.how ?? null);
        return ev as string;
      });
      s.set({ selection: null, multi: null });
      s.setCamera({ ...s.camera, lon: LON + H.size[0] / 2, lat: LAT + H.size[1] / 2, zoom: Math.log2(360 / 52), rotation: 0, projection: 'equirectangular' });
      return evs;
    }, hist as any) as Promise<string[]>;
  };
  /** The film chosen, once a button has made it: its row's id. */
  const made = async (click: () => Promise<void>): Promise<string> => {
    const before = await page.evaluate(() => (window as any).__mapmaker.store.world.all('sequence').map((q: any) => q.id) as string[]);
    await click();
    return (await page.waitForFunction((was) => { const s = (window as any).__mapmaker.store, q = s.shotId && s.world.get('sequence', s.shotId); return q && !was.includes(q.id) ? q.id : null; }, before)).jsonValue() as Promise<string>;
  };
  const inHistory = async () => { await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor(); };
  const presenting = async () => { if (!(await page.getByTestId('new-shot').count())) await page.locator('[data-testid^=studio-present]').first().click(); await page.getByTestId('new-shot').waitFor(); };
  const choose = (sel: unknown) => page.evaluate((x) => (window as any).__mapmaker.store.set(x as any), sel);
  /** "Make a shot" on an event's page (inside "In presentations", folded). */
  const makeShot = async () => {
    const head = page.getByTestId('group-head-event:presentations-folded');
    await page.getByTestId('make-shot').or(head).first().waitFor();
    if (await head.count() && (await head.getAttribute('aria-expanded')) !== 'true') await head.click();
    await page.getByTestId('make-shot').click();
  };
  const day = (d: [number, number, number]) => page.evaluate(([year, month, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year, month, day: dd })); }, d);

  /** A film's frames as exports draw them, small; its measures read from the colours; with `pictures`, some of its frames. */
  const measure = async (key: string, id: string, hist: History, pictures = false) => {
    const got = await page.evaluate(async ({ id: film0, H, pictures: pics }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, LON = 84, LAT = 56, W = 38 * 10, HH = 14 * 10, PX = 10;
      const kept = JSON.parse(s.world.get('sequence', film0).settings), now = B.borderMoves?.filmNow ? B.borderMoves.filmNow(s.world, s.engine, kept) : kept;
      const cam = { lon: LON + H.size[0] / 2, lat: LAT + H.size[1] / 2, zoom: Math.log2(360 * (W / 38) / (0.96 * W)), rotation: 0, projection: 'equirectangular' };
      const film = { ...now, width: W, height: HH, overlays: [], labels: false, graticule: false, eventsBox: undefined, camera: now.camera.map((k: any) => ({ ...k, camera: cam })) };
      const rgb = (c: string) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
      const colors = H.start.map((o: any) => ({ owner: o.owner, c: rgb(o.color) }));
      const cv = new OffscreenCanvas(W, HH), cx = cv.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
      const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY };
      const fills = { ...B.PASS_DEFS.find((d: any) => d.name === 'fills') };
      // The points of each change's land, a pixel in from its edges.
      const points = H.changes.map((c: any) => { const [x0, y0, x1, y1] = c.box, out: number[] = []; for (let y = Math.ceil((13 - y1) * PX) + 1; y < Math.floor((13 - y0) * PX) - 1; y += 2) for (let x = Math.ceil((1 + x0) * PX) + 1; x < Math.floor((1 + x1) * PX) - 1; x++) out.push(y * W + x); return out; });
      const share: number[][] = [];
      for (let f = 0; f < film.frames; f++) {
        cx.clearRect(0, 0, W, HH);
        B.renderFrame(cx, r, s.world, s.engine, film, f, fills, W, HH, null);
        const d = cx.getImageData(0, 0, W, HH).data;
        share.push(points.map((pts: number[], k: number) => {
          let n = 0;
          for (const p of pts) { let best = Infinity, who = ''; for (const { owner, c } of colors) { const q = p * 4, e = (d[q] - c[0]) ** 2 + (d[q + 1] - c[1]) ** 2 + (d[q + 2] - c[2]) ** 2; if (e < best) { best = e; who = owner; } } if (who === H.changes[k].to) n++; }
          return n / pts.length;
        }));
      }
      const last = film.frames - 1, from = kept.time[0].at[0], to = kept.time[kept.time.length - 1].at[0], fps = film.fps;
      const mine = H.changes.map((c: any, k: number) => ({ k, day: B.gregorian.fromCivil({ year: c.at[0], month: c.at[1], day: c.at[2] }).day })).filter((x: any) => x.day >= from && x.day <= to);
      const first = share.findIndex((sh) => sh.some((v, k) => Math.abs(v - share[0][k]) > 0.03));
      // The last to arrive: from the last frame before its first land to the first with all of it.
      let end = -1, took = 0;
      for (const { k } of mine) {
        const a = share.findIndex((sh) => sh[k] >= 0.97), b = share.findIndex((sh) => sh[k] > 0.03);
        if (a > end || (a === end && a - b > took)) { end = a; took = a - b; }
      }
      const unseen = mine.filter(({ k }: any) => !share.some((sh) => sh[k] > 0.05 && sh[k] < 0.95)).map((x: any) => x.k + 1);
      const frames: string[] = [];
      if (pics) {
        const PW = 480, PH = 270, c2 = new OffscreenCanvas(PW, PH), p2 = c2.getContext('2d') as OffscreenCanvasRenderingContext2D, r2 = new B.MapRenderer(); r2.quality = { ...B.EXPORT_QUALITY };
        const all = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') }, wide = { ...now, width: PW, height: PH, overlays: now.overlays.map((o: any) => ({ ...o, size: o.kind === 'date' ? 88 : o.size })), camera: now.camera.map((k: any) => ({ ...k, camera: { ...cam, zoom: Math.log2(360 / 46) } })) };
        for (let f = 0; f < film.frames; f += 2) {
          p2.clearRect(0, 0, PW, PH);
          B.renderFrame(p2, r2, s.world, s.engine, wide, f, all, PW, PH, s.basemap);
          const bytes = new Uint8Array(await (await c2.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
          frames.push(btoa(bin));
        }
      }
      return { mark: { seconds: film.frames / fps, stands: first < 0 ? null : (first - 1) / fps, last: took / fps, rests: end < 0 ? 0 : (last - end) / fps, changes: mine.length, unseen: unseen.length }, unseen, frames, name: s.world.get('sequence', film0).name };
    }, { id, H: hist as any, pictures });
    score[key] = got.mark;
    if (got.unseen.length) console.log(`${key} (“${got.name}”): never seen under way: ${got.unseen.join(', ')}`);
    if (pictures && framesTo) { const dir = join(framesTo, key.replace(/[^a-z0-9]+/gi, '-')); mkdirSync(dir, { recursive: true }); got.frames.forEach((f, i) => writeFileSync(join(dir, `${String(i).padStart(4, '0')}.png`), Buffer.from(f, 'base64'))); }
  };

  await h.step('Six changes two years apart: every kind of film, each by its own button', async () => {
    const hist = HISTORIES[0]!, evs = await begin(hist);
    // From the date viewed, a year: "+ Shot" in Presentation; and twice again, each going on from the last (nothing changes in the second's year).
    await day([1941, 7, 1]);
    await presenting();
    for (const what of ['+ Shot, from the date viewed', '+ Shot again: a year in which nothing changes', '+ Shot once more, going on from it']) await measure(what, await made(() => page.getByTestId('new-shot').click()), hist);
    await measure('+ Whole history', await made(() => page.getByTestId('new-shot-history').click()), hist, !!framesTo);
    await inHistory();
    await choose({ selection: { kind: 'event', id: evs[2] } });
    await measure('Make a shot, of one event', await made(makeShot), hist, !!framesTo);
    // Several events chosen: the button in Properties.
    await inHistory();
    await choose({ multi: { kind: 'event', ids: evs }, selection: { kind: 'event', id: evs[5] } });
    await measure('Make a shot of six events', await made(() => page.getByRole('button', { name: /Make a shot of these 6 events/ }).click()), hist);
    // A chapter with the middle three, gone into: "+ Whole history" is then the chapter's.
    const chapter = await page.evaluate((ids) => { const m = (window as any).__mapmaker, s = m.store, id = s.execute((w: any) => m.bench.commands.createEventGroup(w, 'The middle years')); for (const e of ids) s.execute((w: any) => m.bench.commands.moveEventToGroup(w, e, null, id)); return id; }, evs.slice(1, 4));
    await choose({ multi: null, selection: null, chapter });
    await presenting();
    await measure('+ Whole history, of a chapter', await made(() => page.getByTestId('new-shot-history').click()), hist);
    await choose({ chapter: null });
  });

  await h.step('A century with two wars in it: the whole history', async () => {
    const hist = HISTORIES[1]!;
    await begin(hist);
    await presenting();
    await measure('Two wars in a century: + Whole history', await made(() => page.getByTestId('new-shot-history').click()), hist);
  });

  await h.step('Changes recorded as moving: the whole history, and the film of one event', async () => {
    const hist = HISTORIES[2]!, evs = await begin(hist);
    await presenting();
    await measure('Recorded as moving: + Whole history', await made(() => page.getByTestId('new-shot-history').click()), hist);
    for (const [i, what] of [[1, 'the event of a change four months long'], [2, 'the event of the plain change that waits for it'], [3, 'the event of a change two years long']] as Array<[number, string]>) {
      await inHistory();
      await choose({ selection: { kind: 'event', id: evs[i] } });
      await measure(`Recorded as moving: ${what}`, await made(makeShot), hist);
    }
  });

  await h.step('A fast war with a general and new towns: how far they stand from their front', async () => {
    const evs = await begin(WAR);
    await page.evaluate(({ H, evs: ids }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, LON = 84, LAT = 62;
      const when = ([year, month, day]: number[]) => B.gregorian.fromCivil({ year, month, day });
      const general = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'character', name: 'The general', color: '#ffffff' }));
      const stand = (x: number, t: unknown) => s.execute((w: any) => B.commands.placeCharacter(w, { spaceId: s.spaceId, entity: general, lon: LON + x, lat: LAT, mode: { kind: 'change', t }, arrive: 'travel' }));
      stand(4, when([1940, 1, 1]));
      H.changes.slice(1, 13).forEach((c: any, i: number) => {
        stand(c.box[0] + 1, when(c.at));
        if (i % 3 !== 2) return;
        const id = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'settlement', name: `Town ${i + 1}` }));
        s.execute((w: any) => B.commands.setCityAlwaysShown(w, id, true));
        s.execute((w: any) => B.commands.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon: LON + c.box[0] + 1, lat: LAT - 3, mode: { kind: 'new', eventId: ids[i + 1] } }));
      });
    }, { H: WAR as any, evs });
    await presenting();
    const id = await made(() => page.getByTestId('new-shot-history').click());
    war = await page.evaluate(({ film: film0, blue }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, LON = 84, LAT = 56, W = 380, H = 140, PX = 10;
      const kept = JSON.parse(s.world.get('sequence', film0).settings), now = B.borderMoves?.filmNow ? B.borderMoves.filmNow(s.world, s.engine, kept) : kept;
      const cam = { lon: LON + 18, lat: LAT + 6, zoom: Math.log2((360 * (W / 38)) / (0.96 * W)), rotation: 0, projection: 'equirectangular' };
      const film = { ...now, width: W, height: H, overlays: [], labels: false, graticule: false, eventsBox: undefined, camera: now.camera.map((k: any) => ({ ...k, camera: cam })) };
      const cx = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, pass = (name: string) => ({ ...B.PASS_DEFS.find((d: any) => d.name === name) });
      const land = new B.MapRenderer(), alone = new B.MapRenderer(), whole = new B.MapRenderer();
      for (const r of [land, alone, whole]) r.quality = { ...B.EXPORT_QUALITY };
      const draw = (r: any, name: string, f: number) => { cx.clearRect(0, 0, W, H); B.renderFrame(cx, r, s.world, s.engine, film, f, pass(name), W, H, null); };
      const [br, bg, bb] = [1, 3, 5].map((i) => parseInt(blue.slice(i, i + 2), 16));
      let ahead = 0, apart = 0, towns = 0;
      const wrong = new Map<string, number>();
      for (let f = 0; f < film.frames; f++) {
        draw(land, 'fills', f);
        const d = cx.getImageData(0, 0, W, H).data, isBlue = (x: number, y: number) => { const q = (Math.round(y) * W + Math.round(x)) * 4; return Math.abs(d[q] - br) + Math.abs(d[q + 1] - bg) + Math.abs(d[q + 2] - bb) < 40; };
        draw(alone, 'characters', f);
        const g = alone.lastCharacters[0], row = Math.round((13 - 6) * PX);
        let front = 0;
        for (let x = 1 * PX; x < 37 * PX; x++) if (isBlue(x, row)) front = x / PX - 1;
        if (g) ahead = Math.max(ahead, g.lon - LON - front);
        draw(alone, 'cities', f);
        for (const c of alone.lastCities) { const n = isBlue(c.x, c.y) ? 0 : (wrong.get(c.entity) ?? 0) + 1; wrong.set(c.entity, n); towns = Math.max(towns, n / film.fps); }
        if (g && f % 6 === 0) { draw(whole, 'all', f); const w = whole.lastCharacters[0]; apart = Math.max(apart, w ? Math.hypot(w.x - g.x, w.y - g.y) : 99); }
      }
      return { ahead, towns, apart };
    }, { film: id, blue: BLUE });
  });

  const fmt = (v: number | null) => (v === null ? '–' : v.toFixed(2));
  const md = ['# What a new film shows of its border changes', '', 'Made by `e2e/border-films.e2e.ts` (its head says what each measure is). Seconds of film.', '', '| Film | Long | Stands before the first | The last change takes | Rests at the end | Changes never seen moving |', '|---|---|---|---|---|---|',
    ...Object.entries(score).map(([k, x]) => `| ${k} | ${fmt(x.seconds)} | ${fmt(x.stands)} | ${fmt(x.last)} | ${fmt(x.rests)} | ${x.unseen} of ${x.changes} |`),
    '', `A fast war (twelve steps in two years of twenty) in a film of the whole history: the general stands ${fmt(war!.ahead)} degrees beyond his side's land at most (a step is 2), a town ${fmt(war!.towns)} s on land not yet taken; exported alone he is ${fmt(war!.apart)} pixels from his place in the whole picture.`];
  writeFileSync(join(h.out, 'score.md'), md.join('\n') + '\n');
  const all: Score = { films: score, war };
  writeFileSync(join(h.out, 'score.json'), JSON.stringify(all, null, 1) + '\n');
  console.log(md.join('\n'));
  if (keep) { writeFileSync(KEPT, JSON.stringify(all, null, 1) + '\n'); console.log(`kept: ${KEPT}`); }
  if (!table) await h.step('Every new film stands a second, shows every change moving, gives the last its time and rests a second; none does worse than kept', async () => {
    const off: string[] = [], kept = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) as Score : { films: {}, war: null }, was = kept.films;
    // (He goes where the step under way goes to: a step ahead of the land taken, at most. A town is founded as its step sets off.)
    if (war!.ahead > 2.6 || war!.ahead > (kept.war?.ahead ?? 99) + 0.3) off.push(`the general stands ${fmt(war!.ahead)} degrees beyond his land`);
    if (war!.towns > 0.6 || war!.towns > (kept.war?.towns ?? 99) + 0.13) off.push(`a town stands ${fmt(war!.towns)} s on land not yet taken`);
    if (war!.apart > 0.01) off.push(`exported alone the general is ${fmt(war!.apart)} pixels from his place`);
    for (const [k, x] of Object.entries(score)) {
      if (!x.changes) continue;
      if (x.stands === null || x.stands < 0.95) off.push(`${k}: stands ${fmt(x.stands)} s`);
      if (x.rests < 0.95) off.push(`${k}: rests ${fmt(x.rests)} s`);
      if (x.unseen) off.push(`${k}: ${x.unseen} changes never seen moving`);
      if (x.last < 0.3) off.push(`${k}: the last change takes ${fmt(x.last)} s`);
      const z = was[k];
      if (!z) { off.push(`${k}: not among the kept ones`); continue; }
      for (const what of ['stands', 'last', 'rests'] as const) if ((x[what] ?? 0) < (z[what] ?? 0) - 0.13) off.push(`${k}: ${what} ${fmt(x[what])} s, ${fmt(z[what])} kept`);
      if (Math.abs(x.seconds - z.seconds) > 0.5) off.push(`${k}: ${fmt(x.seconds)} s long, ${fmt(z.seconds)} kept`);
    }
    for (const k of Object.keys(was)) if (!score[k]) off.push(`${k}: kept, not made now`);
    if (off.length) throw new Error(off.join('\n'));
  });
  await h.finish();
} catch (e) { await h.finish(e); }
