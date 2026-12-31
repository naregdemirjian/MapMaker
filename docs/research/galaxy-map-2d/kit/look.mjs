// Pictures of the galaxy's 2D map in the built app, or how fast it moves (D3051): the Milky Way, a barred spiral and a round
// galaxy without arms, each with five powers and four lanes (scene.json). The folder keeps the project and the browser's store,
// so that a Studio galaxy is made only once (some 100 s without a graphics card; the Photograph is finished after some 5 minutes there).
//   npm run build && node docs/research/galaxy-map-2d/kit/look.mjs <folder> '<what, as JSON>'
//   { "designs": ["relief"], "galaxies": ["milky", "ngc1300", "smooth"], "spans": [0, 52000, 15000], "at": { "15000": [21000, 9000] } }
//     a picture of each in the folder, milky-relief-home.png and so on (spans: light-years across, 0 the home view; at: where its middle is)
//   { "date": "stands" } (G3a): with systems occupied, disputed and in a sphere of influence, a war, allies, a neutral zone, a
//     closed and an open border ("later": ten years on, when some have changed hands; "plain", or nothing: with none of it)
//   { "borders": { "far": { "powers": { "Karaz League": { "reach": 2 } } }, "round": { "all": { "roundness": 1 } } } } (D3053): each picture
//     with those settings of the borders (galaxy-map-settings.ts, the powers by their names), milky-atlas-home-far.png and so on
//   { "speed": true, "designs": ["relief"], "spans": [0, 52000] }
//     pictures a second instead, while the map is dragged, brought nearer and turned, as on a computer without a graphics card
//     ("straight": true: close in without having seen the whole galaxy in that design before)
//   { "sectors": { "rings": { "kind": "rings", "size": 10000, "by": true } } } (D3059): each picture with that grid of sectors, and the borders by it
//   { "hand": [{ "power": "Karaz League", "parts": [{ "p": [x, y, x, y], "r": 2500 }], "from": "stands" }, { "clear": true, "parts": [{ "ring": [...] }] },
//     { "line": { "a": "Vostran Reach", "b": "Free Suns of Emer", "points": [...] } }] } (D3058): with that drawn by hand, in place of what was (from: the date it is there from;
//     "drawn" is one at which nothing else changes); { "hand": { "shape": [...], "clear": [...], "none": [] } }: each picture with one of them
//   { "looks": { "none": { "systems": 0 }, "all": { "systems": 1 } } } (D3063): each picture with the design set so (galaxy-map-look.ts: its knobs by their
//     keys); { "bare": true }: of a map of the same galaxy that nobody holds anything of, milky-atlas-home-bare.png; { "window": true }: of the whole
//     window with its buttons, milky-atlas-home-window.png ("click": ["map-look-open"]: with those pressed first)
//   { "move": ["stands", "later"] } (D3056): six pictures of the borders on their way from one of those dates to the other, evenly
//     apart in time (milky-atlas-home-move0.png to 5); with "speed": pictures a second while they are on it, there and back, and while the date is played
//   { "speed": true, "angle": "metal", "dpr": 2, "move": ["stands", "later"] } (D3058): on a real graphics card, in a window of its own (metal: a Mac;
//     d3d11: Windows), with so many pixels to a point: all of these for each design, also into speed.txt, with a picture of the window for each
//     ("angle": "swiftshader", "headless": true: to try it here)
//   { …, "without": ["", "written", "letters", "words", "lines", "ground"] } (D3062): in place of that, brought nearer and turned with a part of the drawing
//     left out ("": nothing): its bent letters, the names of systems, lines and fills, the ground; "written": the bent letters written anew each time
//     and not laid as pictures of themselves: what each of them takes
//   { "speed": true, "pretend": true, "rate": 3, … } (D3062, D3075): without a graphics card as if there were one that takes so many ms over a million pixels
//     (3: GitHub's Mac), four times that when it has just woken, its drawings waiting in a row (the ground is not drawn, but waited for as long as it would
//     take): of each movement also how often the ground was drawn anew, laid from a kept picture (so is the Antique chart's paper) or from a rough one, and how
//     long the page stood still for the card. With "dpr": 2 as on a Retina screen
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { DESIGNS } from '../../../../src/space/galaxy-map-designs.ts';

