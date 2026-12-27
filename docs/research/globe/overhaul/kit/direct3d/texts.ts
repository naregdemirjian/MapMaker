// The scene's programs of a shaders.ts as the timing takes them: node texts.ts <shaders.ts> <out> <kinds...>
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [, , file, out, ...kinds] = process.argv, m = await import(pathToFileURL(file).href);
// (As the browser does for Direct3D: the air's tables, read inside loops, are read at their first level.)
const d3d = (t: string) => t.replace('#version 300 es', '#version 310 es').replaceAll('texture(u_transLUT, uv)', 'textureLod(u_transLUT, uv, 0.0)').replaceAll('texture(u_msLUT, uv)', 'textureLod(u_msLUT, uv, 0.0)');
// (A kind in capitals: another program by its name there, such as SHADES_FS, the land's shadows, D1220.)
for (const k of kinds) if (/^[A-Z_]+$/.test(k)) writeFileSync(`${out}/scene-${k}.frag`, d3d(m[k])); else { writeFileSync(`${out}/scene-${k}.frag`, d3d(m.compositeShader(k))); writeFileSync(`${out}/air-${k}.frag`, d3d(m.airShader(k))); }
