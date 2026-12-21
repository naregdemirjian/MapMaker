// Step 16a's renders (D921): strokes painted with the brushes, drawn by the app's own 3D (its `still`, as an export
// draws it) in the test browser, for the sheets (step16a.py). Run after building:
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-studio/kit/step16a.ts <out folder>
// It changes nothing in the app.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Harness, encodePng } from '../../../../e2e/harness.ts';
import { designSet, newDesign, summaryOf, type GalaxyDesign } from '../../../../src/space/galaxy-design.ts';
import { applyStart, startById } from '../../../../src/space/galaxy-starts.ts';
import { addTouch, type Touch } from '../../../../src/space/galaxy-touches.ts';

const OUT = process.argv[2] ?? 'step16a-renders';
mkdirSync(OUT, { recursive: true });
const SIX = { seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const of = (d: GalaxyDesign) => ({ kind: 'invented', ...summaryOf(d), v: 2, design: d });
/** A stroke along a spiral (light-years): from r0 to r1, starting at angle a0 (radians), wound at `pitch` degrees, shifted dr in or out. */
const spiral = (r0: number, r1: number, a0: number, pitch: number, dr = 0, n = 48): number[] => {
  const k = 1 / Math.tan((pitch * Math.PI) / 180), p: number[] = [];
  for (let i = 0; i <= n; i++) { const r = r0 * Math.pow(r1 / r0, i / n), a = a0 + k * Math.log(r / r0); p.push(Math.round((r + dr) * Math.cos(a)), Math.round((r + dr) * Math.sin(a))); }
  return p;
};
const paint = (d: GalaxyDesign, ts: Array<Omit<Touch, 'id'>>): GalaxyDesign => ts.reduce((x, t) => addTouch(x, t), d);

// A lens-shaped galaxy (no arms of its own): two arms of star birth, a lane of dust along the inner edge of each, a pink tint on one.
const lens = applyStart(newDesign(SIX, 1), startById('lens')!);
const arms = (d: GalaxyDesign) => paint(d, [
  { what: 'birth', size: 2600, strength: 0.6, soft: 0.5, pts: spiral(4000, 26000, 0, 18) },
  { what: 'birth', size: 2600, strength: 0.6, soft: 0.5, pts: spiral(4000, 26000, Math.PI, 18) },
  { what: 'dust', size: 900, strength: 0.6, soft: 0.3, pts: spiral(4000, 26000, 0, 18, -1100) },
  { what: 'dust', size: 900, strength: 0.6, soft: 0.3, pts: spiral(4000, 26000, Math.PI, 18, -1100) },
  { what: 'tint', size: 7000, strength: 0.6, soft: 0.8, tint: '#f07ac0', pts: spiral(9000, 22000, Math.PI + 2.2, 18) },
]);
// The default spiral with one stroke of each kind.
const spiralD = newDesign(SIX, 1);
const six = (d: GalaxyDesign) => paint(d, [
  { what: 'birth', size: 2600, strength: 0.6, soft: 0.5, pts: spiral(14000, 44000, 0.4, 20) },
  { what: 'dust', size: 900, strength: 0.6, soft: 0.3, pts: spiral(14000, 44000, 0.4, 20, -1200) },
  { what: 'stars', size: 4000, strength: 0.6, soft: 0.7, pts: spiral(14000, 44000, 0.4 + Math.PI, 20) },
  { what: 'tint', size: 9000, strength: 0.7, soft: 0.8, tint: '#46c8c0', pts: spiral(18000, 40000, 0.4 + Math.PI, 20) },
  { what: 'clear', size: 7000, strength: 0.9, soft: 0.5, pts: [-14000, -9000, -9000, -14000] },
  { what: 'old', size: 9000, strength: 0.9, soft: 0.6, pts: [16000, -20000, 24000, -12000] },
]);
const cam = (lat: number, zoom = 0, target?: [number, number, number]) => ({ lon: -60, lat, zoom, rotation: 0, projection: 'equirectangular', ...(target ? { target } : {}) });
const jobs: Array<[string, GalaxyDesign, ReturnType<typeof cam>, number, number]> = [
  ['lens-bare-above', lens, cam(89.9, 0.3), 620, 420], ['lens-arms-above', arms(lens), cam(89.9, 0.3), 620, 420],
  ['lens-bare-tilted', lens, cam(38, 0.3), 620, 420], ['lens-arms-tilted', arms(lens), cam(38, 0.3), 620, 420],
  ['lens-arms-close', arms(lens), cam(55, 2.0, [-9000, -9000, 0]), 620, 420], ['lens-arms-side', arms(lens), cam(8, 0.3), 620, 420],
  ['spiral-bare-above', spiralD, cam(89.9), 620, 420], ['spiral-six-above', six(spiralD), cam(89.9), 620, 420],
  ['spiral-six-close-birth', six(spiralD), cam(60, 2.2, [-16000, 22000, 0]), 620, 420], ['spiral-six-close-clear-old', six(spiralD), cam(70, 1.4, [3000, -16000, 0]), 620, 420],
  // (Strokes stay where painted: the same strokes on the spiral wound open and made a lens; at two sizes of picture.)
  ['spiral-six-wound', six(designSet(spiralD, 'winding', 30)), cam(89.9), 620, 420],
  ['size-small', arms(lens), cam(89.9, 0.3), 240, 160], ['size-big', arms(lens), cam(89.9, 0.3), 960, 640],
];
const h = new Harness('step16a-renders', 4471);
await h.open();
// (STEP16A_ONLY=lens-arms,size: only the renders whose names hold one of these.)
const only = process.env.STEP16A_ONLY?.split(',');
for (const [name, d, c, w, hh] of jobs) {
  if (only && !only.some((k) => name.includes(k))) continue;
  const rgb = await h.hook<number[] | null>('galaxyStill', of(d), c, w, hh, 14);
  if (!rgb) throw new Error('no 3D here');
  writeFileSync(`${OUT}/${name}.png`, encodePng(w, hh, Uint8Array.from(rgb)));
  console.log('drew', name);
}
await h.finish();
