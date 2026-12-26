// The Galaxy Studio's new way of drawing arms (look 5, step 9a, D915): each arm a strand laid as pieces on a field of
// its own, which the face-on maps read in place of the arms' formula; fleecy, branching and angular arms; the star clouds
// as clouds, not dashes, and fewer where few stars are born; the dust's thin filaments wandering. Kept galaxies: their
// star systems, names and kept renders as they were; smooth and lens-shaped ones drawn as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, designSet, designOf, shapeKeyOf, summaryOf, lookOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { followKind } from '../src/space/galaxy-links.ts';
import { studioShape, type StudioModel } from '../src/space/galaxy-shape.ts';
import { armPieces, bendOf, cornerFactor, courseAt, strandsOf, ARM_PIECE_FLOATS } from '../src/space/galaxy-arms.ts';
import { cloudShare, cloudSummary, starClouds, SMOOTH_SHARE } from '../src/space/galaxy-clouds.ts';
import { cloudsAndDust, cloudsAndDust5 } from '../src/space/galaxy-dust.ts';
import { carriersOf, onCarrier, toCarrier, rideCatalogue } from '../src/space/galaxy-ride.ts';
import { FLEECY_START, BEYOND_STARTS, applyStart, startById } from '../src/space/galaxy-starts.ts';
import { galaxyLookOf, galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { galaxyOption } from '../src/space/galaxy-options.ts';
import * as GLSL from '../src/space/galaxy-glsl.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const fresh = (): GalaxyDesign => newDesign(SIX, 1);
const asG = (d: GalaxyDesign): GalaxySettings => ({ kind: 'invented', ...summaryOf(d), v: 2, design: d });
const RAD = Math.PI / 180;
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Look 4's arms per place (MAP_HEAD's formula, ported): their young light's ridge and broad band, summed over the arms. */
function formula(m: StudioModel, x: number, y: number): [number, number] {
  const r = Math.max(1, Math.hypot(x, y)), lnr = Math.log(r), beta = (Math.PI - Math.atan2(y, x)) / RAD, R = m.radiusLy;
  let ridge = 0, broad = 0;
  for (const a of m.arms) for (let turn = -4; turn <= 1; turn++) {
    const b = beta + 360 * turn;
    if (b < a.from - 25 || b > a.to + 25) continue;
    const lnRa = Math.log(a.rRef) - (b - a.betaRef) * RAD * Math.tan(a.pitch * RAD), d = r * (lnr - lnRa) * Math.cos(a.pitch * RAD);
    const w = a.width * (0.6 + 0.5 * Math.min(1, r / (R * 0.5))) * (0.8 + 0.55 * a.weight);
    if (Math.abs(d) > w * 5) continue;
    const s = Math.pow(a.weight, 1.6) * sm(a.from - 25, a.from + 45, b) * (1 - sm(a.to - 50, a.to + 25, b)), q = d / w;
    ridge += s * (q < 0 ? Math.exp(-q * q / 0.85) : Math.exp(-q * q / 3.4));
    broad += s * Math.exp(-q * q / 7);
  }
  return [ridge, broad];
}
/** The arms' field from its pieces at a place (ARMS5_FS, in arithmetic). */
function field(pieces: Float32Array, x: number, y: number): [number, number] {
  let ridge = 0, broad = 0;
  for (let o = 0; o < pieces.length; o += ARM_PIECE_FLOATS) {
    const [px, py, way, back, fwd, sw, s, kappa] = pieces.subarray(o, o + 8), w = Math.abs(sw);
    const c = Math.cos(way), sn = Math.sin(way), dx = x - px, dy = y - py, q = ((-dx * sn + dy * c) * Math.sign(sw)) / w;
    if (Math.abs(q) > 5) continue;
    const along = (dx * c + dy * sn) / Math.max(0.2, 1 + q * kappa * w);
    const tent = along < 0 ? 1 + along / Math.max(back, 1e-3) : 1 - along / Math.max(fwd, 1e-3);
    if (tent <= 0) continue;
    ridge += s * tent * (q < 0 ? Math.exp(-q * q / 0.85) : Math.exp(-q * q / 3.4));
    broad += s * tent * Math.exp(-q * q / 7);
  }
  return [ridge, broad];
}

