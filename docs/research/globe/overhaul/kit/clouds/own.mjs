// (D1060) Invented planets' clouds in the kit's test browser: OWN_CLOUDS=1 switches them on for a page before the
// app loads (while the step is being built they are off as the app comes), OWN_CLOUDS=0 off (for a "before" in a
// copy of the app that has them); left out, as the app comes. The globe's own `settled()` waits for their picture.
export async function ownClouds(page, on = process.env.OWN_CLOUDS) {
  if (on === undefined || on === '') return;
  await page.addInitScript((v) => { try { localStorage.setItem('mapmaker.globe.ownClouds', v); } catch { /* (no store) */ } }, String(on));
}
