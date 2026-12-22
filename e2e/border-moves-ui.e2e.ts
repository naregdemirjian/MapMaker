// Border moves, worked with by hand (D9005; docs/research/borders/PLAN.md, section 6). The area's kept test of the
// user's own example, with the real pointer at the user's window size: two changes recorded on one day; a click on
// the border of the one that takes longer; "Later by 2 months"; by the record and by the picture it arrives two
// months later and the other is untouched; the keeping unticked and ticked; Undo. Then the strip, the change's
// panel, an older change's switch, several changes at once.
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning e2e/border-moves-ui.e2e.ts
// Pictures (the real window) are written to e2e/output/border-moves-ui/.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Harness, decodePNG } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('border-moves-ui', 4471);
type P = [number, number];

try {
  await h.open();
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
    await page.keyboard.press('Space');
    assert.ok(!(await playing()), 'Space pauses');
    const stopped = await dayNow();
    await shot('11-play-stopped-inside-a-move');
    const seen = await watch(3200);
    assert.ok(seen.every((f) => Math.abs(f.day - stopped) < 1e-6), 'the date stands where Play stopped');
    const ps = steady(seen, plain[0], 'after the stop');
    assert.ok(ps.length >= 5, `the move goes on after the stop (${ps.length} pictures)`);
    assert.deepEqual(seen[seen.length - 1].moves, [], 'then it has arrived and nothing moves');
    await page.waitForTimeout(300);
    assert.deepEqual(await underWay(), [], 'and standing on the date nothing changes');
  });

  await h.step('Paused inside a move and played again at once: the move carries on, no jump', async () => {
    await stand(1950, 3, 1);
    await playButton.click();
    await page.waitForFunction((id) => (window as any).__mapmaker.store.renderer.lastMoves.some((x: any) => x.effectId === id && x.progress > 0.15), plain[0]);
    const going = watch(1500);
    await playButton.click();
    await page.waitForTimeout(250);
    await playButton.click();
    const seen = await going;
    await playButton.click();
    assert.ok(steady(seen, plain[0], 'pause and play').length >= 5);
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
    const going = watch(1200);
    await speed(1 / 12);
    const seen = await going;
    assert.ok(await playing(), 'it plays on');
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
