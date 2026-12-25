// (Step 5c) Is a world without neighbours drawn by the programs of before, letter for letter? Every kind of world the copy of
// before knows, the air and the scene, and every other text of the drawing; how many pictures each new kind reads (16 at most):
//   node --disable-warning=ExperimentalWarning programs.mjs <copy of before> <repository>
import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
const [was, now] = await Promise.all(process.argv.slice(2).map((d) => import(pathToFileURL(join(resolve(d), 'src/globe3d/shaders.ts')).href)));
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ');
const pictures = (s) => (s.match(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?sampler\w+\s+[^;]+;/g) ?? []).reduce((n, x) => n + x.split(',').length, 0);
let same = 0, not = 0;
for (const kind of Object.keys(was.SCENE_PARTS)) for (const f of ['airShader', 'compositeShader']) {
  const a = bare(was[f](kind)), b = bare(now[f](kind)); let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a === b) same++; else { not++; console.log(kind, f, `DIFFERS: ${a.slice(Math.max(0, i - 60), i + 80)} >>> ${b.slice(Math.max(0, i - 60), i + 80)}`); }
}
for (const n of Object.keys(was)) if (typeof was[n] === 'string') { if (bare(was[n]) === bare(now[n])) same++; else { not++; console.log('DIFFERS:', n); } }
console.log(`${same} programs and texts of before are the same letter for letter, ${not} are not (${Object.keys(was.SCENE_PARTS).join(', ')})`);
for (const kind of Object.keys(now.SCENE_PARTS)) if (!(kind in was.SCENE_PARTS)) console.log(`new: ${kind}, ${pictures(now.compositeShader(kind))} pictures (its air ${pictures(now.airShader(kind))})`);
