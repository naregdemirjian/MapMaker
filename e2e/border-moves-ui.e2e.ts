// Border moves, worked with by hand (D9005; docs/research/borders/PLAN.md, section 6). The area's kept test of the
// user's own example, with the real pointer at the user's window size: two changes recorded on one day; a click on
// the border of the one that takes longer; "Later by 2 months"; by the record and by the picture it arrives two
// months later and the other is untouched; the keeping unticked and ticked; Undo. Then the strip, the change's
// panel, an older change's switch, several changes at once.
// Second part (D9008): every switch, tried with the real pointer on its real control, its effect read from the picture
// on the map while History really plays, or from a film's frames: the map's (Properties, nothing chosen), the film's
// (Transitions and Timing), an older film's and an older map's; Undo; and all of them kept in a project closed and opened again.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning e2e/border-moves-ui.e2e.ts
//   ... --part=hand | --part=map | --part=films     the first part alone; of the second, the map's switches, or the
//                                                  films' and what was made before (they stand apart: all three can run side by side)
// Pictures (the real window) are written to e2e/output/border-moves-ui/ (of one part: border-moves-ui-<part>/).
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Harness, decodePNG } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7), PARTS = ['hand', 'map', 'films'];
if (part && !PARTS.includes(part)) throw new Error(`--part= is one of ${PARTS.join(', ')}`);
const h = new Harness(part ? `border-moves-ui-${part}` : 'border-moves-ui', 4471 + Math.max(0, PARTS.indexOf(part ?? '')));
type P = [number, number];

try {
  await h.open();
  if (!part || part === 'hand') await byHand();
  if (part !== 'hand') await switches(part !== 'films', part !== 'map');
  assert.deepEqual(h.pageErrors, [], 'no errors in the page');
  console.log(`\n${h.results.filter((r) => r.ok).length} of ${h.results.length} steps passed. Pictures: ${h.out}`);
  if (h.results.some((r) => !r.ok)) process.exitCode = 1;
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await h.browser?.close().catch(() => undefined);
  await h.stopServer();
}

