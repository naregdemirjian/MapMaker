// The project opened anew, clean, on "The Asta system" in Map Studio, seen as orbits.
export default async ({ page, wait, store, base }) => {
  await page.goto(base); await page.click('[data-testid=pp-carry-on]', { timeout: 12000 });
  const asta = () => store(() => { const s = window.__mapmaker?.store, m = s?.world?.all('map_space').find((x) => x.name === 'The Asta system'); if (m) { s.openMap(m.id); s.set({ selection: null }); } });
  // (a new browser opens the project's first map, the star map, a moment later: asked until the system's own screen stands)
  const studio = page.getByTestId('studio-map');
  for (let i = 0; i < 20; i++) { await asta(); await wait(400); if (await studio.isVisible().catch(() => false)) { await studio.click({ timeout: 2000 }).catch(() => undefined); await wait(300); if (await page.getByTestId('own-add-planet').isVisible().catch(() => false)) break; } }
  const view = page.locator('button', { hasText: 'View:' }).first(); if (!/Orbits/.test(await view.textContent())) { await view.click(); await page.getByTestId('view-orbits').click(); }
  await asta(); await wait(700);
  return await page.evaluate(() => (document.querySelector('[data-testid=own-add-planet]')?.offsetParent ? 'open, the map seen' : 'the map is hidden'));
};
