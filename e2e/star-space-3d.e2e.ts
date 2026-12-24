// (D6013) Deep space in 3D, in the app: from straight above it is the flat map's picture and the glide between the two
// never jumps; nothing swims, flickers or jumps while the camera turns or zooms; its settings and qualities work; a
// lost graphics card is survived, and without one the stand-in is drawn. Quiet numbers, held as marks.
//   node --disable-warning=ExperimentalWarning e2e/star-space-3d.e2e.ts      (PART=views|motion|rest|settings: one part alone)
// STRIP=<folder>: also keeps the frames of the glide, the turn and the zoom as pictures.
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { spaceTools, planMap, PASSES } from './star-space-tools.ts';
import { SPACE_FIELDS, SPACE_VALUES } from '../src/star-look/space-fields.ts';
import { waveAt } from '../src/star-look/space-3d-math.ts';

const PART = process.env.PART ?? '', STRIP = process.env.STRIP;
if (STRIP) (await import('node:fs')).mkdirSync(STRIP, { recursive: true });
const h = new Harness(`star-space-3d${PART}`, { views: 4511, motion: 4512, settings: 4513, rest: 4514 }[PART] ?? 4510);
const part = (name: string): boolean => !PART || PART === name;
try {
  await h.open();
  const p = h.page, t = spaceTools(p);
  await planMap(p);
  await p.getByTestId('home-view').click(); await p.waitForTimeout(600);
  const flat = await t.home() as any, deep = { ...flat, tilt: 55, eye: 150 };
  /** Space alone (or every layer), as the view would draw it with this camera, kept in the page as `name`. */
  const draw = (name: string, cam: any, o: { moving?: boolean; all?: boolean; bits?: boolean } = {}) => p.evaluate(([name, cam, o, all]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement, r = el.getBoundingClientRect();
    s.cameras.set(s.spaceId, cam); // (`store.camera` is read only: setting it does nothing, and every picture would be the same one.)
    if (s.camera.tilt !== (cam as any).tilt || s.camera.zoom !== (cam as any).zoom) throw new Error('the camera asked for is not the one drawn');
    const W = Math.round(r.width), H = Math.round(r.height), canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d', { willReadFrequently: true })!, op = o as any;
    const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
    s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set(op.all ? all : ['background', 'nebula', 'starGlow', 'stars']), transparent: false, layerIds: layers, basemap: null, moving: !!op.moving, deepSpace: { moving: !!op.moving, bits: !!op.bits } });
    ((window as any).__pics ??= {})[name as string] = canvas;
    return { ...m.starSpace(), left: s.renderer.stars.lastUnfinished } as { drawn: boolean; card: boolean; step: string; w: number; h: number; squares: number; squaresMade: number; memory: number; left: boolean };
  }, [name, cam, o, PASSES] as const);
  /** The mean difference of two kept pictures (of 255), and the share of points that differ by more than 24. */
  const differ = (a: string, b: string) => p.evaluate(([a, b]) => {
    const g = (n: string) => { const c = (window as any).__pics[n] as OffscreenCanvas; return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; }, A = g(a), B = g(b);
    let sum = 0, far = 0; for (let i = 0; i < A.length; i += 4) { const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3; sum += d; if (d > 24) far++; }
    return { mean: sum / (A.length / 4), far: far / (A.length / 4) };
  }, [a, b] as const);
  const lightness = (n: string) => t.sound(n).then((s) => s.mean);
  const keep = async (n: string, as = n) => { if (STRIP) await t.save(n, `${STRIP}/${as}.png`); };
  const r2 = (v: number) => Math.round(v * 100) / 100;

  if (part('views')) {
    await h.step('from straight above, 3D is the flat map’s picture', async () => {
      await draw('flat', flat); const m = await draw('above', { ...deep, tilt: 0.1, eye: 1e5 });
      assert.ok(m.drawn && m.card, 'drawn by the graphics card in 3D');
      const d = await differ('flat', 'above');
      console.log('  flat against 3D from straight above:', d);
      assert.ok(d.mean < 1.6 && d.far < 0.004, JSON.stringify(d));
      // … and close in, where the smaller generations of clouds are.
      await draw('flat', { ...flat, zoom: flat.zoom + 2.4 }); await draw('above', { ...deep, tilt: 0.1, eye: 1e5, zoom: flat.zoom + 2.4 });
      const c = await differ('flat', 'above');
      console.log('  … and close in:', c);
      assert.ok(c.mean < 1.6 && c.far < 0.004, JSON.stringify(c));
    });
    await h.step('the glide from the flat map into 3D goes in even steps, with no jump at either end', async () => {
      const at = [0, 0.004, 0.03, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.97, 1], light: number[] = [], change: number[] = [];
      for (let i = 0; i < at.length; i++) {
        const f = at[i];
        await draw(`glide${i}`, f ? { ...flat, tilt: 55 * f, eye: 150 / f } : flat); await keep(`glide${i}`);
        light.push(r2(await lightness(`glide${i}`)));
        if (i) change.push(r2((await differ(`glide${i - 1}`, `glide${i}`)).mean));
      }
      console.log('  lightness', light.join(' '), '\n  change   ', change.join(' '));
      assert.ok(Math.max(...change) > 0.5, 'the glide is really drawn');
      assert.ok(change[0] < 1.8, `the first step changes ${change[0]}`);
      for (let i = 1; i < light.length; i++) assert.ok(Math.abs(light[i] - light[i - 1]) < 3.5, `lightness from ${light[i - 1]} to ${light[i]}`);
    });
    await h.step('the layer stands as high on the graphics card as in the sums that look for it', async () => {
      await draw('open', deep);
      const got = await p.evaluate(() => {
        const g = (window as any).__mapmaker.store.renderer.stars.deepSpace, gl = g.card.gl as WebGL2RenderingContext, tex = g.card.targets.get('g3wave').tex[0], cover = g.ground.wave.cover as number, N = 1024;
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        const all = new Float32Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, all); const err = gl.getError(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
        const out: number[][] = []; for (let j = 7; j < N; j += 61) for (let i = 11; i < N; i += 59) out.push([-cover + ((i + 0.5) * 2 * cover) / N, -cover + ((j + 0.5) * 2 * cover) / N, all[(j * N + i) * 4]]);
        return { err, out };
      });
      const size = 50 * (Number(SPACE_VALUES['dust.size']) / 24), seed = Math.round(Number(SPACE_VALUES['dust.seed']));
      let most = 0, high = 0; for (const [x, y, z] of got.out) { most = Math.max(most, Math.abs(z - waveAt(x, y, size, seed))); high = Math.max(high, Math.abs(z)); }
      console.log(`  ${got.out.length} places: the highest wave ${r2(high)} light-years, the largest difference ${most.toFixed(4)}`);
      assert.equal(got.err, 0); assert.ok(high > 2 && most < 0.02, `${most}`);
    });
    await h.step('the layers stack to the full picture in 3D', async () => {
      await draw('full', deep, { all: true });
      const d = await p.evaluate(([cam, all]) => {
        const m = (window as any).__mapmaker, s = m.store, F = (window as any).__pics.full as OffscreenCanvas, W = F.width, H = F.height; s.cameras.set(s.spaceId, cam);
        const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
        const out = new OffscreenCanvas(W, H), o = out.getContext('2d')!;
        for (const pass of all as string[]) { const c = new OffscreenCanvas(W, H); s.renderer.render(c.getContext('2d')!, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set([pass]), transparent: pass !== 'background', layerIds: layers, basemap: null, deepSpace: { moving: false } }); o.drawImage(c, 0, 0); }
        const a = F.getContext('2d')!.getImageData(0, 0, W, H).data, b = o.getImageData(0, 0, W, H).data; let most = 0, sum = 0, n = 0;
        for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); if (e > most) most = e; if (e > 3) n++; sum += e; }
        return { most, mean: sum / a.length, over3: n / a.length };
      }, [deep, PASSES] as const);
      console.log('  stacked against full:', d);
      assert.ok(d.mean < 0.3 && d.over3 < 0.002, JSON.stringify(d));
    });
  }

  if (part('motion')) {
    /** How even a run of frames is: the mean change from one to the next, and what of it is no steady movement (each frame against the middle of its neighbours). */
    const run = async (tag: string, cams: any[], o: { moving?: boolean } = {}) => {
      const change: number[] = [], jerk: number[] = [];
      for (let i = 0; i < cams.length; i++) { await draw(`${tag}${i}`, cams[i], o); await keep(`${tag}${i}`); if (i) change.push(r2((await differ(`${tag}${i - 1}`, `${tag}${i}`)).mean)); }
      for (let i = 1; i < change.length; i++) jerk.push(r2(Math.abs(change[i] - change[i - 1])));
      return { change, most: Math.max(...change), mean: change.reduce((s, v) => s + v, 0) / change.length, jerk: Math.max(...jerk) };
    };
    const turn = (cam: any) => [0, 1, 2, 3, 4, 5].map((i) => ({ ...cam, rotation: 0.5 * i }));
    await h.step('a slow turn is calm: every frame changes as little as the last', async () => {
      for (const [name, cam, most] of [['open', deep, 6], ['low', { ...deep, tilt: 82 }, 6], ['close', { ...deep, tilt: 66, zoom: deep.zoom + 2 }, 9]] as const) {
        const a = await run(`turn-${name}`, turn(cam));
        await t.set({ 'dust.amount': 0 }); const b = await run('bare', turn(cam)); await t.set({ 'dust.amount': undefined });
        console.log(`  ${name}: with dust ${a.change.join(' ')} · without ${b.change.join(' ')}`);
        assert.ok(Math.min(...a.change) > 0.05, `${name}: the turn is really drawn`);
        assert.ok(a.most < most && a.jerk < 0.1, `${name}: ${JSON.stringify(a)}`);
      }
    });
    await h.step('zooming in steadily: no frame jumps, though finer clouds come in and the ground is made anew', async () => {
      const cams = Array.from({ length: 14 }, (_, i) => ({ ...deep, zoom: deep.zoom + 0.16 * i }));
      await draw('warm', cams[0]);
      const z = await run('zoom', cams, { moving: true });
      console.log('  zoom, moving', z.change.join(' '));
      assert.ok(Math.min(...z.change) > 0.05, 'the zoom is really drawn');
      assert.ok(z.jerk < 0.2 * z.mean, JSON.stringify(z));
      await draw('rest', cams[13]); const d = await differ('zoom13', 'rest');
      console.log('  the fine picture after it:', d, 'lightness', r2(await lightness('zoom13')), r2(await lightness('rest')));
      assert.ok(d.mean < 5 && Math.abs(await lightness('zoom13') - await lightness('rest')) < 2.5, JSON.stringify(d));
    });
  }

  if (part('rest')) {
    await h.step('at rest: turning needs no new ground, a view come back to is the same, and one finished bit by bit is the same as one made at once', async () => {
      const close = { ...deep, tilt: 66, zoom: deep.zoom + 2.6 };
      // (D6016: a square of ground left by the steps before may do for this view; rested far off first, none does.)
      await draw('far', { ...deep, zoom: deep.zoom - 0.5 });
      const a = await draw('once', close); assert.ok(a.squares >= 2 && a.squaresMade === a.squares && !a.left, JSON.stringify(a));
      const turned = await draw('turned', { ...close, rotation: 4 }); assert.equal(turned.squaresMade, 0, 'a turn makes no ground');
      // (Rested far off, then come back while the view moves: all the ground in hand is a moving view's, as after a long zoom.)
      await draw('far', { ...deep, zoom: deep.zoom - 0.5 }); for (const less of [1.4, 0]) await draw('moving', { ...close, zoom: close.zoom - less }, { moving: true });
      const frames: number[] = [];
      for (let i = 0; i < 6; i++) { const m = await draw('bits', close, { bits: true }); frames.push(m.squaresMade); if (!m.left) break; assert.ok(i < 5, 'it ends'); }
      console.log('  squares made, frame by frame:', frames.join(' '), '· memory', a.memory, 'MB');
      assert.ok(Math.max(...frames) === 1 && frames.length === a.squares, 'one square to a frame, and no frame more than there are squares');
      const d = await differ('once', 'bits'); console.log('  bit by bit against at once:', d);
      assert.ok(d.mean < 0.6 && d.far < 0.002, JSON.stringify(d));
    });
    await h.step('flown into the dust: no edge where the camera passes through it, and its middle as fine as the flat map would be there', async () => {
      // As a drag with the middle button flies: the place circled moves along the line of sight, the camera with it.
      const fly = (far: number, tilt: number) => { const r = (tilt * Math.PI) / 180, y = far * Math.sin(r); return { ...deep, tilt, lat: (Math.atan(y / 1000) * 180) / Math.PI, height: -far * Math.cos(r) }; };
      for (const [far, tilt] of [[100, 55], [125, 55]] as const) {
        await draw('fly', fly(far, tilt)); await keep('fly', `fly${far}`);
        // The steepest step of lightness between two whole rows: an edge right across the picture would show here.
        const edge = await p.evaluate(() => { const c = (window as any).__pics.fly as OffscreenCanvas, W = c.width, H = c.height, d = c.getContext('2d')!.getImageData(0, 0, W, H).data; let was = -1, most = 0;
          for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; s += (d[i] + d[i + 1] + d[i + 2]) / 3; } s /= W; if (was >= 0) most = Math.max(most, Math.abs(s - was)); was = s; } return most; });
        console.log(`  flown ${far} light-years at ${tilt}°: mean ${r2(await lightness('fly'))}, the steepest row ${r2(edge)}`);
        assert.ok(edge < 6, `an edge right across: ${edge}`);
      }
      // Right through the layer, three light-years to a frame: it thins out before the camera, and no frame jumps.
      const change: number[] = [];
      for (let i = 0; i < 9; i++) { await draw(`through${i}`, fly(122 + 3 * i, 60), { moving: true }); await keep(`through${i}`); if (i) change.push(r2((await differ(`through${i - 1}`, `through${i}`)).mean)); }
      console.log('  through the layer:', change.join(' '));
      // (A jump is a frame that changes much more than those on either side of it. Once the dust is behind the camera, only the far sky is left: calmer and calmer.)
      for (let i = 1; i < change.length - 1; i++) assert.ok(change[i] - (change[i - 1] + change[i + 1]) / 2 < 3, `a jump at frame ${i + 1}: ${change.join(' ')}`);
    });
  }

  if (part('settings')) {
    await h.step('every setting of the layer changes the picture in 3D, and both its ends draw a sound one', async () => {
      const low = { ...deep, tilt: 74 };
      for (const f of SPACE_FIELDS.filter((x) => x.key.startsWith('deep3d.'))) {
        const all = f.key === 'deep3d.table';
        await t.set({ [f.key]: f.min }); await draw('a', low, { all }); await t.set({ [f.key]: f.max }); await draw('b', low, { all }); await t.set({ [f.key]: undefined });
        const c = await t.changed('a', 'b'), sa = await t.sound('a'), sb = await t.sound('b');
        console.log(`  ${f.key} ${f.min} to ${f.max}: ${c.points} points, mean ${r2(sa.mean)} and ${r2(sb.mean)}`);
        assert.ok(c.points > 200, `${f.key} changes ${c.points} points`);
        for (const s of [sa, sb]) assert.ok(s.burnt < 0.02 && s.mean > 4, `${f.key}: ${JSON.stringify(s)}`);
      }
      assert.equal(SPACE_VALUES['deep3d.table'], 0);
    });
    await h.step('a mood, a region’s and a star’s own values reach 3D', async () => {
      await draw('as', deep);
      const ids = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return { nebula: s.world.all('star_region').find((r: any) => r.space_id === s.spaceId && r.kind === 'nebula').id as string, star: s.scene.stars.find((x: any) => x.name === 'Khasia').id as string }; });
      for (const [what, v, scope] of [['the galaxy’s light', { 'dust.glow': 4 }, undefined], ['the lens', { 'lens.exposure': 2 }, undefined], ['a nebula', { 'region.glow': 0 }, { level: 'region', id: ids.nebula }], ['a star', { 'star.dustLight': 4, 'star.colour': '#ff2010' }, { level: 'star', id: ids.star }]] as const) {
        await t.set(v, scope as any); await draw('now', deep);
        const c = await t.changed('as', 'now'); console.log(`  ${what}: ${c.points} points`); assert.ok(c.points > 300, what);
        // (Taken back by name: the store's own undo is not done when it returns.)
        await t.set(Object.fromEntries(Object.keys(v).map((k) => [k, undefined])), scope as any); await draw('back', deep);
        // (Ground that is nearly right is kept, so a view may differ by a hair with what was seen before it.)
        const b = await differ('as', 'back'); assert.ok(b.mean < 0.4 && b.far < 0.0005, `${what}: taken back, the picture is as before: ${JSON.stringify(b)}`);
      }
    });
    await h.step('a setting remakes only what it touches in 3D too, and the picture is the one made from scratch', async () => {
      // (All in one go, so that the map on screen cannot draw in between; coarsely, as while a value is tried. A lost card: made from scratch.)
      const made = await p.evaluate(([cam, steps]) => {
        const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement, r = el.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height);
        s.cameras.set(s.spaceId, cam);
        return (steps as unknown as Array<[string, Record<string, unknown> | null]>).map(([name, values]) => {
          if (values) s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values)); else m.loseStarSpaceCard();
          const canvas = new OffscreenCanvas(W, H), layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
          s.renderer.render(canvas.getContext('2d', { willReadFrequently: true }), m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['background', 'nebula', 'starGlow', 'stars']), transparent: false, layerIds: layers, basemap: null, moving: true, deepSpace: { moving: true } });
          ((window as any).__pics ??= {})[name] = canvas; const k = m.starSpace(); return [k.drawn, k.squaresMade, k.dustMade, k.lightMade].join();
        });
      }, [deep, [['start', { 'dust.amount': 1.1 }], ['lens', { 'lens.exposure': 1.3 }], ['glow', { 'dust.glow': 2 }], ['light', { 'light.reach': 30 }], ['light, from scratch', null], ['dust', { 'dust.amount': 1.4 }], ['dust, from scratch', null]]] as const);
      console.log('  drawn, squares made, dust made, light made:', made.join(' · '));
      assert.equal(made[1], 'true,0,false,false', 'the lens: no ground'); assert.equal(made[2], 'true,1,false,false', 'the galaxy’s light: neither the dust nor the stars’ light');
      assert.equal(made[3], 'true,1,false,true', 'the stars’ light: not the dust'); assert.equal(made[5], 'true,1,true,true', 'the dust: all of it');
      for (const n of ['light', 'dust']) assert.equal((await t.changed(n, `${n}, from scratch`, 0)).points, 0, `${n}: the same picture, point for point, as one made from scratch`);
      await t.set({ 'lens.exposure': undefined, 'dust.glow': undefined, 'light.reach': undefined, 'dust.amount': undefined });
    });
    await h.step('the qualities work in 3D; a lost card is survived; without one the stand-in is drawn', async () => {
      for (const q of ['coarse', 'medium', 'fine']) { await t.set({ 'space.quality': q }); const m = await draw(q, { ...deep, rotation: 3 }); assert.ok(m.drawn && m.step === q, q); console.log(`  ${q}: ${m.w} by ${m.h}`); }
      const d = await differ('coarse', 'fine'); console.log('  coarse against fine', d); assert.ok(d.mean < 6);
      // "Automatic" on a slow computer (this one draws in software): it steps down, and a moving view in 3D is still drawn anew, never the last picture slid along.
      await t.set({ 'space.quality': 'auto' });
      let m: any; for (let i = 0; i < 4; i++) m = await draw('auto', { ...deep, rotation: 5 + i }, { moving: true });
      const still = await draw('still', { ...deep, rotation: 8 });
      console.log(`  automatic, here: ${m.step}, moving ${m.w} by ${m.h}, at rest ${still.w} by ${still.h}`);
      assert.ok(m.drawn && !m.carried && still.drawn && still.w > m.w, JSON.stringify([m, still])); assert.ok((await differ('auto', 'still')).mean < 8);
      await t.set({ 'space.quality': 'off' }); assert.equal((await draw('off', deep)).drawn, false, 'off: plain 3D');
      await t.set({ 'space.quality': 'fine' });
      await draw('before', deep);
      assert.ok(await p.evaluate(() => (window as any).__mapmaker.loseStarSpaceCard()), 'there was a card to lose');
      await p.waitForTimeout(300);
      await draw('gone', deep); const back = await draw('after', deep);
      assert.ok(back.drawn, 'drawn again after the card was lost');
      assert.ok((await differ('before', 'after')).mean < 0.01, 'the same picture as before');
      await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(false)); assert.equal((await draw('none', deep)).drawn, false); assert.ok((await t.sound('none')).mean > 2);
      await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(true));
    });
    await h.step('in the app: the map opens so in 3D, and a star is picked where it stands', async () => {
      await p.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera }); });
      await p.getByTestId('view-map').click(); await p.waitForTimeout(1200); await p.getByTestId('view-3d').click(); await p.waitForTimeout(4000);
      const on = await p.evaluate(() => { const m = (window as any).__mapmaker; return { drawn: m.starSpace().drawn, at: m.starNameToPage('Khasia'), eye: m.store.camera.eye }; });
      assert.ok(on.drawn && on.eye > 0, JSON.stringify(on));
      await p.mouse.click(on.at[0], on.at[1]); await p.waitForTimeout(800);
