// Step 6's pictures (D9008): two invented countries on a real coast; films made with their real buttons, every switch
// tried on its real control in the real window.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning docs/research/borders/photos-step6.e2e.ts [parts]
//     --films=<dir>      the frames of two films as this build makes them (a film of one event, one of the whole history),
//                        written to <dir>; run it on the build before and on the build now
//     --gifs=<before>,<now>   the two moving pictures and their stills, from two such folders (needs ffmpeg)
//     --switches         the switches of the map, each on and off
//     --window           the real window: the map's switches, the film's Transitions and Timing, an older map switched over
//     --looks            one new film on the plain map, in the terrain view and as a globe: the same frames
//     --flow [--beside=<frames of an older build>]   a fast war with a general and new towns, beside the borders' steady flow
// Without a part: all but --films and --gifs. Written to e2e/output/photos-step6/; copy what is kept to docs/research/borders/.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const arg = (name: string) => process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const none = !['films', 'gifs', 'switches', 'window', 'looks', 'flow'].some((p) => arg(p)), wants = (p: string) => none || !!arg(p);
const h = new Harness(`photos-step6${process.argv[2] ? `-${process.argv[2].replace(/^--|=.*$/g, '')}` : ''}`, Number(process.env.MAPMAKER_E2E_PORT ?? 4477));

/** The history of a set of pictures: Aldoria (north) and Carvenna (south) on one peninsula, the land between cut in bands by borders as crooked as real ones. */
interface Step { name: string; at: [number, number, number]; bands: Array<{ from: number; to: number; half?: 'west' | 'east'; how?: object }> }
interface Story { name: string; /** Where its borders lie (degrees north), the first the one it begins with; after the last the sea. */ levels: number[]; steps: Step[]; view?: { lon: number; lat: number; wide: number } }
const six = (years: number[], levels: number[]): Step[] => years.map((y, i) => ({ name: ['The crossing of the pass', 'The fall of the old capital', 'The river march', 'The treaty of the plains', 'The southern campaign', 'The last harbour'][i] ?? `Step ${i + 1}`, at: [y, 5, 1], bands: [{ from: i, to: i + 1 }] }));

/** One event with a plain change beside one recorded "later by 3 months"; two plain steps a year apart; one set for eight months, and one of three months that follows on it after three. */
const SWITCHES: Story = { name: 'The switches', levels: [42.1, 41.2, 40.35, 39.5, 38.6, 37.75], steps: [
  { name: 'The spring of 1140', at: [1140, 3, 1], bands: [{ from: 0, to: 1, half: 'west' }, { from: 0, to: 1, half: 'east', how: { later: { n: 3, unit: 'month' } } }] },
  { name: 'The first step', at: [1150, 6, 1], bands: [{ from: 1, to: 2 }] }, { name: 'The second step', at: [1151, 6, 1], bands: [{ from: 2, to: 3 }] },
  { name: 'The long march', at: [1160, 1, 1], bands: [{ from: 3, to: 4, how: { for: { n: 8, unit: 'month' } } }] }, { name: 'What follows', at: [1160, 4, 1], bands: [{ from: 4, to: 5, how: { for: { n: 3, unit: 'month' } } }] },
] };
const FILMS: Story = { name: 'Six changes, two years apart', levels: [42.1, 41.2, 40.35, 39.5, 38.6, 37.75], steps: six([1100, 1102, 1104, 1106, 1108, 1110], []) };

