import { open } from './base.mjs';
/**
 * The orbits true to scale (D5001): each body closed in on from three sides, as large as it is drawn against as large as
 * it truly is (its radius in km by the scale of the picture, worked out here, not asked of the app). The rim is found in
 * the picture itself, so 0.99 to 1.01 is right: a soft pixel (the Sun's glow, and Jupiter behind Io from 0, 6, read as part
 * of them). Run as row.mjs says, with BODIES=1,3,6 (Mercury ... Neptune 1 to 8, the Moon 31, Io 51); a picture of each is kept.
 */
const KM = { 0: 695700, 1: 2439.7, 2: 6051.8, 3: 6371, 4: 3389.5, 5: 69911, 6: 58232, 7: 25362, 8: 24622, 31: 1737.4, 51: 1821.6 };
const WANT = 90;
export default async function (T) {
  const { page, wait, shot } = T, out = [];
  await open(T, 'orbits');
  await page.evaluate(() => { const s = window.__mapmaker.store; s.chooseSolarScale(s.spaceId, 'true'); }); await wait(400);
  const box = await T.canvasBox();
  for (const id of (process.env.BODIES ?? '1,3,6').split(',').map(Number)) {
    const name = T.NAMES[id], zoom = Math.log2(WANT / ((KM[id] / 149597870.7) * ((Math.min(box.width, box.height) * 0.46) / 50)));
    await page.getByTestId('search').first().fill(name); await wait(120);
    await page.getByTestId('search-result').filter({ hasText: name }).first().click(); await wait(350); await page.keyboard.press('Escape');
    for (const [lon, lat] of [[-60, 28], [0, 6], [140, 50]]) {
      await page.evaluate(([zoom, lon, lat]) => { const s = window.__mapmaker.store; s.set({ selection: null }); s.setCamera({ ...s.camera, zoom, lon, lat, rotation: 0 }); }, [zoom, lon, lat]); await wait(600);
      const at = await T.hook('starToPage', id), png = (await page.screenshot({ clip: box })).toString('base64'); await shot(`${name}-${lon}-${lat}`, box);
      const rim = await page.evaluate(async ({ png, x, y }) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'), k = window.devicePixelRatio; g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height).data, far = [];
        // (Out from the middle on many straight lines, to where the picture falls to the dark of the sky: the middle one of them.)
        for (let a = 0; a < 360; a += 5) {
          const dx = Math.cos((a * Math.PI) / 180), dy = Math.sin((a * Math.PI) / 180); let last = 0;
          for (let n = 0; n < 380 * k; n++) { const px = Math.round(x * k + dx * n), py = Math.round(y * k + dy * n), o = (py * img.width + px) * 4; if (px < 0 || py < 0 || px >= img.width || py >= img.height) break; if (Math.max(d[o], d[o + 1], d[o + 2]) > 30) last = n; else if (n - last > 6 * k) break; }
          far.push(last / k);
        }
        return far.sort((p, q) => p - q)[far.length >> 1];
      }, { png, x: at[0] - box.x, y: at[1] - box.y });
      out.push(`${name} from ${lon}, ${lat}: ${((rim + 0.5) / WANT).toFixed(2)}`);
    }
  }
  console.log(`drawn against true: ${out.join('; ')}`);
}
