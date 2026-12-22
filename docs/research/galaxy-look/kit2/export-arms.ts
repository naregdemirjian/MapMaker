// Round 2: the app's own Milky Way (its measured arms, bar, sizes) written out for the kit. Run from the repository's root:
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/kit2/export-arms.ts > docs/research/galaxy-look/kit2/mw-arms.json
import { DEFAULT_GALAXY, drawnModel } from '../../../../src/space/galaxy.ts';
import { strandsOf, courseAt } from '../../../../src/space/galaxy-arms.ts';
const m = drawnModel(DEFAULT_GALAXY) as any;
const strands = strandsOf(m).map((s: any) => {
  const pts: number[][] = [];
  for (let b = s.to + 25; b >= s.from - 25; b -= 1) pts.push([...courseAt(s, b), b]);
  return { name: s.name, pitch: s.pitch, from: s.from, to: s.to, width: s.width, weight: s.weight, rRef: s.rRef, betaRef: s.betaRef, pts };
});
console.log(JSON.stringify({ radiusLy: m.radiusLy, bar: m.bar, bulge: m.bulge, disc: m.disc, thickness: m.thickness, home: m.home, strands }));
