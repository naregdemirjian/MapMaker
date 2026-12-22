/** A new project whose first map is our solar system, in Map Studio, seen side by side. */
export async function open(T, view = 'row') {
  const { page, wait } = T;
  await T.makeSolar();
  await page.getByTestId('project-new').click(); await wait(300);
  await page.getByTestId('project-name').fill('Row');
  await page.getByTestId('project-create').click(); await wait(900);
  const pick = page.getByTestId('new-map-solar');
  await pick.waitFor({ timeout: 8000 });
  await pick.click(); await wait(200);
  const create = page.getByTestId('new-map-create');
  if (await create.count()) await create.click();
  await page.waitForFunction(() => { const s = window.__mapmaker.store, m = s.world?.get('map_space', s.spaceId); return m?.kind === 'space'; }, null, { timeout: 15000 });
  await wait(900);
  if (view) { await page.getByTestId('view-button').click(); await page.getByTestId(`view-${view}`).click(); await wait(1500); }
  return page;
}
export default async function (T) {
  const { page, wait, shot } = T;
  await open(T, null);
  await shot('orbits');
  await page.getByTestId('view-button').click(); await wait(300);
  await shot('view-menu');
  await page.getByTestId('view-row').click(); await wait(1800);
  await shot('row');
  console.log(await T.list());
  console.log('overlaps:', (await T.overlaps()).join(', '));
  console.log(JSON.stringify(await T.canvasBox()));
  console.log(await page.evaluate(() => { const s = window.__mapmaker.store; return JSON.stringify([s.camera, s.pageNow(), s.seenSpace(s.world.get('map_space', s.spaceId)).row]); }));
}