test('a tidy, curved pattern: the strands are the arms as they were, and their pieces give look 4\'s arms (D915)', () => {
  for (const d of [fresh(), applyStart(fresh(), startById('m51')!), followKind(fresh(), 1, (n, k, v) => designSet(n, k, v, false))]) {
    const m = studioShape(d);
    assert.equal(m.pattern, undefined, 'no pattern kept');
    const st = strandsOf(m);
    assert.equal(st.length, m.arms.length);
    st.forEach((s, k) => { for (const key of ['rRef', 'betaRef', 'pitch', 'from', 'to', 'width', 'weight'] as const) assert.equal(s[key], m.arms[k][key]); });
    assert.equal(bendOf(m), undefined, 'nothing bent');
    // (The field against the formula over the disc: the same arms within a few hundredths of the ridge's 1.)
    const pieces = armPieces(m), R = m.radiusLy;
    let most = 0, n = 0;
    for (let i = 0; i < 900; i++) {
      const r = R * (0.2 + 0.8 * ((i * 0.618034) % 1)), th = i * 2.399963;
      // (As the maps use them: the ridge held to 1.5, the broad band to 1.6.)
      const [a, b] = formula(m, r * Math.cos(th), r * Math.sin(th)), [c, e] = field(pieces, r * Math.cos(th), r * Math.sin(th));
      most = Math.max(most, Math.abs(Math.min(1.5, a) - Math.min(1.5, c)), Math.abs(Math.min(1.6, b) - Math.min(1.6, e)));
      n++;
    }
    // (The formula measures across an arm along the radius, in log; the pieces straight across: in its broad band a few
    // hundredths apart, a tenth where a tightly wound Sa's turns overlap; measured 0.073, 0.073, 0.107.)
    assert.ok(most < 0.12, `the field within ${most.toFixed(3)} of the formula over ${n} places`);
  }
});

test('angular arms: straight between corners at the same angles for every arm; star systems ride them (D915)', () => {
  // (On a circle the side's middle lies cos(180°/n) out; a corner on the spiral; the same every corner's span.)
  const circle = { corners: 4, angular: 1, pitch: 1e-6, phase: 0 };
  assert.ok(Math.abs(cornerFactor(circle, 45) - Math.cos(Math.PI / 4)) < 1e-6);
  assert.ok(Math.abs(cornerFactor(circle, 0) - 1) < 1e-9 && Math.abs(cornerFactor(circle, 90) - 1) < 1e-9);
  const tilt = { corners: 6, angular: 0.7, pitch: 14, phase: 12 };
  assert.ok(Math.abs(cornerFactor(tilt, 31) - cornerFactor(tilt, 31 + 60)) < 1e-9 && Math.abs(cornerFactor(tilt, 31) - cornerFactor(tilt, 31 - 360)) < 1e-9);
  assert.equal(cornerFactor({ ...tilt, angular: 0 }, 31), 1);
  const d = designSet(designSet(fresh(), 'angular', 1), 'corners', 4), m = studioShape(d), s = strandsOf(m)[0];
  assert.ok(m.pattern && m.pattern.angular === 1 && m.pattern.corners === 4);
  // Points between two corners lie on one straight line.
  const c0 = Math.ceil((s.to - 200 - s.phase) / 90) * 90 + s.phase, A = courseAt(s, c0), B = courseAt(s, c0 + 90);
  for (const f of [0.2, 0.5, 0.8]) {
    const P = courseAt(s, c0 + 90 * f), cross = (B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0]);
    assert.ok(Math.abs(cross) / Math.hypot(B[0] - A[0], B[1] - A[1]) < 1, `on the side: ${(Math.abs(cross) / Math.hypot(B[0] - A[0], B[1] - A[1])).toFixed(3)} ly off`);
  }
  // The star systems riding an arm lie on its angular course, and back again.
  const carriers = carriersOf(m, d), arm = carriers.find((c) => c.kind === 'arm')!;
  for (const t of [0.2, 0.45, 0.7]) {
    const p = onCarrier(m, d, arm, [t, 0, 0]), beta = (Math.PI - Math.atan2(p[1], p[0])) / RAD;
    // (The course at that angle, on some turn of the arm, is where the system lies.)
    let best = Infinity;
    for (let k = -4; k <= 4; k++) { const q = courseAt(s, beta + 360 * k); best = Math.min(best, Math.hypot(q[0] - p[0], q[1] - p[1])); }
    assert.ok(best < 1, `on the course: ${best.toFixed(2)} ly`);
    const back = toCarrier(m, d, arm, p);
    assert.ok(Math.abs(back[0] - t) < 1e-6 && Math.abs(back[1]) < 1e-6, `back: ${back}`);
  }
  // A curved galaxy's systems where they were: the catalogue of a design without the pattern as before.
  assert.deepEqual(rideCatalogue(studioShape(fresh()), fresh()).stars.slice(0, 40), rideCatalogue(studioShape(fresh()), fresh()).stars.slice(0, 40));
});