// ---- the first part: a change's own border, worked with by hand
async function byHand(): Promise<void> {
  const { page } = h;
  const shot = (name: string, clip?: { x: number; y: number; width: number; height: number }) => page.screenshot({ path: join(h.out, `${name}.png`), ...(clip ? { clip } : {}) });

  await h.step('A project with an Earth map, in History', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Border moves by hand');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
  });

  // West, Middle and East in a row; on 1 March 1940 West takes the north and the south of Middle: two changes on one
  // day, recorded as the recording bar gives them by itself (nothing of their own: Automatic).
  const made = await page.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench;
    const D0 = B.gregorian.fromCivil({ year: 1940, month: 3, day: 1 });
    const START = { day: -Infinity, ms: 0 };
    const id = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
    const country = (name: string, color: string) => s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color }));
    const ring = ([w, a, e, b]: number[]) => {
      const pts: Array<[number, number]> = [];
      for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]);
      for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]);
      for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]);
      for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]);
      return pts.map(([x, y]) => B.lonLatToVec(x, y));
    };
    const paint = (box: number[], owner: string, mode: unknown, transition: unknown = null) => s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: id(owner), snap: 1e-7, mode, transition }));
    country('West', '#3b6fb5'); country('Middle', '#9aa08a'); country('East', '#b5483b');
    // (In Siberia: plain land, no sea to cut the boxes.)
    paint([84, 56, 90, 68], 'West', { kind: 'correct', t: START });
    paint([90, 56, 114, 68], 'Middle', { kind: 'correct', t: START });
    paint([114, 56, 120, 68], 'East', { kind: 'correct', t: START });
    const ev = s.execute((w: any) => B.commands.createEvent(w, { name: 'West takes Middle', start: D0, end: null }));
    paint([90, 62, 114, 68], 'West', { kind: 'new', eventId: ev, at: D0 });
    paint([90, 56, 114, 62], 'West', { kind: 'new', eventId: ev, at: D0 });
    const fx = s.world.all('effect').filter((f: any) => f.event_id === ev).sort((a: any, b: any) => a.ordinal - b.ordinal);
    s.set({ selection: null, multi: null });
    s.setCamera({ ...s.camera, lon: 102, lat: 62, zoom: Math.log2(360 / 52), rotation: 0, projection: 'equirectangular' });
    s.setTime(D0);
    return { ev, north: fx[0].id as string, south: fx[1].id as string, d0: D0 };
  });
  await page.waitForTimeout(600);

  /** A place on the map, as a point of the window. */
  const at = (lon: number, lat: number): Promise<P> => page.evaluate(([lo, la]) => {
    const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect();
    const v = m.bench.makeView(s.camera, c.width, c.height), p = v.projection([lo, la]);
    return [c.left + p[0], c.top + p[1]] as [number, number];
  }, [lon, lat]);
  const day = (y: number, mo: number, d: number) => page.evaluate(([yy, mm, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: yy, month: mm, day: dd })); }, [y, mo, d]);
  const spec = (id: string) => page.evaluate((x) => { const t = (window as any).__mapmaker.store.world.get('effect', x).transition; return t ? JSON.parse(t) : null; }, id);
  const arrives = (id: string) => page.evaluate((x) => { const m = (window as any).__mapmaker, a = m.store.engine.arrivalOf(x); return m.bench.gregorian.toCivil ? (() => { const c = m.bench.gregorian.toCivil(a.end); return `${c.year}-${c.month}-${c.day}`; })() : String(a.end.day); }, id);
  /** Waits until a change's record is so (`s` is its transition, null when it has none). Undo and Redo take a moment. */
  const until = (id: string, so: string) => page.waitForFunction(([x, body]) => { const t = (window as any).__mapmaker.store.world.get('effect', x).transition; return !!new Function('s', `return ${body}`)(t ? JSON.parse(t) : null); }, [id, so]);
  const undo = () => page.evaluate(() => (window as any).__mapmaker.store.undo());
  /** Whose colour a place of the map shows: nearer West's blue or Middle's grey (the fills are see-through over the ground). */
  const shows = async (lon: number, lat: number): Promise<'West' | 'Middle'> => {
    const img = decodePNG(await page.screenshot());
    const px = async (lo: number, la: number) => { const [x, y] = await at(lo, la); const i = (Math.round(y) * img.width + Math.round(x)) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
    const p = await px(lon, lat), w = await px(86, lat);
    return Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]) < 24 ? 'West' : 'Middle';
  };

  await h.step('The border of the change that takes longer, under the pointer: lit, and the hand points', async () => {
    const [x, y] = await at(90, 59);
    await page.mouse.move(x - 60, y);
    await page.mouse.move(x, y, { steps: 6 });
    await page.waitForFunction((id) => (window as any).__mapmaker.store.borderMove.hover === id, made.south);
    assert.equal(await page.getByTestId('map-canvas').evaluate((c) => (c as HTMLElement).style.cursor), 'pointer');
    await shot('1-border-under-the-pointer');
    // (Away from any border the map is as it was: the moving hand.)
    await page.mouse.move(x + 200, y + 10, { steps: 4 });
    await page.waitForFunction(() => (window as any).__mapmaker.store.borderMove.hover === null);
    assert.equal(await page.getByTestId('map-canvas').evaluate((c) => (c as HTMLElement).style.cursor), 'grab');
  });

  await h.step('A click elsewhere on the map does what it did: the place is chosen', async () => {
    const [x, y] = await at(100, 59);
    await page.mouse.click(x, y);
    await page.waitForFunction(() => (window as any).__mapmaker.store.selection?.kind === 'point');
    assert.equal(await page.getByTestId('border-move-box').count(), 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });

  await h.step('Click the border, "Later by 2 months": it arrives two months later, the other is untouched', async () => {
    const [x, y] = await at(90, 59);
    await page.mouse.click(x, y);
    const box = page.getByTestId('border-move-box');
    await box.waitFor();
    assert.match((await page.getByTestId('move-heading').textContent()) ?? '', /Sets off 1 March 1940/);
    assert.equal(await page.getByTestId('move-auto').getAttribute('aria-checked'), 'true');
    await shot('2-the-box-at-the-border');
    await page.getByTestId('move-later').click({ position: { x: 50, y: 12 } });
    await page.waitForFunction((id) => !!(window as any).__mapmaker.store.world.get('effect', id).transition, made.south);
    const s = await spec(made.south);
    assert.deepEqual(s.later, { n: 2, unit: 'month' }, 'kept as said: so much later than by itself');
    assert.equal(s.inTurn, true, 'new work');
    assert.equal(s.until, undefined); assert.equal(s.for, undefined);
    assert.equal(await arrives(made.south), '1940-5-1');
    assert.equal(await spec(made.north), null, 'the other change is untouched');
    assert.equal(await arrives(made.north), '1940-3-1');
    assert.equal(await page.getByTestId('move-later').getAttribute('aria-checked'), 'true');
    assert.ok(await page.getByTestId('move-keep').isChecked(), 'a later change may not cut it short: on by itself');
    const b = (await box.boundingBox())!;
    await shot('3-later-by-two-months');
    await shot('3-later-by-two-months-close', { x: Math.max(0, b.x - 380), y: Math.max(0, b.y - 120), width: 1100, height: 620 });
  });

  await h.step('The picture: a month on, the south is on its way and the north is West\'s; on 1 May all is West\'s', async () => {
    await page.keyboard.press('Escape');
    await day(1940, 4, 1);
    await page.waitForTimeout(500);
    assert.equal(await shows(93, 59), 'West', 'the front has passed here');
    assert.equal(await shows(111, 59), 'Middle', 'not reached yet');
    assert.equal(await shows(111, 65), 'West', 'the north arrived on its date');
    await page.getByTestId('moving-strip').waitFor();
    assert.equal(await page.getByTestId('moving-row').count(), 1);
    assert.match((await page.getByTestId('moving-says').textContent()) ?? '', /arrives 1 May 1940 · 2 months later, set by you/);
    await shot('4-a-month-on-with-the-strip');
    await day(1940, 5, 1);
    await page.waitForTimeout(500);
    assert.equal(await shows(111, 59), 'West');
    await shot('4b-arrived');
    assert.equal(await page.getByTestId('moving-strip').count(), 0, 'the strip is there only while something moves');
  });

  await h.step('The moving border itself can be clicked; the keeping unticked and ticked; each one step for Undo', async () => {
    await day(1940, 4, 1);
    await page.waitForTimeout(500);
    // (The front is half way: between the land reached and the land not yet reached.)
    let hit: P | null = null;
    for (let lon = 95; lon <= 110 && !hit; lon += 0.25) {
      const [x, y] = await at(lon, 59);
      await page.mouse.move(x, y);
      if (await page.evaluate((id) => (window as any).__mapmaker.store.borderMove.hover === id, made.south)) hit = [x, y];
    }
    assert.ok(hit, 'the front is found under the pointer');
    await page.mouse.click(hit[0], hit[1]);
    await page.getByTestId('border-move-box').waitFor();
    await page.getByTestId('move-keep').uncheck();
    await until(made.south, 's.keep === false');
    await page.getByTestId('move-keep').check();
    await until(made.south, 's.keep === true');
    await page.keyboard.press('Escape');
    await undo();
    await until(made.south, 's.keep === false');
    await undo();
    await until(made.south, 's.keep === undefined && s.later.n === 2 && s.later.unit === "month"');
    await undo();
    await until(made.south, 's === null');
    assert.equal(await arrives(made.south), '1940-3-1', 'as it was recorded');
    await page.evaluate(() => (window as any).__mapmaker.store.redo());
    await until(made.south, 's && s.later.n === 2');
  });

  await h.step('The strip: the end of a bar dragged says when it arrives', async () => {
    const end = (await page.getByTestId('moving-end').boundingBox())!;
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2 + 60, end.y + end.height / 2, { steps: 5 });
    assert.match((await page.getByTestId('moving-says').textContent()) ?? '', /arrives \d+ May 1940 · set by you/);
    await shot('5-the-strip-dragged');
    await page.mouse.up();
    await until(made.south, 's && !!s.until && s.later === undefined');
    assert.match((await page.getByTestId('moving-says').textContent()) ?? '', /set by you/);
    await undo();
    await until(made.south, 's && s.later && s.later.n === 2 && !s.until');
  });

  await h.step('With the event chosen: the land of each of its changes is outlined and can be clicked', async () => {
    await day(1940, 3, 1);
    await page.evaluate((ev) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id: ev } }), made.ev);
    await page.waitForTimeout(400);
    const [x, y] = await at(103, 65.5);
    await page.mouse.move(x, y, { steps: 3 });
    await page.waitForFunction((id) => (window as any).__mapmaker.store.borderMove.hover === id, made.north);
    await shot('6-event-chosen-land-outlined');
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.borderMove.box.ids[0]), made.north);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.selection?.kind), 'event', 'what was chosen stays chosen');
    // (What a click there did before is still one click away.)
    await page.getByTestId('move-place').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.selection?.kind === 'point');
    assert.equal(await page.getByTestId('border-move-box').count(), 0);
  });

  await h.step('"How it moves, where it starts…": the change\'s panel, with the same choices', async () => {
    await page.keyboard.press('Escape');
    const [x, y] = await at(90, 59);
    await page.mouse.click(x, y);
    await page.getByTestId('move-more').click();
    await page.getByTestId('change-panel').waitFor();
    assert.equal(await page.getByTestId('change-length').inputValue(), 'later');
    assert.equal(await page.getByTestId('change-later-n').inputValue(), '2');
    assert.match((await page.getByTestId('change-span').textContent()) ?? '', /1 March 1940 to 1 May 1940/);
    assert.ok(await page.getByTestId('change-keep').isChecked());
    assert.ok(await page.getByTestId('change-routine').isChecked(), 'made now: the new routine');
    await page.getByTestId('change-later-n').fill('3');
    await page.getByTestId('change-later-n').press('Enter');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('effect', id).transition).later?.n === 3, made.south);
    assert.equal(await arrives(made.south), '1940-6-1');
    await shot('7-the-change-panel');
  });

  await h.step('"Later by" stays right when the dates are moved', async () => {
    await page.evaluate((ev) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.updateEvent(w, ev, { start: m.bench.gregorian.fromCivil({ year: 1941, month: 7, day: 10 }) })); }, made.ev);
    const moved = await page.evaluate((id) => { const m = (window as any).__mapmaker, a = m.store.engine.arrivalOf(id), c = (t: any) => { const x = m.bench.gregorian.toCivil(t); return `${x.year}-${x.month}-${x.day}`; }; return [c(a.t), c(a.end)]; }, made.south);
    if (moved[0] === '1941-7-10') assert.equal(moved[1], '1941-10-10');
    await undo();
    await page.waitForFunction((id) => { const m = (window as any).__mapmaker, c = m.bench.gregorian.toCivil(m.store.engine.arrivalOf(id).t); return c.year === 1940; }, made.south);
    assert.equal(await arrives(made.south), '1940-6-1');
  });

  await h.step('An older change recorded as moving: drawn as before until switched over by hand, and back', async () => {
    // (As a project made before the overhaul holds it: a way of moving and a length, no marker.)
    await page.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setEffectTransition(w, id, { style: 'border', easing: 'smooth', for: { n: 3, unit: 'month' } })); s.set({ selection: { kind: 'change', id } }); }, made.north);
    await page.getByTestId('change-routine').waitFor();
    assert.equal(await page.getByTestId('change-routine').isChecked(), false);
    await page.getByTestId('change-routine-note').waitFor();
    await shot('8-an-older-change');
    await page.getByTestId('change-routine').check();
    await until(made.north, 's.inTurn === true');
    assert.deepEqual(await spec(made.north), { style: 'border', easing: 'smooth', for: { n: 3, unit: 'month' }, inTurn: true });
    await page.getByTestId('change-routine').uncheck();
    await until(made.north, 's.inTurn === undefined');
    assert.deepEqual(await spec(made.north), { style: 'border', easing: 'smooth', for: { n: 3, unit: 'month' } }, 'back exactly as it was');
  });

  await h.step('Several changes chosen: one length for all of them, one step for Undo', async () => {
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.set({ multi: { kind: 'change', ids: [a, b] }, selection: { kind: 'change', id: b } }), [made.north, made.south]);
    await page.getByTestId('change-many').waitFor();
    assert.equal(await page.getByTestId('changes-length').inputValue(), 'mixed');
    await shot('11-several-changes');
    await page.getByTestId('changes-length').selectOption('for');
    await page.waitForFunction(([a, b]) => { const w = (window as any).__mapmaker.store.world; return [a, b].every((id) => !!JSON.parse(w.get('effect', id).transition || '{}').for); }, [made.north, made.south]);
    assert.deepEqual((await spec(made.south)).for, (await spec(made.north)).for);
    await undo();
    await until(made.south, 's.for === undefined');
    assert.deepEqual((await spec(made.north)).for, { n: 3, unit: 'month' }, 'both back in one step');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ multi: null }));
  });

  await h.step('The recording bar offers the same, Automatic first', async () => {
    await page.evaluate((ev) => (window as any).__mapmaker.store.set({ recordEventId: ev, selection: { kind: 'event', id: ev } }), made.ev);
    await page.getByTestId('recording').waitFor();
    // (D537: behind "Each change" while recording.)
    const when = page.getByTestId('record-when');
    if (!(await when.isVisible())) await page.getByTestId('record-length-more').or(page.getByTestId('timebar-record-length')).first().click();
    await when.waitFor();
    assert.deepEqual(await when.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value)), ['instant', 'later', 'for', 'next', 'event', 'never']);
    assert.match((await when.locator('option').first().textContent()) ?? '', /Automatic/);
    await when.selectOption('later');
    await page.getByTestId('record-for-n').waitFor();
    const r = (await page.getByTestId('record-length').boundingBox())!;
    await shot('12-the-recording-bar', { x: Math.max(0, Math.min(1916 - 900, r.x - 200)), y: Math.max(0, r.y - 140), width: 900, height: 340 });
    await when.selectOption('instant');
    await page.keyboard.press('Escape');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ recordEventId: null, tool: 'select', selection: null }));
  });

  await h.step('A note in place of a glitch: a length set, and a later change on its land', async () => {
    // East takes back some of the south while West is still on its way there.
    await page.evaluate(([ev]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const ring = ([w, a, e, b]: number[]) => { const pts: Array<[number, number]> = []; for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]); return pts.map(([x, y]) => B.lonLatToVec(x, y)); };
      const east = s.world.all('entity').find((e: any) => e.name === 'East').id;
      s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring([104, 56, 114, 62]), value: east, snap: 1e-7, mode: { kind: 'new', eventId: ev, at: B.gregorian.fromCivil({ year: 1940, month: 4, day: 10 }) }, transition: { style: 'border', easing: 'smooth', inTurn: true, for: { n: 20, unit: 'day' } } }));
      s.set({ selection: { kind: 'change', id: s.world.all('effect').filter((f: any) => f.event_id === ev).sort((a: any, b: any) => a.ordinal - b.ordinal)[1].id } });
    }, [made.ev]);
    await day(1940, 4, 20);
    await page.getByTestId('move-notes').waitFor();
    assert.match((await page.getByTestId('move-notes').textContent()) ?? '', /Still on its way/);
    await shot('9-a-note');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'health' }));
    await page.getByTestId('border-move-note').first().waitFor();
    await shot('10-notes-in-the-list');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: null }));
  });

  await h.step('A step that waits behind the longer one: told so, and the way out of it, "On its own date instead" (D9017)', async () => {
    // West goes on into East's land behind the south, on 1 April, for ten days: the south arrives on 1 May.
    const next = await page.evaluate(([ev]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, before = new Set(s.world.all('effect').map((f: any) => f.id));
      const ring = ([w, a, e, b]: number[]) => { const pts: Array<[number, number]> = []; for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]); return pts.map(([x, y]) => B.lonLatToVec(x, y)); };
      s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring([114, 56, 120, 62]), value: s.world.all('entity').find((x: any) => x.name === 'West').id, snap: 1e-7, mode: { kind: 'new', eventId: ev, at: B.gregorian.fromCivil({ year: 1940, month: 4, day: 1 }) }, transition: { style: 'border', easing: 'smooth', inTurn: true, for: { n: 10, unit: 'day' } } }));
      s.set({ selection: null, multi: null });
      return s.world.all('effect').find((f: any) => !before.has(f.id)).id as string;
    }, [made.ev]);
    await day(1940, 4, 9);
    await page.waitForTimeout(400);
    const [x, y] = await at(120, 59);
    await page.mouse.move(x - 30, y); await page.mouse.move(x, y, { steps: 3 });
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    await page.waitForFunction(() => /Waits behind West's change of 1 March 1940/.test(document.querySelector('[data-testid=border-move-box] [data-testid=move-notes]')?.textContent ?? ''));
    const tick = page.getByTestId('move-alone');
    assert.equal(await tick.isChecked(), false, 'off by itself');
    await shot('9b-it-waits');
    const west = () => page.evaluate((id) => (window as any).__mapmaker.store.renderer.lastMoves.find((q: any) => q.effectId === id)?.progress ?? null, next);
    const waiting = await west();
    await tick.click();
    await until(next, 's && s.alone === true && s.for.n === 10');
    await page.waitForFunction(() => /Goes on its own date/.test(document.querySelector('[data-testid=border-move-box] [data-testid=move-notes]')?.textContent ?? '') && !/Waits behind/.test(document.querySelector('[data-testid=border-move-box] [data-testid=move-notes]')?.textContent ?? ''));
    assert.equal(await tick.isChecked(), true, 'and it can be unticked there');
    const going = await west();
    assert.ok(waiting !== null && going !== null && going > 0.8 && waiting < 0.5, `eight days on it has come ${going} of its way, not ${waiting}`);
    await shot('9c-on-its-own-date');
    await undo();
    await until(next, 's && s.alone === undefined && s.for.n === 10');
    await page.keyboard.press('Escape');
    await undo();
    await page.waitForFunction((id) => !(window as any).__mapmaker.store.world.get('effect', id), next);
  });

  // ---- (D9006) Play in History, and "Play this move" for a change that arrives on its date
  // In 1950 and 1951 East takes the north back in two plain steps (nothing recorded but the change: Automatic).
  const plain = await page.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench;
    const ring = ([w, a, e, b]: number[]) => { const pts: Array<[number, number]> = []; for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]); return pts.map(([x, y]) => B.lonLatToVec(x, y)); };
    const east = s.world.all('entity').find((e: any) => e.name === 'East').id;
    const ids: string[] = [];
    for (const [year, box] of [[1950, [106, 62, 114, 68]], [1951, [98, 62, 106, 68]]] as Array<[number, number[]]>) {
      const before = new Set(s.world.all('effect').map((f: any) => f.id));
      const at = B.gregorian.fromCivil({ year, month: 6, day: 1 });
      const ev = s.execute((w: any) => B.commands.createEvent(w, { name: `East comes back ${year}`, start: at, end: null }));
      s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: east, snap: 1e-7, mode: { kind: 'new', eventId: ev }, transition: null }));
      ids.push(s.world.all('effect').find((f: any) => !before.has(f.id)).id);
    }
    s.set({ selection: null, multi: null });
    return ids;
  });
  /** What is under way in the map's last picture: each change and how far it has come. */
  const underWay = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastMoves.map((x: any) => ({ id: x.effectId as string, p: x.progress as number })));
  /** Watches the map for so long, picture after picture: the date, and what is under way. */
  const watch = (ms: number) => page.evaluate((span) => new Promise<Array<{ day: number; moves: Array<{ id: string; p: number }> }>>((done) => {
    const s = (window as any).__mapmaker.store, out: Array<{ day: number; moves: Array<{ id: string; p: number }> }> = [], t0 = performance.now();
    const tick = () => { out.push({ day: s.time.day + s.time.ms / 86400000, moves: s.renderer.lastMoves.map((x: any) => ({ id: x.effectId, p: x.progress })) }); if (performance.now() - t0 < span) requestAnimationFrame(tick); else done(out); };
    requestAnimationFrame(tick);
  }), ms);

  await h.step('Standing on a date a plain change is finished from its date, as before', async () => {
    await day(1950, 6, 2);
    await page.waitForTimeout(300);
    assert.deepEqual(await underWay(), []);
    await day(1950, 12, 1);
    await page.waitForTimeout(300);
    assert.deepEqual(await underWay(), []);
  });

  // History's real player: the Play button of the time bar and the Space key (`historyPlay`), nothing else.
  const playButton = page.getByTestId('history-play');
  const playing = () => page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on as boolean);
  /** The speed, as the menu beside Play sets it (years of story a second). */
  const speed = (yps: number) => page.evaluate((v) => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: v }, speedChosen: true }); }, yps);
  const stand = async (y: number, mo: number, d: number) => { if (await playing()) await playButton.click(); await day(y, mo, d); await page.waitForTimeout(400); };
  const mid = (seen: Array<{ moves: Array<{ id: string; p: number }> }>, id: string) => seen.filter((f) => f.moves.some((x) => x.id === id && x.p > 0.02 && x.p < 0.98)).length;
  const dayNow = () => page.evaluate(() => { const t = (window as any).__mapmaker.store.time; return t.day + t.ms / 86400000; });
  /** Forward only, and never a jump, for one change through the pictures. */
  const steady = (seen: Array<{ moves: Array<{ id: string; p: number }> }>, id: string, what: string) => {
    const ps = seen.map((f) => f.moves.find((x) => x.id === id)?.p).filter((q): q is number => q !== undefined);
    for (let i = 1; i < ps.length; i++) { assert.ok(ps[i] >= ps[i - 1] - 1e-9, `${what}: only forward`); assert.ok(ps[i] - ps[i - 1] < 0.35, `${what}: no jump (${ps[i - 1].toFixed(2)} to ${ps[i].toFixed(2)})`); }
    return ps;
  };
  await speed(1);

  await h.step('Play in History, the real Play button: the plain changes move while it plays, one run through both steps', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    assert.ok(await playing(), 'History plays');
    const seen = await watch(2600);
    // (The history ends with the second step: Play may have stopped by itself by now.)
    if (await playing()) await playButton.click();
    const first = mid(seen, plain[0]), second = mid(seen, plain[1]);
    assert.ok(first >= 3, `the first step is seen under way (${first} pictures)`);
    assert.ok(second >= 3, `and the second (${second} pictures)`);
    // Only forward, and no picture with the second under way before the first has arrived.
    let p0 = 0, p1 = 0;
    for (const f of seen) {
      const a = f.moves.find((x) => x.id === plain[0])?.p, b = f.moves.find((x) => x.id === plain[1])?.p;
      if (a !== undefined) { assert.ok(a >= p0 - 1e-9, 'the first never goes back'); p0 = a; }
      if (b !== undefined) { assert.ok(a === undefined, 'the second sets off when the first has arrived'); assert.ok(b >= p1 - 1e-9); p1 = b; }
    }
  });

  await h.step('The real Space key, stopped inside a move: the date stands, the move finishes in its own time, no jump', async () => {
    await stand(1950, 3, 1);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Space');
    assert.ok(await playing(), 'Space plays History');
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    // (Watched from before the pause: a busy computer takes longer over a screenshot than the rest of the move.)
    const going = watch(4200);
    await page.keyboard.press('Space');
    assert.ok(!(await playing()), 'Space pauses');
    const stopped = await dayNow();
    await shot('11-play-stopped-inside-a-move');
    const all = await going, from = all.findIndex((f) => Math.abs(f.day - stopped) < 1e-6), seen = all.slice(from);
    assert.ok(from >= 0 && seen.length > 20);
    assert.ok(seen.every((f) => Math.abs(f.day - stopped) < 1e-6), 'the date stands where Play stopped');
    const ps = steady(seen, plain[0], 'after the stop');
    assert.ok(ps.length >= 5, `the move goes on after the stop (${ps.length} pictures)`);
    assert.deepEqual(seen[seen.length - 1].moves, [], 'then it has arrived and nothing moves');
    await page.waitForTimeout(300);
    assert.deepEqual(await underWay(), [], 'and standing on the date nothing changes');
  });

  await h.step('Paused inside a move and played again at once: the move carries on, no jump, and the next one starts from its beginning', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    const going = watch(2400);
    await playButton.click();
    await page.waitForTimeout(500);
    await playButton.click();
    const seen = await going;
    if (await playing()) await playButton.click();
    assert.ok(steady(seen, plain[0], 'pause and play').length >= 5);
    // (D9022: it set off as if it had been under way for as long as Play had been stopped.)
    const second = steady(seen, plain[1], 'the next step');
    assert.ok(second.length >= 3 && second[0] < 0.3, `the next step sets off from its beginning (${second[0]?.toFixed(2)})`);
  });

  await h.step('Esc stops Play: the move under way finishes, then rest', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    await page.keyboard.press('Escape');
    assert.ok(!(await playing()), 'Esc stops History playing');
    const seen = await watch(3200);
    assert.ok(steady(seen, plain[0], 'after Esc').length >= 5, 'the move goes on');
    assert.deepEqual(seen[seen.length - 1].moves, []);
  });

  await h.step('The speed changed while a move is under way: it carries on without a jump', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    // (Chosen as the user does, in the list beside Play.)
    const going = watch(1800);
    await page.getByTestId('history-speed').selectOption(String(1 / 12));
    const seen = await going;
    assert.ok(await playing(), 'it plays on');
    assert.ok(Math.abs(await page.evaluate(() => (window as any).__mapmaker.store.historyPlay.yearsPerSecond) - 1 / 12) < 1e-6, 'at a month a second');
    const ps = steady(seen, plain[0], 'the speed changed');
    assert.ok(ps.length >= 5 && ps[ps.length - 1] > ps[0], 'and the move goes on');
    await playButton.click();
    await speed(1);
  });

  await h.step('A date chosen by hand while it plays: Play stops, the map shows that date as recorded', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    // (As a click on the time bar does: Play off, then the date.)
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.set({ historyPlay: { ...s.historyPlay, on: false } }); s.setTime(m.bench.gregorian.fromCivil({ year: 1951, month: 3, day: 1 }), true); });
    await page.waitForTimeout(400);
    assert.deepEqual(await underWay(), [], 'nothing is under way on a date chosen by hand');
    // (D9022) One only a few days on is chosen by hand as well: it was taken for playing on, and the borders ran on.
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, on: false } }); s.setTime({ day: s.time.day + 20, ms: 0 }, true); });
    await page.waitForTimeout(120);
    assert.deepEqual(await underWay(), [], 'nor on one a few days on');
  });

  await h.step('The end of the history: Play stops by itself, the last change is still seen moving, then rest', async () => {
    await stand(1951, 3, 1);
    await playButton.click();
    await page.waitForFunction(() => !(window as any).__mapmaker.store.historyPlay.on, null, { timeout: 30_000 });
    const end = await dayNow();
    const seen = await watch(4000);
    assert.ok(seen.every((f) => Math.abs(f.day - end) < 1e-6), 'the date stands on the last event');
    const ps = steady(seen, plain[1], 'at the end');
    assert.ok(ps.length >= 5, `the last change goes on moving after Play stopped by itself (${ps.length} pictures)`);
    assert.deepEqual(seen[seen.length - 1].moves, [], 'then rest');
  });

  await h.step('Play in a loop: back at the beginning it plays on, and nothing of the end is left under way', async () => {
    await stand(1951, 3, 1);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, loop: true } }); });
    const before = await dayNow();
    await playButton.click();
    await page.waitForFunction((d) => { const t = (window as any).__mapmaker.store.time; return t.day + t.ms / 86400000 < d - 30; }, before, { timeout: 30_000 });
    assert.ok(await playing(), 'it plays on from the beginning');
    await page.waitForTimeout(200);
    assert.ok((await underWay()).every((x: { id: string }) => !plain.includes(x.id)), 'the last change is not shown moving at the beginning');
    await playButton.click();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, loop: false } }); });
  });

  await h.step('A border told to take longer, the last of the history, and Play pressed at once (D9014): it goes on until that border has arrived, also in a loop', async () => {
    await stand(1951, 6, 1);
    const [x, y] = await at(98, 65);
    await page.mouse.move(x - 40, y);
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    // (Enter on the number it shows already is a choice like any other.)
    const field = page.getByTestId('move-later-n'), months = Number(await field.inputValue()), month = 6 + months;
    assert.equal(await page.getByTestId('move-auto').getAttribute('aria-checked'), 'true');
    await field.focus();
    await page.keyboard.press('Tab');
    assert.equal(await spec(plain[1]), null, 'looked at and left: nothing is chosen');
    await field.focus();
    await page.keyboard.press('Enter');
    await until(plain[1], `s && s.later && s.later.n === ${months} && s.later.unit === "month"`);
    assert.equal(await arrives(plain[1]), `1951-${month}-1`);
    await page.keyboard.press('Escape');
    const years = await page.evaluate(() => { const m = (window as any).__mapmaker, y = m.store.historyYears(), c = m.bench.gregorian.toCivil({ day: Math.round((y.end - 1970) * 365.2425), ms: 0 }); return `${c.year}-${c.month}-${c.day}`; });
    assert.equal(years, `1951-${month}-1`, 'the history shown reaches as far');
    const end = await page.evaluate((mo) => (window as any).__mapmaker.bench.gregorian.fromCivil({ year: 1951, month: mo, day: 1 }).day as number, month);
    await speed(months / 12 / 4);
    // Standing on the date of its event, the last of all: Play goes on from there, it does not begin again.
    const going = watch(6000);
    await playButton.click();
    const seen = await going, ps = steady(seen, plain[1], 'until it has arrived');
    assert.ok(!(await playing()), 'Play has stopped by itself');
    assert.ok(seen.every((f, i) => i === 0 || f.day >= seen[i - 1].day), 'forward only: it went on from the date viewed');
    assert.ok(Math.abs(seen[seen.length - 1].day - end) < 1e-6, `it stands on the day the border arrives (${seen[seen.length - 1].day - end} days off)`);
    assert.ok(ps.length >= 20 && ps[ps.length - 1] > 0.9, `all of the move was seen (${ps.length} pictures, to ${ps[ps.length - 1]})`);
    assert.deepEqual(seen[seen.length - 1].moves, [], 'then rest');
    // In a loop: the finished map is seen for a moment, then it begins again.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, loop: true } }); });
    await stand(1951, month - 1, 10);
    const round = watch(4500);
    await playButton.click();
    const all = await round, there = all.filter((f) => Math.abs(f.day - end) < 1e-6);
    await playButton.click();
    assert.ok(there.length >= 5 && there[there.length - 1].moves.length === 0, `the loop stands on its last date until all has arrived (${there.length} pictures)`);
    assert.ok(all[all.length - 1].day < end - 200, 'then it begins again');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, loop: false } }); });
    await undo();
    await until(plain[1], 's === null');
    await speed(1);
  });

  await h.step('The last event told to take three seconds of its own on the screen (D9030): the button says "Pause" until it has arrived; pressed before, Play stops there and the history does not begin again', async () => {
    const event = await page.evaluate((id) => (window as any).__mapmaker.store.world.get('effect', id).event_id as string, plain[1]);
    const told = () => page.evaluate((id) => /"screen"/.test((window as any).__mapmaker.store.world.get('event', id).presentation ?? ''), event);
    await page.evaluate((id) => { const m = (window as any).__mapmaker; m.store.execute((w: any) => m.bench.commands.setEventScreenSeconds(w, id, 3)); }, event);
    assert.ok(await told());
    await stand(1951, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.3), plain[1]);
    const end = await dayNow();
    assert.ok(await playing(), 'the date stands on the last event, and Play is still on');
    assert.match(await playButton.innerText(), /Pause/);
    const going = watch(4000);
    await playButton.click();
    const seen = await going, ps = steady(seen, plain[1], 'stopped at the end');
    assert.ok(!(await playing()) && seen.every((f) => Math.abs(f.day - end) < 1e-6), 'stopped: nothing begins again');
    assert.ok(ps.length >= 5 && ps[ps.length - 1] > 0.85 && !seen[seen.length - 1].moves.length, `what is under way goes on until it has arrived (${ps.length} pictures, to ${ps[ps.length - 1]?.toFixed(2)})`);
    // Left alone, Play is over by itself when it has arrived.
    await stand(1951, 3, 1);
    await playButton.click();
    await page.waitForFunction(() => !(window as any).__mapmaker.store.historyPlay.on, null, { timeout: 30_000 });
    assert.deepEqual(await underWay(), [], 'over when it has arrived, not before');
    assert.ok(Math.abs(await dayNow() - end) < 1e-6);
    // The one before told three seconds as well, a year before it: the last waits for it, and its panel says so after Play too, with the way out.
    await page.evaluate((id) => { const m = (window as any).__mapmaker, w = m.store.world, before = w.get('effect', id).event_id; m.store.execute((x: any) => m.bench.commands.setEventScreenSeconds(x, before, 3)); }, plain[0]);
    const note = () => page.evaluate((id) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'change', id } }); return new Promise<string>((done) => setTimeout(() => done(document.querySelector('.move-notes')?.textContent ?? ''), 250)); }, plain[1]);
    await stand(1950, 3, 1);
    assert.equal(await note(), '', 'not played yet: nothing is said');
    await playButton.click();
    const both = await watch(8500), one = mid(both, plain[0]), two = mid(both, plain[1]);
    assert.ok(!(await playing()) && !(await underWay()).length, 'Play is over');
    assert.ok(one > 10 && two > 10 && !both.some((f) => f.moves.some((x) => x.id === plain[0] && x.p > 0 && x.p < 0.98) && f.moves.some((x) => x.id === plain[1] && x.p > 0.02)), `one after the other (${one} and ${two} pictures)`);
    assert.match(await note(), /^Sets off when .* has arrived: an event with a time of its own on the screen is shown whole/);
    assert.equal(await page.getByTestId('change-alone').count(), 1, 'and the way out is offered');
    await page.keyboard.press('Escape');
    await undo();
    await undo();
    await page.waitForFunction((ids) => ids.every((id) => { const w = (window as any).__mapmaker.store.world; return !/"screen"/.test(w.get('event', w.get('effect', id).event_id).presentation ?? ''); }), plain);
    assert.equal(await note(), '', 'the seconds taken back: nothing is said any more');
    await page.keyboard.press('Escape');
  });

  await h.step('The speed that fits the story (none chosen by hand): Play runs, nothing goes back, it ends at rest', async () => {
    await stand(1950, 3, 1);
    await page.evaluate(() => { (window as any).__mapmaker.store.set({ speedChosen: false }); });
    await playButton.click();
    const seen = await watch(2500);
    if (await playing()) await playButton.click();
    steady(seen, plain[0], 'the fitting speed');
    await page.waitForTimeout(6500);
    assert.deepEqual(await underWay(), [], 'at rest');
    await speed(1);
  });

  await h.step('"Play this move" plays a change that arrives on its date, the date standing', async () => {
    await day(1950, 6, 1);
    await page.waitForTimeout(400);
    const [x, y] = await at(106, 65);
    await page.mouse.move(x - 40, y);
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    const play = page.getByTestId('move-play');
    assert.ok(await play.isEnabled(), 'not greyed any more');
    await shot('12-play-this-move');
    await play.click();
    const seen = await watch(2400);
    const d0 = seen[0].day;
    assert.ok(seen.every((f) => f.day === d0), 'the date stands');
    const ps = seen.map((f) => f.moves.find((m2) => m2.id === plain[0])?.p).filter((p): p is number => p !== undefined);
    assert.ok(ps.filter((p) => p > 0.02 && p < 0.98).length >= 5, `it is seen moving (${ps.length} pictures)`);
    assert.ok(seen.every((f) => f.moves.every((m2) => m2.id === plain[0])), 'it alone');
    assert.deepEqual(seen[seen.length - 1].moves, []);
    await page.keyboard.press('Escape');
  });

  await h.step('Leaving History while it plays, and coming back: Play is off, the map at rest', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'present' }));
    await page.waitForTimeout(500);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world' }));
    await page.waitForTimeout(800);
    assert.ok(!(await playing()), 'Play is off');
    await day(1950, 12, 1);
    await page.waitForTimeout(400);
    assert.deepEqual(await underWay(), []);
  });

  await h.step('An older map (no marker), the real Play button: plain changes happen on their dates, as before', async () => {
    const settings = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId).settings as string; });
    assert.ok(/"borderMoves":\{"play":true\}/.test(settings), 'the map made by the test carries the marker');
    const write = (text: string) => page.evaluate((v) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.run(w, 'The map as made before', (tx: any) => tx.update('map_space', { ...tx.world.get('map_space', s.spaceId), settings: v }))); }, text);
    const old = JSON.parse(settings); delete old.borderMoves;
    await write(JSON.stringify(old));
    await stand(1950, 3, 1);
    await playButton.click();
    const seen = await watch(2600);
    await playButton.click();
    assert.ok(seen.length > 20 && seen[seen.length - 1].day - seen[0].day > 400, 'History played through both dates');
    assert.ok(seen.every((f) => f.moves.every((x) => !plain.includes(x.id))), 'no plain change is ever under way');
    await page.waitForTimeout(300);
    assert.deepEqual(await underWay(), []);
    await write(settings);
  });

  await h.step('A country annexed whole (D9013): its border lights up and is clicked like any other, and its panel says how it moves', async () => {
    const id = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, of = (name: string) => s.world.all('entity').find((e: any) => e.name === name).id;
      const ev = s.execute((w: any) => B.commands.createEvent(w, { name: 'The end of East', start: B.gregorian.fromCivil({ year: 1955, month: 6, day: 1 }), end: null }));
      return s.execute((w: any, e: any) => B.commands.annex(w, e, { spaceId: s.spaceId, layerId: s.layerId, eventId: ev, from: of('East'), to: of('West') })) as string;
    });
    await stand(1955, 6, 1);
    const [x, y] = await at(98, 65);
    await page.mouse.move(x - 40, y);
    await page.mouse.move(x, y, { steps: 5 });
    await page.waitForFunction((want) => (window as any).__mapmaker.store.borderMove.hover === want, id);
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    assert.match((await page.getByTestId('move-title').textContent()) ?? '', /West annexes everything East holds/);
    await shot('13-annexed-whole');
    await page.getByTestId('move-later').click({ position: { x: 50, y: 12 } });
    await until(id, 's && !!s.later');
    await page.getByTestId('move-more').click();
    await page.getByTestId('change-panel').waitFor();
    assert.ok(await page.getByTestId('change-routine').isChecked(), 'made now: the new way, said in its panel too');
    // Recorded before the overhaul, it is drawn as it was, says so and can be switched over like any other.
    await page.evaluate((want) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setEffectTransition(w, want, { style: 'border', easing: 'smooth', for: { n: 3, unit: 'month' } })); }, id);
    await page.getByTestId('change-routine-note').waitFor();
    assert.equal(await page.getByTestId('change-routine').isChecked(), false);
  });

  await h.step('A name stands still when Play stops (D9033): found as finely while it plays as at rest', async () => {
    // (Land where a coarse search for the name's place and a fine one end 250 points apart; then Play goes on for a year.)
    const bent = await page.evaluate((box) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const found = (name: string, year: number, box: Array<[number, number]>): string => {
        const id = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color: '#77aa55' })), ev = s.execute((w: any) => B.commands.createEvent(w, { name: `${name} is founded`, start: B.gregorian.fromCivil({ year, month: 6, day: 1 }), end: null }));
        const ring = box.flatMap(([x, y], i) => { const [u, v] = box[(i + 1) % box.length], n = Math.round(2 * Math.hypot(u - x, v - y)); return Array.from({ length: n }, (_, k) => B.lonLatToVec(x + ((u - x) * k) / n, y + ((v - y) * k) / n)); });
        s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring, value: id, snap: 1e-7, mode: { kind: 'new', eventId: ev }, transition: null }));
        return id;
      };
      const id = found('Bent', 1960, box);
      found('Late', 1964, [[116, 57], [119, 57], [119, 60], [116, 60]]);
      s.set({ selection: null, multi: null });
      return id;
    }, [[94, 58], [112, 65], [101, 67], [100, 63], [89, 61]] as Array<[number, number]>);
    await stand(1960, 3, 1);
    await playButton.click();
    const seen = await page.evaluate((id) => new Promise<Array<{ day: number; at: number[] | null }>>((done) => {
      const s = (window as any).__mapmaker.store, out: Array<{ day: number; at: number[] | null }> = [];
      let still = 0;
      const tick = () => { still = s.historyPlay.on || s.renderer.lastMoves.length ? 0 : still || performance.now(); const l = s.renderer.lastLabels.find((x: any) => x.entityId === id); out.push({ day: s.time.day, at: l ? [l.x, l.y, l.size] : null }); if (still && performance.now() - still > 700) done(out); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }), bent);
    const from = await page.evaluate(() => (window as any).__mapmaker.bench.gregorian.fromCivil({ year: 1962, month: 9, day: 1 }).day), there = seen.filter((f) => f.day >= from), now = seen.at(-1)!.at!;
    assert.ok(there.length > 20 && now, `${there.length} pictures`);
    for (const { at } of there) assert.ok(at && Math.hypot(at[0] - now[0], at[1] - now[1]) < 2 && Math.abs(at[2] / now[2] - 1) < 0.01, `it stood at ${at?.map((v) => v.toFixed(1))}, at rest at ${now.map((v) => v.toFixed(1))}`);
  });
}

