// The default Milky Way's own arm lines, arm names, places and star systems, for the sketches.
import { writeFileSync } from 'node:fs';
import { DEFAULT_GALAXY, galaxyCached } from '/home/user/MapMaker/src/space/galaxy.ts';
import { milkyWayPlan } from '/home/user/MapMaker/src/space/galaxy6-plan.ts';
const g = { ...DEFAULT_GALAXY, layout: 2 as const }, c = galaxyCached(g), p = milkyWayPlan();
const cat: any = c.cat; console.log(Object.keys(cat), Array.isArray(cat.stars) ? cat.stars.length : '', JSON.stringify(cat.stars?.[0] ?? cat[0]).slice(0, 400)); console.log(JSON.stringify(cat.stars?.[40]).slice(0, 300));
console.log('arms', c.arms.map((a) => `${a.name} ${a.path.length}`).join('; '), 'ly per unit', p.ly, 'courses', p.courses.length, p.courses.map((k) => `${k.n}/${k.wide.toFixed(2)}`).join(' '));
writeFileSync(process.argv[2], JSON.stringify({ ly: p.ly, stars: cat.stars, arms: c.arms, courses: p.courses.map((k) => ({ n: k.n, wide: k.wide, wideOld: k.wideOld, x: [...k.x], y: [...k.y], old: [...k.old], gas: [...k.gas], lane: [...k.lane] })) }));
