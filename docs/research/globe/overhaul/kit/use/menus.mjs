// What "Go to" and "Camera" offer at each world: args { map, at: [names | 'outside'], make: [ids of new maps to make first] }
export default async ({ page, args, open, still, wait, world, faults }) => {
  const said = [];
  for (const m of args.make ?? []) {
    if (await page.evaluate((n) => window.__mapmaker.store.world.all('map_space').some((x) => x.name === n), m.name)) continue;
    await page.evaluate(() => window.__mapmaker.store.set({ dialog: null })); await wait(200); await page.evaluate(() => window.__mapmaker.store.set({ dialog: 'new-world' })); await wait(700);
    if (m.group) { await page.getByTestId(`new-map-${m.group}`).click(); await wait(400); } await page.getByTestId(`new-map-${m.id}`).click(); await wait(300); await page.getByTestId('new-map-name').fill(m.name); await page.getByTestId('new-map-create').click(); await wait(2500);
  }
  if (args.map) { await open(args.map); await still(); }
  if (args.view) { await page.evaluate(() => 0); }
  const read = async (id) => { const b = page.getByTestId(id); if (!(await b.count())) return '(none)'; if (await b.isDisabled()) return '(off)'; await b.click(); await wait(250); const t = await page.evaluate(() => [...document.querySelectorAll('.menu button, .context-menu button, [role=menuitem], [role=menuitemcheckbox]')].map((x) => x.textContent.trim() + (x.disabled ? ' (off)' : ''))); await page.keyboard.press('Escape'); await wait(200); return [...new Set(t)].join(' | '); };
  for (const n of args.at ?? [null]) {
    if (n && args.worlds) { await page.getByTestId('globe-world-quick').selectOption(n); await wait(1500); await still(); } else if (n) { await page.evaluate((i) => window.__globe.flyTo(i, true), typeof n === 'number' ? n : n === 'outside' ? -1 : await world(n)); await still(); }
    said.push(`${n ?? args.map}\n   go to: ${await read('globe-go-to')}\n   camera: ${await read('globe-camera')}`);
  }
  if (args.stand) { await page.evaluate(([lon, lat]) => window.__globe.standAt(lon, lat, true), args.stand); await wait(1500); await still(); said.push(`standing\n   go to: ${await read('globe-go-to')}\n   camera: ${await read('globe-camera')}`); await page.getByTestId('globe-leave-ground').click(); await wait(2500); await still(); }
  return `${said.join('\n')}\nfaults: ${faults.length}`;
};
