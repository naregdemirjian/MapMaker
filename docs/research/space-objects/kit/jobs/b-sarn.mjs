export default async ({ page, wait, shot, store }) => {
  await page.evaluate(() => window.mock?.clean()); await store(() => { const s = window.__mapmaker.store; s.openMap(s.world.all('map_space').find((x) => x.name === 'The Asta system').id); s.set({ selection: null }); }); await wait(400);
  await page.locator('button', { hasText: 'View:' }).first().click(); await page.getByTestId('view-globe').click(); await page.waitForFunction(() => !!document.querySelector('[data-testid=globe-worlds-list]'), null, { timeout: 15000 }); await wait(1500);
  await page.getByTestId('globe-worlds-list').getByText('Kesh', { exact: true }).first().click(); await wait(4500); await page.mouse.move(1740, 860); await wait(200); await shot('n-globe-kesh', { png: true });
  await page.locator('button', { hasText: 'View:' }).first().click(); await page.getByTestId('view-orbits').click(); await wait(300);
};
