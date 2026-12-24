// Step 6, second half (D13010): a salvo by hand. Three lines drawn as missiles (never seen: they have no flight); the
// row's note; all launched from the date viewed to end in nuclear strikes; seen in flight and as they land; one undo.
//   OUT_DIR=<folder> node launch.mjs <port>
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), { p } = a, OUT = process.env.OUT_DIR ?? 'overhaul-out';
const say = (what, ok, more = '') => console.log(ok ? 'ok  ' : 'FAIL', what, more);
const settle = async (ms = 500) => { await p.waitForTimeout(50); await p.waitForFunction(() => !window.__mapmaker.store.stepping); await p.waitForTimeout(ms); };
const toPage = (ll) => p.evaluate(([lon, lat]) => window.__mapmaker.lonLatToPage(lon, lat), ll);
const VIEW = [14, 47, 3200];
await a.terrain(true); await a.view(...VIEW, 0, 5000);
await a.run((m, s) => s.set({ dialog: 'new-layer' })); await p.getByTestId('new-layer-dialog').waitFor();
await p.getByTestId('layer-kind-line').click(); await p.getByTestId('new-layer-name').fill('Missiles'); await p.getByTestId('create-layer').click();
await p.getByTestId('feature-options').waitFor(); await p.getByTestId('feature-line-kind').selectOption('missile');
for (const [i, [from, to]] of [[[33, 41.5], [13.4, 52.5]], [[34, 43], [21, 52.2]], [[-6, 53.5], [9.2, 45.5]]].entries()) {
  const q0 = await toPage(from), q1 = await toPage(to);
  await p.mouse.move(q0[0], q0[1]); await p.mouse.down();
  for (let k = 1; k <= 10; k++) await p.mouse.move(q0[0] + ((q1[0] - q0[0]) * k) / 10, q0[1] + ((q1[1] - q0[1]) * k) / 10 + 14 * Math.sin((k / 10) * Math.PI), { steps: 2 });
  await p.mouse.up(); await p.getByTestId('feature-prompt').waitFor(); await p.getByTestId('feature-name').fill(`Missile ${i + 1}`); await p.keyboard.press('Enter'); await settle(700);
}
const ms = () => a.run((m, s) => window.__disasterUi.missilesOn(s.world, s.spaceId).map((x) => [x.name, x.look]));
const strikes = () => a.run((m, s) => window.__disasterLooks.things(s.world).map((t) => [t.kind, t.size, t.look?.appearance ?? null]));
say('three missiles drawn; the row says they have no flight yet', await p.getByTestId('missile-grounded').count() === 1, await p.getByTestId('missile-grounded').innerText().catch(() => ''));
await p.getByTestId('feature-panel').screenshot({ path: `${OUT}/launch-panel.png` }).catch(() => {});
await p.getByTestId('missile-scope-all').click();
await p.getByTestId('missile-launch-ends').selectOption('nuclear'); await p.getByTestId('missile-launch-kt').fill('500');
await p.getByTestId('missile-launch-now').click(); await settle(900);
say('all three launched by one press, each ending in a strike', (await ms()).length === 3 && (await strikes()).length === 3, JSON.stringify([await ms(), await strikes()]));
say('the row has nothing left to launch', await p.getByTestId('missile-grounded').count() === 0);
await a.run((m, s) => s.set({ selection: null, multi: null }));
for (const [name, days, wait] of [['in-flight', 15 / 1440, 3500], ['landing', 30.2 / 1440, 3000], ['day-after', 1, 3500]]) { await a.view(...VIEW, days, wait); await a.shoot(`launch-${name}`); }
await a.run((m, s) => s.undo()); await settle(900);
say('one undo: the drawn lines back, no strike', (await ms()).length === 3 && (await strikes()).length === 0, JSON.stringify([await ms(), await strikes()]));
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 6));
await a.b.close();
