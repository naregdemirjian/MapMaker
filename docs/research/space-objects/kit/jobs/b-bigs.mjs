import { readFileSync } from 'node:fs';
const S = process.env.SCRATCH, pic = (f) => `data:image/png;base64,${readFileSync(S + 'draw/' + f).toString('base64')}`;
export default async ({ page, wait, shot, store }) => {
  await page.evaluate(readFileSync(S + 'kit/mock.js', 'utf8')); await page.evaluate(() => { window.mock.clean(); document.querySelectorAll('canvas').forEach((c) => { c.style.visibility = ''; }); }); await page.mouse.move(1740, 860);
  await page.locator('button', { hasText: 'View:' }).first().click(); await page.getByTestId('view-orbits').click(); await wait(500);
  const open = async (n) => { await store((x) => { const s = window.__mapmaker.store; s.openMap(s.world.all('map_space').find((q) => q.name === x).id); s.set({ selection: null }); }, n); await wait(800); };
  await open('The Asta system'); await shot('n-big-asta', { png: true }); await open('The Ossa system'); await shot('n-big-ossa', { png: true });
  // small, a little closer in, the calculated thing in the middle, nothing of the app's buttons over it
  await page.setViewportSize({ width: 1290, height: 602 }); await wait(300);
  for (const [map, file, pict, name, scale, dx] of [['The Ossa system', 'n-sys-ossa', 'big-true.png', 'Ossa', .3, 52], ['The Ishkar system', 'n-sys-ishkar', 'q-sys.png', 'Ishkar', .36, 66]]) {
    await open(map); await page.mouse.move(620, 272); await page.mouse.wheel(0, -240); await wait(700); await page.mouse.move(1100, 560); await wait(150);
    await page.evaluate(async ([P, n, k, dx]) => { const m = window.mock; m.clean(); const cv = [...document.querySelectorAll('canvas')].find((c) => c.getBoundingClientRect().height > 300 && c.offsetParent), r = cv.getBoundingClientRect(), g = m.over(cv), x = r.left + r.width / 2, y = r.top + r.height / 2, i = await m.img(P); g.imageSmoothingQuality = 'high'; g.fillStyle = '#010203'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.drawImage(i, x - i.width * k / 2, y - i.height * k / 2, i.width * k, i.height * k); m.name(g, n, x + dx, y);
      let p = cv.parentElement; for (let up = 0; up < 4 && p; up++, p = p.parentElement) for (const e of p.children) if (!e.contains(cv) && e !== cv && !e.classList.contains('mock-over')) { const b = e.getBoundingClientRect(); if (b.width && b.left >= r.left - 1 && b.right <= r.right + 1 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1) { e.dataset.hid = '1'; e.style.visibility = 'hidden'; } } }, [pic(pict), name, scale, dx]);
    await wait(120); await shot(file, { png: true, clip: { x: 304 + 14, y: 64, width: 604, height: 416 } });
    await page.evaluate(() => { document.querySelectorAll('[data-hid]').forEach((e) => { e.style.visibility = ''; delete e.dataset.hid; }); window.mock.clean(); });
  }
  await page.setViewportSize({ width: 1916, height: 1118 });
};
