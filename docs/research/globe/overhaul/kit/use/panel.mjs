// The look panel for maps, worlds, looks: args { shots: [{ map, world, look, camera, stand, name, unfold: all|none }] }: the whole length of it in one picture (the window made tall)
import { join } from 'node:path';
export default async ({ page, args, out, open, still, wait, world }) => {
  const said = [], T = (id) => page.getByTestId(id), size = page.viewportSize();
  for (const c of args.shots) {
    if (c.map) { await open(c.map); await wait(400); await still(); }
    if (await T('globe-sheet-close').count()) { await T('globe-sheet-close').evaluate((b) => b.click()); await wait(200); }
    if (c.world) { await T('globe-world-quick').selectOption(c.world); await wait(2500); await still(); }
    if (c.to !== undefined) { await page.evaluate((i) => window.__globe.flyTo(i, true), typeof c.to === 'number' ? c.to : await world(c.to)); await wait(900); await still(); }
    if (c.look && await T('globe-look-quick').count()) { await T('globe-look-quick').selectOption(c.look); await wait(700); await still(); }
    await T('globe-open-look').click(); await wait(400);
    const folds = await page.evaluate((all) => { const d = [...document.querySelectorAll('.globe-sheet details')]; const was = d.map((x) => [x.dataset.testid ?? x.querySelector('summary')?.textContent, x.open]); if (all) for (const x of d) x.open = true; return was; }, c.unfold !== false);
    await wait(200); await page.setViewportSize({ width: size.width, height: 2400 }); await wait(700);
    await page.getByTestId('globe-sheet').screenshot({ path: join(out, `${c.name}.png`) });
    const h = await page.locator('.globe-sheet-body').evaluate((e) => [e.scrollHeight, e.clientHeight]);
    await page.setViewportSize(size); await wait(500);
    said.push(`${c.name}: ${h.join(' of ')} px; folds ${JSON.stringify(folds)}`);
    await T('globe-sheet-close').evaluate((b) => b.click()); await wait(200);
  }
  return said.join('\n');
};
