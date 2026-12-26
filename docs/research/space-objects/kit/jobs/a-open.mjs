// The star map's own project opened, on the star map, seen flat.
export default async ({ page, wait, store, base }) => {
  await page.goto(base); await page.click('[data-testid=pp-carry-on]', { timeout: 12000 });
  await page.waitForFunction(() => { try { return window.__mapmaker.store.world.all('map_space').length > 0; } catch { return false; } }, null, { timeout: 12000 }); await wait(700);
  await store(() => { const s = window.__mapmaker.store; s.openMap(s.world.all('map_space').find((x) => x.name === 'Star map').id); s.set({ selection: null }); }); await wait(800);
  await page.getByTestId('view-map').click({ timeout: 15000 }); await wait(3500);   // (flat or 3D is kept in the browser, not in the project: a new one opens in 3D)
  return await page.evaluate(() => 'panel: ' + !!document.querySelector('[data-testid=tool-rail]'));
};