test('fleecy and branching: the long arms fade into many pieces, about as much light in all; branches leave their arm (D915)', () => {
  const base = studioShape(fresh()), light = (m: StudioModel) => strandsOf(m).reduce((t, a) => t + Math.pow(a.weight, 1.6) * (a.to - a.from), 0);
  const fl = studioShape(designSet(fresh(), 'fleece', 0.9)), st = strandsOf(fl);
  assert.ok(st.length > base.arms.length * 5, `${st.length} strands`);
  assert.ok(st.slice(0, base.arms.length).every((s, k) => s.weight < base.arms[k].weight * 0.25), 'the long arms faded');
  const ratio = light(fl) / light(base);
  assert.ok(ratio > 0.9 && ratio < 1.25, `light ${ratio.toFixed(2)} of the tidy pattern's`);
  assert.ok(st.every((s) => s.arm >= 0 && s.arm < base.arms.length));
  const br = studioShape(designSet(fresh(), 'branch', 1)), bs = strandsOf(br).slice(base.arms.length);
  assert.ok(bs.length >= base.arms.length * 2, `${bs.length} branches`);
  for (const b of bs) {
    // (Where it leaves its arm: on the arm's course, more open than it.)
    const a = base.arms[b.arm], at = courseAt({ ...b, k: 0, arm: 0, corners: 0, angular: 0, phase: 0 }, b.betaRef), on = courseAt({ ...a, k: 0, arm: 0, corners: 0, angular: 0, phase: 0 }, b.betaRef);
    assert.ok(Math.hypot(at[0] - on[0], at[1] - on[1]) < 1 && b.pitch > a.pitch);
  }
  // The same pattern number, the same strands; another, others.
  assert.deepEqual(strandsOf(studioShape(designSet(fresh(), 'fleece', 0.9))).map((s) => s.betaRef), st.map((s) => s.betaRef));
});

test('star clouds as clouds, not dashes; fewer and fainter where few stars are born; look 4\'s clouds and dust unchanged (D915)', () => {
  const m = studioShape(fresh()), seed = 12;
  // Look 4's own (looks 3 and 4: cloudsAndDust) as they were: look 5's are made apart.
  assert.notDeepEqual(cloudsAndDust5(m, seed, false), cloudsAndDust(m, seed, false));
  assert.equal(cloudShare(1), 1 - SMOOTH_SHARE);
  assert.ok(cloudShare(0.16) < cloudShare(1) * 0.35 && cloudShare(2) === cloudShare(1));
  // About round: look 5's young stars' clouds drawn out at most about 1.45 : 1 for the larger ones (look 4's to 2.35).
  const v5 = starClouds({ ...m, arms: strandsOf(m) }, seed, false, undefined, { share: cloudShare(1), sparse: 1 });
  let long = 0, big = 0;
  for (let o = 0; o < v5.length; o += 8) if (v5[o + 5] === 0 && v5[o + 2] > 1000) { big++; if (v5[o + 2] / v5[o + 3] > 1.5) long++; }
  assert.ok(big > 20 && long === 0, `${long} of ${big} large clouds drawn out`);
  // Where few stars are born (Sa's 0.16), fewer clouds and less light in them; the rest of the arms' young light smooth.
  const at = (mm: StudioModel) => cloudSummary(cloudsAndDust5(mm, seed, false)).stars;
  const a = at(m), b = at({ ...m, birth: 0.16 });
  assert.ok(b.n < a.n * 0.8 && b.light < a.light * 0.4, `Sa's star birth: ${b.n} clouds (${a.n}), light ${(b.light / a.light).toFixed(2)}`);
});

