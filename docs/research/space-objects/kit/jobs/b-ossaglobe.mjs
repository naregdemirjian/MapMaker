export default async ({ page, wait, shot, store }) => {
  await page.evaluate(() => window.mock?.clean()); await store(() => { const s = window.__mapmaker.store; s.openMap(s.world.all('map_space').find((x) => x.name === 'The Ossa system').id); s.set({ selection: null }); }); await wait(500);
  const v = page.locator('button', { hasText: 'View:' }).first(); await v.click(); await page.getByTestId('view-globe').click(); await page.waitForFunction(() => !!window.__globe && !!document.querySelector('[data-testid=globe-worlds-list]'), null, { timeout: 20000 }).catch(() => undefined); await wait(1500);
  for (let i = 0; i < 3; i++) await page.locator('.toast .x').first().click({ timeout: 100 }).catch(() => undefined);
  await shot('b14-ossa-globe');
  return await page.evaluate(() => ({ canv: [...document.querySelectorAll('canvas')].map((c) => { const r = c.getBoundingClientRect(); return [c.className, c.parentElement.className, r.left, r.top, r.width, r.height].join(' '); }), list: document.querySelector('[data-testid=globe-worlds-list]')?.outerHTML.slice(0, 1800) }));
};
