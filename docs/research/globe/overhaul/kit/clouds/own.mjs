// (D1060, D1062) Invented planets' clouds and the fine shapes close in (the Earth's too) in the kit's test browser:
// OWN_CLOUDS=0 switches them off for a page before the app loads (a "before" without a second copy of the app),
// OWN_CLOUDS=1 on; left out, as the app comes (on). The globe's own `settled()` waits for the clouds' picture.
// CLOUD_WIDTH=4096: the cloud picture that wide (the test browser draws one of 8,192 in a minute and a half).
// (D1081) CLOUD_HEIGHT=1: clouds with height close in; 0: without; left out, as the app comes.
export async function ownClouds(page, on = process.env.OWN_CLOUDS) {
  if (process.env.CLOUD_HEIGHT) await page.addInitScript((v) => { try { localStorage.setItem('mapmaker.globe.cloudHeight', v); } catch { /* (no store) */ } }, process.env.CLOUD_HEIGHT);
  if (process.env.CLOUD_WIDTH) await page.addInitScript((v) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', v); } catch { /* (no store) */ } }, process.env.CLOUD_WIDTH);
  if (on === undefined || on === '') return;
  await page.addInitScript((v) => { try { localStorage.setItem('mapmaker.globe.ownClouds', v); } catch { /* (no store) */ } }, String(on));
}
