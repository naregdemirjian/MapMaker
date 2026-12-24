// (D6016) Deep space in every picture that leaves the screen, in the app: a shot's frame is the screen's fine
// picture; an export's layers stack to the full picture, in one go and in tiles; the tiles of a large picture agree
// at their seams, and the picture made smaller is the screen's; the card lost on the way is survived in a shot and
// in a poster; where the card cannot be used every layer is drawn by what stands in for it, and a picture never
// ends in two looks; the same in 3D; a still made in the app is Deep space; a new star map opens in Deep space.
//   node --disable-warning=ExperimentalWarning e2e/star-space-out.e2e.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Harness, decodePNG } from './harness.ts';
import { planMap, spaceTools } from './star-space-tools.ts';

const ALL = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];
const SPACE = ['background', 'nebula', 'starGlow', 'stars'];
const h = new Harness('star-space-out', 4489);
try {
  await h.open();
  const p = h.page, t = spaceTools(p);
  const errors: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const outMeter = () => p.evaluate(() => (window as any).__mapmaker.starSpaceOut() as { ms: number; oneGo: boolean; tiles: number; tilesMade: number; wholeMade: boolean; w: number; h: number; again: number; pictures: number });
  const screenMeter = () => p.evaluate(() => (window as any).__mapmaker.starSpace() as { ms: number; frames: number; w: number; h: number; drawn: boolean });
  /**
   * A picture of the map as a shot's, `k` times the screen's size, kept under `name`: the full picture ('all'), or
   * every layer drawn alone and stacked ('stack'), or some layers together. Drawn as a still is where `rows` is given:
   * in strips of so many rows, each on a canvas of its own size. `lose`: the card is lost after so many strips;
   * `off`: the card is taken away after so many. Returns whether every drawing was Deep space, and what went wrong.
   */
  const shotPic = (name: string, what: 'all' | 'stack' | string[], k: number, o: { rows?: number; lose?: number; off?: number; frame?: number; shot?: unknown } = {}) => p.evaluate(([name, what, k, rows, lose, off, frame, given, ALL]) => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench, pics = ((window as any).__pics ??= {});
    const el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement, W = Math.round(el.getBoundingClientRect().width) * (k as number), H = Math.round(el.getBoundingClientRect().height) * (k as number);
    const shot = given ?? B.defaultShot(s.spaceId, { ...s.camera }, s.time, s.time, 24, 0);
    const defs = what === 'stack' ? (ALL as string[]).map((q) => ({ name: q, passes: [q], overlays: false, background: q === 'background' })) : [{ name: 'all', passes: what === 'all' ? ALL : what, overlays: false, background: true }];
    const renderer = new B.MapRenderer(); renderer.stars.oneLook = true;
    const whole = new OffscreenCanvas(W, H), wctx = whole.getContext('2d')!, t0 = performance.now();
    const R = (rows as number) || H, margin = R >= H ? 0 : Math.ceil(48 * (W / 1920)), strip = new OffscreenCanvas(W, Math.min(H, R + 2 * margin)), ctx = strip.getContext('2d')!;
    let deep = true, n = 0, error = '';
    try {
      for (const d of defs) for (let y0 = 0; y0 < H; y0 += R) {
        const rowsNow = Math.min(R, H - y0), top = Math.max(0, Math.min(y0 - margin, H - strip.height));
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, strip.width, strip.height); ctx.setTransform(1, 0, 0, 1, 0, -top);
        B.renderFrame(ctx, renderer, s.world, s.engine, shot, frame ?? 0, d, W, H);
        deep = deep && renderer.stars.lastDeepSpace;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        wctx.drawImage(strip, 0, y0 - top, W, rowsNow, 0, y0, W, rowsNow);
        n++;
        if (n === lose) m.loseStarSpaceCard();
        if (n === off) m.setStarSpaceCard(false);
      }
    } catch (e) { error = String((e as Error).message ?? e); }
    pics[name as string] = whole;
    return { ms: Math.round(performance.now() - t0), deep, error, W, H };
  }, [name, what, k, o.rows ?? 0, o.lose ?? 0, o.off ?? 0, o.frame ?? 0, o.shot ?? null, ALL] as const);
  /** The screen's own fine picture of the map (all of it, or some layers), kept under `name`. */
  const screenPic = (name: string, passes: string[] = ALL) => p.evaluate(([name, passes]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement;
    const W = Math.round(el.getBoundingClientRect().width), H = Math.round(el.getBoundingClientRect().height), c = new OffscreenCanvas(W, H), ctx = c.getContext('2d')!;
    const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
    s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set(passes as string[]), transparent: false, layerIds: layers, basemap: null, deepSpace: { moving: false } });
    ((window as any).__pics ??= {})[name as string] = c;
    return s.renderer.stars.lastDeepSpace as boolean;
  }, [name, passes] as const);
  /** Two kept pictures of one size compared: the largest and the mean difference of a colour (of 255), and the share of colours more than three apart. */
  const differ = (a: string, b: string) => p.evaluate(([a, b]) => {
    const A = (window as any).__pics[a] as OffscreenCanvas, B = (window as any).__pics[b] as OffscreenCanvas, W = A.width, H = A.height;
    const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
    let most = 0, sum = 0, n = 0, over3 = 0;
    for (let i = 0; i < da.length; i += 4) for (let c = 0; c < 3; c++) { const e = Math.abs(da[i + c] * da[i + 3] - db[i + c] * db[i + 3]) / 255; most = Math.max(most, e); sum += e; n++; if (e > 3) over3++; }
    return { most, mean: sum / n, over3: over3 / n };
  }, [a, b] as const);
  /** A kept picture made `k` times smaller (each point the mean of a square of k by k), kept under `to`. */
  const smaller = (name: string, to: string, k: number) => p.evaluate(([name, to, k]) => {
    const from = (window as any).__pics[name as string] as OffscreenCanvas, K = k as number, W = Math.floor(from.width / K), H = Math.floor(from.height / K);
    const a = from.getContext('2d')!.getImageData(0, 0, W * K, H * K).data, out = new OffscreenCanvas(W, H), g = out.getContext('2d')!, img = g.createImageData(W, H), b = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) sum += a[((y * K + v) * W * K + x * K + u) * 4 + c];
      b[(y * W + x) * 4 + c] = Math.round(sum / (K * K));
    }
    g.putImageData(img, 0, 0);
    (window as any).__pics[to as string] = out;
  }, [name, to, k] as const);
  /**
   * Across the seams of a kept picture made in tiles `tw` by `th`: for each seam the mean difference between the two
   * rows (or columns) on its sides, beside the same between neighbouring rows inside the tiles round it (the largest of ten).
   */
  const seams = (name: string, tw: number, th: number) => p.evaluate(([name, tw, th]) => {
    const A = (window as any).__pics[name as string] as OffscreenCanvas, W = A.width, H = A.height, g = A.getContext('2d')!;
    const row = (y: number): number => { const a = g.getImageData(0, y - 1, W, 2).data; let d = 0; for (let i = 0; i < W * 4; i++) d += Math.abs(a[i] - a[W * 4 + i]); return d / (W * 4); };
    const col = (x: number): number => { const a = g.getImageData(x - 1, 0, 2, H).data; let d = 0; for (let j = 0; j < H; j++) for (let c = 0; c < 4; c++) d += Math.abs(a[j * 8 + c] - a[j * 8 + 4 + c]); return d / (H * 4); };
    const near = [-53, -41, -29, -17, -7, 7, 17, 29, 41, 53], out: Array<{ at: string; seam: number; inside: number }> = [];
    for (let y = th as number; y < H - 60; y += th as number) out.push({ at: `row ${y}`, seam: row(y), inside: Math.max(...near.map((o) => row(y + o))) });
    for (let x = tw as number; x < W - 60; x += tw as number) out.push({ at: `column ${x}`, seam: col(x), inside: Math.max(...near.map((o) => col(x + o))) });
    return out;
  }, [name, tw, th] as const);
  /** How many times the screen's size a picture must be to be made in tiles (2 in a large window, 3 in the usual one). */
  let K = 2;
  const tiling = (W: number, H: number) => ({ tw: Math.ceil(W / Math.ceil(W / 2048)), th: Math.ceil(H / Math.ceil(H / 1024)) });
  const set = (values: Record<string, unknown>) => p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values)); }, values);
  const rest = async (ms = 2500) => { await p.mouse.move(5, 5); await p.waitForTimeout(ms); };
  const noSeam = (list: Array<{ at: string; seam: number; inside: number }>, what: string) => {
    for (const s of list) {
      console.log(`    ${what}, the seam at ${s.at}: ${s.seam.toFixed(3)} of 255 across it; up to ${s.inside.toFixed(3)} between neighbouring rows inside the tiles`);
      assert.ok(s.seam <= s.inside * 1.02 + 0.01, `${what}: the two rows on the sides of the seam at ${s.at} differ no more than neighbouring rows inside a tile (${s.seam} against ${s.inside})`);
    }
  };

  await h.step('A shot\'s frame of a map in Deep space is the screen\'s fine picture, worked out apart from the screen', async () => {
    await planMap(p);
    // (The marks are taken without the film's grain.)
    await set({ 'lens.grain': 0 });
    await rest();
    K = await p.evaluate(() => { const r = (document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement).getBoundingClientRect(); return Math.round(r.width) * Math.round(r.height) * 4 > 4.2e6 ? 2 : 3; });
    assert.ok(await screenPic('screen'), 'the screen draws Deep space');
    const before = await screenMeter();
    const shot = await shotPic('shot', 'all', 1);
    assert.ok(shot.deep && !shot.error, `a shot's frame is drawn in Deep space (${shot.error})`);
    const m = await outMeter();
    assert.ok(m.oneGo && m.w === shot.W && m.h === shot.H, 'in one go, at the frame\'s own size');
    const d = await differ('screen', 'shot');
    console.log(`    a shot's frame against the screen's fine picture: largest difference ${d.most} of 255, mean ${d.mean.toFixed(4)}`);
    assert.ok(d.mean < 1, `a shot's frame is the screen's fine picture (mean ${d.mean})`);
    // The screen's own meter tells of the screen's frames alone.
    const after = await screenMeter();
    assert.deepEqual([after.frames, after.w, after.h, after.ms], [before.frames, before.w, before.h, before.ms], 'a picture that leaves the screen leaves the screen\'s meter alone');
    // A coarse quality chosen for the screen does not coarsen what leaves it.
    await set({ 'space.quality': 'coarse' });
    const coarse = await shotPic('shotCoarse', 'all', 1), dc = await differ('shot', 'shotCoarse');
    assert.ok(coarse.deep && dc.most === 0, `the frame is as fine whatever the look's quality says (largest difference ${dc.most})`);
    await set({ 'space.quality': 'fine' });
    await t.save('shot', `${h.out}/shot-flat.png`); await t.save('screen', `${h.out}/screen-flat.png`);
  });

  await h.step('An export\'s layers stack to the full picture, in one go and in tiles', async () => {
    const one = await shotPic('stack1', 'stack', 1);
    assert.ok(one.deep && !one.error);
    const d1 = await differ('shot', 'stack1');
    console.log(`    layers stacked against the full picture, in one go: largest difference ${d1.most} of 255, mean ${d1.mean.toFixed(4)}`);
    assert.ok(d1.mean < 0.5 && d1.over3 < 0.001, `in one go the layers stack to the full picture (mean ${d1.mean}, largest ${d1.most})`);
    const all = await shotPic('all2', 'all', K);
    assert.ok(all.deep && !all.error && !(await outMeter()).oneGo, `${K} times the screen's size is made in tiles`);
    const st = await shotPic('stack2', 'stack', K);
    assert.ok(st.deep && !st.error);
    const d2 = await differ('all2', 'stack2');
    console.log(`    layers stacked against the full picture, in tiles: largest difference ${d2.most} of 255, mean ${d2.mean.toFixed(4)}`);
    assert.ok(d2.mean < 0.5 && d2.over3 < 0.001, `in tiles the layers stack to the full picture (mean ${d2.mean}, largest ${d2.most})`);
  });

  await h.step('A large picture in tiles: no seam between them, the same drawn in strips, and made smaller it is the screen\'s picture', async () => {
    await screenPic('screenSpace', SPACE);
    const sp = await shotPic('space2', SPACE, K);
    assert.ok(sp.deep && !sp.error);
    const { tw, th } = tiling(sp.W, sp.H);
    noSeam(await seams('space2', tw, th), `space alone, ${K} times the screen's size`);
    await smaller('space2', 'space2small', K);
    const d = await differ('screenSpace', 'space2small');
    console.log(`    ${K} times the size made smaller against the screen (space alone): largest difference ${d.most} of 255, mean ${d.mean.toFixed(4)}`);
    assert.ok(d.mean < 1, `a picture ${K} times as wide is the same picture, finer (mean ${d.mean})`);
    // As a still is drawn: in strips, each asking only for the tiles it shows.
    const strips = await shotPic('strips2', 'all', K, { rows: 500 });
    assert.ok(strips.deep && !strips.error);
    const ds = await differ('all2', 'strips2');
    console.log(`    drawn in strips against drawn whole: mean ${ds.mean.toFixed(4)}, ${(ds.over3 * 100).toFixed(3)} % of colours more than 3 apart`);
    assert.ok(ds.mean < 0.05, `the strips of a still show what the whole picture does (mean ${ds.mean})`);
    await t.save('all2', `${h.out}/poster-flat.png`);
  });

  await h.step('The card lost on the way: a poster and a shot go on in Deep space, and come out the same', async () => {
    const lost = await shotPic('lost2', 'all', K, { rows: 500, lose: 2 });
    assert.ok(lost.deep && !lost.error, `the poster is finished in Deep space (${lost.error})`);
    const d = await differ('strips2', 'lost2');
    assert.ok(d.most === 0, `and is the poster made without a mishap (largest difference ${d.most})`);
    await p.evaluate(() => (window as any).__mapmaker.loseStarSpaceCard());
    const again = await shotPic('lost1', 'all', 1), d1 = await differ('shot', 'lost1');
    assert.ok(again.deep && !again.error && d1.most === 0, `a shot's frame after the card was lost is the frame before (largest difference ${d1.most})`);
  });

  await h.step('Where the card cannot be used: what stands in for Deep space, in every layer alike; and never a picture in two looks', async () => {
    await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(false));
    const plain = await shotPic('plain', 'all', 1);
    assert.ok(!plain.deep && !plain.error, 'without the card the frame is drawn by what stands in');
    const stack = await shotPic('plainStack', 'stack', 1), d = await differ('plain', 'plainStack');
    // (The older drawing's own measure: its many faint layers round to a mean of half a step, with "Deep field" too.)
    console.log(`    what stands in, layers stacked against the full picture: largest difference ${d.most} of 255, mean ${d.mean.toFixed(4)}`);
    assert.ok(!stack.deep && d.mean < 1 && d.most <= 8, `and its layers stack as the older looks' do (mean ${d.mean}, largest ${d.most})`);
    const light = await t.measure('plain');
    assert.ok(light.mean > 3, `it is a picture, not a black one (mean lightness ${light.mean.toFixed(1)})`);
    await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(true));
    // The card gives up for good after the first strip of a still: the still stops with a plain message.
    const cut = await shotPic('cut', 'all', K, { rows: 500, off: 1 });
    assert.match(cut.error, /stopped drawing Deep space/, 'a still whose card gives up part of the way stops, and says so');
    await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(true));
    const back = await shotPic('back', 'all', 1), db = await differ('shot', 'back');
    assert.ok(back.deep && db.most === 0, 'with the card back the frame is Deep space again');
    // "Off" in the look is plain space on purpose, in a shot too.
    await set({ 'space.quality': 'off' });
    const off = await shotPic('off', 'all', K, { rows: 500 });
    assert.ok(!off.deep && !off.error, 'a look that turns Deep space off is drawn plain, with no complaint');
    await set({ 'space.quality': 'fine' });
  });

  await h.step('A film\'s frames: each fine and in Deep space; space stands still while the camera does', async () => {
    const shot = await p.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, cam = { ...s.camera };
      const shot = B.defaultShot(s.spaceId, cam, s.time, s.time, 24, 0);
      // Still for three frames, then the camera slides and closes in.
      return { ...shot, frames: 9, overlays: [], time: [{ ...shot.time[0], frame: 0 }, { ...shot.time[1], frame: 8 }],
        camera: [{ frame: 0, camera: cam, ease: 'linear' }, { frame: 2, camera: cam, ease: 'linear' }, { frame: 8, camera: { ...cam, lon: cam.lon + 6, zoom: cam.zoom + 0.5 }, ease: 'linear' }] };
    });
    const frames: string[] = [];
    for (const f of [0, 1, 2, 5, 8]) {
      const r = await shotPic(`film${f}`, SPACE, 1, { frame: f, shot });
      assert.ok(r.deep && !r.error && (await outMeter()).oneGo, `frame ${f + 1} is drawn in Deep space`);
      frames.push(`film${f}`);
    }
    const still = await differ('film0', 'film1'), moved = await differ('film2', 'film5');
    assert.ok(still.most === 0, `while the camera stands, space does not change (largest difference ${still.most})`);
    assert.ok(moved.mean > 0.5, 'and it moves when the camera does');
    const g0 = await t.grain('film5'), g1 = await t.grain('screenSpace');
    console.log(`    a moving frame's fineness (mean step from its blurred self): ${g0.toFixed(2)}; the screen's fine picture: ${g1.toFixed(2)}`);
    assert.ok(g0 > g1 * 0.6, `a frame of the move is as fine as a picture at rest (${g0} against ${g1})`);
    for (const f of frames) await t.save(f, `${h.out}/${f}.png`);
  });

  await h.step('In 3D: a shot\'s frame is the screen\'s, the layers stack, the tiles agree and the lost card is survived', async () => {
    await p.getByTestId('view-3d').click(); await p.waitForTimeout(4000);
    await rest(4000);
    assert.ok(await screenPic('screen3'), 'the screen draws Deep space in 3D');
    const shot = await shotPic('shot3', 'all', 1);
    assert.ok(shot.deep && !shot.error);
    const d = await differ('screen3', 'shot3');
    console.log(`    3D: a shot's frame against the screen's fine picture: largest difference ${d.most} of 255, mean ${d.mean.toFixed(4)}`);
    assert.ok(d.mean < 1, `in 3D a shot's frame is the screen's fine picture (mean ${d.mean})`);
    await shotPic('all3', 'all', K);
    const st = await shotPic('stack3', 'stack', K), d2 = await differ('all3', 'stack3');
    console.log(`    3D: layers stacked against the full picture, in tiles: largest difference ${d2.most} of 255, mean ${d2.mean.toFixed(4)}`);
    assert.ok(st.deep && d2.mean < 0.5 && d2.over3 < 0.001, `in 3D the layers stack to the full picture (mean ${d2.mean})`);
    await screenPic('screenSpace3', SPACE);
    const sp = await shotPic('space3', SPACE, K, { rows: 500, lose: 2 });
    assert.ok(sp.deep && !sp.error, 'a poster in 3D survives the card lost');
    const { tw, th } = tiling(sp.W, sp.H);
    noSeam(await seams('space3', tw, th), `3D, space alone, ${K} times the screen's size`);
    await smaller('space3', 'space3small', K);
    const ds = await differ('screenSpace3', 'space3small');
    console.log(`    3D: ${K} times the size made smaller against the screen (space alone): largest difference ${ds.most} of 255, mean ${ds.mean.toFixed(4)}`);
    assert.ok(ds.mean < 1, `in 3D a picture ${K} times as wide is the same picture (mean ${ds.mean})`);
    await t.save('shot3', `${h.out}/shot-3d.png`); await t.save('all3', `${h.out}/poster-3d.png`);
    await p.getByTestId('view-map').click(); await p.waitForTimeout(1500);
  });

  await h.step('In the app: a shot of the map shows Deep space, and a still of it is made in Deep space, in strips and tiles', async () => {
    await set({ 'lens.grain': 1 });
    await p.getByTestId('mode-shots').click();
    await p.getByTestId('new-shot').click();
    await p.getByTestId('shot-editor').waitFor();
    await rest(3500);
    assert.ok((await screenMeter()).drawn, 'the shot\'s picture on screen is Deep space');
    await h.screenshot('shot-on-screen');
    // A3 at 150 dots an inch: 2,480 by 1,754 points, more than one go holds, drawn in three strips.
    await p.getByTestId('still-size').selectOption('a3');
    await p.getByTestId('still-dpi').fill('150'); await p.getByTestId('still-dpi').press('Enter');
    await p.getByTestId('export-still').click();
    await p.getByTestId('still-progress').waitFor({ timeout: 120000 });   // (the bar that tells how far the still is)
    await p.getByTestId('still-result').waitFor({ timeout: 600000 });
    const file = ((await p.locator('[data-testid=still-result] .path').textContent()) ?? '').trim();
    const still = decodePNG(readFileSync(file));
    assert.deepEqual([still.width, still.height], [2480, 1754]);
    const m = await outMeter();
    assert.ok(!m.oneGo && m.w === 2480 && m.h === 1754, `the still was made in tiles (${JSON.stringify(m)})`);
    // Deep space, not what stands in for it: plain space is one colour between the stars, dust is not.
    const seen = new Set<number>();
    for (let y = 40; y < still.height; y += 13) for (let x = 40; x < still.width; x += 13) { const i = (y * still.width + x) * 4; seen.add((still.data[i] >> 2) * 4096 + (still.data[i + 1] >> 2) * 64 + (still.data[i + 2] >> 2)); }
    assert.ok(seen.size > 400, `the still shows dust and light, not one colour of space (${seen.size} colours)`);
    // No step where the tiles meet (they are 1,240 by 877): the two rows on the sides of the seam differ no more than
    // the rows right beside them do (the map's names and lines cross here, so rows far off are no measure).
    const rowDiff = (y: number) => { let d = 0; for (let x = 0; x < still.width * 4; x++) d += Math.abs(still.data[y * still.width * 4 + x] - still.data[(y - 1) * still.width * 4 + x]); return d / (still.width * 4); };
    const colDiff = (x: number) => { let d = 0; for (let y = 0; y < still.height; y++) for (let c = 0; c < 4; c++) d += Math.abs(still.data[(y * still.width + x) * 4 + c] - still.data[(y * still.width + x - 1) * 4 + c]); return d / (still.height * 4); };
    for (const [what, at, f] of [['row', 877, rowDiff], ['column', 1240, colDiff]] as const) {
      const seam = f(at), beside = Math.max(f(at - 2), f(at - 1), f(at + 1), f(at + 2));
      console.log(`    the still: ${seam.toFixed(2)} of 255 across the tiles' seam at ${what} ${at}, up to ${beside.toFixed(2)} between the rows right beside it`);
      assert.ok(seam <= beside * 1.25 + 0.3, `no seam in the still at ${what} ${at} (${seam} across it, up to ${beside} beside it)`);
    }
    await p.getByTestId('mode-stars').click();
  });

  await h.step('A new star map opens in Deep space, and a shot of it is Deep space at once', async () => {
    await p.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await p.getByTestId('new-map-starmap').check(); await p.getByTestId('new-map-starworld').check();
    await p.getByTestId('new-world-name').fill('A new map');
    await p.getByTestId('create-world').first().click();
    await p.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.name === 'A new map'; });
    await rest(5000);
    const look = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).look ?? null; });
    assert.deepEqual(look, { theme: 'deep-space' }, 'the new map\'s look is Deep space');
    assert.ok((await screenMeter()).drawn, 'and the screen draws it so, as it opens (in 3D)');
    await h.screenshot('new-map');
    const shot = await shotPic('newShot', 'all', 1);
    assert.ok(shot.deep && !shot.error, 'a shot\'s frame of it is Deep space');
  });

  assert.deepEqual(errors.filter((e) => !/GL Driver Message|WebGL: CONTEXT_LOST|loseContext/.test(e)), [], 'nothing went wrong in the page');
  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
