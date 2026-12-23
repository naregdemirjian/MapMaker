// A planet's land in detail and its colours as one long job (D502, D4020), in the app, every way it can go: one planet; two,
// the second waiting; another map, and another project, opened while the colours are made, then back; stopped; a land and
// colours that fail (on purpose); made finer while its first colours are still on their way. What the line under the map and
// the status bar say is written down, each case "ok" or "BAD". Copy it to e2e/_lands.e2e.ts (never committed there) and run
// it from the repository's folder, after a build (lands of two steps, made quickly; all seven cases some 25 minutes here):
//   OUT=<scratch folder>/lands node --disable-warning=ExperimentalWarning e2e/_lands.e2e.ts
// CASES=one,two,map,project,stop,fail,finer: some of them. PORT=<n>: an address of its own, for two runs at once.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';
const h = new Harness('lands' + (process.env.PORT ?? ''), Number(process.env.PORT ?? 4700)), OUT = process.env.OUT!;
mkdirSync(OUT, { recursive: true });
const only = (process.env.CASES ?? '').split(',').filter(Boolean), want = (n: string) => !only.length || only.includes(n);
const found: string[] = [];
const say = (ok: boolean, what: string) => { found.push(`${ok ? 'ok  ' : 'BAD '} ${what}`); console.log(`  ${ok ? 'ok  ' : 'BAD '} ${what}`); };
try {
  await h.open();
  const { page } = h;
  await page.setViewportSize({ width: 1916, height: 1118 });
  const project = async (name: string) => {
    if (!(await page.getByTestId('project-new').isVisible().catch(() => false))) await page.waitForTimeout(800);
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill(name); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check(); await page.getByTestId('new-map-create').click(); await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.bench.relief.quick(2));
  };
  /** A planet of its own map, its history read; the map open. */
  const planet = async (name: string, seed: number) => {
    await page.evaluate(([name, seed]) => {
      const m = (window as any).__mapmaker, s = m.store, id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, name, { ...m.bench.planet.newDefinition('earthlike', seed), name }));
      s.openMap(id); s.setFlatView(id, 'terrain');
    }, [name, seed] as const);
    await page.getByTestId('relief-make').waitFor({ timeout: 900_000 });
  };
  const openMap = (name: string) => page.evaluate((name) => { const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => (name === 'Earth' ? !/^P/.test(m.name) : m.name === name)); s.openMap(sp.id); }, name);
  /** What the screen says now: the line under the map, the status bar's place for jobs, its notes, the message. */
  const now = () => page.evaluate(() => {
    const t = (id: string) => (document.querySelector(`[data-testid=${id}]`) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? null;
    const s = (window as any).__mapmaker.store;
    return { line: t('relief-making'), jobs: [...document.querySelectorAll('[data-testid=jobs-item]')].map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim()), more: t('jobs-more'), note: t('jobs-note'), toast: [...document.querySelectorAll('[class*=toast]')].map((e) => (e as HTMLElement).innerText?.replace(/\s+/g, ' ').trim()).filter(Boolean)[0] ?? null, ground: [...s.groundStates.values()], make: !!document.querySelector('[data-testid=relief-make]'), map: s.world?.get('map_space', s.spaceId)?.name ?? null };
  });
  /** Everything the line said, from now on. */
  const listen = () => page.evaluate(() => { const w = window as any; clearInterval(w.__li); w.__said = []; w.__li = setInterval(() => { const e = document.querySelector('[data-testid=relief-making]') as HTMLElement | null, v = e?.innerText.replace(/\s+/g, ' ') ?? '-'; if (w.__said[w.__said.length - 1] !== v) w.__said.push(v); }, 60); });
  const said = () => page.evaluate(() => { clearInterval((window as any).__li); return (window as any).__said as string[]; });
  const until = async (what: string, f: () => Promise<boolean>, ms = 240_000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await page.waitForTimeout(80); } console.log(`  (waited in vain: ${what})`); return false; };
  const colouring = () => until('the colouring begun', async () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return [...s.groundStates.values()].includes('making') && s.reliefProgress === null; }));
  const coloured = () => until('the colours there', async () => page.evaluate(() => ![...(window as any).__mapmaker.store.groundStates.values()].includes('making')));

  await h.step('A project', () => project('Lands'));
  if (want('one')) await h.step('One planet, its map in view', async () => {
    await planet('P one', 11); await listen();
    await page.getByTestId('relief-make').click();
    await colouring(); const mid = await now(); await coloured(); await page.waitForTimeout(700);
    const after = await now(), all = await said(), shares = all.filter((l) => l.startsWith('Colouring')).map((l) => Number(/(\d+)%/.exec(l)?.[1] ?? -1));
    console.log(`  while colouring: ${JSON.stringify(mid)}\n  after: ${JSON.stringify(after)}\n  the line's shares while colouring: ${shares.join(' ')}`);
    await page.screenshot({ path: join(OUT, 'one-after.png') });
    say(!!after.toast?.includes('P one ready') && !after.toast.includes('Go to it'), `in view it says so without a button ("${after.toast}")`);
    say(after.line === null && after.jobs.length === 0, 'the line and the status bar are free once the colours are there');
    say(new Set(shares).size > 2 && Math.max(...shares) > 90, `the line counts on while colouring (${Math.min(...shares)} to ${Math.max(...shares)} %)`);
    await page.waitForTimeout(6000); const later = await now(); say(later.line === null && !later.jobs.length, 'and six seconds later');
  });
  if (want('two')) await h.step('Two planets, the second waiting for the first', async () => {
    await planet('P three', 13); await planet('P two', 12);
    await page.getByTestId('relief-make').click(); await page.waitForTimeout(400);
    await openMap('P three'); await page.getByTestId('relief-make').click(); await page.waitForTimeout(300);
    const waits = await page.evaluate(() => (document.querySelector('[data-testid=relief-waiting]') as HTMLElement | null)?.innerText ?? null);
    say(!!waits?.includes('P two'), `the second waits for the first ("${(waits ?? '').slice(0, 60)}")`);
    await colouring(); const both = await now(); console.log(`  the first being coloured, the second's map in view: ${JSON.stringify(both)}`);
    await until('the second land made', async () => page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => m.name === 'P three'); return s.reliefProgress === null && s.reliefNext === null && !!sp; }));
    await coloured(); await page.waitForTimeout(900);
    const three = await now(); await openMap('P two'); await page.waitForTimeout(1500); await coloured(); await page.waitForTimeout(500); const two = await now();
    console.log(`  the second's map: ${JSON.stringify(three)}\n  the first's map: ${JSON.stringify(two)}`);
    await page.screenshot({ path: join(OUT, 'two-after.png') });
    say(three.line === null, 'the second\'s line is gone with its own land'); say(two.line === null, 'the first\'s line is gone with its own land'); say(!two.jobs.length, 'nothing is left in the status bar');
  });
  if (want('map')) await h.step('Another map opened while the colours are made, then back', async () => {
    await planet('P four', 14); await page.getByTestId('relief-make').click(); await colouring(); await openMap('Earth'); await page.waitForTimeout(300);
    const away = await now(); await coloured(); await page.waitForTimeout(700); const end = await now();
    await page.screenshot({ path: join(OUT, 'map-away.png') });
    console.log(`  on the Earth's map, colouring: ${JSON.stringify(away)}\n  on the Earth's map, coloured: ${JSON.stringify(end)}`);
    say(!end.jobs.length && !!end.note?.includes('P four ready'), 'the job ends with a note of its own');
    if (await page.getByTestId('jobs-note-do').isVisible().catch(() => false)) { await page.getByTestId('jobs-note-do').click(); await page.waitForTimeout(1200); }
    const there = await now(); say(there.map === 'P four' && there.line === null && !there.note?.includes('P four'), `"Go to it" opens its map, without the line (${there.map})`);
    await openMap('Earth'); await page.waitForTimeout(600); await openMap('P four'); await page.waitForTimeout(1200); const back = await now(); say(back.line === null && !back.jobs.length, 'back on its map: no line');
  });
  if (want('project')) await h.step('Another project opened while the colours are made, then back', async () => {
    await planet('P five', 15); await page.getByTestId('relief-make').click(); await colouring(); await h.saved();
    await page.evaluate(() => (window as any).__mapmaker.store.closeProject()); await page.waitForTimeout(900); const closed = await now();
    await project('Another'); await page.waitForTimeout(600); const other = await now(); await page.waitForTimeout(45_000); const later = await now();
    await page.screenshot({ path: join(OUT, 'project-other.png') });
    console.log(`  closed: ${JSON.stringify(closed)}\n  in the other: ${JSON.stringify(other)}\n  45 s later: ${JSON.stringify(later)}`);
    say(!other.jobs.length && !later.jobs.length, 'the other project\'s status bar has nothing of it'); say(!other.note && !later.note, 'nor a note that leads nowhere');
    await page.evaluate(() => (window as any).__mapmaker.store.closeProject()); await page.waitForTimeout(900);
    await page.locator('.project-row', { hasText: 'Lands' }).first().dblclick(); await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor(); await openMap('P five'); await page.waitForTimeout(4000); await coloured(); await page.waitForTimeout(900);
    const back = await now(); await page.screenshot({ path: join(OUT, 'project-back.png') }); const has = await page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time); return String(s.coverOf(sp, g)?.key ?? 'none').slice(0, 7); });
    say(back.line === null && !back.jobs.length && has === 'ground:', `back in the first: its land with its colours (${has}), no line`);
  });
  if (want('stop')) await h.step('Stopped, then made after all', async () => {
    await planet('P six', 16); await page.getByTestId('relief-make').click(); await page.getByTestId('relief-stop').waitFor(); await page.waitForTimeout(1500); await page.getByTestId('relief-stop').click(); await page.waitForTimeout(1500);
    const stopped = await now(); console.log(`  stopped: ${JSON.stringify(stopped)}`); say(stopped.line === null && !stopped.jobs.length && stopped.make, 'stopped: the line is gone, the buttons are back');
    await page.getByTestId('relief-make').click(); await colouring(); await coloured(); await page.waitForTimeout(700); const made = await now(); say(made.line === null && !made.jobs.length, 'made after all: the line goes');
  });
  if (want('fail')) await h.step('A land, and its colours, that cannot be made', async () => {
    await page.evaluate(() => { const w = window as any, post = Worker.prototype.postMessage; if (!w.__patched) { w.__patched = true; Worker.prototype.postMessage = function (this: Worker, m: any, ...r: any[]) { return (post as any).call(this, w.__fail && m?.task === w.__fail ? { ...m, task: 'broken-on-purpose' } : m, ...r); }; } });
    await planet('P seven', 17); await page.evaluate(() => { (window as any).__fail = 'reliefTile'; }); await page.getByTestId('relief-make').click();
    await until('the land failed', async () => (await now()).line === null, 60_000); await page.waitForTimeout(500); const a = await now(); console.log(`  the land failed: ${JSON.stringify(a)}`); say(a.line === null && !a.jobs.length && a.make, 'a land that fails: the line is gone, the buttons are back');
    await page.evaluate(() => { (window as any).__fail = 'groundTile'; }); await page.getByTestId('relief-make').click(); await until('the colours failed', async () => page.evaluate(() => [...(window as any).__mapmaker.store.groundStates.values()].includes('failed'))); await page.waitForTimeout(700);
    const b = await now(); console.log(`  the colours failed: ${JSON.stringify(b)}`); await page.screenshot({ path: join(OUT, 'fail-colours.png') }); say(b.line === null && !b.jobs.length, 'colours that fail: the line is gone');
    await page.evaluate(() => { (window as any).__fail = null; });
  });
  if (want('finer')) await h.step('Made finer while its first colours are still on their way', async () => {
    await planet('P eight', 18); await page.getByTestId('relief-make').click(); await colouring(); const can = await page.getByTestId('relief-finer').isVisible().catch(() => false);
    if (can) await page.getByTestId('relief-finer').click(); await page.waitForTimeout(400); const both = await now(); console.log(`  both: ${JSON.stringify(both)}`);
    await until('the finer land made', async () => page.evaluate(() => document.querySelector('[data-testid=relief-ready]')?.getAttribute('data-quality') === 'high'), 580_000); await page.waitForTimeout(500); await coloured(); await page.waitForTimeout(900);
    const end = await now(); console.log(`  after: ${JSON.stringify(end)}`); say(can && end.line === null && !end.jobs.length, 'both lines are gone');
  });
  console.log(found.join('\n'));
  await h.finish();
} catch (e) { console.log(found.join('\n')); await h.finish(e); }
