// What land on its way wears (D9027): small worlds whose land changes hands in the ways it can, each filmed picture by
// picture in every look a country can have, and three things asked of each film:
//   jump    nothing jumps: a picture's change beside that of the pictures round it (plain colours: under 2)
//   whose   the land a front has reached wears its new owner's look, and what it had is gone: the share of places well inside
//           a country's land (as the film in plain colours has it) that have another's picture (the pictures say by their
//           colours whose they are), or in the other looks a colour that country's land never has at rest (not asked of
//           `shine`, a light that wanders: its colours at rest are others from moment to moment)
//   kept    pictures drawn one after the other, only what has changed drawn anew, are those drawn each from nothing: the
//           share of places that differ (in brackets: how many pictures were drawn anew in less than half); and the last
//           picture stepped to straight from the first, as a date is (a `+` there: only a part of it was drawn anew)
//   node --disable-warning=ExperimentalWarning e2e/border-looks.e2e.ts          after a build, some ten minutes
//   ... --part=2/3                      a third of the looks (`border-all.mjs --only=looks`: sevenths, side by side)
//   ... --only=pictures,gradient        some of the looks;  --scene=beneath: some of the worlds (a word of its name)
//   ... --table                         the numbers alone, held to nothing (to run on an older build)
//   ... --sheet                         also a sheet of pictures for each look;  --sheet=4-15: of those pictures, one by one
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';
import { EFFECT_KINDS, firstEffect } from '../src/render-engine/country-look.ts';

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const table = process.argv.includes('--table'), sheets = process.argv.some((a) => a.startsWith('--sheet')), [from, to] = (arg('sheet') ?? '0-0').split('-').map(Number), word = arg('scene')?.toLowerCase();
const LOOKS = ['plain', 'pictures', 'pictures whole', 'half', 'hatch', 'cross', 'dots', 'soft pictures', 'soft gradient', 'faded pictures', ...EFFECT_KINDS];
const [part, parts] = (arg('part') ?? '1/1').split('/').map(Number), only = arg('only')?.split(',');
const looks = LOOKS.filter((l, i) => (only ? only.includes(l) : i % parts === part - 1));
/** The most each may be. (A picture says whose it is to the point: even a line across a flag counts.) */
const MARK = { jump: 3, whose: (look: string) => (look.includes('pictures') ? 0.0005 : 0.004), kept: 0.002 };

type Box = [west: number, south: number, east: number, north: number];
interface Change { at: number; owner: string; land: Box[]; /** Told to take so many days. */ takes?: number }
interface World { name: string; start: Array<{ owner: string; land: Box[] }>; changes: Change[] }
const W: Box = [0, 0, 4, 5], E: Box = [10, 0, 12, 5];
const WORLDS: World[] = [
  { name: 'Taken whole', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 10, 5]] }, { owner: 'E', land: [E] }], changes: [{ at: 0, owner: 'W', land: [[4, 0, 10, 5]] }] },
  { name: 'A part taken', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 10, 7]] }], changes: [{ at: 0, owner: 'W', land: [[4, 3, 7, 7]] }] },
  { name: 'Set free, having held nothing', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 12, 5]] }], changes: [{ at: 0, owner: 'S', land: [[5.5, 1, 9.5, 4]] }] },
  { name: 'Two fronts into one', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 10, 5]] }, { owner: 'E', land: [E] }], changes: [{ at: 0, owner: 'W', land: [[4, 0, 7, 5]] }, { at: 0, owner: 'E', land: [[7, 0, 10, 5]] }] },
  { name: 'A quick one beneath a longer', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 10, 5]] }, { owner: 'E', land: [E] }], changes: [{ at: 0, owner: 'W', land: [[4, 0, 10, 5]], takes: 240 }, { at: 100, owner: 'E', land: [[6.5, 0, 10, 5]] }] },
  { name: 'In several pieces', start: [{ owner: 'W', land: [W, [1, 6, 2.5, 7]] }, { owner: 'M', land: [[4, 0, 8, 5], [10, 1, 12, 4]] }], changes: [{ at: 0, owner: 'W', land: [[10, 1, 12, 4]] }, { at: 60, owner: 'W', land: [[4, 0, 6, 5]] }] },
  { name: 'Step by step', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 12, 5]] }], changes: [4, 5.5, 7, 8.5].map((x, i) => ({ at: 40 * i, owner: 'W', land: [[x, 0, x + 1.5, 5]] as Box[] })) },
  { name: 'Let go, to nobody', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 12, 5]] }], changes: [{ at: 0, owner: '', land: [[7, 0, 12, 5]] }] },
  { name: 'Taken, and some won back', start: [{ owner: 'W', land: [W] }, { owner: 'M', land: [[4, 0, 12, 5]] }], changes: [{ at: 0, owner: 'W', land: [[4, 0, 9, 5]] }, { at: 75, owner: 'M', land: [[6, 0, 9, 5]] }] },
];
const OWNERS: Record<string, string> = { W: '#c0392b', M: '#2e86c1', E: '#27ae60', S: '#8e44ad' };