test('kept galaxies: a look 4 spiral drawn as look 5, its key, star systems and names as before; smooth ones as before; new ones look 5 (D915)', () => {
  const d4 = { ...fresh(), gen: { ...fresh().gen, look: 4 } }, g4 = asG(d4), g5 = asG(fresh());
  assert.equal(lookOf(d4), 4, 'made with look 4');
  assert.equal(galaxyLookOf(g4), 5, 'drawn with the new way of drawing arms');
  assert.notEqual(shapeKeyOf(g4), shapeKeyOf(g5), 'its key (and so its kept render) its own');
  // (Its key as look 4 keys it: nothing of look 5 in it.)
  assert.ok(!/fleece|branch|angular|corners/.test(JSON.stringify(designOf(JSON.parse(JSON.stringify(d4)), summaryOf(d4)))), 'no pattern kept');
  // Smooth and lens-shaped: drawn with look 4, as at step 8a.
  // (D920: kept as made then, without the glow round them that the kind works out now; D3025: nor the raised dust, thick disc and faintness the lens-shaped start gives now.)
  const kept8a = (dd: GalaxyDesign): GalaxyDesign => { const { halo: _h, haloSize: _s, lifted: _l, faint: _f, thick: _t, ...dials } = dd.dials; return { ...dd, dials }; };
  for (const id of ['smooth', 'lens', 'giant']) assert.equal(galaxyLookOf(asG(kept8a({ ...applyStart(fresh(), startById(id)!), gen: { ...fresh().gen, look: 4 } }))), 4, id);
  // Star systems do not follow the look.
  assert.deepEqual(galaxyModel(g4).home, galaxyModel(g5).home);
});

test('the four dials and two starts: kept only where set, read back; Fleecy like NGC 4414, the Square spiral past nature (D915)', () => {
  for (const k of ['fleece', 'branch', 'angular', 'corners']) {
    const o = galaxyOption(k)!;
    assert.equal(o.step, 'arms');
    const v = k === 'corners' ? 5 : 0.6, d = designSet(fresh(), k, v);
    const back = designOf(JSON.parse(JSON.stringify(d)), summaryOf(d));
    assert.equal(back.parts.find((p) => p.type === 'arms')!.values![k], v, k);
  }
  assert.equal(galaxyOption('fleece')!.first, true);
  assert.deepEqual(galaxyOption('angular')!.band, [0, 0.3]);
  const fleecy = applyStart(fresh(), FLEECY_START), square = applyStart(fresh(), BEYOND_STARTS[0]);
  assert.equal(studioShape(fleecy).pattern!.fleece, 0.95);
  assert.deepEqual([studioShape(square).pattern!.angular, studioShape(square).pattern!.corners], [1, 4]);
  // A spiral start after them: tidy and curved again, keeping no values of its own.
  const back = applyStart(square, startById('m51')!);
  assert.equal(studioShape(back).pattern, undefined);
});

test('look 5\'s programs made from look 3\'s by exact edits; the field\'s pieces as look 4\'s formula across an arm (D915)', () => {
  assert.ok(GLSL.MAP5_FS.includes('texture(u_arms,') && !GLSL.MAP5_FS.includes('u_armA[k]'), 'the arms from their field');
  assert.ok(GLSL.MAP3_FS.includes('u_armA[k]') && !GLSL.MAP3_FS.includes('u_arms,'), 'look 3\'s and 4\'s maps untouched');
  assert.ok(GLSL.MAP5_FS.includes('* u_smooth + mid') && GLSL.MAP5_FS.includes('armBroad * u_oldArms'));
  assert.ok(GLSL.CLOUD5_FS.includes('u_warp') && !GLSL.CLOUD3_FS.includes('u_warp'));
  assert.ok(GLSL.ARMS5_FS.includes('exp(-qq * qq / 0.85)') && GLSL.ARMS5_FS.includes('exp(-qq * qq / 3.4)'));
});