const [folder, json = '{}', port = '4631'] = process.argv.slice(2); if (!folder) throw new Error('Which folder? (See the head of this file.)');
const ask = JSON.parse(json), scene = JSON.parse(readFileSync(join(import.meta.dirname, 'scene.json'), 'utf8')), out = resolve(folder), root = resolve(import.meta.dirname, '../../../..'), [W, H] = ask.size ?? [1916, 1118], MOST = ask.most ?? 400000;
for (const d of ['projects', 'browser']) mkdirSync(join(out, d), { recursive: true });
const app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(root, 'dist', 'server.mjs'), '--port', port, '--projects', join(out, 'projects'), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((yes, no) => { let t = ''; app.stdout.on('data', (d) => { t += d; const m = /running at (http:\/\/\S+)/.exec(t); if (m) yes(m[1]); }); app.on('exit', () => no(new Error(t))); });
const context = await chromium.launchPersistentContext(join(out, 'browser'), { headless: !ask.angle || !!ask.headless, ...(ask.angle && !ask.headless ? { channel: 'chrome' } : {}), viewport: { width: W, height: H }, deviceScaleFactor: ask.dpr ?? 1, args: ask.angle ? [`--use-angle=${ask.angle}`, '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', ...(ask.speed ? [] : ['--use-angle=swiftshader', '--ignore-gpu-blocklist'])] });
await context.addInitScript(() => { const real = performance.now.bind(performance); let held = null; performance.now = () => held ?? real(); window.__clock = (by) => { held = by === null ? null : (held ?? real()) + by; }; });
/** (In the page) From now on: when each of its frames came, and how long its own work for it took (its script, its layout, what it hands to the card); given back: pictures a second, the longest wait between two, that work in the middle and one in ten over (ms). */
await context.addInitScript(() => { window.__frames = () => { const at = [], work = [], c = new MessageChannel(); let on = true, t0 = 0; c.port1.onmessage = () => work.push(performance.now() - t0); const step = (t) => { if (!on) return; at.push(t); t0 = performance.now(); c.port2.postMessage(0); requestAnimationFrame(step); }; requestAnimationFrame(step);
  return () => { on = false; const gaps = at.slice(1).map((t, i) => t - at[i]), of = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))] ?? NaN; return { rate: (1000 * gaps.length) / (at[at.length - 1] - at[0]), longest: Math.max(...gaps), work: of(work, 0.5), most: of(work, 0.9) }; }; }; });
if (ask.without) await context.addInitScript(() => {
  window.__without = ''; window.__from = {}; const said = new WeakMap(), now = new WeakMap(), one = (t) => [...t].length === 1, LOOK = ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineJoin', 'lineCap', 'textAlign', 'textBaseline'];
  const parts = { letters: { strokeText: one, fillText: one, drawImage: (p) => said.has(p) }, words: { strokeText: (t) => !one(t), fillText: (t) => !one(t) }, lines: { fill: () => true, stroke: () => true }, ground: { drawImage: (p) => !said.has(p) } };
  const made = OffscreenCanvas.prototype.transferToImageBitmap; OffscreenCanvas.prototype.transferToImageBitmap = function () { const b = made.call(this), t = now.get(this); if (t) said.set(b, t); now.delete(this); return b; };
  for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) for (const n of ['strokeText', 'fillText', 'fill', 'stroke', 'drawImage']) { const was = C.prototype[n]; C.prototype[n] = function (...a) {
    if (this.canvas.width <= 1000) { if (n.endsWith('Text')) now.set(this.canvas, [...(now.get(this.canvas) ?? []), { n, a, look: LOOK.map((q) => [q, this[q]]), at: this.getTransform() }]); return was.apply(this, a); }
    if (n === 'drawImage' && !said.has(a[0])) { const q = `${a[0].width} x ${a[0].height}`; window.__from[q] = (window.__from[q] ?? 0) + 1; }
    if (window.__without === 'written' && said.has(a[0])) { this.save(); this.translate(a[1], a[2]); for (const t of said.get(a[0])) { this.save(); this.transform(...['a', 'b', 'c', 'd', 'e', 'f'].map((q) => t.at[q])); for (const [q, v] of t.look) this[q] = v; this[t.n](...t.a); this.restore(); } this.restore(); return; }
    if (parts[window.__without]?.[n]?.(a[0])) return; return was.apply(this, a); }; } });
