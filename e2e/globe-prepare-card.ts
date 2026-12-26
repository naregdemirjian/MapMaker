// What each program of the globe costs Windows' own compiler to prepare, as it is and as it was at an earlier commit, on one machine in one run (D1228): the
// check's own "to prepare" lines of two runs cannot be laid side by side, since the machines Windows runs on differ by half. Not a part of the whole check;
// run alone by
//
//   [globe: prepare] or [globe: prepare <commit, all 40 letters>]       in the last commit's message, then the Windows check `globe`
//
// Written into <out>/prepare: <kind>-now.hlsl and <kind>-was.hlsl, the programs' text as the browser hands it to that compiler. What of a program weighs is
// found without Windows: docs/research/globe/overhaul/kit/direct3d (weigh.py).
import type { Page } from 'playwright';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
type Programs = typeof import('../src/globe3d/shaders.ts');
type Kind = Parameters<Programs['compositeShader']>[0];

export async function prepareOnCard(page: Page, out: string, log: (...a: unknown[]) => void, commit: string | null, kinds: Kind[] = ['earth', 'invented', 'inventedDeep', 'inventedSuns', 'inventedBalls', 'inventedBallsDeep', 'inventedSunsBalls', 'citiesBalls', 'planetBalls', 'hot', 'hotBalls']): Promise<void> {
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
  // (The first of all pays for the compiler's own start.)
  await time(now.FULLSCREEN_VS, now.compositeShader('planet'));
  for (const kind of kinds) {
    // Now and as it was in turn, twice: the lesser of the two (what else the machine does adds, and never takes away).
    const of: Array<[string, Programs]> = was ? [['now', now], ['was', was]] : [['now', now]], took: Record<string, number> = {};
    let why = '';
    for (let round = 0; round < 2; round++) for (const [name, programs] of of) {
      const r = await time(programs.FULLSCREEN_VS, programs.compositeShader(kind));
      took[name] = Math.min(took[name] ?? Infinity, r.took); why ||= r.why;
      if (!round) writeFileSync(join(to, `${kind}-${name}.hlsl`), r.text);
    }
    log(`to prepare, ${kind}: now ${took.now.toFixed(1)} s${was ? `, as it was ${took.was.toFixed(1)} s: ${(took.now / took.was).toFixed(2)} of it` : ''}${why ? ` (not prepared: ${why})` : ''}`);
  }
}