assert.equal((await p.getByTestId('selection-count').textContent())!.trim(), '1 star selected');
      const picked = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return s.starIds.map((id: string) => s.scene.byId.get(id)?.name).join(); });
      assert.equal(picked, 'Khasia');
    });
    await h.step('in the app: a slider dragged in 3D is drawn at once, coarsely, and finely when the hand rests; letting go keeps the value', async () => {
      const value = (key: string) => p.evaluate((key) => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).look?.set ?? {})[key]; }, key);
      const now = () => p.evaluate(() => { const m = (window as any).__mapmaker; return { ...m.starSpace(), left: m.store.renderer.stars.lastUnfinished, tries: { ...(window as any).__spaceTry }, tilt: m.store.camera.tilt } as any; });
      await p.getByTestId('mode-style').click(); await p.getByTestId('style-cat-dust').click();
      // (One that moves the layer alone, and one for which the ground is made anew.)
      for (const key of ['deep3d.wave', 'dust.amount']) {
        const slider = p.getByTestId(`look-${key}`); await slider.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        const b = (await slider.boundingBox())!, was = await now(), y = b.y + b.height / 2;
        await p.mouse.move(b.x + b.width * 0.35, y); await p.mouse.down();
        for (let i = 1; i <= 24; i++) await p.mouse.move(b.x + b.width * (0.35 + 0.02 * i), y);
        await p.waitForFunction((n) => (window as any).__spaceTry.shown > n, was.tries.shown, { timeout: 30_000 });
        const mid = await now(); assert.ok(mid.tilt > 0 && mid.drawn && mid.tried, `${key}: tried in 3D, coarsely: ${JSON.stringify(mid)}`); assert.equal(await value(key), undefined, 'nothing is kept while dragging');
        await p.waitForFunction(() => { const m = (window as any).__mapmaker; return !m.starSpace().tried && !m.store.renderer.stars.lastUnfinished; }, null, { timeout: 60_000 });
        const fine = await now(); assert.ok(fine.drawn && fine.w > mid.w, `${key}: the fine picture follows: ${mid.w} then ${fine.w}`);
        await p.mouse.up(); await p.waitForTimeout(400);
        console.log(`  ${key}: ${mid.tries.asked - was.tries.asked} values asked for, ${mid.tries.shown - was.tries.shown} drawn so far, ${mid.w} by ${mid.h} in ${Math.round(mid.ms)} ms; at rest ${fine.w} by ${fine.h} in ${Math.round(fine.ms)} ms; kept: ${await value(key)}`);
        assert.equal(typeof await value(key), 'number', 'letting go keeps the value'); await t.set({ [key]: undefined });
      }
    });
  }
  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