if (ask.pretend) await context.addInitScript((rate) => {
  const P = WebGL2RenderingContext.prototype, D = CanvasRenderingContext2D.prototype, O = OffscreenCanvas.prototype, { getParameter, shaderSource, drawArrays, readPixels, viewport } = P, { drawImage } = D, { getContext } = O, map = new WeakSet(), card = new WeakSet();
  let last = -1e9, woke = 0, free = 0, px = 0, fresh = false; window.__ground = {}; window.__waits = [];
  const works = (ms) => { const t = performance.now(); if (t - last > 250) woke = t; last = t; free = Math.max(free, t) + ms * (t - woke < 100 ? 4 : 1); };
  P.getParameter = function (q) { const v = getParameter.call(this, q); return typeof v === 'string' && /swiftshader|llvmpipe|software|basic render/i.test(v) ? 'a pretended card' : v; };
  P.shaderSource = function (s, t) { if (t.includes('uSheet')) map.add(this); shaderSource.call(this, s, t); };
  P.viewport = function (x, y, w, h) { px = w * h; fresh = true; viewport.call(this, x, y, w, h); };
  P.drawArrays = function (...a) { if (map.has(this) && fresh) { fresh = false; works((rate * px) / 1e6); } if (!map.has(this) || this.canvas.width * this.canvas.height <= 2e5) drawArrays.apply(this, a); };
  P.readPixels = function (...a) { if (map.has(this) && a[2] * a[3] === 1) { const t = performance.now(); while (performance.now() < free); window.__waits.push(performance.now() - t); } readPixels.apply(this, a); };
  O.getContext = function (k, ...r) { const c = getContext.call(this, k, ...r); if (c && k === 'webgl2') card.add(this); return c; };
  D.drawImage = function (...a) { const [s] = a; if (this.canvas.isConnected && this.canvas.width > 1000) { if (s instanceof OffscreenCanvas && s.width > 300) { const how = !card.has(s) ? 'kept' : s.width >= this.canvas.width ? 'anew' : 'rough'; window.__ground[how] = (window.__ground[how] ?? 0) + 1; } } drawImage.apply(this, a); }; }, ask.rate ?? 3);
const page = context.pages()[0] ?? await context.newPage(); page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const say = (s) => { console.log(s); if (ask.angle) appendFileSync(join(out, 'speed.txt'), `${s}\n`); };