interface Row { world: string; look: string; jump: number; jumpAt: number; whose: number; whoseAt: number; kept: number; keptAt: number; inPart: number; stepped: number; pictures: string[] }
const h = new Harness(`border-looks${arg('part') ? `-${part}` : ''}${only ? `-${only.join('-').replace(/\W+/g, '-')}` : ''}`, 5700 + 20 * part + Number(process.env.MAPMAKER_E2E_PORT_ADD ?? 0));
const rows: Row[] = [];
try {
  await h.open();
  const { page } = h;
  await h.step('The worlds', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Looks on the way');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(({ worlds, OWNERS }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, exec = (f: (w: any, e: any) => any) => s.execute(f), at = (day: number) => ({ day, ms: 0 });
      const base = B.gregorian.fromCivil({ year: 1900, month: 1, day: 1 }).day, built: any[] = [];
      worlds.forEach((sc: any, i: number) => {
        const lon0 = -150 + (i % 4) * 30, lat0 = [-30, 10, -10][Math.floor(i / 4)], first = base + 3650 * i, ids: Record<string, string> = {};
        // (Every half degree a point: a border along a parallel is one on the globe too.)
        const ring = ([x0, y0, x1, y1]: number[]) => { const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], out: any[] = []; for (let k = 0; k < 4; k++) { const [a, b] = c[k], [p, q] = c[(k + 1) % 4], n = Math.max(1, Math.ceil(Math.hypot(p - a, q - b) / 0.5)); for (let j = 0; j < n; j++) out.push(B.lonLatToVec(lon0 + a + ((p - a) * j) / n, lat0 + b + ((q - b) * j) / n)); } return out; };
        for (const o of new Set([...sc.start, ...sc.changes].map((x: any) => x.owner).filter(Boolean)) as Set<string>) ids[o] = exec((w) => B.commands.createEntity(w, { type_id: 'polity', name: `${o} ${i}`, color: OWNERS[o] }));
        for (const st of sc.start) exec((w, e) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, rings: st.land.map(ring), value: ids[st.owner], snap: 1e-7, mode: { kind: 'correct', t: { day: -Infinity, ms: 0 } }, transition: null }));
        for (const c of sc.changes) {
          const eventId = exec((w) => B.commands.createEvent(w, { name: `${sc.name}, day ${c.at}`, start: at(first + c.at), end: null }));
          exec((w, e) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, rings: c.land.map(ring), value: ids[c.owner] ?? null, snap: 1e-7, mode: { kind: 'new', eventId }, transition: c.takes ? { style: 'border', easing: 'smooth', inTurn: true, for: { n: c.takes, unit: 'day' } } : null }));
        }
        built.push({ lon0, lat0, first, ids, last: Math.max(...sc.changes.map((c: any) => c.at + (c.takes ?? 0))) });
      });
      (window as any).__worlds = built;
    }, { worlds: WORLDS, OWNERS });
  });

  for (const look of looks) await h.step(look, async () => {
    const kind = look.replace(/^(soft|faded) /, ''), effects = (EFFECT_KINDS as string[]).includes(kind) ? [firstEffect(kind as (typeof EFFECT_KINDS)[number], 'layer', '#5b7fb8')] : [];
    const got = await page.evaluate(async ({ worlds, word, look, kind, effects, sheets, from, to }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, exec = (f: (w: any, e: any) => any) => s.execute(f), K = 50, W = 13 * K, H = 8 * K, N = W * H, CODES: Record<string, number> = { W: 10, M: 90, E: 170, S: 250 };
      const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, fills = { ...B.PASS_DEFS.find((d: any) => d.name === 'fills') };
      // What everyone wears.
      const wear = () => {
        exec((w) => B.commands.setLayerEffects(w, s.layerId, { elevation: 0, opacity: kind === 'half' ? 0.45 : 1, blend: 'normal', effects }));
        exec((w) => B.commands.setLayerFill(w, s.layerId, ['hatch', 'cross', 'dots'].includes(kind) ? kind : 'solid'));
      };
      wear();
      const pictures = kind.startsWith('pictures'), asset: Record<string, string> = {}, fillOf = (o: string) => (pictures ? { kind: 'image', asset: asset[o], fit: 'fill', ...(kind === 'pictures whole' ? { pieces: 'whole' } : {}) } : null);
      for (const [o, code] of Object.entries(CODES)) {
        // A picture whose red says how far east on it a place lies, its green how far south, its blue whose it is: a drawing
        // (SVG), as the flags are, whose own edges are soft.
        asset[o] = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100" width="150" height="100"><defs><linearGradient id="a"><stop offset="0" stop-color="rgb(0,0,${code})"/><stop offset="1" stop-color="rgb(255,0,${code})"/></linearGradient><linearGradient id="b" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0f0"/></linearGradient></defs><path fill="url(#a)" d="M0 0h150v100H0z"/><path fill="url(#b)" style="mix-blend-mode:screen" d="M0 0h150v100H0z"/></svg>`)}`;
      }
      const out: any[] = [];
      for (const [i, sc] of (worlds as any[]).entries()) {
        if (word && !sc.name.toLowerCase().includes(word)) continue;
        const b = (window as any).__worlds[i], names = Object.keys(b.ids), cam = { lon: b.lon0 + 6, lat: b.lat0 + 3.2, zoom: Math.log2((360 * K) / W), rotation: 0, projection: 'equirectangular' };
        for (const o of names) exec((w) => B.commands.setEntityStyle(w, b.ids[o], { fill: fillOf(o) }));
        // (Some thirty days before the first and after the last; four months a second.)
        const days = b.last + 90, frames = Math.round((days / 120) * 24) + 40, shot = B.defaultShot(s.spaceId, cam, { day: b.first - 30, ms: 0 }, { day: b.first - 30 + days + 200, ms: 0 }, 24, frames / 24);
        shot.width = W; shot.height = H; shot.overlays = [];
        shot.transitions = { ...shot.transitions, mode: 'all', style: look.startsWith('faded') ? 'fade' : 'border', timing: 'seconds', seconds: 1.2, easing: 'smooth', front: { show: false, color: '#ffe9a6', width: 2, glow: 0 }, look: 'clean', roughness: 0, soft: look.startsWith('soft') ? 0.8 : 0, wake: 0, terrain: 0 };
        // (The land away from the maps' own coast: nothing is cut to it.)
        const read = (): Uint8ClampedArray => { const d = cx.getImageData(0, 0, W, H).data; for (let q = 0; q < d.length; q += 4) { const a = d[q + 3] / 255; d[q] = d[q] * a + 128 * (1 - a); d[q + 1] = d[q + 1] * a + 128 * (1 - a); d[q + 2] = d[q + 2] * a + 128 * (1 - a); } return d; };
        const film = (r: any, sh: any, n: number) => { cx.clearRect(0, 0, W, H); B.renderFrame(cx, r, s.world, s.engine, sh, n, fills, W, H, null); return read(); };
        const make = (kept: boolean) => { const r = new B.MapRenderer(); r.quality = { ...B.EXPORT_QUALITY }; if (!kept) r.caching = 'off'; return r; };
        const alone = make(false), kept = make(true);
        film(alone, shot, 0); await new Promise((ok) => setTimeout(ok, pictures ? 300 : 30));
        // Whose land it is: the same film in plain colours (kept for the looks that come after).
        const how = `${i}|${look.replace(/^(soft|faded)?.*$/, '$1')}`, known = ((window as any).__owners ??= new Map()) as Map<string, Uint8Array[]>, owner: Uint8Array[] = known.get(how) ?? [];
        if (!owner.length) {
          known.set(how, owner);
          exec((w) => B.commands.setLayerEffects(w, s.layerId, { elevation: 0, opacity: 1, blend: 'normal', effects: [] })); exec((w) => B.commands.setLayerFill(w, s.layerId, 'solid'));
          for (const o of names) exec((w) => B.commands.setEntityStyle(w, b.ids[o], { fill: null }));
          // (Each one's colour as it is drawn: in the middle of its land at the start, or, having none then, of what it is given, at the end.)
          const plain = make(false), at0 = film(plain, shot, 0).slice(), at1 = film(plain, shot, shot.frames - 1).slice();
          const rgb = names.map((o) => { const mine = sc.start.find((x: any) => x.owner === o), [x0, y0, x1, y1] = (mine ?? sc.changes.find((x: any) => x.owner === o)).land[0], q = (Math.floor(H / 2 - ((y0 + y1) / 2 - 3.2) * K) * W + Math.floor(W / 2 + ((x0 + x1) / 2 - 6) * K)) * 4; return [...(mine ? at0 : at1).slice(q, q + 3)]; });
          for (let n = 0; n < shot.frames; n++) { const d = film(plain, shot, n), w = new Uint8Array(N).fill(255); for (let p = 0, q = 0; p < N; p++, q += 4) for (let j = 0; j < rgb.length; j++) if (Math.abs(d[q] - rgb[j][0]) + Math.abs(d[q + 1] - rgb[j][1]) + Math.abs(d[q + 2] - rgb[j][2]) < 12) w[p] = j; owner.push(w); }
          wear(); for (const o of names) exec((w) => B.commands.setEntityStyle(w, b.ids[o], { fill: fillOf(o) }));
        }
        /** The places well inside a country's land: all round them, so far, is its own. */
        const DEEP = pictures ? 3 : 14, inside = (w: Uint8Array): number[] => {
          const across = new Uint8Array(N), l: number[] = [];
          for (let y = 0; y < H; y++) for (let x = 0, run = 0; x < W; x++) { const p = y * W + x; run = w[p] === 255 ? 0 : x && w[p] === w[p - 1] ? run + 1 : 1; if (run > 2 * DEEP) across[p - DEEP] = 1; }
          for (let x = 0; x < W; x++) for (let y = 0, run = 0; y < H; y++) { const p = y * W + x; run = !across[p] ? 0 : y && w[p] === w[p - W] ? run + 1 : 1; if (run > 2 * DEEP) l.push(p - DEEP * W); }
          return l;
        };
        /** The colours each country's land has at rest: the least and the most of red, green and blue. */
        const range = names.map(() => [255, 255, 255, 0, 0, 0]);
        if (!pictures) for (const n of [0, shot.frames - 1]) { const d = film(alone, shot, n); for (const p of inside(owner[n])) { const r = range[owner[n][p]]; for (let c = 0; c < 3; c++) { r[c] = Math.min(r[c], d[p * 4 + c]); r[c + 3] = Math.max(r[c + 3], d[p * 4 + c]); } } }
        // (A picture's blue as it is seen: the layer may be a little see-through.)
        const seen = pictures ? (() => { film(alone, shot, 0); const p = inside(owner[0])[0], a = cx.getImageData(p % W, Math.floor(p / W), 1, 1).data[3] / 255; return names.map((o) => CODES[o] * a + 128 * (1 - a)); })() : [];
        const change: number[] = [], far = (a: Uint8ClampedArray, z: Uint8ClampedArray, q: number) => Math.abs(a[q] - z[q]) + Math.abs(a[q + 1] - z[q + 1]) + Math.abs(a[q + 2] - z[q + 2]);
        let before: Uint8ClampedArray | null = null, whose = 0, whoseAt = -1, asked = 0, off = 0, offAt = -1, inPart = 0, stepped = 0;
        const shown: string[] = [];
        for (let n = 0; n < shot.frames; n++) {
          const d = film(alone, shot, n);
          if (sheets && (to ? n >= from && n <= to : n % Math.max(1, Math.round(shot.frames / 11)) === 0)) { const png = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let k = 0; k < png.length; k += 8192) t += String.fromCharCode(...png.subarray(k, k + 8192)); shown.push(btoa(t)); }
          if (before) { let k = 0; for (let q = 0; q < d.length; q += 4) if (far(d, before, q) > 60) k++; change.push(k); }
          const all = inside(owner[n]);
          let bad = 0;
          if (kind !== 'shine') for (const p of all) { const o = owner[n][p], q = p * 4, r = range[o]; if (pictures ? Math.abs(d[q + 2] - seen[o]) > (look.startsWith('faded') ? 25 : 7) : [0, 1, 2].some((c) => d[q + c] < r[c] - 14 || d[q + c] > r[c + 3] + 14)) bad++; }
          asked += all.length;
          if (all.length && bad / all.length > whose) { whose = bad / all.length; whoseAt = n; }
          const e = film(kept, shot, n);
          if (kept.lastParts['territory:f'] === 'renewed' && kept.lastRedraw.renew < 0.5) inPart++;
          let k = 0;
          for (let q = 0; q < d.length; q += 4) if (far(d, e, q) > 30) k++;
          if (k > off) { off = k; offAt = n; }
          before = d;
        }
        // From the first straight to the last, as when a date is stepped to: what the change did not touch is kept.
        const step = make(true); step.caching = 'always';
        film(step, shot, 0);
        const z = film(step, shot, shot.frames - 1);
        let k = 0;
        for (let q = 0; q < z.length; q += 4) if (far(before!, z, q) > 30) k++;
        if (k > off) { off = k; offAt = shot.frames; }
        if (step.lastRedraw.patch < 0.5) stepped++;
        if (asked < 0.1 * N * shot.frames) throw new Error(`${sc.name}: whose land it is was told in only ${asked} places`);
        const round = (j: number) => { const near = [j - 2, j - 1, j + 1, j + 2].filter((q) => q >= 0 && q < change.length).map((q) => change[q]); return near.reduce((a, q) => a + q, 0) / near.length; };
        let jump = 0, jumpAt = -1;
        change.forEach((k, j) => { const v = k / Math.max(0.002 * N, round(j)); if (v > jump) { jump = v; jumpAt = j + 1; } });
        for (const o of names) exec((w) => B.commands.setEntityStyle(w, b.ids[o], { fill: null }));
        out.push({ world: sc.name, jump, jumpAt, whose, whoseAt, kept: off / N, keptAt: offAt, inPart, stepped, pictures: shown });
        await new Promise((ok) => setTimeout(ok, 0));
      }
      return out;
    }, { worlds: WORLDS, word, look, kind, effects, sheets, from, to });
    for (const r of got) rows.push({ ...r, look });
    if (sheets) {
      const png = await page.evaluate(async (all) => {
        const w = 260, hh = 160, cols = 12, c = new OffscreenCanvas(cols * (w + 3), all.length * (hh + 18)), x = c.getContext('2d') as OffscreenCanvasRenderingContext2D;
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.font = '12px sans-serif'; x.textBaseline = 'top';
        for (const [j, r] of all.entries()) { x.fillText(r.world, 2, j * (hh + 18) + 2); for (const [k, p] of r.pictures.slice(0, cols).entries()) { const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${p}`)).blob()); x.fillStyle = '#ccd'; x.fillRect(k * (w + 3), j * (hh + 18) + 15, w, hh); x.drawImage(im, k * (w + 3), j * (hh + 18) + 15, w, hh); x.fillStyle = '#000'; } }
        const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let k = 0; k < bytes.length; k += 8192) t += String.fromCharCode(...bytes.subarray(k, k + 8192));
        return btoa(t);
      }, got);
      writeFileSync(join(h.out, `${look.replace(/\W+/g, '-')}.png`), Buffer.from(png, 'base64'));
    }
    const mine = rows.filter((r) => r.look === look), of = (r: Row) => [r.jump >= MARK.jump ? `jumps ${r.jump.toFixed(1)} times (picture ${r.jumpAt})` : '', r.whose > MARK.whose(r.look) ? `${(100 * r.whose).toFixed(2)} % of the land wears another look than its owner's (picture ${r.whoseAt})` : '', r.kept > MARK.kept ? `${(100 * r.kept).toFixed(2)} % of the kept picture is another than drawn from nothing (picture ${r.keptAt})` : ''].filter(Boolean).join('; ');
    console.log(`\n  ${look.padEnd(16)}${mine.map((r) => `${r.jump.toFixed(1)}/${(100 * r.whose).toFixed(2)}/${(100 * r.kept).toFixed(2)} (${r.inPart}${r.stepped ? '+' : ''})`.padEnd(19)).join('')}`);
    const bad = mine.filter((r) => of(r)).map((r) => `${r.world}: ${of(r)}`);
    if (bad.length) { if (table) console.log(`    ${bad.join('\n    ')}`); else throw new Error(bad.join('\n')); }
  });
  await h.step('Drawn', async () => { console.log(`\n  (each: jump / whose, % / kept, % (pictures of which less than half was drawn anew)) ${WORLDS.filter((w) => !word || w.name.toLowerCase().includes(word)).map((w) => w.name).join(' · ')}`); });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
