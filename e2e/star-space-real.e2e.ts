// (D6006, D6008) Deep space far in, on the real stars round the Sun: 8 and 64 times closer round Sirius and the Sun
// the picture is clouds with dark gaps, smooth, with no hole round the star; a rift stays a dark lane.
//   node --disable-warning=ExperimentalWarning e2e/star-space-real.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { PASSES, spaceTools } from './star-space-tools.ts';

const h = new Harness('star-space-real', 4488);
try {
  await h.open();
  const p = h.page;
  const { draw, measure, goTo, home, placeOf, grain, starAt, around } = spaceTools(p);
  await h.step('The real stars round the Sun in Deep space: far in round Sirius, and a rift among bright stars', async () => {
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Real'); await p.getByTestId('project-create').click();
    await p.getByTestId('new-map-starmap').check(); await p.getByTestId('new-map-starworld').check();
    await p.getByTestId('star-source-real').click(); await p.waitForTimeout(500);
    await p.getByTestId('create-world').first().click();
    await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(1200);
    await p.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, sp = s.spaceId;
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'rift', name: 'Dark River', points: [[-6, -14], [6, -10], [20, -12], [30, -4], [32, -9], [20, -18], [4, -17], [-6, -19]] }));
      s.execute((w: any) => c.applyTheme(w, sp, 'deep-space'));
      s.execute((w: any) => c.setLook(w, sp, { level: 'map' }, { 'space.quality': 'medium', 'lens.grain': 0 }));
      s.set({ selection: null });
    });
    await p.getByTestId('view-map').click(); await p.waitForTimeout(800);
    const cam = await home();
    assert.ok(PASSES.length > 10);
    const whole = await measure(await draw('whole', ['background', 'nebula']));
    const set = (values: Record<string, unknown>) => p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values)); }, values);
    const marks: Record<string, { dark: number; contrast: number; grain: number; near: number; far: number }> = {};
    for (const [star, closer] of [['Sirius', 3], ['Sirius', 6], ['Sun', 3], ['Sun', 6]] as const) {
      const name = `${star}${closer}`;
      await goTo(cam, star, closer);
      const m = await measure(await draw(name, ['background', 'nebula'])), hole = await around(name, await starAt(star));
      await set({ 'mix.sky': 0 }); const g = await grain(await draw(`${name}-dust`, ['background', 'nebula'])); await set({ 'mix.sky': 1 });
      marks[name] = { ...m, grain: g, ...hole };
      console.log(`    round ${star}, ${2 ** closer} times closer: dark ${m.dark.toFixed(2)}, contrast ${m.contrast}, grain ${g.toFixed(2)}, round the star ${hole.near.toFixed(0)} against ${hole.far.toFixed(0)}`);
    }
    console.log(`    whole: dark ${whole.dark.toFixed(2)}, contrast ${whole.contrast.toFixed(0)}, warmth ${whole.warm.toFixed(2)}`);
    // The marks are set from pictures judged good (docs/research/star-maps/looks/L2c-*.jpg). Round 1 gave a veil (no dark
    // space), round 2 a ripple (grain 1.8) and a black hole round each bright star. Grain: no more than a third over the design's.
    for (const name of ['Sirius3', 'Sun3']) assert.ok(marks[name].dark > 0.15 && marks[name].dark < 0.85 && marks[name].contrast > 60 && marks[name].grain < 1.2, `${name}: clouds with dark gaps, smooth`);
    for (const name of ['Sirius6', 'Sun6']) assert.ok(marks[name].dark > 0.25 && marks[name].dark < 0.95 && marks[name].contrast > 30 && marks[name].grain < 1.48, `${name}: clouds with dark gaps, smooth`);
    for (const m of Object.values(marks)) assert.ok(m.near > 0.35 * m.far || m.far < 34, 'no hole round the star');
    assert.ok(whole.dark > 0.4 && whole.contrast > 40, 'the whole map: dark gaps between lit banks');
    // The rift: its middle against the lit dust beside it.
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), cam);
    const at = await placeOf(14, -14), beside = await placeOf(10, -2);
    const rift = await measure('whole', [at[0] - 20, at[1] - 20, 40, 40]), lit = await measure('whole', [beside[0] - 20, beside[1] - 20, 40, 40]);
    console.log(`    the rift's middle: lightness ${rift.mean.toFixed(0)}; the lit dust beside it: ${lit.mean.toFixed(0)}`);
    assert.ok(rift.mean < 0.35 * lit.mean && rift.mean < 30, 'a rift among bright stars is a dark lane');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
