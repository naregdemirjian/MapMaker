// Step 5 (D13007): a slow kind's life on the screen after "Play", and a look tried by pointing at its picture.
//   OUT_DIR=<folder> node life.mjs <port> '<json>'
//   json: [{ "kind": "wildfire", "size": 60, "at": [22.4, 38.4], "km": 260, "days": 2, "secs": [0.5, 2, 4, 6, 8, 9.5, 11] }, …]
//   Pictures: <kind>-life-<seconds>.png as the screen's clock runs; <kind>-try-<look>.png with the mouse on a picture; <kind>-tried.png after it has gone.
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), { p } = a, OUT = process.env.OUT_DIR ?? 'overhaul-out', b = await a.canvas.boundingBox();
await a.terrain(true);
for (const j of JSON.parse(process.argv[3])) {
  const look = { ...defaultLook(j.kind), ground: 'nature', ways: 4, appearance: 'symbol' };
  await a.run((m, s, { j, look }) => {
    for (const t of window.__disasterLooks.things(s.world)) s.execute((w) => m.bench.commands.removeDisaster(w, t.id));
    s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: j.kind, size: j.size, windDeg: 60, at: j.at, t: s.t0, seed: j.seed ?? 7, look }));
    const id = window.__disasterLooks.things(s.world).at(-1).id; s.set({ tool: 'select', selection: { kind: 'disaster', id }, multi: null });
  }, { j, look });
  await a.view(j.at[0], j.at[1], j.km, j.days ?? 0, 3000);
  const clip = { x: b.x + b.width / 2 - 480, y: b.y + b.height / 2 - 320, width: 960, height: 640 }, shot = (name) => p.screenshot({ path: `${OUT}/${j.kind}-${name}.png`, clip });
  await shot('symbol');
  for (const t of ['realistic', 'symbol']) { await p.getByTestId(`disaster-look-${t}`).hover(); await p.waitForTimeout(1200); await shot(`try-${t}`); }
  await p.getByTestId('disaster-sel-date').hover(); await p.waitForTimeout(900); await shot('tried');
  await p.getByTestId('disaster-look-realistic').click(); await p.mouse.move(b.x + 40, b.y + b.height - 40);
  const began = Date.now(), at = [];
  for (const sec of j.secs) {
    const wait = sec * 1000 - (Date.now() - began);
    if (wait > 0) await p.waitForTimeout(wait);
    at.push(((Date.now() - began) / 1000).toFixed(1)); await shot(`life-${sec}`);
  }
  console.log(j.kind, 'shots begun at', at.join(' '), 's');
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
