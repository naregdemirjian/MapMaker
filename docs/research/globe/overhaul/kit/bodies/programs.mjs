// (Step 5a) Is a world with one star and no neighbours drawn by today's programs letter for letter, and how many pictures does
// each program read (16 at most, D437)?   node --disable-warning=ExperimentalWarning programs.mjs <repository> <copy with the trial>
import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
const [WAS, NOW] = process.argv.slice(2).map((d) => pathToFileURL(join(resolve(d), 'src/globe3d/shaders.ts')).href), was = await import(WAS), now = await import(NOW);
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ');
const pictures = (s) => (s.match(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?sampler\w+\s+[^;]+;/g) ?? []).reduce((n, x) => n + x.split(',').length, 0);
const all = ['SUNS', 'BALLS', 'RINGLIGHT'];
for (const kind of ['earth', 'planet', 'invented', 'hot', 'all']) for (const [name, f] of [['the air', 'airShader'], ['the scene', 'compositeShader']]) {
  const a = bare(was[f](kind)), b = bare(now[f](kind)); let i = 0; while (i < a.length && a[i] === b[i]) i++;
  console.log(kind.padEnd(9), name.padEnd(10), a === b ? 'letter for letter today\'s' : `DIFFERS: ${a.slice(i - 40, i + 60)} >>> ${b.slice(i - 40, i + 60)}`, `| pictures ${pictures(was[f](kind))}, with every part of the trial ${pictures(now[f](kind, all))}`);
}
for (const n of Object.keys(was)) if (typeof was[n] === 'string' && was[n] !== now[n]) console.log('DIFFERS:', n);
