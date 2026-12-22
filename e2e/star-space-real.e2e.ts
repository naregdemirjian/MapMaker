// (D6006) Deep space far in, on the real stars round the Sun: 8 and 64 times closer round Sirius the picture is
// mostly dark space with lit dust of real contrast in it, never a veil from edge to edge; a rift stays a dark lane.
//   node --disable-warning=ExperimentalWarning e2e/star-space-real.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { PASSES, spaceTools } from './star-space-tools.ts';

const h = new Harness('star-space-real', 4488);
try {
  await h.open();
  const p = h.page;
  const { draw, measure, goTo, home, placeOf } = spaceTools(p);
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
    await goTo(cam, 'Sirius', 3); const near = await measure(await draw('near', ['background', 'nebula']));
    await goTo(cam, 'Sirius', 6); const far = await measure(await draw('far', ['background', 'nebula']));
    console.log(`    whole: dark ${whole.dark.toFixed(2)}, contrast ${whole.contrast.toFixed(0)}, warmth ${whole.warm.toFixed(2)}; 8 times closer: dark ${near.dark.toFixed(2)}, contrast ${near.contrast.toFixed(0)}; 64 times: dark ${far.dark.toFixed(2)}, contrast ${far.contrast.toFixed(0)}`);
    // The marks are set from pictures judged good (docs/research/star-maps/looks/L2b-*.jpg); round 1 gave a veil: no dark space at all.
    assert.ok(near.dark > 0.2 && near.dark < 0.85 && near.contrast > 60, '8 times closer: dark space and lit dust of real contrast');
    assert.ok(far.dark > 0.25 && far.dark < 0.92 && far.contrast > 30, '64 times closer: dark space and lit dust, not a haze');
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
