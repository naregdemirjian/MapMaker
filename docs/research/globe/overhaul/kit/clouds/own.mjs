// (D1060) Invented planets' clouds in the kit's test browser: OWN_CLOUDS=1 switches them on for a page before the
// app loads (while the step is being built they are off as the app comes), OWN_CLOUDS=0 off (for a "before" in a
// copy of the app that has them); left out, as the app comes. The globe's own `settled()` waits for their picture.
// CLOUD_WIDTH=4096: the cloud picture that wide (the test browser draws one of 8,192 in a minute and a half).
export async function ownClouds(page, on = process.env.OWN_CLOUDS) {
  if (process.env.CLOUD_WIDTH) await page.addInitScript((v) => { try { localStorage.setItem('mapmaker.globe.cloudWidth', v); } catch { /* (no store) */ } }, process.env.CLOUD_WIDTH);
  if (on === undefined || on === '') return;
  await page.addInitScript((v) => { try { localStorage.setItem('mapmaker.globe.ownClouds', v); } catch { /* (no store) */ } }, String(on));
}
