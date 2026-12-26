// What each program of the globe costs Windows' own compiler to prepare: as it is, as it was at an earlier commit, and with single parts of it
// left out or written another way (D1228). Only Windows can say: the trial in docs/research/globe/overhaul/kit/direct3d hands the same compiler a
// text of its own making, and once found no difference where Windows took twice as long. Not a part of the whole check; run alone by
//
//   [globe: prepare] or [globe: prepare <commit, all 40 letters>]       in the last commit's message, then the Windows check `globe`
//
// Written into <out>/prepare: <kind>-now.hlsl and <kind>-was.hlsl, the programs' text as the browser hands it to that compiler (to be looked into here
// with kit/direct3d/fxc.c).
import type { Page } from 'playwright';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
type Programs = typeof import('../src/globe3d/shaders.ts');
type Kind = Parameters<Programs['compositeShader']>[0];

/** A function of the program with another body (the old one stays, unused: the compiler drops it). */
const swap = (name: string, body: string) => (src: string) => src.replace(new RegExp(`\\n(\\w+) ${name}\\(([^)]*)\\) \\{`), (_m, type: string, args: string) => `\n${type} ${name}(${args}) { ${body} }\n${type} ${name}Whole(${args}) {`);
const put = (from: string | RegExp, to: string) => (src: string) => src.replaceAll(from as string, to);
const both = (...f: Array<(src: string) => string>) => (src: string) => f.reduce((s, g) => g(s), src);

/** The parts of step 9, each left out or written another way (a way that changes nothing of a kind's text is not timed for it). */
export const WAYS: Record<string, (src: string) => string> = {
  'its fine clouds left out': swap('cloudFine', 'return c;'),
  'its clouds with height left out': swap('cloudLow', 'slope = vec3(0.0); return vec3(said.x, cloudBaseKm(), said.x);'),
  'their space not bent': swap('cloudBent', 'return q;'),
  'their lattices not turned': both(put('CLOUD_TURN * b', 'b'), put('CLOUD_TURN * q * 2.4', 'q.yzx * 2.4'), put('CLOUD_TURN * G', 'G.yzx')),
  'neither bent nor turned': both(swap('cloudBent', 'return q;'), put('CLOUD_TURN * b', 'b'), put('CLOUD_TURN * q * 2.4', 'q.yzx * 2.4'), put('CLOUD_TURN * G', 'G.yzx')),
  'the loop of the fine clouds without its break': put('if (w <= 0.0) break;\n    float l = cloudLump(q);', 'float l = cloudLump(q);'),
  'the lumps by the nearest point alone': swap('cloudLump', 'vec3 p = cloudBent(q), c = floor(p - 0.5), f = p - c; ivec3 c0 = ivec3(c); float m = 9.0; for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2), ci = c0 + o; uint h = hash(uint(ci.x) * 73856093u ^ uint(ci.y) * 19349663u ^ uint(ci.z) * 83492791u); vec3 d = vec3(o) + 0.2 + 0.6 * vec3(float(h & 255u), float((h >> 8) & 255u), float((h >> 16) & 255u)) / 255.0 - f; m = min(m, float(h >> 24) / 255.0 + 2.6 * dot(d, d)); } return (1.16 - m) / 0.45;'),
  'the sheen and the mirror left out': swap('shineOf', 'return vec3(0.0);'),
  'the land\'s shadows left out': both(put('if (u_shades.z > 0.5 && h.what == 1) {', 'if (false) {')),
  'the stars not hidden by the day\'s edge': put('if (h.what == 0 && inAir(h)) {', 'if (false) {'),
  'its rings left out': both(swap('ringAt', 'tr = -1.0; return vec4(0.0);'), swap('ringShade', 'return 1.0;')),
};

export async function prepareOnCard(page: Page, out: string, log: (...a: unknown[]) => void, commit: string | null, kinds: Kind[] = ['earth', 'invented', 'inventedDeep', 'inventedBalls', 'inventedBallsDeep', 'citiesBalls', 'hotBalls']): Promise<void> {
  const now: Programs = await import('../src/globe3d/shaders.ts'), dir = join(ROOT, '.tmp', 'was'), to = join(out, 'prepare');
  let was: Programs | null = null;
  mkdirSync(to, { recursive: true });
  if (commit) {
    if (!existsSync(dir)) { execSync(`git fetch --depth=1 origin ${commit}`, { cwd: ROOT }); execSync(`git worktree add --detach "${dir}" ${commit}`, { cwd: ROOT }); }
    was = await import(pathToFileURL(join(dir, 'src', 'globe3d', 'shaders.ts')).href);
  }
  let k = 0;
  /** One program given to the card while nothing else is asked of it, and waited for (a number of its own in it, so that no store of programs has it): seconds; its text as the compiler gets it. */
  const time = (vs: string, fs: string) => page.evaluate(({ vs, fs, k }) => {
    const gl = (window as any).__globe.renderer.gl as WebGL2RenderingContext, end = fs.lastIndexOf('}'), src = `${fs.slice(0, end)}  o.r += ${k}.0e-37 * u_Rg;\n}${fs.slice(end + 1)}`;
    const sh = (type: number, text: string) => { const x = gl.createShader(type)!; gl.shaderSource(x, text); gl.compileShader(x); return x; };
    const t0 = performance.now(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, src), p = gl.createProgram()!;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    const fine = gl.getProgramParameter(p, gl.LINK_STATUS) as boolean, took = (performance.now() - t0) / 1000, why = fine ? '' : (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p) || '').slice(0, 200);
    const text = gl.getExtension('WEBGL_debug_shaders')?.getTranslatedShaderSource(f) ?? '';
    gl.deleteProgram(p); gl.deleteShader(v); gl.deleteShader(f);
    return { took, why, text };
  }, { vs, fs, k: ++k });
  const say = (r: { took: number; why: string }) => `${r.took.toFixed(1)} s${r.why ? ` (not prepared: ${r.why})` : ''}`;
  // (The first of all pays for the compiler's own start.)
  await time(now.FULLSCREEN_VS, now.compositeShader('planet'));
  for (const kind of kinds) {
    const src = now.compositeShader(kind), first = await time(now.FULLSCREEN_VS, src), line = [`now ${say(first)}`];
    writeFileSync(join(to, `${kind}-now.hlsl`), first.text);
    if (was) { const r = await time(was.FULLSCREEN_VS, was.compositeShader(kind)); writeFileSync(join(to, `${kind}-was.hlsl`), r.text); line.push(`as it was ${say(r)}`); }
    line.push(`now, once more ${say(await time(now.FULLSCREEN_VS, src))}`);
    for (const [name, change] of Object.entries(WAYS)) { const other = change(src); if (other !== src) line.push(`${name} ${say(await time(now.FULLSCREEN_VS, other))}`); }
    log(`to prepare, ${kind}: ${line.join('; ')}`);
  }
}
