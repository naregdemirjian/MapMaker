// (Step 5c, D1138) A card that prepares programs on its own time and can say so, as Windows' does. (Here the drawing always waits for
// them, so a fault of waiting never shows.) Every kind with other worlds in the sky, or with the clouds' height, takes 6 s:
//   node slow-card.mjs [eye|true|visible] > <the photographer's STAY folder>/slow.json
// slow.done then says after how many seconds the worlds were drawn with nothing touched meanwhile (null: they never came).
const camera = process.argv[2] ?? 'eye';
const code = `(async () => {
  const v = window.__globe, r = v.renderer, gl = r.gl, SAYS = 0x91B1, wait = (ms) => new Promise((f) => setTimeout(f, ms));
  if (!window.__asked) {
    const ask = gl.getProgramParameter.bind(gl); window.__asked = new Map(); r.parallel = { COMPLETION_STATUS_KHR: SAYS };
    gl.getProgramParameter = (p, x) => {
      if (x !== SAYS) return ask(p, x);
      if (!window.__asked.has(p)) window.__asked.set(p, performance.now());
      return performance.now() - window.__asked.get(p) > 6000;
    };
  }
  const own = v.system, sharp = async () => { for (let i = 0; i < 150 && !(v.settled() && v.kind === 'sharp'); i++) await wait(200); };
  v.set({ camera: '${camera}', speed: 0 }); v.setSystem(null); await sharp(); await wait(500);
  for (const k of [...r.scenes.keys()]) if (/Balls|Deep/.test(k)) r.scenes.delete(k);
  window.__asked.clear();
  const from = performance.now(); v.setSystem(own, false, 'invented');
  for (let i = 0; i < 150; i++) { await wait(200); if (/Balls/.test(r.drawnBy)) return ['${camera}', (performance.now() - from) / 1000, r.drawnBy]; }
  return ['${camera}', null, r.drawnBy];
})()`;
console.log(JSON.stringify({ eval: code }));
