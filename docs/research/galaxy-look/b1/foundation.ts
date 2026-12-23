// A, the foundation, for the default Milky Way or a studio design:  node foundation.ts <folder to write to> [m51|fleecy|lens|ragged]
// -> my-plan1024.bin, my-sheet1024.bin, my-more.bin, my-lights.bin (four numbers a cell each), against the kit's by cmp.py.
import fs from 'node:fs';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { MILKY_WAY_6, settings6 } from '../../../../src/space/galaxy6-settings.ts';
import { milkyWayCourses } from '../../../../src/space/galaxy6-milky-way.ts';
import { designOf, studioCourses } from './designs.ts';
const [dir, name] = process.argv.slice(2); let t = performance.now();
const lap = (w: string): void => { console.log(w, Math.round(performance.now() - t), 'ms'); t = performance.now(); };
const s = settings6(name ? designOf(name) : MILKY_WAY_6), courses = name ? studioCourses(name, s) : milkyWayCourses(); lap(`${courses.length} courses`);
const f = foundation6(s, courses); lap('foundation');
for (const [n, a] of [['plan1024', f.plan], ['sheet1024', f.sheet], ['more', f.more], ['lights', f.lights]] as const) fs.writeFileSync(`${dir}/my-${n}.bin`, Buffer.from(a.buffer));