/** The project, made the first time: a map of each galaxy, its powers, what they hold, its lanes. */
async function open() {
  await page.goto(url); await page.waitForFunction(() => !!window.__mapmaker); await page.evaluate(() => window.__mapmaker.setLook6('shipped'));
  const id = await page.evaluate(async () => { const r = await fetch('/api/projects').then((q) => q.json()); return (r.projects ?? r).find((p) => p.name === 'Bench')?.id ?? null; });
  if (id) { await page.evaluate((i) => window.__mapmaker.store.openProject(i), id); await page.waitForFunction(() => !!window.__mapmaker.store.world); return; }
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Bench'); await page.getByTestId('project-create').click(); await page.getByTestId('map-gallery').waitFor();
  await page.getByTestId('new-map-galaxies').check(); await page.getByTestId('new-map-milkyway').check(); await page.getByTestId('new-map-create').click(); await page.waitForFunction(() => !!window.__mapmaker.starToPage(1000));
  await page.evaluate((scene) => {
    const m = window.__mapmaker, s = m.store, c = m.bench.commands, mode = { kind: 'correct', t: { day: -Infinity, ms: 0 } }, type = (s.world.all('entity_type').find((t) => /country|state/i.test(t.name)) ?? s.world.all('entity_type')[0]).id, who = {};
    for (const p of scene.milky.powers) { s.execute((w) => c.createEntity(w, { type_id: type, name: p.name, color: p.colour })); who[p.name] = s.world.all('entity').find((e) => e.name === p.name).id; }
    for (const [id, q] of Object.entries(scene)) {
      if (id !== 'milky') s.execute((w) => c.createSpaceMap(w, q.name, 'galaxy', undefined, q.galaxy)); const spaceId = s.world.all('map_space').find((x) => x.name === q.name).id;
      for (const p of q.powers) { for (const stars of [[p.capital], p.stars]) s.execute((w) => c.holdStars(w, { spaceId, stars, entity: who[p.name], mode })); }          // (the capital first: it is the system held longest)
      for (const l of q.lanes) for (let i = 1; i < l.length; i++) s.execute((w) => c.setLane(w, { spaceId, a: l[i - 1], b: l[i], on: true, entity: '', mode }));
    }
  }, scene);
  await saved();
}
/** All that was changed is on the disk (a browser closed before that would leave the project without its last lanes). */
const saved = () => page.evaluate(async () => { await window.__mapmaker.store.flush(); });
/** What is between a galaxy's powers and what its systems are beside held (D3054, D3055), as the scene has it, from a date on, and what changes hands later: on the first of January 2000 there is none of it. (Relations are the project's, not one map's: those of one galaxy are there at a time.) */
const WHEN = { plain: '2000-01-01', stands: '2000-06-01', drawn: '2005-06-01', later: '2010-06-01' }, dayOf = (d) => Math.round(Date.parse(d) / 86400000);
async function told(g) {
  await page.evaluate(({ q, from, later }) => {
    const m = window.__mapmaker, s = m.store, c = m.bench.commands, spaceId = s.world.all('map_space').find((x) => x.name === q.name).id, who = (n) => s.world.all('entity').find((e) => e.name === n).id, mode = (day) => ({ kind: 'change', t: { day, ms: 0 } });
    if (s.world.all('relation').length) s.execute((w) => c.deleteRelations(w, s.world.all('relation').map((r) => r.id))); for (const [kind, a, b] of q.relations ?? []) s.execute((w) => c.relate(w, { kind, a: who(a), b: who(b), mode: mode(from) }));
    if (s.world.all('effect').some((f) => f.kind === 'system' && f.space_id === spaceId && f.at_day !== null && f.at_day >= from)) return;
    const give = (l, day) => { for (const { as, power, stars } of l) { const holds = new Map(s.engine.systemsAt(spaceId, { day, ms: 0 })), id = who(power); s.execute((w) => c.holdStars(w, { spaceId, stars, entity: as ? '' : id, mode: mode(day), ...(as ? { each: new Map(stars.map((x) => [x, as === 'occupied' ? { entity: id, standing: { kind: as, other: holds.get(x) } } : { entity: holds.get(x) ?? '', standing: { kind: as, other: id } }])) } : {}) })); } };
    give(q.stands ?? [], from); if (q.later) give(q.later.gives, later);
  }, { q: scene[g], from: dayOf(WHEN.stands), later: dayOf(scene[g].later?.date ?? WHEN.later) });
  await saved();
}
/** What is drawn by hand on a galaxy's map (D3058), in place of what was: the powers by their names, places in light-years. */
async function drawn(g, hand) {
  await page.evaluate(({ name, hand, days }) => {
    const m = window.__mapmaker, s = m.store, c = m.bench.commands, spaceId = s.world.all('map_space').find((x) => x.name === name).id, who = (n) => s.world.all('entity').find((e) => e.name === n).id;
    for (const id of new Set(s.world.all('effect').filter((f) => f.kind === 'ground' && f.space_id === spaceId).map((f) => JSON.parse(f.intent).id))) s.execute((w) => c.deleteGround(w, spaceId, id));
    for (const { power, clear, parts, line, from } of hand) s.execute((w) => c.drawGround(w, { spaceId, mode: from ? { kind: 'change', t: { day: days[from], ms: 0 } } : { kind: 'correct', t: { day: -Infinity, ms: 0 } }, ...(power ? { entity: who(power) } : {}), clear, parts, ...(line ? { line: { ...line, a: who(line.a), b: who(line.b) } } : {}) }));
  }, { name: scene[g].name, hand, days: Object.fromEntries(Object.entries(WHEN).map(([k, d]) => [k, dayOf(d)])) }); await saved();
}
/** The borders on their way from the date seen to another: six pictures, the page's clock being held between them. */
async function moved(day, name) {
  await page.evaluate(() => window.__clock(0)); await date(day); await page.waitForTimeout(4000);          // (the borders of the other date, and the way there, are made meanwhile)
  for (let i = 0; i < 6; i++) {
    if (i) for (let k = 0; k < 6; k++) await page.evaluate(() => new Promise((yes) => { window.__clock(30); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(yes))); })); await page.waitForTimeout(150);
    const { at, data } = await page.evaluate(() => ({ at: window.__mapmaker.mapMoves().at, data: document.querySelector('[data-testid=map-canvas]').toDataURL('image/png') })); writeFileSync(join(out, `${name}-move${i}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')); console.log(`${name}-move${i}.png`, at === null ? 'at rest' : at.toFixed(2));
  } await page.evaluate(() => window.__clock(null));
}
/** Pictures a second while borders are on their way: there and back between two dates, or (`play`) while the date is played from the one on. */
const goes = (from, to, play) => page.evaluate(async ({ from, to, play }) => {
  const m = window.__mapmaker, s = m.store, wait = (ms) => new Promise((r) => setTimeout(r, ms)); let time = 0, n = 0, longest = 0, was = null, end = false; const told = window.__frames(); const step = (t) => { const { at, drawn } = m.mapMoves(); if (at !== null && was) { time += t - was.t; n += drawn - was.drawn; longest = Math.max(longest, t - was.t); } was = at !== null ? { t, drawn } : null; if (!end) requestAnimationFrame(step); }; requestAnimationFrame(step);
  if (play) { s.setTime({ day: from, ms: 0 }); await wait(1500); s.togglePlay(true); while (s.timePlaying && s.time.day < to) await wait(50); s.togglePlay(false); await wait(1500); } else for (let i = 0; i < 6; i++) { s.setTime({ day: i % 2 ? from : to, ms: 0 }); await wait(1600); } end = true; const { work, most } = told(); return { rate: (1000 * n) / time, time, longest, work, most };
}, { from, to, play });
/** The date seen. */
const date = (day) => page.evaluate((day) => window.__mapmaker.store.setTime({ day, ms: 0 }), day);
/** A galaxy's map in a design, its canvas as large as asked for. */
async function show(name, design, set, grid, knobs, bare) {
  await page.evaluate(({ name, design, set, grid, knobs, bare }) => {
    const m = window.__mapmaker, s = m.store, of = s.world.all('map_space').find((x) => x.name === name); if (bare && !s.world.all('map_space').some((x) => x.name === `${name} `)) s.execute((w) => m.bench.commands.createSpaceMap(w, `${name} `, 'galaxy', undefined, JSON.parse(of.settings).space.galaxy));
    const sp = bare ? s.world.all('map_space').find((x) => x.name === `${name} `) : of, look = JSON.parse(sp.settings).space.look ?? {}, who = (n) => s.world.all('entity').find((e) => e.name === n).id;
    const borders = set && { ...set, ...(set.powers ? { powers: Object.fromEntries(Object.entries(set.powers).map(([n, v]) => [who(n), v])) } : {}) };
    if (s.spaceId !== sp.id) s.set({ spaceId: sp.id, layerId: s.world.all('layer').find((l) => l.space_id === sp.id)?.id ?? '', tool: 'select' }); s.set({ selection: null });
    if (s.galaxyModes.get(sp.id) !== 'map') { s.galaxyModes.set(sp.id, 'map'); s.notifyLive(); } s.execute((w) => m.bench.commands.setSkyLook(w, sp.id, { ...look, galaxyMap: { design, ...(borders ? { borders } : {}), ...(grid ? { sectors: grid } : {}), ...(knobs ? { look: { [design]: knobs } } : {}) } }));
  }, { name, design, set, grid, knobs, bare });
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(150); const r = await page.getByTestId('map-canvas').boundingBox(), v = page.viewportSize(); if (Math.round(r.width) === W && Math.round(r.height) === H) return; await page.setViewportSize({ width: v.width + W - Math.round(r.width), height: v.height + H - Math.round(r.height) }); }
}
const look = (span, at) => page.evaluate(({ span, at, W, H }) => { const s = window.__mapmaker.store, home = s.spaceHome(), R = JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.radiusLy * 1.2; s.setCamera(span ? { ...home, rotation: 0, zoom: Math.log2(((W / span) * R) / (Math.min(W, H) * 0.46)), target: [at[0], at[1], 0] } : home); }, { span, at, W, H });
/** Waits until the galaxy is there and the picture stays the same (a map's first one for longer: its borders are made beside the page; the Photograph's until the 3D has all its samples). */
const known = new Set();
async function rest(g, own) {
  const end = Date.now() + MOST; let was = null; for (let same = 0; same < (known.has(g) ? 6 : 20);) {
    if (Date.now() > end) return ' (not at rest yet)'; await page.waitForTimeout(260);
    const now = await page.evaluate((own) => { if (document.querySelector('[data-testid=galaxy-coming]') || (own && !(window.__mapmaker.galaxyVolume()?.drawn?.samples >= 40))) return null; const c = document.querySelector('[data-testid=map-canvas]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 7; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; return h; }, own);
    same = now !== null && now === was ? same + 1 : 0; was = now;
  } known.add(g); return '';
}
/** Pictures a second while the map moves for some seconds, by the browser's own clock (the canvas is not read: that would slow it for good). */
const pace = (kind) => page.evaluate(async ({ kind, W, H }) => {
  const s = window.__mapmaker.store, c = { ...s.camera, target: s.camera.target ?? [0, 0, 0] }, R = JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.radiusLy * 1.2, px = ((Math.min(W, H) * 0.46) / R) * 2 ** c.zoom; let from = 0, n = -1, e = 0;
  const told = window.__frames(); await new Promise((yes) => { const step = (t) => { from ||= t; n++; e = t - from; if (e > 2500) { yes(); return; } const d = 0.55 * e;
    s.setCamera(kind === 'dragged' ? { ...c, target: [c.target[0] - Math.round(260 * Math.sin(d / 260)) / px, c.target[1] + Math.round(150 * (1 - Math.cos(d / 200))) / px, 0] } : kind === 'nearer' ? { ...c, zoom: c.zoom + 0.9 * (1 - Math.cos(e / 700)) } : { ...c, rotation: 25 * Math.sin(e / 900) }); requestAnimationFrame(step); }; requestAnimationFrame(step); });
  const q = told(); s.setCamera(c); return { ...q, rate: (1000 * n) / e };
}, { kind, W, H });
/** A number of pictures a second, with (on a real card) the longest wait and the page's own work for a picture. */
const told2 = (q) => `${q.rate.toFixed(1)}${ask.angle ? ` (longest wait ${q.longest.toFixed(0)} ms, the page's own work ${q.work.toFixed(1)}, one in ten over ${q.most.toFixed(1)})` : ''}`;

/** What is set for the map, picture by picture: borders shaped so, a grid of sectors, or what is drawn by hand. */
const kinds = [...Object.entries(ask.borders ?? {}).map(([as, set]) => [as, { set }]), ...Object.entries(ask.sectors ?? {}).map(([as, grid]) => [as, { grid }]), ...(Array.isArray(ask.hand) ? [] : Object.entries(ask.hand ?? {}).map(([as, hand]) => [as, { hand }])), ...Object.entries(ask.looks ?? {}).map(([as, knobs]) => [as, { knobs }])]; if (!kinds.length) kinds.push(['', {}]);
try {
  await open(); if (ask.angle) say(`${W} x ${H} points, ${ask.dpr ?? 1} pixels to a point; drawn by ${await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), i = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)); })}`);
  for (const g of ask.galaxies ?? ['milky']) for (const [i, d] of (ask.designs ?? DESIGNS.map((x) => x.id)).entries()) for (const [j, [as, { set, grid, hand, knobs }]] of kinds.entries()) {
    const [first = 'plain', then] = ask.move ?? [ask.date]; if (!i && !j && (then || first !== 'plain')) await told(g); if (hand) await drawn(g, hand); else if (!i && !j && ask.hand) await drawn(g, ask.hand); if (ask.straight) { await show(scene[g].name, d === 'atlas' ? 'schematic' : 'atlas'); await look(ask.spans[0], ask.at?.[ask.spans[0]] ?? [0, 0]); } await show(scene[g].name, d, set, grid, knobs, ask.bare); if (!(i || j) || then) await date(dayOf(WHEN[first]));
    for (const span of ask.spans ?? [0]) {
      const name = `${g}-${d}-${span || 'home'}${as && `-${as}`}${ask.bare ? '-bare' : ''}`; if (ask.speed && span && !ask.straight) { await look(0); await page.waitForTimeout(3000); } await look(span, ask.at?.[span] ?? [0, 0]);          // (come from the whole galaxy, as one does)
      if (ask.angle && d === 'photograph') await page.waitForFunction(() => window.__mapmaker.galaxyVolume()?.drawn?.done, null, { timeout: 300000, polling: 200 }).catch(() => say('(the galaxy in 3D is not finished yet)'));
      if (ask.angle && ask.without) { await page.waitForTimeout(4000); for (const part of ask.without) { const row = []; for (const kind of ['nearer', 'turned']) { await page.evaluate((p) => { window.__without = p; window.__from = {}; }, part); const q = await pace(kind), from = await page.evaluate(() => { window.__without = ''; return window.__from; }); row.push(`${kind} ${q.rate.toFixed(1)} (own work ${q.work.toFixed(1)}, one in ten over ${q.most.toFixed(1)}${part ? '' : `; its ground from pictures of ${Object.entries(from).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k}, ${n} times`).join(', ')}`})`); await page.waitForTimeout(1000); } say(`${name}, ${!part ? 'whole' : part === 'written' ? 'its bent letters written' : `without its ${part}`}: ${row.join('; ')}`); } continue; }
      if (ask.angle) { await page.waitForTimeout(4000); const row = []; for (const kind of ['dragged', 'nearer', 'turned']) { row.push(`${kind} ${told2(await pace(kind))}`); await page.waitForTimeout(1500); } say(`${name}: ${row.join('; ')}`); if (!then) continue; }
      if (ask.angle) { const day = [dayOf(WHEN[first]), dayOf(WHEN[then])]; await goes(...day); const q = await goes(...day), p = await goes(day[0] - 1000, day[1] + 1000, true); say(`${name}: borders on their way ${told2(q)}; while the date is played ${told2(p)}, ${(p.time / 1000).toFixed(1)} s of it`); await date(day[0]); await page.waitForTimeout(1500); await page.screenshot({ path: join(out, `${name}.png`) }); continue; }
      if (ask.speed && then) { await page.waitForTimeout(6000); await goes(dayOf(WHEN[first]), dayOf(WHEN[then])); const q = await goes(dayOf(WHEN[first]), dayOf(WHEN[then])), p = await goes(dayOf(WHEN[first]) - 1000, dayOf(WHEN[then]) + 1000, true); console.log(`${name}: borders on their way ${q.rate.toFixed(1)} pictures a second (longest wait ${q.longest.toFixed(0)} ms); while the date is played ${p.rate.toFixed(1)} (${p.longest.toFixed(0)} ms, ${(p.time / 1000).toFixed(1)} s of it)`); await date(dayOf(WHEN[first])); continue; }
      if (ask.speed) { await page.waitForTimeout(4000); const row = []; for (const kind of ['dragged', 'nearer', 'turned']) { if (ask.pretend) await page.evaluate(() => { window.__ground = {}; window.__waits = []; }); const q = await pace(kind), ground = ask.pretend ? await page.evaluate(() => window.__ground) : {}, waits = ask.pretend ? await page.evaluate(() => window.__waits) : []; row.push(`${kind} ${told2(q)}${Object.keys(ground).length ? ` (its ground ${Object.entries(ground).map(([how, n]) => `${how} ${n} times`).join(', ')}; the page waited for the card ${waits.length} times, ${waits.reduce((a, b) => a + b, 0).toFixed(0)} ms, at most ${Math.max(0, ...waits).toFixed(0)})` : ''}`); await page.waitForTimeout(2000); } console.log(`${name}: ${row.join(', ')} pictures a second`); continue; }
      if (then) { await rest(g, d === 'photograph'); await moved(dayOf(WHEN[then]), name); await date(dayOf(WHEN[first])); continue; }
      if (ask.window) { await rest(g, d === 'photograph'); for (const id of ask.click ?? []) await page.getByTestId(id).click(); await page.waitForTimeout(800); await page.screenshot({ path: join(out, `${name}-window.png`) }); console.log(`${name}-window.png`); for (const id of [...(ask.click ?? [])].reverse()) await page.getByTestId(id).click(); continue; }
      const late = await rest(g, d === 'photograph'), data = await page.evaluate(() => document.querySelector('[data-testid=map-canvas]').toDataURL('image/png')); writeFileSync(join(out, `${name}.png`), Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')); console.log(`${name}.png${late}`);
    }
  }
  await saved();
} finally { await context.close(); app.kill('SIGTERM'); }
