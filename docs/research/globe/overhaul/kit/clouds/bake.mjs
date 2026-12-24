// The globe's weather tried outside the app (D1060): a planet's weather (a WeatherSpec as JSON: earth-spec.ts, or one
// read out of the app) made into its cloud picture by the same code the app uses, in a test browser, and written out
// as bytes (four a dot: thickness, kind, the fine shapes' tile twice) with a small note beside it.
//   node docs/research/globe/overhaul/kit/clouds/bake.mjs <spec.json> <out.rgba> [width] [month 0-11] [hours] [seed]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../../../../../..');
const [SPEC, OUT, WIDTH = '2048', MONTH = '9', HOURS = '0', SEED] = process.argv.slice(2);
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s]`, ...a);
const bundle = await build({
  stdin: { contents: `export * from './src/globe3d/weather.ts'; export * from './src/globe3d/weather-gl.ts';`, resolveDir: ROOT, loader: 'ts' },
  bundle: true, format: 'iife', globalName: 'Weather', write: false, target: 'es2022',
});
const spec = JSON.parse(readFileSync(SPEC, 'utf8'));
if (SEED) spec.seed = Number(SEED);
const browser = await chromium.launch(), page = await (await browser.newContext()).newPage();
page.on('console', (m) => console.log('  page:', m.text().slice(0, 600)));
page.on('pageerror', (e) => console.log('  page error:', String(e).slice(0, 600)));
await page.setContent('<body></body>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const r = await page.evaluate(async ({ spec, width, month, hours }) => {
  const W = window.Weather, f32 = (a) => Float32Array.from(a);
  const s = { ...spec, temp: spec.temp.map(f32), rain: spec.rain.map(f32), sea: f32(spec.sea), heightKm: f32(spec.heightKm), currents: f32(spec.currents) };
  const gl = document.createElement('canvas').getContext('webgl2');
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const t = [performance.now()], w = W.prepareWeather(s); t.push(performance.now());
  const f = W.weatherFields(w, s.lambda[month], hours); t.push(performance.now());
  const maker = new W.WeatherMaker(gl), job = maker.begin(f, width); t.push(performance.now());
  while (!job.step());
  const height = width >> 1, px = new Uint8Array(width * height * 4), fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, job.texture, 0);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now());
  const err = gl.getError();
  let b = ''; for (let i = 0; i < px.length; i += 32768) b += String.fromCharCode(...px.subarray(i, i + 32768));
  const c = w.circulation;
  return { px: btoa(b), note: { width, height, month, hours, seed: s.seed, ms: { prepare: t[1] - t[0], fields: t[2] - t[1], begin: t[3] - t[2], picture: t[4] - t[3] }, glError: err, asked: job.asked, drawn: job.drawn, coverAsked: w.asked, circulation: c, storms: w.storms.length } };
}, { spec, width: Number(WIDTH), month: Number(MONTH), hours: Number(HOURS) });
writeFileSync(OUT, Buffer.from(r.px, 'base64')); writeFileSync(OUT + '.json', JSON.stringify(r.note));
log(JSON.stringify(r.note));
await browser.close();
