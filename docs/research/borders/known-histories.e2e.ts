// Well-known histories told plainly: whole countries of today taken and set free on their dates, nothing told about any border,
// the film made with "+ Whole history". So the parent session found in its check of step 8 that a slow step was overtaken by a
// later one of its country, and that the last step of a run crept (both mended: D9031).
//   node --disable-warning=ExperimentalWarning docs/research/borders/known-histories.e2e.ts --story=napoleon|ottomans|soviet|alexander|africa|mongols
//   (after a build; a minute or two each, side by side with a --port= of their own each, ten apart; not 6000, which Chrome refuses)
// It asserts nothing. It prints for every change how long it is on its way on the screen, and how far the borders are behind the
// dates at most; to e2e/output/known-<story>/ go thirty pictures at even moments (--many=30).
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { Harness } from '../../../e2e/harness.ts';
process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const arg = (n: string, o: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? o;
type Act = { on: string; name?: string; by?: string; take?: string[]; free?: string[] };
interface Story { view: [number, number, number]; color?: Record<string, string>; also?: string[]; acts: Act[] }
const STORIES: Record<string, Story> = {
  napoleon: { view: [14, 49, 62], also: ['United Kingdom', 'Sweden', 'Norway', 'Denmark', 'Greece', 'Bulgaria', 'Romania', 'Serbia', 'Turkey', 'Hungary', 'Slovakia', 'Finland', 'Ireland'], acts: [
    { on: '1797-10-17', by: 'France', take: ['Belgium', 'Luxembourg'] }, { on: '1798-02-15', by: 'France', take: ['Switzerland'] }, { on: '1805-05-26', by: 'France', take: ['Italy'] },
    { on: '1806-07-12', by: 'France', take: ['Germany', 'Netherlands'] }, { on: '1807-07-07', by: 'France', take: ['Poland'] }, { on: '1807-11-30', by: 'France', take: ['Portugal'] }, { on: '1808-05-06', by: 'France', take: ['Spain'] },
    { on: '1809-10-14', by: 'France', take: ['Austria', 'Croatia', 'Slovenia'] }, { on: '1812-06-24', by: 'France', take: ['Lithuania', 'Belarus'] },
    { on: '1812-12-14', name: 'The retreat from Russia', free: ['Lithuania', 'Belarus'] }, { on: '1813-06-21', name: 'Spain and Portugal freed', free: ['Spain', 'Portugal'] }, { on: '1813-10-19', name: 'Leipzig', free: ['Germany', 'Poland', 'Netherlands'] }, { on: '1814-04-11', name: 'The end', free: ['Italy', 'Austria', 'Croatia', 'Slovenia', 'Switzerland', 'Belgium', 'Luxembourg'] }] },
  ottomans: { view: [28, 35, 80], also: ['Austria', 'Poland', 'Iran', 'Russia', 'Morocco', 'Spain', 'France', 'Sudan', 'Germany'], acts: [
    { on: '1389-06-15', by: 'Turkey', take: ['Bulgaria', 'Macedonia'] }, { on: '1460-05-29', by: 'Turkey', take: ['Greece'] }, { on: '1459-06-20', by: 'Turkey', take: ['Serbia', 'Kosovo'] }, { on: '1463-06-01', by: 'Turkey', take: ['Bosnia and Herzegovina'] }, { on: '1479-04-25', by: 'Turkey', take: ['Albania'] },
    { on: '1516-08-24', by: 'Turkey', take: ['Syria', 'Lebanon', 'Israel', 'Palestine', 'Jordan'] }, { on: '1517-01-22', by: 'Turkey', take: ['Egypt'] }, { on: '1526-08-29', by: 'Turkey', take: ['Hungary'] }, { on: '1534-12-04', by: 'Turkey', take: ['Iraq'] }, { on: '1541-08-01', by: 'Turkey', take: ['Romania', 'Moldova'] }, { on: '1551-08-15', by: 'Turkey', take: ['Libya'] }, { on: '1574-09-13', by: 'Turkey', take: ['Tunisia'] },
    { on: '1699-01-26', name: 'Karlowitz', free: ['Hungary'] }, { on: '1830-02-03', name: 'Greece free', free: ['Greece'] }, { on: '1878-07-13', name: 'Berlin', free: ['Serbia', 'Romania', 'Moldova', 'Bosnia and Herzegovina'] }, { on: '1908-10-05', name: 'Bulgaria free', free: ['Bulgaria'] }, { on: '1912-11-28', name: 'The Balkan war', free: ['Albania', 'Macedonia', 'Kosovo'] }, { on: '1918-10-30', name: 'The end', free: ['Syria', 'Lebanon', 'Israel', 'Palestine', 'Jordan', 'Iraq', 'Egypt', 'Libya', 'Tunisia'] }] },
  soviet: { view: [55, 52, 130], also: ['Poland', 'Finland', 'Turkey', 'Iran', 'Afghanistan', 'China', 'Mongolia', 'Romania', 'Sweden', 'Norway', 'Germany'], acts: [
    { on: '1920-04-28', by: 'Russia', take: ['Azerbaijan'] }, { on: '1920-12-02', by: 'Russia', take: ['Armenia'] }, { on: '1921-02-25', by: 'Russia', take: ['Georgia'] }, { on: '1922-12-30', by: 'Russia', take: ['Ukraine', 'Belarus'] }, { on: '1924-10-27', by: 'Russia', take: ['Kazakhstan', 'Uzbekistan', 'Turkmenistan', 'Tajikistan', 'Kyrgyzstan'] }, { on: '1940-06-17', by: 'Russia', take: ['Estonia', 'Latvia', 'Lithuania', 'Moldova'] },
    { on: '1990-03-11', name: 'Lithuania leaves', free: ['Lithuania'] }, { on: '1991-08-21', name: 'The Baltic states', free: ['Estonia', 'Latvia'] }, { on: '1991-12-26', name: 'The end of the Union', free: ['Ukraine', 'Belarus', 'Moldova', 'Georgia', 'Armenia', 'Azerbaijan', 'Kazakhstan', 'Uzbekistan', 'Turkmenistan', 'Tajikistan', 'Kyrgyzstan'] }] },
  alexander: { view: [45, 32, 75], also: ['Bulgaria', 'Romania', 'India', 'Italy', 'Saudi Arabia', 'Russia', 'Kazakhstan', 'Yemen', 'Oman'], acts: [
    { on: '-334-05-01', by: 'Greece', take: ['Turkey'] }, { on: '-332-07-01', by: 'Greece', take: ['Syria', 'Lebanon', 'Israel', 'Palestine', 'Jordan'] }, { on: '-331-01-01', by: 'Greece', take: ['Egypt'] }, { on: '-331-10-01', by: 'Greece', take: ['Iraq'] }, { on: '-330-07-01', by: 'Greece', take: ['Iran'] }, { on: '-329-05-01', by: 'Greece', take: ['Afghanistan', 'Turkmenistan', 'Uzbekistan', 'Tajikistan'] }, { on: '-326-05-01', by: 'Greece', take: ['Pakistan'] },
    { on: '-323-06-10', name: 'Ptolemy', by: 'Egypt', take: ['Israel', 'Palestine', 'Lebanon'], free: ['Egypt'] }, { on: '-312-05-01', name: 'Seleucus', by: 'Iraq', take: ['Iran', 'Syria', 'Afghanistan', 'Turkmenistan', 'Uzbekistan', 'Tajikistan', 'Pakistan'], free: ['Iraq'] }, { on: '-301-07-01', name: 'Ipsus', free: ['Turkey'] }] },
  africa: { view: [15, 5, 100], also: ['Spain', 'Italy', 'Saudi Arabia', 'Ethiopia', 'Liberia', 'Egypt', 'South Africa', 'Sudan', 'Libya', 'Germany'], acts: [
    { on: '1900-01-01', by: 'France', take: ['Algeria', 'Tunisia', 'Morocco', 'Senegal', 'Guinea', 'Mali', 'Ivory Coast', 'Burkina Faso', 'Niger', 'Chad', 'Central African Republic', 'Congo', 'Gabon', 'Cameroon', 'Benin', 'Togo', 'Mauritania', 'Madagascar'] }, { on: '1902-01-01', by: 'United Kingdom', take: ['Nigeria', 'Ghana', 'Sierra Leone', 'Kenya', 'Uganda', 'Zambia', 'Zimbabwe', 'Botswana', 'Malawi', 'Tanzania'] }, { on: '1908-11-15', by: 'Belgium', take: ['Democratic Republic of the Congo', 'Rwanda', 'Burundi'] }, { on: '1910-01-01', by: 'Portugal', take: ['Angola', 'Mozambique'] },
    { on: '1956-03-02', name: 'Morocco, Tunisia', free: ['Morocco', 'Tunisia'] }, { on: '1957-03-06', name: 'Ghana', free: ['Ghana'] }, { on: '1958-10-02', name: 'Guinea', free: ['Guinea'] }, { on: '1960-06-30', name: 'The year of Africa', free: ['Senegal', 'Mali', 'Ivory Coast', 'Burkina Faso', 'Niger', 'Chad', 'Central African Republic', 'Congo', 'Gabon', 'Cameroon', 'Benin', 'Togo', 'Mauritania', 'Madagascar', 'Democratic Republic of the Congo', 'Nigeria'] }, { on: '1962-07-05', name: 'Algeria', free: ['Algeria', 'Rwanda', 'Burundi', 'Uganda', 'Sierra Leone', 'Tanzania'] }, { on: '1964-07-06', name: 'East Africa', free: ['Kenya', 'Zambia', 'Malawi'] }, { on: '1975-06-25', name: 'Angola, Mozambique', free: ['Angola', 'Mozambique'] }, { on: '1980-04-18', name: 'Zimbabwe', free: ['Zimbabwe', 'Botswana'] }] },
  mongols: { view: [75, 45, 130], also: ['India', 'Japan', 'Finland', 'Germany', 'Vietnam', 'Thailand', 'Saudi Arabia', 'Turkey', 'Romania', 'Sweden'], acts: [
    { on: '1211-03-01', by: 'Mongolia', take: ['China'] }, { on: '1218-06-01', by: 'Mongolia', take: ['Kazakhstan', 'Kyrgyzstan'] }, { on: '1220-02-01', by: 'Mongolia', take: ['Uzbekistan', 'Tajikistan', 'Turkmenistan'] }, { on: '1221-05-01', by: 'Mongolia', take: ['Afghanistan', 'Iran'] }, { on: '1231-08-01', by: 'Mongolia', take: ['North Korea', 'South Korea'] }, { on: '1236-10-01', by: 'Mongolia', take: ['Russia', 'Georgia', 'Armenia', 'Azerbaijan'] }, { on: '1240-12-06', by: 'Mongolia', take: ['Ukraine', 'Belarus'] }, { on: '1241-04-09', by: 'Mongolia', take: ['Poland', 'Hungary'] }, { on: '1242-05-01', name: 'Back from Europe', free: ['Poland', 'Hungary'] }, { on: '1258-02-10', by: 'Mongolia', take: ['Iraq', 'Syria'] },
    { on: '1294-02-18', name: 'Four khanates', by: 'Russia', take: ['Ukraine', 'Belarus', 'Kazakhstan'], free: ['Russia'] }, { on: '1295-01-01', name: 'The Ilkhanate', by: 'Iran', take: ['Iraq', 'Syria', 'Georgia', 'Armenia', 'Azerbaijan', 'Turkmenistan'], free: ['Iran'] }, { on: '1368-09-14', name: 'The Ming', free: ['China', 'North Korea', 'South Korea'] }] },
};
const which = arg('story', 'napoleon'), story = STORIES[which];
if (!story) throw new Error(`--story= is one of ${Object.keys(STORIES).join(', ')}`);
const day = (s: string): [number, number, number] => { const m = /^(-?\d+)-(\d+)-(\d+)$/.exec(s)!; const y = Number(m[1]); return [y < 0 ? y + 1 : y, Number(m[2]), Number(m[3])]; };
const names = [...new Set([...story.acts.flatMap((a) => [a.by ?? '', ...(a.take ?? []), ...(a.free ?? [])]), ...(story.also ?? [])])].filter(Boolean);
const h = new Harness(`known-${which}`, Number(arg('port', '5830')));
try {
  await h.open();
  const { page } = h;
  await h.step(`Countries, and a history: ${which}`, async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(which);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'add-countries' }));
    await page.getByTestId('add-countries').waitFor();
    const missing: string[] = [];
    for (const n of names) {
      await page.getByTestId('country-search').fill(n);
      const box = page.getByTestId(`country-${n}`), tick = box.locator('input[type=checkbox]');
      try { await box.waitFor({ timeout: 1500 }); } catch { missing.push(n); continue; }
      if (await tick.count()) await tick.first().check(); else await box.check();
    }
    if (missing.length) console.log('\n  not in the list:', missing.join(', '));
    await page.getByTestId('country-search').fill('');
    await page.getByTestId('add-countries-go').click();
    await page.getByTestId('add-countries').waitFor({ state: 'detached', timeout: 60000 });
    await page.evaluate(({ acts, missing }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, D = ([year, month, day]: number[]) => B.gregorian.fromCivil({ year, month, day }), sp = { spaceId: s.spaceId, layerId: s.layerId };
      const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id, own = new Map<string, number[]>(), has = (n: string) => !missing.includes(n);
      for (const [face, st] of s.engine.partitionState(s.spaceId, s.layerId, D(acts[0].date.map((v: number, i: number) => (i ? v : v - 1))))) if (st.value) (own.get(st.value) ?? own.set(st.value, []).get(st.value)!).push(face);
      for (const a of acts) {
        const e = s.execute((w: any) => B.commands.createEvent(w, { name: a.name ?? `${a.by}: ${a.take?.[0]}`, start: D(a.date), end: null }));
        for (const f of (a.free ?? []).filter(has)) s.execute((w: any, en: any) => B.commands.assignFaces(w, en, { ...sp, leaves: own.get(id(f)), value: id(f), mode: { kind: 'new', eventId: e }, transition: null }));
        for (const f of (a.take ?? []).filter(has)) s.execute((w: any, en: any) => B.commands.assignFaces(w, en, { ...sp, leaves: own.get(id(f)), value: id(a.by!), mode: { kind: 'new', eventId: e }, transition: null }));
      }
      s.set({ selection: null, multi: null });
      (window as any).__own = own;
    }, { acts: story.acts.map((a) => ({ ...a, date: day(a.on) })), missing });
    await page.waitForTimeout(500);
  });
  await h.step('The film of the whole history', async () => {
    await page.getByTestId('studio-present').click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: '+ Whole history' }).first().click();
    await page.waitForTimeout(700);
    const got = await page.evaluate(async ({ view, many }) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, st = JSON.parse(s.world.get('sequence', s.shotId).settings), W = 640, H = 430;
      const cam = { lon: view[0], lat: view[1], zoom: Math.log2(360 / view[2]), rotation: 0, projection: 'equirectangular' };
      const f = { ...st, width: W, height: H, camera: st.camera.map((k: any) => ({ ...k, camera: { ...k.camera, ...cam } })) };
      const r = new B.MapRenderer(), c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, def = { ...B.PASS_DEFS.find((d: any) => d.name === 'all') };
      r.quality = { ...B.EXPORT_QUALITY }; r.caching = 'off';
      const ent = new Map(s.world.all('entity').map((e: any) => [e.id, e.name])), of = new Map<string, string>(), ev = new Map(s.world.all('event').map((e: any) => [e.id, e.name])), was = new Map<number, string>();
      for (const [who, faces] of (window as any).__own as Map<string, number[]>) for (const q of faces) was.set(q, ent.get(who) as string);
      const on: Record<string, [number, number]> = {}, out: string[] = [], behind: number[] = [];
      const every = Math.max(1, Math.floor(st.frames / many));
      for (let n = 0; n < st.frames; n++) {
        B.renderFrame(x, r, s.world, s.engine, f, n, def, W, H, s.basemap);
        behind.push(r.lastBehind);
        for (const q of r.lastMoves) {
          const e: any = s.world.get('effect', q.effectId); if (!e) continue;
          let name = of.get(q.effectId);
          if (!name) { const i = JSON.parse(e.intent ?? '{}'), faces = i.leaves ?? i.faces ?? []; name = `${ev.get(e.event_id)}: ${was.get(faces[0]) ?? ent.get(i.from) ?? ''} to ${ent.get(q.value) ?? ent.get(i.value) ?? ent.get(i.to) ?? '?'} [${q.effectId.slice(-4)}]`; of.set(q.effectId, name); }
          if (q.progress > 0 && q.progress < 1) { const l = (on[name] ??= [n / f.fps, 0]); l[1] = n / f.fps; }
        }
        if (n % every === 0 && out.length < many) { const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); out.push(btoa(t)); }
      }
      return { on, out, frames: st.frames, fps: st.fps, every, behind: Math.max(...behind) };
    }, { view: story.view, many: Number(arg('many', '30')) });
    console.log(`\n  ${got.frames} pictures, ${(got.frames / got.fps).toFixed(1)} s; at most ${got.behind.toFixed(2)} s behind`);
    for (const [k, v] of Object.entries(got.on)) console.log(`  ${k.padEnd(60)} ${v[0].toFixed(2)} to ${v[1].toFixed(2)} s: ${(v[1] - v[0] + 1 / 24).toFixed(2)}`);
    for (const [i, g] of got.out.entries()) writeFileSync(join(h.out, `p-${String(i * got.every).padStart(4, '0')}.png`), Buffer.from(g, 'base64'));
  });
} catch (e) { await h.finish(e); process.exit(); }
await h.finish();