try {
  await h.open();
  const { page } = h;

  /** A project of its own with a story in it, open in History. */
  const begin = async (story: Story): Promise<{ events: string[]; changes: string[] }> => {
    if (await page.getByTestId('project-new').count() === 0) await page.reload();
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(story.name);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    return page.evaluate((st) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, START = { day: -Infinity, ms: 0 };
      // (Border k: a level with bends in it, the same points for the bands on both its sides; border -1: the north, along the mountains; the last: the sea in the south.)
      const W0 = -11, E0 = 5, last = st.levels.length, border = (k: number, w = W0, e = E0): Array<[number, number]> => {
        if (k === last) return ([[-11, 35.9], [-5.6, 35.96], [-4, 36.2], [-2, 36.4], [-0.5, 37.1], [1, 37.8], [5, 38.3]] as Array<[number, number]>).filter(([x]) => x >= w && x <= e);
        if (k < 0) return ([[-11, 44.4], [-1.82, 44.4], [-1.79, 43.36], [-1.3, 43.05], [-0.7, 42.88], [0, 42.72], [0.7, 42.8], [1.5, 42.6], [2, 42.42], [2.6, 42.4], [3.2, 42.43], [5, 42.4]] as Array<[number, number]>).filter(([x]) => x >= w && x <= e);
        const out: Array<[number, number]> = [];
        for (let i = Math.round(w * 10); i <= Math.round(e * 10); i++) { const x = i / 10; out.push([x, Math.round((st.levels[k]! + 0.3 * Math.sin(x * 1.7 + 1.3 * k) + 0.15 * Math.sin(x * 4.1 + 2.1 * k) + 0.06 * Math.sin(x * 9.7 + 3.3 * k)) * 1e4) / 1e4]); }
        return out;
      };
      const band = (a: number, b: number, half?: string) => { const [w, e] = half === 'west' ? [W0, -4] : half === 'east' ? [-4, E0] : [W0, E0]; return [...border(b, w, e), ...border(a, w, e).reverse()].map(([x, y]) => B.lonLatToVec(x, y)); };
      const ids: Record<string, string> = {};
      const country = (name: string, color: string) => { ids[name] = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color })); };
      const paint = (ring: unknown, owner: string, mode: unknown, transition: unknown = null): string => { const was = new Set(s.world.all('effect').map((f: any) => f.id)); s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value: ids[owner], snap: 1e-7, mode, transition })); return s.world.all('effect').find((f: any) => !was.has(f.id))?.id ?? ''; };
      country('Aldoria', '#3f74bd'); country('Carvenna', '#c0893f');
      paint(band(-1, 0), 'Aldoria', { kind: 'correct', t: START });
      paint(band(0, last), 'Carvenna', { kind: 'correct', t: START });
      const events: string[] = [], changes: string[] = [];
      for (const step of st.steps) {
        const [year, month, day] = step.at, ev = s.execute((w: any) => B.commands.createEvent(w, { name: step.name, start: B.gregorian.fromCivil({ year, month, day }), end: null }));
        events.push(ev);
        for (const b of step.bands) changes.push(paint(band(b.from, b.to, b.half), 'Aldoria', { kind: 'new', eventId: ev }, b.how ? { style: 'border', easing: 'smooth', inTurn: true, ...b.how } : null));
      }
      const v = st.view ?? { lon: -3.4, lat: 39.9, wide: 25 };
      s.set({ selection: null, multi: null });
      s.setCamera({ ...s.camera, lon: v.lon, lat: v.lat, zoom: Math.log2(360 / v.wide), rotation: 0, projection: 'equirectangular' });
      const [y0] = st.steps[0]!.at;
      s.setTime(B.gregorian.fromCivil({ year: y0 - 1, month: 6, day: 1 }));
      return { events, changes };
    }, story as any) as Promise<{ events: string[]; changes: string[] }>;
  };
  const presenting = async () => { if (!(await page.getByTestId('new-shot').count())) await page.locator('[data-testid^=studio-present]').first().click(); await page.getByTestId('new-shot').waitFor(); };
  const inHistory = async () => { await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor(); };
  const choose = async (patch: object) => { await page.evaluate((x) => (window as any).__mapmaker.store.set(x as any), patch); await page.waitForTimeout(200); };
  const day = async (y: number, mo: number, d: number) => { await page.evaluate(([yy, mm, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: yy, month: mm, day: dd })); }, [y, mo, d]); await page.waitForTimeout(400); };
  /** The film chosen, once a button has made it. */
  const made = async (click: () => Promise<void>): Promise<string> => {
    const before = await page.evaluate(() => (window as any).__mapmaker.store.world.all('sequence').map((q: any) => q.id) as string[]);
    await click();
    return (await page.waitForFunction((was) => { const s = (window as any).__mapmaker.store, q = s.shotId && s.world.get('sequence', s.shotId); return q && !was.includes(q.id) ? q.id : null; }, before)).jsonValue() as Promise<string>;
  };
  /** "Make a shot" on an event's page. */
  const makeShot = async () => {
    const head = page.getByTestId('group-head-event:presentations-folded');
    await page.getByTestId('make-shot').or(head).first().waitFor();
    if (await head.count() && (await head.getAttribute('aria-expanded')) !== 'true') await head.click();
    await page.getByTestId('make-shot').click();
  };
  /** Frames of a film as an export draws them, `w` pixels wide; the date twice as large, to be read when small. */
  const framesOf = (film: string, frames: number[] | { every: number }, w: number) => page.evaluate(async ({ id, frames: fr, w: W }) => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench, kept = JSON.parse(s.world.get('sequence', id).settings), now = B.borderMoves?.filmNow ? B.borderMoves.filmNow(s.world, s.engine, kept) : kept;
    const H = Math.round((W * now.height) / now.width), st = { ...now, width: W, height: H, overlays: now.overlays.map((o: any) => (o.kind === 'date' ? { ...o, size: 80 } : o)) };
    const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d') as OffscreenCanvasRenderingContext2D, r = new B.MapRenderer(), all = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') };
    r.quality = { ...B.EXPORT_QUALITY };
    const list = Array.isArray(fr) ? fr : Array.from({ length: Math.ceil(now.frames / fr.every) }, (_, i) => i * fr.every), out: string[] = [];
    for (const f of list) {
      cx.clearRect(0, 0, W, H);
      B.renderFrame(cx, r, s.world, s.engine, st, Math.min(now.frames - 1, f), all, W, H, s.basemap);
      const bytes = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      out.push(btoa(bin));
    }
    return { fps: now.fps as number, frames: now.frames as number, list, pngs: out };
  }, { id: film, frames, w });
  /** Pictures side by side with a line above and under each, on white. */
  const compose = async (cells: Array<{ png: string; head?: string; foot?: string }>, title: string, cols: number, w: number, path?: string): Promise<Buffer> => {
    const b64 = await page.evaluate(async ({ cs, title: tt, cols: nc, w: W }) => {
      const imgs = await Promise.all(cs.map(async (c) => { const i = new Image(); i.src = `data:image/png;base64,${c.png}`; await i.decode(); return i; }));
      const pad = 10, H = Math.max(...imgs.map((i) => Math.round((W * i.height) / i.width))), top = tt ? 32 : pad, up = cs.some((c) => c.head) ? 20 : 0, down = cs.some((c) => c.foot) ? 20 : 0, rows = Math.ceil(cs.length / nc);
      const c = document.createElement('canvas'); c.width = pad + nc * (W + pad); c.height = top + rows * (up + H + down + 6) + 4;
      const o = c.getContext('2d')!; o.fillStyle = '#fff'; o.fillRect(0, 0, c.width, c.height); o.fillStyle = '#111'; o.textBaseline = 'middle'; o.imageSmoothingQuality = 'high';
      o.font = 'bold 15px sans-serif'; if (tt) o.fillText(tt, pad, top / 2 + 1);
      cs.forEach((q, i) => {
        const x = pad + (i % nc) * (W + pad), y = top + Math.floor(i / nc) * (up + H + down + 6);
        o.font = 'bold 13px sans-serif'; if (q.head) o.fillText(q.head, x, y + up / 2);
        o.drawImage(imgs[i]!, x, y + up, W, Math.round((W * imgs[i]!.height) / imgs[i]!.width));
        o.font = '13px sans-serif'; if (q.foot) o.fillText(q.foot, x, y + up + H + down / 2 + 2);
      });
      return c.toDataURL('image/png').split(',')[1]!;
    }, { cs: cells, title, cols, w });
    const out = Buffer.from(b64, 'base64');
    if (path) writeFileSync(join(h.out, path), out);
    return out;
  };

  if (arg('films')) await h.step('The two films, each by its own button, as this build makes them', async () => {
    const dir = arg('films')!.split('=')[1]!, { events } = await begin(FILMS), facts: Record<string, { fps: number; frames: number; list: number[] }> = {};
    const keep = async (key: string, id: string) => {
      const got = await framesOf(id, { every: 2 }, 480), to = join(dir, key);
      rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
      got.pngs.forEach((p, i) => writeFileSync(join(to, `${String(i).padStart(4, '0')}.png`), Buffer.from(p, 'base64')));
      facts[key] = { fps: got.fps, frames: got.frames, list: got.list };
    };
    await choose({ selection: { kind: 'event', id: events[2] } });
    await keep('one-event', await made(makeShot));
    await presenting();
    await keep('whole-history', await made(() => page.getByTestId('new-shot-history').click()));
    writeFileSync(join(dir, 'films.json'), JSON.stringify(facts));
  });

  if (arg('gifs')) for (const [key, name, title, times] of [
    ['one-event', 'step6-a-film-of-one-event', '“Make a shot” of one event: the event “The river march”', [0, 1.5, 2, 2.5, 4, 5.9]],
    ['whole-history', 'step6-b-film-of-the-whole-history', '“+ Whole history”: six border changes two years apart', [0.2, 2.8, 6.4, 9.95, 11.3, 12.3]],
  ] as Array<[string, string, string, number[]]>) await h.step(`The moving picture: ${title}`, async () => {
    const [was, now] = arg('gifs')!.split('=')[1]!.split(',').map((d) => ({ dir: join(d, key), of: JSON.parse(readFileSync(join(d, 'films.json'), 'utf8'))[key] as { fps: number; frames: number; list: number[] } })) as [any, any];
    const at = (x: typeof was, t: number) => { const n = Math.min(x.of.list.length - 1, Math.round((t * x.of.fps) / 2)); return { png: readFileSync(join(x.dir, `${String(n).padStart(4, '0')}.png`)).toString('base64'), over: t > (x.of.frames - 1) / x.of.fps }; };
    const long = (x: typeof was) => x.of.frames / x.of.fps, cell = (x: typeof was, t: number, head: string) => { const p = at(x, t); return { png: p.png, head, foot: p.over ? `the film is over (${long(x).toFixed(1)} s)` : `${t.toFixed(1)} s` }; };
    const FPS = 12, dir = join(h.out, key);
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    const n = Math.ceil((Math.max(long(was), long(now)) + 0.6) * FPS);
    for (let i = 0; i < n; i++) writeFileSync(join(dir, `${String(i).padStart(4, '0')}.png`), await compose([cell(was, i / FPS, 'Before this step'), cell(now, i / FPS, 'Now, as the button makes it')], title, 2, 480));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none', '-loop', '0', join(h.out, `${name}.gif`)]);
    await compose([...times.map((t) => cell(was, t, 'Before')), ...times.map((t) => cell(now, t, 'Now'))], title, times.length, 330, `${name}-stills.png`);
  });

  if (wants('flow')) await h.step('A fast film: a war of two years in a film of twenty, a general marching with it, cities founded on the land taken', async () => {
    const N = 12, levels = Array.from({ length: N + 1 }, (_, i) => 42.1 - i * 0.46), at = (i: number): [number, number, number] => { const mo = i * 2; return [1100 + Math.floor(mo / 12), (mo % 12) + 1, 10]; };
    await begin({ name: 'A war of two years', levels, steps: [{ name: 'A first town over the border', at: [1092, 5, 1], bands: [] }, ...Array.from({ length: N }, (_, i) => ({ name: `The war, part ${i + 1}`, at: at(i), bands: [{ from: i, to: i + 1 }] })), { name: 'The last harbour', at: [1110, 5, 1], bands: [{ from: N, to: N + 1 }] }] });
    await page.evaluate(({ L, n }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, day = (i: number, d = 10) => { const mo = i * 2; return B.gregorian.fromCivil({ year: 1100 + Math.floor(mo / 12), month: (mo % 12) + 1, day: d }); };
      const general = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'character', name: 'General Teodor', color: '#e9e4d6' }));
      const stand = (lon: number, lat: number, t: unknown) => s.execute((w: any) => B.commands.placeCharacter(w, { spaceId: s.spaceId, entity: general, lon, lat, mode: { kind: 'change', t }, arrive: 'travel' }));
      stand(-3.7, 42.5, B.gregorian.fromCivil({ year: 1090, month: 1, day: 1 }));
      for (let i = 0; i < n; i++) stand(-3.7 + 0.5 * Math.sin(i), L[i]! - 0.2, day(i));
      // A city on every third part of the war, founded on the day the land is taken.
      const evs = s.world.all('event').filter((e: any) => e.name.startsWith('The war, part'));
      [[2, 'Vesmar', -5.8], [5, 'Tolvane', -1.9], [8, 'Ordessa', -4.9], [11, 'Marisol', -4.2]].forEach(([i, name, lon]) => {
        const id = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'settlement', name, color: '#ffffff' }));
        s.execute((w: any) => B.commands.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon, lat: L[i as number]! - 0.25, mode: { kind: 'new', eventId: evs.find((e: any) => e.name === `The war, part ${(i as number) + 1}`).id } }));
      });
    }, { L: levels, n: N });
    await presenting();
    const id = await made(() => page.getByTestId('new-shot-history').click());
    const facts = await page.evaluate((film) => { const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = B.borderMoves.filmNow(s.world, s.engine, JSON.parse(s.world.get('sequence', film).settings)); return { frames: st.frames as number, fps: st.fps as number, war: s.world.all('event').filter((e: any) => e.name.startsWith('The war')).map((e: any) => e.start_day as number), days: Array.from({ length: st.frames }, (_, f) => B.timeAt(st, f).day as number) }; }, id);
    console.log(`The film: ${facts.frames} frames at ${facts.fps}`);
    const first = facts.days.findIndex((d) => d >= facts.war[0]!), k = Math.round(facts.fps / 2), list = [-1, 1, 2, 3, 4, 5].map((i) => Math.min(facts.frames - 1, first + i * k));
    const got = await framesOf(id, list, 640);
    const dir = join(h.out, 'frames'), beside = arg('beside')?.slice(9), kept = (d: string) => list.map((_, i) => readFileSync(join(d, `${i}.png`)).toString('base64')), row = (head: string, pngs: string[]) => pngs.map((png, i) => ({ png, head: i ? '' : head, foot: `${(list[i]! / facts.fps).toFixed(1)} s` }));
    mkdirSync(dir, { recursive: true });
    got.pngs.forEach((png, i) => writeFileSync(join(dir, `${i}.png`), Buffer.from(png, 'base64')));
    await compose([...(beside ? row('Before: the general and the new towns run ahead of the borders', kept(beside)) : []), ...row('Now: they go with the borders', got.pngs)], 'A war of two years in a film of twenty', 6, 400, 'step6-c-a-fast-film.png');
  });

  type D = [number, number, number];
  const said = ([y, m, d]: D) => `${d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`;
  /** Where the peninsula lies on the map's canvas, in its own pixels. */
  const crop = () => page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, v = m.bench.makeView(s.camera, c.clientWidth, c.clientHeight), k = c.width / c.clientWidth, a = v.projection([-10.4, 44.2]), b = v.projection([4.6, 35.6]); return [a[0] * k, a[1] * k, (b[0] - a[0]) * k, (b[1] - a[1]) * k].map(Math.round) as [number, number, number, number]; });
  /** The map as it stands. */
  const taken = async () => { await page.waitForTimeout(350); return page.evaluate(([x, y, w, hh]) => { const o = document.createElement('canvas'); o.width = w!; o.height = hh!; o.getContext('2d')!.drawImage(document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, x!, y!, w!, hh!, 0, 0, w!, hh!); return o.toDataURL('image/png').split(',')[1]!; }, await crop()); };
  /** History played with its real button from a date: the map's own picture nearest to each date asked for. */
  const played = async (from: D, yearsPerSecond: number, dates: D[]) => {
    await page.evaluate((v) => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: v }, speedChosen: true }); }, yearsPerSecond);
    await day(...from);
    const at = await crop();
    await page.getByTestId('history-play').click();
    const got = await page.evaluate(([[x, y, w, hh], want]) => new Promise<Array<{ png: string; date: string }>>((done) => {
      const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, days = (want as number[][]).map(([year, month, d]) => m.bench.gregorian.fromCivil({ year, month, day: d }).day);
      const best = days.map(() => { const o = document.createElement('canvas'); o.width = w!; o.height = hh!; return { off: Infinity, o, t: s.time }; });
      const look = () => {
        const now = s.time.day + s.time.ms / 864e5;
        best.forEach((b, i) => { const off = Math.abs(now - days[i]!); if (off < b.off) { b.off = off; b.t = s.time; b.o.getContext('2d')!.drawImage(c, x!, y!, w!, hh!, 0, 0, w!, hh!); } });
        if (now < days[days.length - 1]! + 5 && s.historyPlay.on) requestAnimationFrame(look);
        else done(best.map((b) => { const q = m.bench.gregorian.toCivil(b.t); return { png: b.o.toDataURL('image/png').split(',')[1]!, date: `${q.day} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][q.month - 1]} ${q.year}` }; }));
      };
      requestAnimationFrame(look);
    }), [at, dates] as [number[], number[][]]);
    if (await page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on)) await page.getByTestId('history-play').click();
    await page.waitForTimeout(1900);
    return got;
  };
  const undo = async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(250); };

  if (wants('switches')) {
    let evs: string[] = [];
    await h.step('The switches of the map: a project of its own', async () => { evs = (await begin(SWITCHES)).events; await choose({ selection: null }); await page.getByTestId('border-moves-set').waitFor(); });
    await h.step('While History plays, borders: three ways', async () => {
      const cells: Array<{ png: string; head?: string; foot?: string }> = [], dates: D[] = [[1140, 2, 20], [1140, 3, 20], [1140, 4, 20], [1140, 5, 20], [1140, 7, 25]];
      for (const [way, name] of [['all', 'Move by themselves: both are seen moving, the later one arrives later'], ['recorded', 'Only those recorded as moving: the west is done on its date, the east goes by its own dates'], ['jump', 'Jump: both are done on their date']] as const) {
        await page.getByTestId('border-moves-play').selectOption(way);
        (await played([1140, 1, 25], 0.25, dates)).forEach((g, i) => cells.push({ png: g.png, head: i ? '' : name, foot: g.date }));
      }
      await undo(); await undo();
      await compose(cells, 'While History plays, borders… (two changes of 1 March: in the west a plain one, in the east one recorded “later by 3 months”; a year in four seconds)', dates.length, 330, 'step6-1-while-history-plays.png');
    });
    await h.step('Each change arrives before the next one sets off: on and off', async () => {
      const cells: Array<{ png: string; head?: string; foot?: string }> = [], dates: D[] = [[1150, 9, 1], [1151, 2, 1], [1151, 5, 25], [1151, 8, 15], [1152, 1, 1], [1152, 7, 1]];
      for (const on of [true, false]) {
        if (!on) await page.getByTestId('border-moves-each').uncheck();
        (await played([1150, 5, 1], 1, dates)).forEach((g, i) => cells.push({ png: g.png, head: i ? '' : on ? 'On: the first step is there before the second sets off' : 'Off: the first takes its full time, the second waits at its border', foot: g.date }));
      }
      await undo();
      await compose(cells, '“Each change arrives before the next one sets off”: two steps, 1 June 1150 and 1 June 1151, played a year a second', dates.length, 330, 'step6-2-each-arrives-first.png');
    });
    await h.step('A length I set is never cut short: on and off', async () => {
      const cells: Array<{ png: string; head?: string; foot?: string }> = [], dates: D[] = [[1160, 1, 20], [1160, 3, 1], [1160, 3, 30], [1160, 5, 15], [1160, 7, 15], [1160, 10, 15]];
      for (const on of [true, false]) {
        if (!on) { await page.getByTestId('border-moves-keep').uncheck(); await page.waitForTimeout(300); }
        for (const [i, d] of dates.entries()) { await day(...d); cells.push({ png: await taken(), head: i ? '' : on ? 'On: eight months, as set; the next one goes on only from where the first has got to' : 'Off: sped up, there when the next one sets off', foot: said(d) }); }
      }
      await undo();
      await compose(cells, '“A length I set is never cut short”: a change set to take 8 months from 1 January, and the next one, of 3 months, on 1 April', dates.length, 330, 'step6-3-a-length-i-set.png');
    });
    await h.step('Outline the land of the event chosen: on and off', async () => {
      const cells: Array<{ png: string; head?: string; foot?: string }> = [];
      await day(1140, 4, 10);
      for (const on of [true, false]) {
        if (!on) { await choose({ selection: null }); await page.getByTestId('border-moves-outline').uncheck(); }
        await choose({ selection: { kind: 'event', id: evs[0] } });
        cells.push({ png: await taken(), head: on ? 'On' : 'Off', foot: said([1140, 4, 10]) });
      }
      await choose({ selection: null });
      await undo();
      await compose(cells, '“Outline the land of the event chosen” (History only; never in films)', 2, 560, 'step6-4-the-outline.png');
    });
  }

  if (wants('window')) {
    const shot = async (clip?: { x: number; y: number; width: number; height: number }) => (await page.screenshot(clip ? { clip } : {})).toString('base64');
    /** The panel at the right, scrolled so that a control stands near its top. */
    const panel = async (testId: string, more = 0) => {
      await page.getByTestId(testId).first().evaluate((e, up) => { let p = e.parentElement; while (p && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; if (p) p.scrollTop += e.getBoundingClientRect().top - p.getBoundingClientRect().top - 70 + (up as number); }, more);
      await page.waitForTimeout(200);
      return shot({ x: 1586, y: 40, width: 330, height: 950 });
    };
    /** Messages in the corner put away. */
    const quiet = async () => { await page.evaluate(() => (window as any).__mapmaker.store.set({ toasts: [] })); await page.mouse.move(700, 1000); await page.waitForTimeout(250); };
    let evs: string[] = [];
    await h.step('The map\'s switches in the real window', async () => {
      evs = (await begin(SWITCHES)).events;
      await day(1140, 4, 10);
      await choose({ selection: null });
      await page.getByTestId('border-moves-set').waitFor();
      await quiet();
      writeFileSync(join(h.out, 'step6-5-the-switches-of-the-map.png'), Buffer.from(await shot(), 'base64'));
    });
    await h.step('A film\'s Transitions and Timing in the real window', async () => {
      await presenting();
      await made(() => page.getByTestId('new-shot-history').click());
      await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ shotFrame: 158 }); });
      await page.getByTestId('shot-tab-look').click();
      await quiet();
      const look = await panel('transition-mode');
      writeFileSync(join(h.out, 'step6-6-the-film.png'), Buffer.from(await shot(), 'base64'));
      await page.getByTestId('shot-tab-camera').click();
      await page.getByTestId('shot-stands-before').scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await compose([{ png: look, head: 'Transitions' }, { png: await shot({ x: 1586, y: 40, width: 330, height: 950 }), head: 'Timing' }], 'A film\'s own switches', 2, 330, 'step6-6-the-film-panels.png');
    });
    await h.step('An older film and an older map, switched over', async () => {
      await page.evaluate(() => {
        const m = (window as any).__mapmaker, s = m.store, B = m.bench, day0 = (y: number) => B.gregorian.fromCivil({ year: y, month: 1, day: 1 }), st = B.defaultShot(s.spaceId, s.camera, day0(1149), day0(1153), 24, 8);
        delete st.transitions.inTurn;
        const id = s.execute((w: any) => B.commands.createSequence(w, 'A film made before', st));
        s.execute((w: any) => m.bench.commands.run(w, 'The map as made before', (tx: any) => {
          for (const f of w.all('effect')) if (f.transition) { const { inTurn: _i, ...sp } = JSON.parse(f.transition); tx.update('effect', { ...f, transition: JSON.stringify(sp) }); }
          const sp = w.get('map_space', s.spaceId), set = JSON.parse(sp.settings); delete set.borderMoves; tx.update('map_space', { ...sp, settings: JSON.stringify(set) });
        }));
        s.set({ shotId: id, shotFrame: 0 });
      });
      await page.getByTestId('shot-tab-look').click();
      await quiet();
      const cells = [{ png: await panel('transition-new-way', -430), head: 'A film made before' }];
      await page.getByTestId('transition-new-way').check();
      await quiet();
      cells.push({ png: await panel('transition-new-way', -430), head: 'Its tick set' });
      await undo();
      await inHistory();
      await choose({ selection: null });
      await page.getByTestId('border-moves-old').waitFor();
      await quiet();
      cells.push({ png: await shot({ x: 1586, y: 40, width: 330, height: 950 }), head: 'An older map: nothing chosen' });
      await page.getByTestId('border-moves-switch-over').click();
      await page.waitForTimeout(500);
      assert.equal(await page.getByTestId('help-pop').count(), 0, 'nothing opens under the pointer');
      cells.push({ png: await shot({ x: 1586, y: 40, width: 330, height: 1050 }), head: 'After the button (one Undo brings all back)' });
      await compose(cells, 'What was made before plays as it did until it is switched over by hand', 4, 330, 'step6-7-made-before.png');
    });
  }

  if (wants('looks')) await h.step('One new film on the plain map, in the terrain view and as a globe', async () => {
    await begin(FILMS);
    await presenting();
    await made(() => page.getByTestId('new-shot-history').click());
    await page.evaluate(() => (window as any).__mapmaker.store.set({ toasts: [] }));
    const cells: Array<{ png: string; head?: string; foot?: string }> = [], view = async (id: string) => { await page.getByTestId('view-button').click(); await page.getByTestId(`view-${id}`).click(); };
    const looks: Array<[string, number, () => Promise<unknown>]> = [
      ['The plain map', 500, async () => undefined],
      ['The terrain view', 1200, async () => { await view('terrain'); await page.waitForTimeout(6000); }],
      ['As a globe', 500, async () => { await view('map'); await page.getByTestId('shot-tab-camera').click(); await page.locator('label', { hasText: 'Projection' }).locator('select').first().selectOption('globe'); await page.waitForTimeout(1500); }],
    ];
    const seen: string[][] = [];
    for (const [name, wait, set] of looks) {
      await set();
      seen.push([]);
      for (const f of [20, 34, 44, 54, 300]) {
        await page.evaluate((n) => (window as any).__mapmaker.store.set({ shotFrame: n }), f);
        await page.waitForTimeout(wait);
        seen.at(-1)!.push(await page.evaluate(() => (window as any).__mapmaker.store.renderer.lastTransitions.map((x: any) => x.progress.toFixed(2)).join(' ')) as string);
        cells.push({ png: (await page.getByTestId('map-canvas').screenshot()).toString('base64'), head: f === 20 ? name : '', foot: `${(f / 24).toFixed(1)} s` });
      }
    }
    assert.deepEqual([seen[1], seen[2]], [seen[0], seen[0]], 'the same moves, as far on, in all three');
    await compose(cells, 'One new film, shown three ways: the same moments', 5, 360, 'step6-d-one-film-three-looks.png');
  });

  await h.finish();
} catch (e) { await h.finish(e); }
