// Step 2 (D13002): a brushed attack in the interface. With the Disasters tool's brush a stroke is drawn across Europe;
// the attack is then the thing chosen, its row of looks at hand; a look is pressed and one undo takes it back. Then one
// kept from before (no look named): pressed with Select, its one button gives it the new look, one undo takes it back.
//   OUT_DIR=<folder> node ui.mjs <port>
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p;
const state = () => a.run((m, s) => { const th = s.selection?.kind === 'disaster' ? window.__disasterLooks.things(s.world).find((t) => t.id === s.selection.id) : null; return { sel: s.selection?.kind, things: window.__disasterLooks.things(s.world).map((t) => [t.set?.count ?? 1, t.look?.appearance ?? 'kept']), title: document.querySelector('[data-testid="disaster-panel"] h3')?.textContent, where: document.querySelector('[data-testid="disaster-where"]')?.textContent, scope: document.querySelector('[data-testid="disaster-scope-one"]')?.textContent, look: th?.look?.appearance ?? null, drew: { ...window.__disasterLooks.lastLooks } }; });
const page = async (name) => { await p.screenshot({ path: `${process.env.OUT_DIR ?? 'overhaul-out'}/${name}.png` }); console.log('shot', name); };
await a.view(8, 50, 2600, 1, 3000);
await a.run((m, s) => { s.set({ tool: 'disaster', disaster: { ...s.disaster, id: 'nuclear', many: true, count: 400, brushKm: 220, least: 100, most: 1000, over: 6, overUnit: 'hours' } }); });
const box = await a.canvas.boundingBox(), at = (fx, fy) => [box.x + fx * box.width, box.y + fy * box.height];
await p.mouse.move(...at(0.3, 0.55)); await p.mouse.down();
for (let i = 1; i <= 24; i++) await p.mouse.move(...at(0.3 + 0.4 * (i / 24), 0.55 - 0.12 * Math.sin((i / 24) * Math.PI)), { steps: 2 });
await p.mouse.up(); await p.waitForTimeout(600);
console.log('brushed', JSON.stringify(await state()));
await a.view(8, 50, 2600, 1.5, 9000);
await page('ui-1-brushed');
await p.getByTestId('disaster-look-realistic').click(); await p.waitForTimeout(2500);
await page('ui-2-realistic-playing');
await p.waitForTimeout(9000);
console.log('realistic', JSON.stringify(await state()));
await p.getByTestId('disaster-look-rings').click(); await p.waitForTimeout(1500);
console.log('rings', JSON.stringify(await state()));
await page('ui-3-rings');
await a.run((m, s) => { s.undo(); }); await p.waitForTimeout(800);
console.log('one undo', JSON.stringify(await state()));
// One kept from before: brushed without a look named, as before this step.
await a.run((m, s) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 300, most: 1000, windDeg: 60, path: [[-3.7, 40.4]], widthKm: 60, count: 40, spreadDays: 0.1, t: { day: s.t0.day + 1, ms: s.t0.ms }, seed: 5, look: { wind: 'steady', ground: 'all' } })); s.set({ tool: 'select', selection: null }); });
const one = await a.run((m, s) => { const th = window.__disasterLooks.things(s.world).find((t) => !t.look?.appearance), k = window.__disasterLooks.strikes(th); return [k.lon[0], k.lat[0]]; });
await a.view(one[0], one[1], 420, 2, 5000);
await p.mouse.click(...at(0.5, 0.5)); await p.waitForTimeout(800);
console.log('kept pressed', JSON.stringify(await state()));
await page('ui-4-kept');
await p.getByTestId('disaster-look-new').click(); await p.waitForTimeout(9500);
console.log('given the look', JSON.stringify(await state()));
await page('ui-5-kept-new-look');
await a.run((m, s) => { s.undo(); }); await p.waitForTimeout(800);
console.log('one undo', JSON.stringify(await state()));
console.log([...new Set(a.errs)].join('\n').slice(0, 1200));
await a.b.close();
