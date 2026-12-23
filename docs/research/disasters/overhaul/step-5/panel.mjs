// Step 5 (D13007): the panel and the tool of every kind with the Realistic look, pressed as a user presses them.
//   OUT_DIR=<folder> node panel.mjs <port> [kinds, comma between]
//   For each kind: placed with the tool's Realistic (a click on the map), its panel (panel-<kind>.png), "More" open
//   (more-<kind>.png), a part switched off and a colour changed, each one undo. Prints what it found.
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), { p } = a, OUT = process.env.OUT_DIR ?? 'overhaul-out';
const kinds = (process.argv[3] ?? 'earthquake,volcano,flood,wildfire,meteor,drought,accident').split(',');
await a.terrain(true);
await a.view(21.5, 39.5, 700, 0, 2500);
const b = await a.canvas.boundingBox();
for (const kind of kinds) {
  await a.run((m, s) => { s.set({ tool: 'disaster', selection: null, multi: null }); }); await p.waitForTimeout(300);
  await p.getByTestId('disaster-kind').selectOption(kind); await p.waitForTimeout(200);
  await p.getByTestId('disaster-place-look-realistic').click(); await p.waitForTimeout(150);
  if (kinds.indexOf(kind) === 0 || process.env.TOOLS) await p.screenshot({ path: `${OUT}/tool-${kind}.png`, clip: { x: b.x, y: Math.max(0, b.y - 130), width: 1500, height: 170 } });
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(700);
  const looks = p.getByTestId('disaster-looks');
  if (!(await looks.count())) { console.log(kind, 'NO PANEL', await a.run((m, s) => ({ tool: s.tool, sel: s.selection, n: window.__disasterLooks.things(s.world).length, d: s.disaster.id }))); await p.screenshot({ path: `${OUT}/none-${kind}.png` }); continue; }
  const panel = p.getByTestId('disaster-panel'), clip = async (name) => { await panel.screenshot({ path: `${OUT}/${name}.png` }); };
  console.log(kind, 'pressed', await p.getByTestId('disaster-look-realistic').getAttribute('aria-pressed'));
  await clip(`panel-${kind}`);
  if (await p.getByTestId('disaster-more-realistic').count() === 0) { await p.getByTestId('disaster-look-more').click(); await p.waitForTimeout(200); }
  await clip(`more-${kind}`);
  const parts = await p.locator('[data-testid^="disaster-more-part-"]').evaluateAll((l) => l.map((x) => x.dataset.testid.slice(19)));
  const colours = await p.locator('[data-testid="disaster-more-realistic"] input[type=color]').evaluateAll((l) => l.map((x) => `${x.dataset.testid.slice(14)} ${x.value}`));
  console.log(kind, 'parts', parts.join(' '), '| colours', colours.join(', '));
  await p.getByTestId(`disaster-more-part-${parts[0]}`).uncheck(); await p.waitForTimeout(200);
  const off = await a.run((m, s) => { const id = s.selection.id; const ev = window.__disasterLooks.things(s.world).find((t) => t.id === id); return { style: ev.look.style ?? null, parts: ev.parts.map((q) => `${q.name}${q.source.hidden ? ' (off)' : ''}${q.source.dress ? ` [${q.source.dress}]` : ''}`) }; }).catch((e) => e.message);
  console.log(kind, 'off', JSON.stringify(off));
  await a.run((m, s) => { s.undo(); }); await p.waitForTimeout(50); await p.waitForFunction(() => !window.__mapmaker.store.stepping); await p.waitForTimeout(300);
  console.log(kind, 'back', await p.getByTestId(`disaster-more-part-${parts[0]}`).isChecked());
  // (Taken away again: the next one lies on a clean map.)
  await a.run((m, s) => { for (const t of window.__disasterLooks.things(s.world)) s.execute((w) => m.bench.commands.removeDisaster(w, t.id)); });
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
