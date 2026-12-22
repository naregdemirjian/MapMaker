import { open } from './base.mjs';
/** Every size (ROW_SIZES) by every spacing, with and without moons: a picture of each, and what overlaps in it, as it is and after each fit. */
export default async function (T) {
  const { page, wait, shot } = T;
  await open(T);
  const box = await T.canvasBox();
  const b = page.getByTestId('solar-row-open').first(); if (!(await b.isVisible())) await page.getByTestId('quiet-menu').first().click(); await b.click(); await wait(200);
  const pick = (id, v) => page.getByTestId(id).selectOption(v);
  let states = 0, bad = 0;
  const say = async (name) => { states++; const o = await T.overlaps(); if (o.length) { bad++; console.log(name.padEnd(44), '|', o.join(', ')); } };
  const press = async (id) => { const e = page.getByTestId(id); if (await e.isEnabled()) { await e.click(); await wait(70); } };
  for (const sizes of (process.env.ROW_SIZES ?? 'poster').split(',')) for (const spacing of ['even', 'true', 'compressed']) for (const moons of ['none', 'all']) {
    await pick('solar-row-sizes', sizes); await pick('solar-row-spacing', spacing); await pick('solar-row-moons', moons); await wait(150);
    const name = `${sizes}-${spacing}-${moons}`;
    await shot(name, box); await say(name);
    // The sliders at their ends and in between, and the fits after them.
    for (const [id, v] of [['solar-row-size', 'min'], ['solar-row-size', 'max'], ['solar-row-gap', 'max'], ['solar-row-gap', 'min']]) {
      await page.getByTestId(id).evaluate((el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, el[v]); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, v);
      await wait(70); await say(`${name} ${id} ${v}`);
      await press('solar-row-size-fit'); await say(`${name} ${id} ${v} fitted`);
    }
    await page.evaluate(() => { const s = window.__mapmaker.store; s.setCamera({ ...s.camera, zoom: 1.2, rotation: 0, target: [5, 0, 0] }); }); await wait(70); await say(`${name} zoomed`);
    await press('solar-row-gap-fit'); await say(`${name} spacing fitted from zoomed`);
    await press('solar-row-size-fit'); await say(`${name} sizes fitted`);
    await press('solar-row-gap-reset'); await press('solar-row-size-reset'); await wait(70); await say(`${name} reset`);
    const read = await page.locator('[data-testid=solar-row-dialog] .range-head b').allTextContents(); if (read.join() !== '100%,100%') console.log(name, 'resets left', read);
  }
  console.log(`${states} states, ${bad} with bodies overlapping`);
}
