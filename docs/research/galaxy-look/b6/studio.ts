// The Galaxy Studio with look 6 in the test browser (D3020), at the user's window size. After a build:
//   B6_PORT=4571 node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b6/studio.ts <stage> [arguments]
// Its pictures and what was printed go to e2e/output/b6-<port>.
import { join } from 'node:path';
import { Harness } from '../../../../e2e/harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const [stage, ...args] = process.argv.slice(2), port = Number(process.env.B6_PORT ?? 4571), h = new Harness(`b6-${port}`, port);
const page = () => h.page, t0 = Date.now(), since = (t = t0): string => ((Date.now() - t) / 1000).toFixed(1);
const status = (): Promise<string> => page().evaluate(() => document.querySelector('[data-testid=gs-status]')?.textContent ?? '');
/** The studio's own picture, as the canvas has it. */
const shot = async (name: string): Promise<void> => {
  const url = await page().evaluate(() => (document.querySelector('[data-testid=gs-canvas]') as HTMLCanvasElement).toDataURL('image/png'));
  (await import('node:fs')).writeFileSync(join(h.out, `${name}.png`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
};
async function studio(on: string): Promise<void> {
  const p = page(); await p.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'on' ? true : v === 'off' ? false : v), on);
  await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Studio'); await p.getByTestId('project-create').click();
  await p.getByTestId('map-gallery').waitFor(); await p.getByTestId('new-map-galaxies').check();
  await p.getByTestId('new-map-galaxy').focus(); await p.keyboard.press('Space');
  await p.getByTestId('new-map-galaxy-studio').click(); await p.getByTestId('galaxy-studio').waitFor(); await p.getByTestId('gs-step-arms').click();
}
const until = async (what: string, test: (s: string) => boolean, seconds: number): Promise<void> => { const t = Date.now(); let s = ''; while (Date.now() - t < seconds * 1000) { s = await status(); if (test(s)) { console.log(`${what}: ${since(t)} s`); return; } await page().waitForTimeout(100); } console.log(`${what}: NOT within ${seconds} s (${s})`); };
/** What the status says as time goes by, each change once. */
async function watch(seconds: number, end: (s: string) => boolean): Promise<void> { const t = Date.now(); let was = ''; while (Date.now() - t < seconds * 1000) { const s = await status(); if (s !== was) { console.log(`  ${since(t)} s: ${s}`); was = s; } if (end(s)) return; await page().waitForTimeout(100); } }
const stages: Record<string, (...a: string[]) => Promise<void>> = {
  /** Opened; then a dial dragged in steps, its pictures; then let go, until the finished galaxy. */
  async drag(on = 'tiny', dial = 'winding', steps = '8', seconds = '60') {
    await studio(on); await until('first picture', (s) => s === 'Quick picture', 30); await shot('0-first');
    const box = (await page().getByTestId(`gs-control-${dial}`).boundingBox())!; let x = box.x + box.width * 0.35; const y = box.y + box.height / 2;
    await page().mouse.move(x, y); await page().mouse.down();
    const sum = () => page().evaluate(() => { const c = document.querySelector('[data-testid=gs-canvas]') as HTMLCanvasElement; return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.reduce((a, v, i) => (i % 97 === 0 ? (a * 31 + v) >>> 0 : a), 7); });
    let was = await sum(); const took: string[] = [];
    for (let i = 1; i <= Number(steps); i++) { const t = Date.now(); x += box.width * 0.05; await page().mouse.move(x, y); let now = was; while (now === was && Date.now() - t < 8000) { await page().waitForTimeout(20); now = await sum(); } took.push(since(t)); was = now; await shot(`${i}-moving`); }
    await page().mouse.up(); console.log(`steps answered in ${took.join(', ')} s`);
    const at = async (name: string, test: string): Promise<void> => { const t = Date.now(); while (Date.now() - t < 1000 * Number(seconds) && !(await page().evaluate((f) => { const s = (window as any).__mapmaker.look6State(); return !!s && new Function('s', `return ${f}`)(s); }, test))) await page().waitForTimeout(50); await page().waitForTimeout(700); console.log(`${name}: ${since()} s`); await shot(name); };
    await at('w-soft', 's.answered && s.done < 0.9'); await until('draft', (s) => /Sharpening/.test(s), Number(seconds)); await page().waitForTimeout(700); await shot('x-draft');
    await watch(Number(seconds), (s) => s === 'Sharp'); await page().waitForTimeout(700); await shot('z-end'); console.log(await status(), JSON.stringify(await page().evaluate(() => (window as any).__mapmaker.look6State())));
  },
  /** (To find what a step waits for: with a line for tracing in the engine's `sent6`.) */
  async steps(on = 'tiny', dial = 'winding') {
    await studio(on); await until('first picture', (s) => s === 'Quick picture', 30); await page().waitForTimeout(3000);
    const c = page().getByTestId(`gs-control-${dial}`), v = Number(await c.inputValue());
    for (let i = 1; i <= 4; i++) { await page().evaluate(() => { (window as any).__t6 = []; (window as any).__t0 = Math.round(performance.now()); }); await c.fill(String(v + i)); await page().waitForTimeout(1200); }
    const [a, b] = await page().evaluate(() => [(window as any).__t6, (window as any).__t0]) as [any[], number]; for (const x of a) console.log(x[0] === 'landed' ? `   landed ${x[1] - b} after ${x[2]}` : `${x[0] - b} [${x[1]}] ${x.slice(2).join(' ')}`);
  },
  /** How long until a dial's step is answered (seen from the page itself): single steps, then the dial turned on and on. */
  async answers(on = 'tiny', dial = 'winding', n = '6') {
    await studio(on); await until('first picture', (s) => s === 'Quick picture', 30); await page().waitForTimeout(1500);
    const got = await page().evaluate(async ([id, count]) => {
      const el = document.querySelector(`[data-testid=gs-control-${id}]`) as HTMLInputElement, m = (window as any).__mapmaker, st = () => m.look6State(), set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      const turn = (v: number) => { set.call(el, String(v)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, frame = () => new Promise<void>((r) => requestAnimationFrame(() => r())), wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
      const step = Number(el.step) || 1, from = Number(el.value), single: number[] = [];
      for (let i = 1; i <= Number(count); i++) { const p = st().pictures, t = performance.now(); turn(from + (i % 2 ? i : -i) * step); await frame(); while (!(st().answered && st().pictures > p) && performance.now() - t < 9000) await frame(); single.push(Math.round(performance.now() - t)); await wait(250); }
      const gaps: number[] = []; let p = st().pictures, last = performance.now(); const t0 = last; let i = 0, next = 0;
      while (performance.now() - t0 < 4000) { const now = performance.now(); if (now > next) { next = now + 100; turn(from + 0.3 * i++ * step); } await frame(); if (st().pictures > p) { p = st().pictures; gaps.push(Math.round(performance.now() - last)); last = performance.now(); } }
      return { single, gaps, ground: st().times.softGround };
    }, [dial, n] as const);
    console.log(JSON.stringify(got), JSON.stringify(await page().evaluate(() => (window as any).__mapmaker.look6State()?.costs)));
  },
  /** A dial of the middle's light on a finished galaxy, and back: the finished galaxy takes the new light on. */
  async light(on = 'tiny', dial = 'middle', to = '950') {
    await studio(on); await page().getByTestId('gs-step-shape').click(); const sharp = (what: string) => until(what, (x) => x === 'Sharp', 200), c = page().getByTestId(`gs-control-${dial}`);
    await sharp('sharp'); await shot('light-a'); const was = await c.inputValue(), told = async (): Promise<void> => console.log(JSON.stringify(await page().evaluate(() => (window as any).__mapmaker.look6State())));
    for (const [name, v] of [['b', to], ['a2', was]]) { await c.fill(v); await page().waitForTimeout(250); await shot(`light-${name}-0`); await page().waitForTimeout(1000); await shot(`light-${name}-1`); await sharp(`${dial} ${v}`); await shot(`light-${name}`); await told(); }
  },
  /** A map's galaxy, its studio opened, closed and opened again: nothing is made anew that is still there. */
  async again(on = 'tiny') {
    const told = async (what: string): Promise<void> => console.log(what, JSON.stringify(await page().evaluate(() => { const s = (window as any).__mapmaker.look6State(); return s && { done: s.done, times: s.times, held: s.held }; })));
    await studio(on); await until('sharp', (s) => s === 'Sharp', 300); await told('first'); await page().getByTestId('gs-finish').click(); await page().getByTestId('galaxy-studio').waitFor({ state: 'detached' }); await page().waitForTimeout(3000); await told('on the map');
    for (const n of [1, 2]) {
      const t = Date.now(); await page().getByTestId('galaxy-edit').click(); await page().getByTestId('galaxy-studio').waitFor(); await until(`opened ${n}: sharp`, (s) => s === 'Sharp', 300); await told(`${since(t)} s`); await shot(`again-${n}`);
      await page().keyboard.press('Escape'); await page().getByTestId('galaxy-studio').waitFor({ state: 'detached' }); await page().waitForTimeout(1500);
    }
  },
  /** A galaxy whose making fails (a program of the card's broken): today's look serves it, and a dial still answers. */
  async fails(on = 'tiny', mark = 'u_expect') {
    await page().evaluate((mark) => { const own = WebGL2RenderingContext.prototype.shaderSource; WebGL2RenderingContext.prototype.shaderSource = function (sh: WebGLShader, src: string) { own.call(this, sh, src.includes(mark) ? 'broken, for the test' : src); }; }, mark);
    await studio(on); await until('sharp', (s) => s === 'Sharp', 300); await shot('fails'); await page().getByTestId('gs-control-winding').fill('30'); await until('a dial', (s) => s === 'Quick picture', 10); await until('sharp', (s) => s === 'Sharp', 300); await shot('fails-dial');
    console.log(JSON.stringify(await page().evaluate(() => (window as any).__mapmaker.look6State())));
  },
  /** (D3021) Dials of the light alone on a finished galaxy, one after another ("halo=0.6 boxy=1": the dial's place, as a share of its way): how soon each is answered, when the finished galaxy has it, whether its ground was kept. */
  async dials(on = 'tiny', id = 'milky-way', list = 'halo=0.6 faint=0.4', view = '') {
    await studio(on); if (id !== 'milky-way') { await page().getByTestId('gs-step-start').click(); await page().getByTestId(`gs-start-${id}`).click(); await page().mouse.move(700, 1110); }
    if (view) await page().getByTestId(`gs-view-${view}`).click(); await page().getByTestId('gs-step-shape').click(); if (!(await page().getByTestId('gs-dial-halo').isVisible())) await page().getByTestId('gs-more-button').click();
    await until('sharp', (s) => s === 'Sharp', 300); await shot(`${id}-as-it-is`); await page().waitForTimeout(1000 * Number(process.env.B6_WAIT ?? 0));
    const st = () => page().evaluate(() => { const s = (window as any).__mapmaker.look6State(); return { times: s.times, held: s.held, most: s.most }; }); console.log(JSON.stringify(await st()));
    for (const x of list.split(' ')) {
      const [dial, at] = x.split('='), t = Date.now();
      const ms = await page().evaluate(async ([dial, at]) => {
        const el = document.querySelector(`[data-testid=gs-control-${dial}]`) as HTMLInputElement, st = () => (window as any).__mapmaker.look6State(), p = st().pictures, t = performance.now(), frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(Number(el.min) + Number(at) * (Number(el.max) - Number(el.min)))); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); await frame();
        while (st().pictures <= p && performance.now() - t < 9000) await frame(); return Math.round(performance.now() - t);          // (all was still: a new picture is the dial's)
      }, [dial, at] as const);
      await page().waitForTimeout(700); await shot(`${id}-${x}-soft`);          // (the picture before has passed into it)
      const seen = await page().getByTestId(`gs-value-${dial}`).textContent(); await until(`${dial} (${seen}): answered in ${ms} ms; finished`, (s) => s === 'Sharp', 200); await shot(`${id}-${x}`); console.log(`  ${since(t)} s ${JSON.stringify(await st())}`);
      await page().getByTestId('gs-undo').click(); await page().waitForTimeout(600); await until('  back', (s) => s === 'Sharp', 200);
    }
  },
  /** (D3021) What is seen after a dial of the light is turned on a finished galaxy: each new picture and each thing begun, by the time since. */
  async trace(on = 'tiny', list = 'middle=0.95 halo=0.6', view = '') {
    await studio(on); if (view) await page().getByTestId(`gs-view-${view}`).click(); await page().getByTestId('gs-step-shape').click(); if (!(await page().getByTestId('gs-dial-halo').isVisible())) await page().getByTestId('gs-more-button').click();
    await until('sharp', (s) => s === 'Sharp', 300);
    for (const x of list.split(' ')) {
      const got = await page().evaluate(async ([dial, at]) => {
        const el = document.querySelector(`[data-testid=gs-control-${dial}]`) as HTMLInputElement, st = () => (window as any).__mapmaker.look6State(), t = performance.now(), out: string[] = []; let was = '', last = t, gap = 0;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(Number(el.min) + Number(at) * (Number(el.max) - Number(el.min)))); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
        while (performance.now() - t < 14000) { await new Promise<void>((r) => requestAnimationFrame(() => r())); const now = performance.now(), s = st(), l = `pictures ${s.pictures} answered ${s.answered} done ${s.done.toFixed(1)} ${s.job.split(' ').slice(0, 3).join(' ')}`; gap = Math.max(gap, now - last); last = now; if (l !== was) { out.push(`${Math.round(now - t)} (${Math.round(gap)}): ${l}`); was = l; gap = 0; } }
        return out;
      }, x.split('=') as [string, string]);
      console.log(`${x}\n  ${got.join('\n  ')}`); await page().getByTestId('gs-undo').click(); await page().waitForTimeout(600); await until('back', (s) => s === 'Sharp', 200);
    }
  },
  /** (D3021) A start with star clusters and a glow (`dials`, as in `dials`), rendered in small tiles and in one: what the seams change, in levels of 255. */
  async tiles(on = 'tiny', id = 'sombrero', dials = 'clusters=0.4 halo=0.5 warp=0.3', lat = '6', size = '1000x640') {
    await studio(on); await page().getByTestId('gs-step-start').click(); await page().getByTestId(`gs-start-${id}`).click(); await page().mouse.move(700, 1110); await page().getByTestId('gs-step-shape').click();
    if (!(await page().getByTestId('gs-dial-halo').isVisible())) await page().getByTestId('gs-more-button').click();
    for (const x of dials.split(' ').filter(Boolean)) { const [k, at] = x.split('='), c = page().getByTestId(`gs-control-${k}`), [lo, hi] = [Number(await c.getAttribute('min')), Number(await c.getAttribute('max'))], step = Number(await c.getAttribute('step')) || 1; await c.fill(String(Number((lo + Math.round((Number(at) * (hi - lo)) / step) * step).toFixed(4)))); }
    await page().getByTestId('gs-finish').click(); await page().getByTestId('galaxy-studio').waitFor({ state: 'detached' }); const [w, high] = size.split('x').map(Number), m = (f: string, ...a: unknown[]) => page().evaluate(([f, a]) => (window as any).__mapmaker[f as string](...(a as unknown[])), [f, a] as const);
    const cam = await page().evaluate((lat) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lat, lon: 205 }); return s.camera; }, Number(lat));
    await m('galaxyRenderBegin', w, high, 256); const t = Date.now(); await page().waitForTimeout(1000); while (Date.now() - t < 900000 && await page().evaluate(() => !!(window as any).__mapmaker.galaxyRenderJob())) await page().waitForTimeout(500); console.log(`in tiles: ${since(t)} s`);
    console.log('tiles of 256 against one of 1,024:', JSON.stringify(await m('galaxyRenderAgainstWhole', cam, w, high, 48, 1024)));
  },
  /** (D3021) A start of the studio in a film's frames and a see-through one, through the Export page (`dials`: as in `dials`; the frames' folders are printed). */
  async frames(on = 'tiny', id = 'sombrero', dials = 'clusters=0.4 halo=0.5') {
    const m = page; await studio(on); await m().getByTestId('gs-step-start').click(); await m().getByTestId(`gs-start-${id}`).click(); await m().mouse.move(700, 1110); await m().getByTestId('gs-step-shape').click(); if (!(await m().getByTestId('gs-dial-halo').isVisible())) await m().getByTestId('gs-more-button').click();
    for (const x of dials.split(' ').filter(Boolean)) { const [k, at] = x.split('='); await m().evaluate(([k, at]) => { const el = document.querySelector(`[data-testid=gs-control-${k}]`) as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(Number(el.min) + Number(at) * (Number(el.max) - Number(el.min)))); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, [k, at] as const); }
    await m().getByTestId('gs-finish').click(); await m().getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await m().evaluate(() => { const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands, sp = s.world.get('map_space', s.spaceId), o = JSON.parse(sp.settings); s.execute((w: any) => c.setSkyLook(w, sp.id, { ...(o.space?.look ?? {}), galaxySystems: 'none' }, 'No star systems')); s.setCamera({ ...s.camera, lat: 6, lon: 205 }); });
    await m().getByTestId('studio-present').click(); await m().getByTestId('new-shot').click(); await m().getByTestId('shot-editor').waitFor();
    // (three frames, the eye going a little round and up)
    await m().evaluate(() => { const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands, row = s.world.all('sequence')[0], st = JSON.parse(row.settings), k = (a: any[]) => a.map((x, i) => ({ ...x, frame: i === a.length - 1 ? 2 : 0 })), cam = k(st.camera.length > 1 ? st.camera : [st.camera[0], { ...st.camera[0] }]); cam[cam.length - 1] = { ...cam[cam.length - 1], lat: 14, lon: 215 };
      console.log(JSON.stringify(cam)); s.execute((w: any) => c.updateSequence(w, row.id, { settings: { ...st, frames: 3, labels: false, graticule: false, time: k(st.time), camera: cam, overlays: [] } })); return s.flush(); });
    await m().getByTestId('go-export').click(); await m().getByTestId('export-galaxy').waitFor(); await m().evaluate(() => (window as any).__mapmaker.setTinyFinals({ samples: 2, smallSamples: 4, map: 1024 }));
    for (const clear of [false, true]) {
      if (clear) await m().getByTestId('export-transparent').check(); const was = await m().getByTestId('export-result').count() ? await m().getByTestId('export-result').innerText() : '', t = Date.now(); await m().getByTestId('export-preview').click();
      await m().waitForFunction((b) => { const e = document.querySelector('[data-testid=export-result]'); return !!e && (e as HTMLElement).innerText !== b && !!e.querySelector('.path')?.textContent; }, was, { timeout: 1500000, polling: 500 });
      console.log(clear ? 'see-through' : 'film', since(t), 's', ((await m().locator('[data-testid=export-result] .path').textContent()) ?? '').trim());
    }
  },
  /** (D3021) A starting point as a map has it: from these sides ("90,180 25,205 0,300,1.5": height, side, zoom), finished; `moving`: also as it turns. */
  async start(on = 'tiny', id = 'smooth', views = '90,180 25,205 0,205', dials = '', moving = '') {
    await studio(on); await page().getByTestId('gs-step-start').click(); await page().getByTestId(`gs-start-${id}`).click(); await page().mouse.move(700, 1110); await page().waitForTimeout(500);
    for (const x of dials.split(' ').filter(Boolean)) { const [k, v, step = 'shape'] = x.split('='); await page().getByTestId(`gs-step-${step}`).click(); await page().getByTestId(`gs-control-${k}`).fill(v); await page().waitForTimeout(300); }
    await page().getByTestId('gs-finish').click(); await page().getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    const drawn = () => page().evaluate(() => (window as any).__mapmaker.galaxyVolume()?.drawn), cam = await page().evaluate(() => (window as any).__mapmaker.store.camera);
    for (const v of views.split(' ')) {
      const [lat, lon, zoom] = v.split(',').map(Number), t = Date.now(); if (moving) for (let i = 1; i <= 6; i++) { await page().evaluate((c) => (window as any).__mapmaker.store.setCamera(c), { ...cam, lat: Math.min(lat, 89.9), lon: lon - 3 + 0.5 * i, ...(zoom === undefined ? {} : { zoom }) }); await page().waitForTimeout(150); if (i === 6) await page().screenshot({ path: join(h.out, `${id}-${v}-moving.png`) }); }
      await page().evaluate((c) => (window as any).__mapmaker.store.setCamera(c), { ...cam, lat: Math.min(lat, 89.9), lon, ...(zoom === undefined ? {} : { zoom }) }); await page().waitForTimeout(600);
      for (let was = ''; Date.now() - t < 900000 && !(await drawn())?.done; await page().waitForTimeout(200)) { const l = await page().evaluate(() => { const s = (window as any).__mapmaker.look6State(), d = (window as any).__mapmaker.galaxyVolume()?.drawn; return s && `${s.done.toFixed(1)} ${s.job.replace(/ \d+\/.*/, '')} ${d?.samples} ${s.error ?? ''}`; }); if (l !== was) { console.log(`  ${since(t)} s: ${l}`); was = l ?? ''; } } await page().waitForTimeout(500); console.log(`${id} ${v}: ${since(t)} s ${JSON.stringify(await drawn())}`); await page().screenshot({ path: join(h.out, `${id}-${v}.png`) });
    }
  },
  /** The ways round the galaxy: sharp; the dial changed and back again; Before held; pressed Use: the map's galaxy is the studio's, or goes on from what there is (`early`). */
  async round(on = 'tiny', early = '') {
    const st = () => page().evaluate(() => { const s = (window as any).__mapmaker.look6State(); return s && { done: s.done, times: s.times, held: s.held, most: s.most, answered: s.answered }; }), say = async (what: string) => console.log(`${since()} ${what}: ${await status().catch(() => '-')} ${JSON.stringify(await st())}`);
    await studio(on); const c = page().getByTestId('gs-control-winding'), v = await c.inputValue();
    if (!early) {
      await until('sharp', (s) => s === 'Sharp', 100); await say('sharp'); await shot('r1-sharp');
      await c.fill(String(Number(v) + 6)); await until('another dial', (s) => s === 'Quick picture', 10); await page().waitForTimeout(1500); await say('another'); await shot('r2-another');
      const before = page().getByTestId('gs-before'); if (await before.count()) { const b = (await before.boundingBox())!; await page().mouse.move(b.x + 5, b.y + 5); await page().mouse.down(); await until('before held', (s) => s === 'Sharp' || /Sharpening/.test(s), 20); await say('before'); await shot('r3-before'); await page().mouse.up(); await page().waitForTimeout(1000); await say('let go'); } else console.log('no gs-before');
      await c.fill(v); await until('back again', (s) => s === 'Sharp', 60); await say('back'); await shot('r4-back');
    } else { await until('first', (s) => s === 'Quick picture', 20); if (early === 'draft') await until('draft', (s) => /Sharpening/.test(s), 90); }
    await page().getByTestId('gs-finish').click(); const t = Date.now(); await page().getByTestId('galaxy-studio').waitFor({ state: 'detached' }); await page().screenshot({ path: join(h.out, 'r5-map-at-once.png') });
    let was = ''; while (Date.now() - t < 100000) { const d = await page().evaluate(() => (window as any).__mapmaker.galaxyVolume()?.drawn), line = JSON.stringify([d?.ready, d?.coming, d?.samples, d?.done]); if (line !== was) { console.log(`  map ${since(t)} s: ${line}`); was = line; } if (d?.done) break; await page().waitForTimeout(150); }
    await say('map'); await page().screenshot({ path: join(h.out, 'r6-map.png') });
  },
};
try { await h.open(); page().setDefaultTimeout(300000); await stages[stage](...args); await h.finish(); } catch (e) { await h.page?.screenshot({ path: `${h.out}/FAILED.png` }).catch(() => undefined); await h.finish(e); }
