// (Step 10) What holds the page while what that step made is used, each thing by itself: args { map, world, empty: a system with nothing in it, n: how many of the longest are told, only: those over so many ms, skip: [how the names of those left out begin] }.
export default async ({ page, args, open, still, fly, held, wait }) => {
  const T = (id) => page.getByTestId(id), said = [], n = args.n ?? 5, only = args.only ?? 20;
  const look = async (what, f) => {
    if (args.skip?.some((x) => what.startsWith(x))) return;
    try { const r = await held(f, n); said.push(`${what}: ${r.over50} tasks with over 50 ms of the app's own; the longest ${r.longest.filter((x) => x.own > only).map((x) => `${x.own} of ${x.ms} (${x.by.slice(0, 220)})`).join(' | ') || `under ${only}`}`); } catch (e) { said.push(`${what}: FAILED ${String(e).split('\n')[0].slice(0, 200)}`); }
  };
  await open(args.map); await still(); if (await T('globe-open-worlds').isVisible() && !(await T('globe-worlds-list').count())) await T('globe-open-worlds').click();
  await fly(args.world); await wait(5000);
  // (On the ground, where the eye goes by the middle of the picture; and back up.)
  await look('down to the ground', async () => { await page.evaluate(() => { const v = window.__globe, p = v.view.pos, r = Math.hypot(...p); v.standAt(Math.atan2(p[1], p[0]) * 57.29578, Math.asin(p[2] / r) * 57.29578); }); await wait(6000); });
  await look('up again', async () => { await page.evaluate(() => window.__globe.leaveGround()); await wait(4000); });
  await still();
  // (The panel of films, each ready film chosen; one begun and stopped.)
  await look('films opened', async () => { await T('globe-open-films').click(); await wait(1500); });
  for (const p of ['past', 'year', 'eclipse']) if (await page.locator(`[data-testid=globe-film-path] option[value=${p}]`).count()) await look(`film ${p} chosen`, async () => { await T('globe-film-path').selectOption(p); await wait(1500); });
  await look('a film made, six seconds of it', async () => { await T('globe-film-path').selectOption('year'); await T('globe-film-make').click(); await wait(6000); await T('globe-film-stop').click(); await wait(2500); });
  await still().catch(() => {});
  // (Sizes, and the whole of it; the panel of films has taken the list's place.)
  if (!(await T('globe-worlds-list').count())) await T('globe-open-worlds').click(); await wait(500);
  await look('the whole system', async () => { await fly(null, { settle: false }); await wait(2500); });
  await look('sizes enlarged and true', async () => { await T('globe-sizes-enlarged').first().click(); await wait(2500); await T('globe-sizes-true').first().click(); await wait(2500); });
  // (A new system's first star and planet, on the globe.)
  if (args.empty) {
    await open(args.empty); await still().catch(() => {}); await wait(1500);
    const add = (what) => look(`+ ${what}`, async () => { await page.locator(`[data-testid=globe-first-${what}], [data-testid=own-list-add-${what}]`).first().click(); await wait(500); await T('own-body-ok').click(); await wait(3000); });
    await add('star'); await page.keyboard.press('Escape'); await wait(300); await add('planet');
  }
  return said.join('\n');
};