// ---- the second part (D9008): the switches
async function switches(theMap: boolean, theFilms: boolean): Promise<void> {
  const { page } = h;
  const shot = (name: string, clip?: { x: number; y: number; width: number; height: number }) => page.screenshot({ path: join(h.out, `${name}.png`), ...(clip ? { clip } : {}) });
  type Box = [number, number, number, number];
  /** The land of each change: the spring of 1940 (the south recorded "later by 3 months"), two plain steps a year apart, and one set for 8 months with a step that follows after three. */
  const LAND = { north: [90, 62, 98, 68], south: [90, 56, 98, 62], step1: [98, 62, 106, 68], step2: [106, 62, 114, 68], long: [98, 56, 106, 62], after: [106, 56, 114, 62] } as const satisfies Record<string, Box>;
  type Name = keyof typeof LAND;

  await h.step('Switches: a project with its own history', async () => {
    if (await page.getByTestId('project-new').count() === 0) await page.reload();
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Border switches');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.basemap);
  });
  const made = await page.evaluate((L) => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench, START = { day: -Infinity, ms: 0 };
    const ring = ([w, a, e, b]: readonly number[]) => { const pts: Array<[number, number]> = []; for (let x = w; x < e - 1e-9; x += 0.5) pts.push([x, a]); for (let y = a; y < b - 1e-9; y += 0.5) pts.push([e, y]); for (let x = e; x > w + 1e-9; x -= 0.5) pts.push([x, b]); for (let y = b; y > a + 1e-9; y -= 0.5) pts.push([w, y]); return pts.map(([x, y]) => B.lonLatToVec(x, y)); };
    const ids: Record<string, string> = {};
    const country = (name: string, color: string) => { ids[name] = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'polity', name, color })); };
    const paint = (box: readonly number[], owner: string, mode: unknown, transition: unknown = null): string => { const was = new Set(s.world.all('effect').map((f: any) => f.id)); s.execute((w: any, e: any) => B.commands.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(box), value: ids[owner], snap: 1e-7, mode, transition })); return s.world.all('effect').find((f: any) => !was.has(f.id))?.id ?? ''; };
    country('West', '#3b6fb5'); country('Middle', '#9aa08a'); country('East', '#b5483b');
    paint([84, 56, 90, 68], 'West', { kind: 'correct', t: START });
    paint([90, 56, 114, 68], 'Middle', { kind: 'correct', t: START });
    paint([114, 56, 120, 68], 'East', { kind: 'correct', t: START });
    const fx: Record<string, string> = {}, evs: Record<string, string> = {};
    const event = (key: string, name: string, year: number, month: number) => { evs[key] = s.execute((w: any) => B.commands.createEvent(w, { name, start: B.gregorian.fromCivil({ year, month, day: 1 }), end: null })); return { kind: 'new', eventId: evs[key] }; };
    const own = (how: object) => ({ style: 'border', easing: 'smooth', inTurn: true, ...how });
    const spring = event('spring', 'The spring of 1940', 1940, 3);
    fx.north = paint(L.north, 'West', spring); fx.south = paint(L.south, 'West', spring, own({ later: { n: 3, unit: 'month' } }));
    fx.step1 = paint(L.step1, 'West', event('step1', 'The first step', 1950, 6)); fx.step2 = paint(L.step2, 'West', event('step2', 'The second step', 1951, 6));
    fx.long = paint(L.long, 'West', event('long', 'The long march', 1960, 1), own({ for: { n: 8, unit: 'month' } })); fx.after = paint(L.after, 'West', event('after', 'What follows', 1960, 4));
    s.set({ selection: null, multi: null });
    s.setCamera({ ...s.camera, lon: 102, lat: 62, zoom: Math.log2(360 / 52), rotation: 0, projection: 'equirectangular' });
    s.setTime(B.gregorian.fromCivil({ year: 1939, month: 1, day: 1 }));
    return { fx, evs, settings: s.world.get('map_space', s.spaceId).settings as string };
  }, LAND) as { fx: Record<Name, string>; evs: Record<string, string>; settings: string };
  await page.waitForTimeout(700);

  const day = async (y: number, mo: number, d: number) => { await page.evaluate(([yy, mm, dd]) => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: yy, month: mm, day: dd })); }, [y, mo, d]); await page.waitForTimeout(350); };
  const choose = async (sel: unknown) => { await page.evaluate((x) => (window as any).__mapmaker.store.set({ selection: x }), sel as any); await page.waitForTimeout(150); };
  /** A place on the map, as a point of the window. */
  const at = (lon: number, lat: number): Promise<P> => page.evaluate(([lo, la]) => { const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect(), p = m.bench.makeView(s.camera, c.width, c.height).projection([lo, la]); return [c.left + p[0], c.top + p[1]] as [number, number]; }, [lon, lat]);
  const mapSettings = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId).settings as string; });
  const settled = (so: string) => page.waitForFunction((body) => { const s = (window as any).__mapmaker.store; return !!new Function('m', `return ${body}`)(JSON.parse(s.world.get('map_space', s.spaceId).settings).borderMoves ?? {}); }, so);
  /**
   * Reads from the map's own picture how much of some changes' land West shows, picture after picture for so long
   * (0: the picture as it stands). What the colours of West and Middle are over the ground here was read beforehand.
   */
  const reading = (names: readonly Name[], ms = 0) => page.evaluate(([boxes, span]) => new Promise<Array<{ year: number; share: number[] }>>((done) => {
    const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, v = m.bench.makeView(s.camera, c.clientWidth, c.clientHeight), k = c.width / c.clientWidth;
    const pts = (boxes as number[][]).map(([w, a, e, b]) => { const out: Array<[number, number]> = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) { const p = v.projection([w + 0.35 + ((e - w - 0.7) * i) / 11, a + 0.35 + ((b - a - 0.7) * j) / 6]); out.push([Math.round(p[0] * k), Math.round(p[1] * k)]); } return out; });
    const xs = pts.flat().map((p) => p[0]), ys = pts.flat().map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, hh = Math.max(...ys) - y0 + 1;
    const cx = new OffscreenCanvas(w, hh).getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, out: Array<{ year: number; share: number[] }> = [], t0 = performance.now();
    const look = () => {
      cx.drawImage(c, x0, y0, w, hh, 0, 0, w, hh);
      const d = cx.getImageData(0, 0, w, hh).data;
      // (West's blue has far more blue than red; Middle's grey has not, whatever lies under them.)
      out.push({ year: s.time.day / 365.2425 + 1970, share: pts.map((list) => list.filter(([x, y]) => { const q = ((y - y0) * w + x - x0) * 4; return d[q + 2] - d[q] > 40; }).length / list.length) });
      if (performance.now() - t0 < (span as number)) requestAnimationFrame(look); else done(out);
    };
    requestAnimationFrame(look);
  }), [names.map((n) => [...LAND[n]]), ms] as [number[][], number]);
  const share = async (name: Name) => (await reading([name]))[0]!.share[0]!;
  /** Pictures in which the land is partly taken: it is seen moving. */
  const partly = (seen: Array<{ share: number[] }>, i: number) => seen.filter((f) => f.share[i]! > 0.06 && f.share[i]! < 0.94).length;
  const playButton = page.getByTestId('history-play');
  /** History played with the real button from a date, at so many years a second, watched for so long. */
  const play = async (from: [number, number, number], yearsPerSecond: number, ms: number, names: readonly Name[]) => {
    await page.evaluate((v) => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: v }, speedChosen: true }); }, yearsPerSecond);
    await day(...from);
    await playButton.click();
    const seen = await reading(names, ms);
    if (await page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on)) await playButton.click();
    await page.waitForTimeout(1900);
    return seen;
  };
  const group = page.getByTestId('border-moves-set'), select = page.getByTestId('border-moves-play');

  if (theMap) await h.step('Nothing chosen: "Border moves" in Properties; the box at a border, the strip, the Map menu and Find lead there', async () => {
    await choose(null);
    await group.waitFor();
    assert.equal(await select.inputValue(), 'all', 'a map made now: its borders move by themselves');
    for (const id of ['border-moves-each', 'border-moves-keep', 'border-moves-outline']) assert.ok(await page.getByTestId(id).isChecked(), `${id} is on`);
    assert.equal(await page.getByTestId('border-moves-old').count(), 0, 'nothing older on it');
    await day(1940, 4, 15);
    await shot('s1-the-group');
    // From the strip, with something else chosen.
    await choose({ kind: 'event', id: made.evs.step1 });
    assert.equal(await group.count(), 0);
    await page.getByTestId('moving-map').click();
    await group.waitFor();
    const seen = async () => { const b = (await page.getByTestId('group-map:border-moves').boundingBox())!; return b.y > 60 && b.y + 40 < 1118; };
    assert.ok(await seen(), 'it is in view');
    // From the box at the border.
    await choose({ kind: 'event', id: made.evs.step1 });
    const [x, y] = await at(90, 59);
    await day(1940, 3, 1);
    await page.mouse.move(x - 40, y); await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.click(x, y);
    await page.getByTestId('border-move-box').waitFor();
    await page.getByTestId('move-map').click();
    await group.waitFor();
    assert.equal(await page.getByTestId('border-move-box').count(), 0, 'the box is closed');
    assert.ok(await seen());
    // From the Map menu, in another room of the app; and by its name in Find.
    await choose({ kind: 'event', id: made.evs.step1 });
    await page.getByTestId('studio-map').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.pageNow() === 'map');
    await page.getByTestId('menu-map').click();
    await page.getByTestId('command-border-moves').click();
    await group.waitFor();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.pageNow()), 'history');
    assert.ok(await seen());
    await choose({ kind: 'event', id: made.evs.step1 });
    await page.keyboard.press('Control+k');
    await page.getByTestId('find').getByRole('textbox', { name: 'Search' }).fill('border moves');
    await page.getByTestId('search-result').filter({ hasText: 'Border moves' }).first().click();
    await group.waitFor();
    assert.ok(await seen());
  });

  if (theMap) await h.step('While History plays, borders: move by themselves, only the recorded, jump; each read from the picture as it plays', async () => {
    const words = await select.locator('option').allTextContents();
    assert.deepEqual(words, ['Move by themselves', 'Only those recorded as moving', 'Jump']);
    for (const [way, plain, recorded] of [['all', true, true], ['recorded', false, true], ['jump', false, false]] as const) {
      await select.selectOption(way);
      const spring = await play([1940, 2, 1], 0.25, 2600, ['north', 'south']), steps = await play([1950, 4, 1], 1, 2600, ['step1', 'step2']);
      assert.ok(spring[spring.length - 1]!.share.every((v) => v > 0.94) && steps[steps.length - 1]!.share[0]! > 0.94, `${way}: History played through`);
      assert.equal(partly(spring, 0) >= 3, plain, `${way}: the plain change of 1940 is seen moving in ${partly(spring, 0)} pictures`);
      assert.equal(partly(spring, 1) >= 3, recorded, `${way}: the recorded one in ${partly(spring, 1)}`);
      assert.equal(partly(steps, 0) >= 3, plain, `${way}: the step of 1950 in ${partly(steps, 0)}`);
      if (!plain) assert.ok(partly(spring, 0) + partly(steps, 0) + partly(steps, 1) === 0, `${way}: no picture between`);
    }
    // Standing on a date the map is as on that date, whatever is chosen.
    await day(1940, 4, 15);
    const s = await share('south');
    assert.ok(s > 0.06 && s < 0.94, 'the recorded one on its way on a date');
    await shot('s2-jump');
    // Each choice one step for Undo.
    await page.keyboard.press('Control+z');
    await settled('m.play === false');
    assert.equal(await select.inputValue(), 'recorded');
    await page.keyboard.press('Control+z');
    await settled('m.play === true');
    assert.equal(await select.inputValue(), 'all');
    assert.equal(await mapSettings(), made.settings, 'as it was');
  });

  if (theMap) await h.step('The same three in the menu beside Play', async () => {
    await page.getByTestId('timeline-more').click();
    await page.getByTestId('history-borders-jump').waitFor();
    await shot('s3-the-menu');
    await page.getByTestId('history-borders-jump').click();
    await settled('m.play === "jump"');
    assert.equal(await select.inputValue(), 'jump', 'the switch in Properties says it too');
    assert.equal(partly(await play([1950, 4, 1], 1, 2300, ['step1']), 0), 0);
    await page.getByTestId('timeline-more').click();
    await page.getByTestId('history-borders-all').click();
    await settled('m.play === true');
    assert.ok(partly(await play([1950, 4, 1], 1, 2300, ['step1']), 0) >= 3);
  });

  if (theMap) await h.step('Each change arrives before the next one sets off: on, the first step is done when the second sets off; off, it takes its full time and the second waits; no jump either way', async () => {
    /** How much of the first step is taken when the second sets off (1 June 1951), and whether the first ever jumps. */
    const told = (seen: Array<{ year: number; share: number[] }>) => {
      const i = seen.findIndex((f) => f.year >= 1951.415), gap = Math.max(...seen.slice(1).map((f, j) => f.share[0]! - seen[j]!.share[0]!));
      return { first: seen[i]!.share[0]!, gap, second: Math.max(0, ...seen.filter((f) => f.share[0]! < 0.9).map((f) => f.share[1]!)), end: seen[seen.length - 1]!.share };
    };
    const on = told(await play([1950, 4, 1], 1, 4200, ['step1', 'step2']));
    assert.ok(on.first > 0.94, `on: all of the first step is taken by then (${on.first})`);
    await page.getByTestId('border-moves-each').uncheck();
    await settled('m.full === true');
    assert.equal(await page.getByTestId('border-moves-keep').count(), 0, 'nothing is cut short now: the switch for that is gone');
    const off = told(await play([1950, 4, 1], 1, 4200, ['step1', 'step2']));
    assert.ok(off.first > 0.3 && off.first < 0.94, `off: the first step is still on its way (${off.first})`);
    assert.ok(off.second < 0.12, `the second waits at the border (${off.second})`);
    for (const [name, x] of [['on', on], ['off', off]] as const) assert.ok(x.gap < 0.5, `${name}: no jump (${x.gap})`);
    await shot('s4-each-off');
    await page.keyboard.press('Control+z');
    await settled('!m.full');
    assert.ok(await page.getByTestId('border-moves-each').isChecked());
    await page.getByTestId('border-moves-keep').waitFor();
  });

  if (theMap) await h.step('A length I set is never cut short: switched off, the history works the arrival out anew at once; the change\'s own word wins', async () => {
    // Set for eight months from January; the next step sets off on 1 April.
    await day(1960, 5, 15);
    const on = await share('long');
    assert.ok(on > 0.2 && on < 0.9, `on: still on its way in May (${on})`);
    await page.getByTestId('border-moves-keep').uncheck();
    await settled('m.keepLengths === false');
    await page.waitForTimeout(300);
    assert.ok((await share('long')) > 0.94, 'off: done when the next step set off, at once on the same date');
    await day(1960, 3, 1);
    const sped = await share('long');
    assert.ok(sped > 0.3 && sped < 0.94, `it is sped up, it does not jump (${sped} on 1 March)`);
    // Its own word, in its box, wins over the map's.
    const own = (keep: boolean) => page.waitForFunction(([id, k]) => JSON.parse((window as any).__mapmaker.store.world.get('effect', id).transition).keep === k, [made.fx.long, keep] as [string, boolean]);
    await choose({ kind: 'change', id: made.fx.long });
    await page.getByTestId('change-keep').check();
    await own(true);
    await day(1960, 5, 15);
    const kept = await share('long');
    assert.ok(Math.abs(kept - on) < 0.05, `kept by its own word: ${kept}`);
    await page.keyboard.press('Control+z');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('effect', id).transition).keep === undefined, made.fx.long);
    await choose(null);
    await page.keyboard.press('Control+z');
    await settled('m.keepLengths === undefined');
    await page.waitForTimeout(300);
    assert.ok(Math.abs((await share('long')) - on) < 0.02, 'as it was');
    assert.equal(await mapSettings(), made.settings);
  });

  if (theMap) await h.step('The outline of the land on its way: seen round the land of the event chosen, and not when switched off', async () => {
    await day(1940, 3, 1);
    const view = async () => { await page.mouse.move(700, 1000); await page.waitForTimeout(250); return decodePNG(await page.screenshot()); };
    const [x0, y0] = await at(90, 62), [x1, y1] = await at(98, 56);
    /** Points of two pictures that differ, on the outline of the south's land, and inside it. */
    const differ = (a: any, b: any) => { let edge = 0, inside = 0; for (let y = Math.round(y0) - 3; y <= y1 + 3; y++) for (let x = Math.round(x0) - 3; x <= x1 + 3; x++) { const i = (y * a.width + x) * 4; if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) < 24) continue; if (x < x0 + 4 || x > x1 - 4 || y < y0 + 4 || y > y1 - 4) edge++; else inside++; } return { edge, inside }; };
    const spring = { kind: 'event', id: made.evs.spring };
    await choose(spring);
    const on = await view();
    await choose(null);
    await page.getByTestId('border-moves-outline').uncheck();
    await settled('m.outline === false');
    await choose(spring);
    const off = await view();
    const d = differ(on, off);
    assert.ok(d.edge > 200 && d.inside < 40, `the dashes and nothing else: ${JSON.stringify(d)}`);
    // (The land can still be clicked, and the border under the pointer is still lit.)
    await choose(null);
    await page.getByTestId('border-moves-outline').check();
    await settled('m.outline === undefined');
    await choose(spring);
    assert.ok(differ(on, await view()).edge < 20, 'there again');
    await choose(null);
  });

  // ---- films
  /** A film's frames as exports draw them, small: how much of each change's land West shows, frame after frame. */
  const film = (names: readonly Name[]) => page.evaluate(([boxes]) => {
    const m = (window as any).__mapmaker, s = m.store, B = m.bench, W = 380, H = 140, row = s.world.get('sequence', s.shotId), now = B.borderMoves.filmNow(s.world, s.engine, JSON.parse(row.settings));
    const cam = { lon: 102, lat: 62, zoom: Math.log2((360 * (W / 38)) / (0.96 * W)), rotation: 0, projection: 'equirectangular' };
    const st = { ...now, width: W, height: H, overlays: [], labels: false, graticule: false, eventsBox: undefined, camera: now.camera.map((k: any) => ({ ...k, camera: cam })) };
    const cx = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D, r = new B.MapRenderer(), pass = { ...B.PASS_DEFS.find((d: any) => d.name === 'fills') };
    r.quality = { ...B.EXPORT_QUALITY };
    const pts = (boxes as number[][]).map(([w, a, e, b]) => { const out: number[] = []; for (let y = Math.ceil((69 - b) * 10) + 1; y < (69 - a) * 10 - 1; y += 3) for (let x = Math.ceil((w - 83) * 10) + 1; x < (e - 83) * 10 - 1; x += 2) out.push((y * W + x) * 4); return out; });
    const frames: number[][] = [];
    for (let f = 0; f < st.frames; f++) { cx.clearRect(0, 0, W, H); B.renderFrame(cx, r, s.world, s.engine, st, f, pass, W, H, null); const d = cx.getImageData(0, 0, W, H).data; frames.push(pts.map((list) => list.filter((q) => d[q + 2] - d[q] > 20).length / list.length)); }
    // (`shown`: the film as it is read: how long it stands is worked out from what it shows.)
    return { fps: st.fps as number, frames, settings: row.settings as string, shown: JSON.parse(JSON.stringify(now)) as any };
  }, [names.map((n) => [...LAND[n]])] as [number[][]]);
  const between = (f: { frames: number[][] }, i: number) => f.frames.filter((x) => x[i]! > 0.05 && x[i]! < 0.95).length;
  const setsOff = (f: { fps: number; frames: number[][] }) => f.frames.findIndex((x) => x.some((v, k) => Math.abs(v - f.frames[0]![k]!) > 0.03)) / f.fps;
  const ALL: Name[] = ['north', 'south', 'step1', 'step2', 'long', 'after'];

  if (theFilms) await h.step('A film\'s Transitions, in the same words: every change moves, only the recorded, none; read from its frames', async () => {
    await page.locator('[data-testid^=studio-present]').first().click();
    await page.getByTestId('new-shot-history').click();
    await page.getByTestId('shot-editor').waitFor();
    const all = await film(ALL);
    for (let i = 0; i < ALL.length; i++) assert.ok(between(all, i) >= 3, `${ALL[i]} is seen moving in ${between(all, i)} frames`);
    await page.getByTestId('shot-tab-look').click();
    const mode = page.getByTestId('transition-mode');
    assert.deepEqual(await mode.locator('option').allTextContents(), ['Move by themselves', 'Only those recorded as moving', 'Jump']);
    assert.equal(await mode.inputValue(), 'all');
    await mode.scrollIntoViewIfNeeded();
    await shot('s5-the-film');
    const mine = (so: string) => page.waitForFunction((body) => { const s = (window as any).__mapmaker.store; return !!new Function('t', 'st', `return ${body}`)(...((st) => [st.transitions, st])(JSON.parse(s.world.get('sequence', s.shotId).settings))); }, so);
    await mode.selectOption('instant');
    await mine('t.mode === "instant"');
    assert.equal(await page.getByTestId('transition-in-turn').count(), 0, 'nothing moves: nothing to say about what waits');
    const none = await film(ALL);
    assert.ok(ALL.every((_, i) => between(none, i) === 0), 'jump: no frame between');
    await mode.selectOption('recorded');
    await mine('t.mode === "recorded"');
    const some = await film(ALL);
    assert.deepEqual(ALL.map((n, i) => (between(some, i) > 0 ? n : '')).filter(Boolean).sort(), ['long', 'south'], 'only those recorded as moving');
    await mode.selectOption('all');
    await mine('t.mode === "all"');
    // Each arrives before the next sets off: off, the first of two steps takes its full second and a half.
    const took = (f: { fps: number; frames: number[][] }, i: number) => (f.frames.findIndex((x) => x[i]! >= 0.97) - f.frames.findIndex((x) => x[i]! > 0.03)) / f.fps;
    const before = took(await film(ALL), 2);
    await page.getByTestId('transition-in-turn').uncheck();
    await mine('t.full === true');
    const full = await film(ALL);
    assert.ok(took(full, 2) > before + 0.3, `the first step takes ${took(full, 2)} s, ${before} s before`);
    assert.ok(ALL.every((_, i) => between(full, i) >= 3), 'and every change still moves');
    assert.ok(full.frames[full.frames.length - 1]!.every((v) => v > 0.97) && full.frames.slice(-Math.round(full.fps * 0.95)).every((x) => x.every((v) => v > 0.97)), 'the film still rests a second at its end');
    await page.keyboard.press('Control+z');
    await mine('!t.full');
    const back = (await film(ALL)).shown;
    for (const end of ['before', 'after']) assert.ok(Math.abs(back.standing[end] - all.shown.standing[end]) < 0.1, `it stands as it did (${end}: ${back.standing[end]}, ${all.shown.standing[end]})`);
    assert.deepEqual({ ...back, standing: null }, { ...all.shown, standing: null }, 'back as it was made');
  });

  if (theFilms) await h.step('A film\'s Timing: how long it stands at its start, told by hand and worked out again', async () => {
    const was = await film(ALL);
    await page.getByTestId('shot-tab-camera').click();
    const field = page.getByTestId('shot-stands-before');
    await field.scrollIntoViewIfNeeded();
    await field.fill('3'); await field.press('Enter');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('sequence', s.shotId).settings).standing.before === 3; });
    const now = await film(ALL), stood = JSON.parse(was.settings).standing.before as number;
    assert.ok(Math.abs(setsOff(now) - setsOff(was) - (3 - stood)) < 0.1, `its first border sets off ${setsOff(now)} s in, ${setsOff(was)} s before`);
    assert.ok(Math.abs(now.frames.length - was.frames.length - (3 - stood) * was.fps) <= 1, 'the film is so much longer');
    await shot('s6-the-films-timing');
    const needed = page.getByTestId('shot-stands-before-auto');
    assert.equal(await needed.isChecked(), false, 'a number by hand: "as needed" is off');
    await needed.check();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('sequence', s.shotId).settings).standing.auto === 'both'; });
    const again = await film(ALL);
    assert.ok(setsOff(again) >= 1 && again.frames.length === now.frames.length, 'worked out again, within the length it has now');
    // Off: it stays as it stands now, to the frame.
    await needed.uncheck();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('sequence', s.shotId).settings).standing.auto === 'after'; });
    const held = await film(ALL);
    assert.deepEqual([held.frames.length, setsOff(held)], [again.frames.length, setsOff(again)], 'kept as it stood');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
    await page.waitForFunction((x) => { const s = (window as any).__mapmaker.store; return s.world.get('sequence', s.shotId).settings === x; }, was.settings);
  });

  // ---- what was made before the overhaul
  /** Everything of the project that a switch-over could touch, as it is kept. */
  const record = () => page.evaluate(() => { const w = (window as any).__mapmaker.store.world; return JSON.stringify(['effect', 'sequence', 'map_space', 'event'].map((t) => w.all(t).map((r: any) => JSON.stringify(r)).sort())); });

  if (theFilms) await h.step('A film made before: it plays as it did until its tick is set, and the tick taken off gives it back exactly', async () => {
    const old = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, day = (y: number) => B.gregorian.fromCivil({ year: y, month: 1, day: 1 });
      const st = B.defaultShot(s.spaceId, s.camera, day(1949), day(1953), 24, 8);
      delete st.transitions.inTurn;
      const id = s.execute((w: any) => B.commands.createSequence(w, 'A film made before', st));
      s.set({ shotId: id, shotFrame: 0 });
      return s.world.get('sequence', id).settings as string;
    });
    await page.getByTestId('shot-tab-look').click();
    await page.getByTestId('transition-old-note').waitFor();
    const tick = page.getByTestId('transition-new-way');
    assert.equal(await tick.isChecked(), false);
    assert.equal(between(await film(['step1', 'step2']), 0), 0, 'as it was: the plain changes are done on their dates');
    await shot('s7-a-film-made-before');
    await tick.check();
    await page.getByTestId('transition-old-note').waitFor({ state: 'detached' });
    const now = await film(['step1', 'step2']);
    assert.ok(between(now, 0) >= 3 && between(now, 1) >= 3, 'the new way: both are seen moving');
    await tick.uncheck();
    await page.getByTestId('transition-old-note').waitFor();
    assert.deepEqual(JSON.parse((await film(['step1'])).settings), JSON.parse(old), 'exactly as it was');
  });

  if (theFilms) await h.step('An older map: one button switches all of it over, said beforehand; one Undo brings all of it back', async () => {
    // As a project made before the overhaul holds it: its changes recorded without the marker, and no word about Play.
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      s.execute((w: any) => m.bench.commands.run(w, 'The map as made before', (tx: any) => {
        for (const f of w.all('effect')) if (f.transition) { const { inTurn: _i, ...sp } = JSON.parse(f.transition); tx.update('effect', { ...f, transition: JSON.stringify(sp) }); }
        const sp = w.get('map_space', s.spaceId), st = JSON.parse(sp.settings); delete st.borderMoves; tx.update('map_space', { ...sp, settings: JSON.stringify(st) });
      }));
    });
    await page.getByTestId('studio-history').click();
    await choose(null);
    await page.getByTestId('border-moves-old').waitFor();
    assert.equal(await page.getByTestId('border-moves-old-count').textContent(), '2 changes recorded as moving, 1 film and History\'s Play');
    assert.equal(await select.inputValue(), 'recorded', 'as it always was');
    await page.getByTestId('border-moves-switch-over').scrollIntoViewIfNeeded();
    await shot('s8-an-older-map');
    const before = await record();
    assert.equal(partly(await play([1950, 4, 1], 1, 2300, ['step1']), 0), 0, 'its plain changes jump while it plays, as before');
    const high = (await page.getByTestId('border-moves-old').boundingBox())!.height;
    await page.getByTestId('border-moves-switch-over').click();
    await page.getByTestId('border-moves-old').waitFor({ state: 'detached' });
    // (Said where the button was, as high as before: nothing below it moves under the pointer.)
    assert.equal(await page.getByTestId('border-moves-switched').textContent(), 'Switched to the new way: 2 changes recorded as moving, 1 film and History\'s Play.');
    assert.equal((await page.getByTestId('border-moves-switched').boundingBox())!.height, high);
    assert.equal(await page.getByTestId('help-pop').count(), 0);
    assert.equal(await select.inputValue(), 'all');
    assert.ok(partly(await play([1950, 4, 1], 1, 2300, ['step1']), 0) >= 3, 'now they move');
    await shot('s9-switched-over');
    await page.keyboard.press('Control+z');
    await page.getByTestId('border-moves-old').waitFor();
    assert.equal(await record(), before, 'one step: everything exactly as it was');
    await page.getByTestId('border-moves-switch-over').click();
    await page.getByTestId('border-moves-old').waitFor({ state: 'detached' });
  });

  if (theFilms) await h.step('Saved, closed and opened again: every switch is as it was left, the map\'s and the film\'s', async () => {
    await page.getByTestId('border-moves-keep').uncheck();
    await settled('m.keepLengths === false');
    await page.getByTestId('border-moves-outline').uncheck();
    await page.getByTestId('border-moves-each').uncheck();
    await settled('m.full === true && m.outline === false');
    await select.selectOption('jump');
    await settled('m.play === "jump"');
    await h.saved();
    const kept = await record();
    await page.reload();
    await page.getByText('Border switches', { exact: false }).first().dblclick();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker?.store; return !!s?.world && s.world.all('effect').length > 5; });
    assert.equal(await record(), kept, 'the project as it was saved');
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await choose(null);
    await group.waitFor();
    assert.equal(await select.inputValue(), 'jump');
    assert.equal(await page.getByTestId('border-moves-each').isChecked(), false);
    assert.equal(await page.getByTestId('border-moves-outline').isChecked(), false);
    await page.getByTestId('border-moves-each').check();
    assert.equal(await page.getByTestId('border-moves-keep').isChecked(), false, 'kept while it was hidden');
    await shot('s10-opened-again');
    assert.equal(partly(await play([1950, 4, 1], 1, 2300, ['step1']), 0), 0, 'and they do what they say');
  });
}
