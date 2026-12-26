export default async ({ page, wait, shot, store }) => {
  const calm = async () => { for (let i = 0; i < 2; i++) await page.locator('.toast .x').first().click({ timeout: 100 }).catch(() => undefined); };
  await page.evaluate(() => window.mock?.clean()); await page.mouse.move(1750, 900);
  const cam0 = await store(() => { const s = window.__mapmaker.store; s.set({ selection: null }); return s.camera; });
  const light = (on) => store((y) => { const mm = window.__mapmaker, s = mm.store, c = mm.bench.commands, st = s.scene.stars.find((x) => x.name === '\u200b'); s.execute((w) => c.updateStars(w, [st.id], { abs_mag: y ? -9.5 : 14, cls: y ? 'O' : '?' })); return [st.id, st.x, st.y]; }, on);
  const to = (k, z) => store(([n, zz, c0]) => { const s = window.__mapmaker.store, st = s.scene.stars.find((x) => x.name === n); s.setCamera({ ...c0, lon: st.lon, lat: st.lat, zoom: c0.zoom + zz }); }, ['\u200b'.repeat(k), z, cam0]);
  const o = [];
  await page.keyboard.press('Escape'); await wait(2500); await calm(); await shot('n-far-light', { png: true });
  await to(1, 2.3); await wait(3600); await shot('n-near-quasar', { png: true }); await to(2, 2.3); await wait(3300); await shot('n-near-pulsar', { png: true }); await to(3, 2.3); await wait(3300); await shot('n-near-hole', { png: true });
  o.push(await light(false)); await store((c0) => window.__mapmaker.store.setCamera(c0), cam0); await wait(3600); await calm(); await shot('n-far-dark', { png: true });
  o.push(await light(true)); await wait(1500);
  return JSON.stringify([cam0, o]);
};
