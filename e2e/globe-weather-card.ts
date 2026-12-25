// What a graphics card makes of an invented planet's weather, read back from it number by number (D1085): the clouds'
// picture as src/globe3d/weather-gl.ts draws it, layer by layer and copy by copy (its smaller levels), and the numbers it
// is worked out from. The Windows check (globe-direct3d.e2e.ts) runs it through Direct3D; run by itself, it does the same
// in the test browser here, so that the two can be laid side by side (kit/clouds/card.py):
//
//   node --disable-warning=ExperimentalWarning e2e/globe-weather-card.ts <out>
//
// Written into <out>: <name>-<layer>-<level>.rgba.gz (the bytes on the card, four a dot), card.json (each level's size and
// means, and what is counted of the numbers behind), weather.hlsl or whatever the card's own language is (the program's text
// as the browser hands it on, where it says).
import type { Page } from 'playwright';
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

/** The check's made-up weather: warm, wet at the equator and in two belts, all sea (run in the page too: nothing from outside in it). */
export function checkWeather() {
  const W = 96, H = 48, n = W * H, deg = Math.PI / 180;
  const sea = new Float32Array(n).fill(1), none = new Float32Array(n), temp: Float32Array[] = [], rain: Float32Array[] = [], lambda: number[] = [];
  for (let m = 0; m < 12; m++) {
    const t = new Float32Array(n), r = new Float32Array(n);
    for (let j = 0; j < H; j++) {
      const lat = 90 - ((j + 0.5) * 180) / H, sl = Math.sin(lat * deg);
      for (let i = 0; i < W; i++) { t[j * W + i] = 28 - 50 * sl * sl; r[j * W + i] = 220 * Math.exp(-((lat / 7) ** 2)) + 90 * Math.exp(-(((Math.abs(lat) - 48) / 12) ** 2)) + 8; }
    }
    temp.push(t); rain.push(r); lambda.push(((m + 0.5) / 12) * 2 * Math.PI);
  }
  return {
    W, H, temp, rain, lambda, monthDays: 30.4, sea, heightKm: none, currents: none, radiusKm: 6371, omega: 7.292e-5, retrograde: false, locked: false,
    hadleyDeg: 35.1, cells: 3, gravity: 1, scaleHeightKm: 8.5, clouds: 0.5, cloudAlbedo: 0.45, pressureBar: 1, seed: 7,
  };
}

/** A way of making the picture: with its two layers or not, and with lines of the weather's program changed (each must be there). */
export interface Way { name: string; deep: boolean; change?: Array<[string, string]>; behind?: boolean }

