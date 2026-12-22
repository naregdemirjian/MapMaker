// Step 5's pictures from the real window (D9006, D9007): History played with the real Play button of its time bar.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning docs/research/borders/photos-step5.e2e.ts
//     (nothing)   `step5-c-play-in-history.gif` and its stills: a map as made before step 5 beside one made now,
//                 the same four steps a year apart, played at a year a second, the date under each (needs ffmpeg)
//     --views     the same played in the terrain view and on the globe: one picture of each, and what moved
//     --speed     pictures a second while History plays the Mongols example, as before step 5 and now
// Written to e2e/output/photos-step5/; copy what is kept to docs/research/borders/.
import { join } from 'node:path';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Harness } from '../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('photos-step5', 4473);
const views = process.argv.includes('--views'), speedRun = process.argv.includes('--speed');

try {
  await h.open();
  const { page } = h;
  const playButton = page.getByTestId('history-play');
  const playing = () => page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on as boolean);
  const setSpeed = (yps: number) => page.evaluate((v) => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: v }, speedChosen: true }); }, yps);
  const day = (y: number, mo: number, d: number) => page.evaluate(([yy, mm, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: yy, month: mm, day: dd })); }, [y, mo, d]);
  const dateNow = () => page.evaluate(() => { const m = (window as any).__mapmaker, c = m.bench.gregorian.toCivil(m.store.time); return `${c.day} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][c.month - 1]} ${c.year}`; });
  /** The map as made before step 5 (no marker, the renderer's pacing off) or as made now. */
  const asBefore = async (before: boolean) => page.evaluate((b) => {
    const m = (window as any).__mapmaker, s = m.store, row = s.world.get('map_space', s.spaceId), st = JSON.parse(row.settings);
    if (b) delete st.borderMoves; else st.borderMoves = { ...(st.borderMoves ?? {}), play: true };
    s.execute((w: any) => m.bench.commands.run(w, 'The map', (tx: any) => tx.update('map_space', { ...tx.world.get('map_space', s.spaceId), settings: JSON.stringify(st) })));
    s.renderer.pacing = !b;
  }, before);

  if (speedRun) {
    await h.step('The Mongols example, History played: pictures a second, as before step 5 and now', async () => {
      await page.getByRole('button', { name: 'Examples', exact: true }).first().click();
      await page.getByTestId('example-mongols').click();
      await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !!s.world && s.world.all('effect').length > 50 && s.dialog !== 'projects'; }, null, { timeout: 300_000 });
      await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() !== 'map') s.chooseView('map'); return s.viewNow() === 'map'; });
      await page.getByTestId('studio-history').click();
      await page.getByTestId('map-canvas').waitFor();
      await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
      await page.waitForTimeout(3000);
      const facts = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return { changes: s.world.all('effect').length as number, events: s.world.all('event').length as number, marker: /"borderMoves"/.test(s.world.get('map_space', s.spaceId).settings) }; });
      console.log(`The history: ${facts.changes} changes in ${facts.events} events; the map ${facts.marker ? 'carries' : 'does not carry'} the marker as built.`);
      const run = async (before: boolean, yps: number) => {
        if (await playing()) await playButton.click();
        await asBefore(before);
        await setSpeed(yps);
        await day(1206, 1, 1);
        await page.waitForTimeout(1500);
        await playButton.click();
        const r = await page.evaluate(() => new Promise<{ fps: number; worst: number; moving: number; n: number; years: number; msMoving: number; msStill: number }>((done) => {
          const s = (window as any).__mapmaker.store, t0 = performance.now(), y0 = s.time.day;
          let n = 0, last = t0, worst = 0, moving = 0, tm = 0, ts = 0;
          const tick = () => {
            const now = performance.now(); n++; worst = Math.max(worst, now - last);
            if (s.renderer.lastMoves.length) { moving++; tm += now - last; } else ts += now - last;
            last = now;
            if (now - t0 < 12_000 && s.historyPlay.on) requestAnimationFrame(tick); else done({ fps: n / ((now - t0) / 1000), worst, moving, n, years: (s.time.day - y0) / 365.2425, msMoving: moving ? tm / moving : 0, msStill: n > moving ? ts / (n - moving) : 0 });
          };
          requestAnimationFrame(tick);
        }));
        if (await playing()) await playButton.click();
        await page.waitForTimeout(800);
        return r;
      };
      const rows: string[] = ['| Speed | Way | Pictures a second | Longest wait for a picture (ms) | Pictures with a move under way | A picture with a move (ms) | A picture at rest (ms) |', '|---|---|---|---|---|---|---|'];
      for (const yps of [1, 10, 50]) for (const before of [true, false, true, false]) {
        const r = await run(before, yps);
        rows.push(`| ${yps} year${yps > 1 ? 's' : ''} a second | ${before ? 'before' : 'now'} | ${r.fps.toFixed(1)} | ${r.worst.toFixed(0)} | ${r.moving} of ${r.n} | ${r.msMoving.toFixed(0)} | ${r.msStill.toFixed(0)} |`);
        console.log(rows[rows.length - 1]);
      }
      writeFileSync(join(h.out, 'step5-play-speed.md'), `# History played through the Mongols example: pictures a second\n\nThe real window (1,916 x 1,118, the test browser), the real Play button, 12 seconds from 1206, each way twice in turn. "before": the map without the marker and the renderer's pacing off; "now": as step 5 draws it. ${facts.changes} changes in ${facts.events} events.\n\n${rows.join('\n')}\n`);
    });
  } else {
    await h.step('A project with an Earth map, in History: West takes Middle in four steps a year apart', async () => {
      await page.getByTestId('project-new').click();
      await page.getByTestId('project-name').fill('Play in History');
      await page.getByTestId('project-create').click();
      await page.getByTestId('new-map-earth').check();
      await page.getByTestId('new-map-create').click();
      await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
      await page.getByTestId('studio-history').click();
      await page.getByTestId('map-canvas').waitFor();
      await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
      await page.evaluate(() => {
        const m = (window as any).__mapmaker, s = m.store, B = m.bench;
        const START = { day: -Infinity, ms: 0 };
        const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
        const ring = ([w, a, e, b]: number[]) => { const pts: Array<[number, number]> = []; for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]); return pts.map(([x, y]) => B.lonLatToVec(x, y)); };
        const paint = (box: number[], owner: string, mode: unknown) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: id(owner), snap: 1e-7, mode, transition: null }));
        for (const [n, c] of [['West', '#3b6fb5'], ['Middle', '#9aa08a']]) s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name: n, color: c }));
        paint([84, 56, 90, 68], 'West', { kind: 'correct', t: START });
        paint([90, 56, 114, 68], 'Middle', { kind: 'correct', t: START });
        for (let i = 0; i < 4; i++) {
          const at = B.gregorian.fromCivil({ year: 1950 + i, month: 6, day: 1 });
          const ev = s.execute((w: any) => B.commands.createEvent(w, { name: `West advances ${1950 + i}`, start: at, end: null }));
          paint([90 + 6 * i, 56, 96 + 6 * i, 68], 'West', { kind: 'new', eventId: ev });
        }
        s.set({ selection: null, multi: null });
        s.setCamera({ ...s.camera, lon: 100, lat: 62, zoom: Math.log2(360 / 52), rotation: 0, projection: 'equirectangular' });
      });
      await setSpeed(1);
      await page.waitForTimeout(800);
    });

    const box = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect();
      const v = m.bench.makeView(s.camera, c.width, c.height), a = v.projection([82, 70]), b = v.projection([116, 54]);
      return { x: Math.round(c.left + a[0]), y: Math.round(c.top + a[1]), width: Math.round(b[0] - a[0]), height: Math.round(b[1] - a[1]) };
    });
    type Frame = { at: number; png: Buffer; date: string; moving: number };
    /** Plays from 1 March 1950 with the real button and photographs the map until Play has ended and all is at rest. */
    const film = async (clip: typeof box, most = 6500): Promise<Frame[]> => {
      if (await playing()) await playButton.click();
      await day(1950, 3, 1);
      await page.waitForTimeout(700);
      const out: Frame[] = [];
      await playButton.click();
      const t0 = Date.now();
      while (Date.now() - t0 < most) {
        const at = (Date.now() - t0) / 1000;
        const png = await page.screenshot({ clip });
        const [date, moving] = await Promise.all([dateNow(), page.evaluate(() => (window as any).__mapmaker.store.renderer.lastMoves.length as number)]);
        out.push({ at, png, date, moving });
      }
      if (await playing()) await playButton.click();
      return out;
    };

    if (views) {
      for (const view of ['terrain', 'globe'] as const) {
        await h.step(`Played in the ${view} view`, async () => {
          await asBefore(false);
          await page.evaluate((v) => (window as any).__mapmaker.store.chooseView(v), view);
          await page.waitForFunction((v) => (window as any).__mapmaker.store.viewNow() === v, view);
          await page.waitForTimeout(4000);
          const whole = { x: 0, y: 0, width: 1916, height: 1118 };
          const frames = await film(whole, 5200);
          const mid = frames.filter((f) => f.moving > 0);
          console.log(`${view}: ${frames.length} pictures, ${mid.length} with a move under way by the renderer's own count; dates ${frames[0].date} to ${frames[frames.length - 1].date}`);
          // One picture inside the second step's move (about 1.9 s in), and the picture series for the eye.
          const pick = frames.reduce((a, f) => (Math.abs(f.at - 1.9) < Math.abs(a.at - 1.9) ? f : a));
          writeFileSync(join(h.out, `step5-played-in-the-${view}-view.png`), pick.png);
          const dir = join(h.out, view); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
          frames.forEach((f, i) => writeFileSync(join(dir, `${String(i).padStart(3, '0')}-${f.at.toFixed(2)}s.png`), f.png));
          // Afterwards, at rest on the last date; and the same played on a map as made before, for comparison.
          await page.waitForTimeout(5000);
          await page.screenshot({ path: join(h.out, `${view}-at-rest-after.png`) });
          await asBefore(true);
          const was = await film(whole, 5200);
          writeFileSync(join(h.out, `${view}-before-mid.png`), was.reduce((a, f) => (Math.abs(f.at - 1.9) < Math.abs(a.at - 1.9) ? f : a)).png);
          await page.waitForTimeout(5000);
          await page.screenshot({ path: join(h.out, `${view}-before-at-rest-after.png`) });
        });
      }
    } else {
      let before: Frame[] = [], after: Frame[] = [];
      await h.step('Played with the real button: a map as made before step 5', async () => { await asBefore(true); before = await film(box); });
      await h.step('Played with the real button: a map made now', async () => { await asBefore(false); after = await film(box); });
      await h.step('The moving picture and the stills', async () => {
        const FPS = 10, N = 62, scale = 0.5, W = Math.round(box.width * scale), H = Math.round(box.height * scale);
        const pickAt = (fs: Frame[], t: number) => fs.reduce((a, f) => (Math.abs(f.at - t) < Math.abs(a.at - t) ? f : a));
        const compose = (cells: Array<{ png: Buffer; head: string; foot: string }>, title: string, cols: number) => page.evaluate(async ({ cs, title: tt, W: w, H: hh, cols: nc }) => {
          const pad = 8, head = 30, capH = 18, foot = 20, rows = Math.ceil(cs.length / nc);
          const c = document.createElement('canvas'); c.width = pad + nc * (w + pad); c.height = head + rows * (capH + hh + foot) + pad;
          const o = c.getContext('2d')!; o.fillStyle = '#fff'; o.fillRect(0, 0, c.width, c.height); o.fillStyle = '#111'; o.textBaseline = 'middle';
          o.font = 'bold 14px sans-serif'; o.fillText(tt, pad, head / 2 + 2);
          for (let i = 0; i < cs.length; i++) {
            const x = pad + (i % nc) * (w + pad), y = head + Math.floor(i / nc) * (capH + hh + foot);
            const img = new Image(); img.src = `data:image/png;base64,${cs[i].png}`; await img.decode();
            o.font = 'bold 12px sans-serif'; o.fillText(cs[i].head, x + 2, y + capH / 2);
            o.drawImage(img, x, y + capH, w, hh);
            o.font = '12px sans-serif'; o.fillText(cs[i].foot, x + 2, y + capH + hh + foot / 2);
          }
          return c.toDataURL('image/png').split(',')[1];
        }, { cs: cells.map((q) => ({ ...q, png: q.png.toString('base64') })), title, W, H, cols });
        const dir = join(h.out, 'c'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
        const title = 'Play in History, the real Play button, a year a second: four steps a year apart';
        for (let i = 0; i < N; i++) {
          const t = i / FPS, a = pickAt(before, t), b = pickAt(after, t);
          writeFileSync(join(dir, `${String(i).padStart(4, '0')}.png`), Buffer.from(await compose([{ png: a.png, head: 'Before (and any older map): each change on its date', foot: a.date }, { png: b.png, head: 'Now, a map made from now on: the changes move', foot: b.date }], title, 2), 'base64'));
        }
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none', '-loop', '0', join(h.out, 'step5-c-play-in-history.gif')]);
        const cells: Array<{ png: Buffer; head: string; foot: string }> = [];
        const times = [0.6, 1.0, 1.4, 1.8, 2.2, 2.6];
        for (const [fs, label] of [[before, 'Before'], [after, 'Now']] as Array<[Frame[], string]>) for (const t of times) { const f = pickAt(fs, t); cells.push({ png: f.png, head: `${label}, ${t.toFixed(1)} s`, foot: f.date }); }
        writeFileSync(join(h.out, 'step5-c-play-in-history-stills.png'), Buffer.from(await compose(cells, title, times.length), 'base64'));
        console.log(after.map((f) => `${f.at.toFixed(2)}:${f.moving}`).join(' '));
        console.log(`before: ${before.length} pictures, ${before.filter((f) => f.moving).length} with a move under way; now: ${after.length}, ${after.filter((f) => f.moving).length}`);
      });
    }
  }
  console.log(`\n${h.results.filter((r) => r.ok).length} of ${h.results.length} steps passed. Pictures: ${h.out}`);
  if (h.results.some((r) => !r.ok)) process.exitCode = 1;
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await h.browser?.close().catch(() => undefined);
  await h.stopServer();
}
