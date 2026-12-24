// Lets a scratch copy of the app give a still's light before the film curve as numbers (for light-dump.mjs): node readout.mjs <copy>
// (In place of readout.diff, which fitted the app of 23 December only. Never in the repository itself.)
import { readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const ROOT = process.argv[2], edit = (file, pairs) => { const p = join(ROOT, file); let s = readFileSync(p, 'utf8'); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(`readout: not found in ${file}: ${a}`); s = s.replace(a, b); } writeFileSync(p, s); };
edit('src/globe3d/renderer.ts', [[`    gl.drawArrays(gl.TRIANGLES, 0, 3);\n    this.endTiming(query);`, `    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const G = globalThis as unknown as { __keepLight?: number; __light?: unknown };
    if (G.__keepLight === W * 100000 + H) {
      gl.activeTexture(gl.TEXTURE0 + 15); const t = this.target(W, H, gl.RGBA16F), px = new Float32Array(W * H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, W, H); gl.uniform1i(F.u('u_readout'), 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.uniform1i(F.u('u_readout'), 0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px); gl.bindTexture(gl.TEXTURE_2D, null); const err = gl.getError(); if (err) console.log('light: GL error ' + err); this.freeTarget(t);
      const c3 = new Float32Array(W * H * 3); for (let i = 0; i < W * H; i++) { c3[3 * i] = px[4 * i]; c3[3 * i + 1] = px[4 * i + 1]; c3[3 * i + 2] = px[4 * i + 2]; }
      G.__light = { W, H, exposure: f.exposure, vignette: f.vignette, bloom: f.bloom, E: f.sun.E, gain: f.light?.gain, lights: f.look.lights, star: f.look.starGain, px: c3, frame: f };
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    this.endTiming(query);`]]);
edit('src/globe3d/shaders.ts', [[`vec3 graded(vec3 c) { `, `uniform int u_readout;\nvec3 graded(vec3 c) { if (u_readout == 1) return c; `], [`  vec2 v = p / u_outRes - 0.5;\n  c *= 1.0 - u_vignette`, `  if (u_readout == 1) { o = vec4(c, 1.0); return; }\n  vec2 v = p / u_outRes - 0.5;\n  c *= 1.0 - u_vignette`]]);
console.log('readout: in', ROOT);