/** What is behind a dot of the picture, in place of its second layer's numbers: written as whole numbers of 32 bits. */
const BEHIND = 'o1 = vec4(base, highT, t, highS);';
const SECOND_LAYER = /\n    o1 = vec4\(floor\(parts[^\n]*/;

export async function weatherOnCard(page: Page, out: string, ways: Way[], width = 2048): Promise<string[]> {
  mkdirSync(out, { recursive: true });
  const bundle = await build({
    stdin: { contents: "export * from './src/globe3d/weather.ts'; export * from './src/globe3d/weather-gl.ts';", resolveDir: ROOT, loader: 'ts' },
    bundle: true, format: 'iife', globalName: '__Weather', write: false, target: 'es2022',
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const said: string[] = [], notes: Record<string, unknown> = {};
  for (const way of ways) {
    const r = await page.evaluate(async ({ way, width, spec, behind, second }) => {
      const W = (window as any).__Weather, gl = document.createElement('canvas').getContext('webgl2')!;
      gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
      const missed: string[] = [], source = gl.shaderSource.bind(gl), of = new RegExp(second);
      gl.shaderSource = (s: WebGLShader, src: string) => {
        if (src.includes('uniform float u_deep;')) {
          for (const [from, to] of way.change ?? []) { if (!src.includes(from)) missed.push(from); src = src.replace(from, to); }
          if (way.behind) { if (!of.test(src)) missed.push('the second layer'); src = src.replace(of, `\n    ${behind}`); }
        }
        source(s, src);
      };
      const w = W.prepareWeather((0, eval)(`(${spec})`)()), f = W.weatherFields(w, w.spec.lambda[8]), maker = new W.WeatherMaker(gl);
      const draw = maker.draw.bind(maker);
      let last: unknown[] = [];
      maker.draw = (...a: unknown[]) => { last = a; return draw(...a); };
      const job = maker.begin(f, width, 16, undefined, way.deep);
      while (!job.step());
      const height = width >> 1, fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      const packed = async (px: Uint8Array) => {
        const u = new Uint8Array(await new Response(new Blob([px as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
        let b = ''; for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768));
        return btoa(b);
      };
      const levels: Array<{ layer: number; level: number; w: number; h: number; mean: number[]; full: number[]; px: string }> = [];
      if (!way.behind) for (let layer = 0; layer < (way.deep ? 2 : 1); layer++) for (let level = 0; width >> level >= 1; level++) {
        const lw = Math.max(1, width >> level), lh = Math.max(1, height >> level), px = new Uint8Array(4 * lw * lh);
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, job.texture, level, layer);
        gl.readPixels(0, 0, lw, lh, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const mean = [0, 0, 0, 0], full = [0, 0, 0, 0];
        for (let i = 0; i < px.length; i++) { mean[i & 3] += px[i]; if (px[i] >= 250) full[i & 3]++; }
        levels.push({ layer, level, w: lw, h: lh, mean: mean.map((v) => v / (lw * lh)), full: full.map((v) => v / (lw * lh)), px: await packed(px) });
      }
      // The numbers behind: the same program into pictures of whole numbers.
      let numbers: Record<string, unknown> | null = null;
      if (way.behind) {
        const tex = () => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height); return t; };
        const A = tex(), B = tex();
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, B, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        const a = last.slice(); a[6] = 0; a[7] = height; a[8] = 0; a[9] = width;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        draw(...a);
        const pic = new Float32Array(4 * width * height), num = new Float32Array(4 * width * height);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, pic);
        gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, num);
        const n = width * height, c = { dots: n, clear: 0, clearBaseBelow: 0, clearBaseZero: 0, clearHighTNaN: 0, clearHighS: 0, clearSheetFull: 0, cloudy: 0, cloudyBaseBelow: 0, cloudyHighTNaN: 0, cloudySheetFull: 0 }, seen: Record<string, number> = {};
        for (let i = 0; i < n; i++) {
          const base = num[4 * i], highT = num[4 * i + 1], t = num[4 * i + 2], highS = num[4 * i + 3], sheet = pic[4 * i + 2], clear = t >= 1;
          if (clear) { c.clear++; if (base < 0) c.clearBaseBelow++; if (base === 0) c.clearBaseZero++; if (highT !== highT) c.clearHighTNaN++; if (highS > 0) c.clearHighS++; if (sheet > 0.98) c.clearSheetFull++; const k = String(base); if (k in seen || Object.keys(seen).length < 8) seen[k] = (seen[k] ?? 0) + 1; }
          else { c.cloudy++; if (base < 0) c.cloudyBaseBelow++; if (highT !== highT) c.cloudyHighTNaN++; if (sheet > 0.98) c.cloudySheetFull++; }
        }
        numbers = { ...c, baseWhereClear: seen };
      }
      const text = gl.getExtension('WEBGL_debug_shaders')?.getTranslatedShaderSource(maker.progs.weather.f) ?? '', even = gl.getExtension('WEBGL_debug_shaders')?.getTranslatedShaderSource(maker.progs.soft.f) ?? '';
      const info = gl.getExtension('WEBGL_debug_renderer_info'), err = gl.getError();
      const note = { drawnBy: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', asked: job.asked, drawn: job.drawn, missed, glError: err, numbers };
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return { levels, note, text, even };
    }, { way, width, spec: checkWeather.toString(), behind: BEHIND, second: SECOND_LAYER.source });
    for (const l of r.levels) writeFileSync(join(out, `${way.name}-${l.layer}-${l.level}.rgba.gz`), Buffer.from(l.px, 'base64'));
    if (r.text) { writeFileSync(join(out, `${way.name}-weather.txt`), r.text); writeFileSync(join(out, `${way.name}-evened.txt`), r.even); }
    notes[way.name] = { ...r.note, levels: r.levels.map(({ px: _px, ...l }) => l) };
    if (r.note.missed.length) said.push(`${way.name}: lines to change that are not there: ${r.note.missed.join(' | ')}`);
    const first = r.levels.filter((l) => l.level === 0).map((l) => `layer ${l.layer} mean ${l.mean.map((v) => v.toFixed(1)).join(' ')}, full ${l.full.map((v) => (100 * v).toFixed(1) + '%').join(' ')}`).join('; ');
    said.push(`${way.name}: ${first || JSON.stringify(r.note.numbers)}`);
  }
  writeFileSync(join(out, 'card.json'), JSON.stringify(notes, null, 1));
  return said;
}

/** The program as it is; and as it was, where the clear sky's thickness could fall under nothing (D1085). */
const BEFORE: Array<[string, string]> = [['  return max(y, 0.0);\n}', '  return y;\n}']];
export const WAYS: Way[] = [
  { name: 'plain', deep: false }, { name: 'height', deep: true }, { name: 'behind', deep: true, behind: true },
  { name: 'plain-before', deep: false, change: BEFORE }, { name: 'height-before', deep: true, change: BEFORE }, { name: 'behind-before', deep: true, behind: true, change: BEFORE },
];

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch(), page = await (await browser.newContext()).newPage();
  page.on('console', (m) => { if (m.type() !== 'log') console.log(`  page (${m.type()}):`, m.text().slice(0, 300)); });
  await page.setContent('<body></body>');
  for (const line of await weatherOnCard(page, resolve(process.argv[2] ?? join(ROOT, '.tmp', 'weather-card')), WAYS)) console.log(line);
  await browser.close();
}
