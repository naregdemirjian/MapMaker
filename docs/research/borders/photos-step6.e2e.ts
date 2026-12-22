// Step 6's pictures (D9008): two invented countries on a real coast; films made with their real buttons, every switch
// tried on its real control in the real window.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning docs/research/borders/photos-step6.e2e.ts [parts]
//     --films=<dir>      the frames of two films as this build makes them (a film of one event, one of the whole history),
//                        written to <dir>; run it on the build before and on the build now
//     --gifs=<before>,<now>   the two moving pictures and their stills, from two such folders (needs ffmpeg)
//     --switches         the switches of the map, each on and off
//     --window           the real window: the map's switches, the film's Transitions and Timing, an older map switched over
//     --flow             a fast film with a march and cities: what shows beside the borders' steady flow
// Without a part: --switches, --window and --flow. Written to e2e/output/photos-step6/; copy what is kept to docs/research/borders/.
import { join } from 'node:path';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const arg = (name: string) => process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const none = !['films', 'gifs', 'switches', 'window', 'flow'].some((p) => arg(p)), wants = (p: string) => none || !!arg(p);
const h = new Harness(`photos-step6${process.argv[2] ? `-${process.argv[2].replace(/^--|=.*$/g, '')}` : ''}`, Number(process.env.MAPMAKER_E2E_PORT ?? 4477));

/** The history of a set of pictures: Aldoria (north) and Carvenna (south) on one peninsula, the land between cut in bands by borders as crooked as real ones. */
interface Step { name: string; at: [number, number, number]; bands: Array<{ from: number; to: number; half?: 'west' | 'east'; how?: object }> }
interface Story { name: string; /** Where its borders lie (degrees north), the first the one it begins with; after the last the sea. */ levels: number[]; steps: Step[]; view?: { lon: number; lat: number; wide: number } }
const six = (years: number[], levels: number[]): Step[] => years.map((y, i) => ({ name: ['The crossing of the pass', 'The fall of the old capital', 'The river march', 'The treaty of the plains', 'The southern campaign', 'The last harbour'][i] ?? `Step ${i + 1}`, at: [y, 5, 1], bands: [{ from: i, to: i + 1 }] }));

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
    await compose(got.pngs.map((png, i) => ({ png, head: `${(list[i]! / facts.fps).toFixed(1)} s` })), 'A war of two years in a film of twenty: the general and the new cities beside the borders', 3, 640, 'step6-flow.png');
  });

  await h.finish();
} catch (e) { await h.finish(e); }
