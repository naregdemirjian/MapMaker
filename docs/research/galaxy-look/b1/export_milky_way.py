# The default Milky Way's courses as data (src/space/galaxy6-milky-way.ts), once, from the study's kit: layout (b)'s five courses,
# the 30 short ones and the 46 bits by the lot of trials/R7-20, each with how strongly it carries old light, gas and its lane's
# pull along its way (the ends' fades and the wander in them):   python3 export_milky_way.py <kit5> <K_mw7.json> <out.ts>
import sys, json, math, base64, numpy as np
kit, kj, out = sys.argv[1:4]; sys.path[:0] = [kit, kit + '/../kit4', kit + '/../kit3']
import make7, make8, make6
from make5 import found, sm
K = json.load(open(kj))['K']; seed = K['seed']; Lb = make6.layout_b(K, seed); found.mw_strands = lambda: Lb; K, (st, bar, rmax) = make8.courses(K, seed)
rng = np.random.default_rng(seed); rg = np.random.default_rng(seed + 501); rl = np.random.default_rng(seed + 601); n1 = found.noise1; rows = []; STEP = 0.25; data = b''
def along(p, step):
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = seg[-1]; m = max(8, int(L / step)); u = np.linspace(0, L, m); q = np.stack([np.interp(u, seg, p[:, k]) for k in (0, 1)], 1); return L, m, u, q, u / L, np.hypot(q[:, 0], q[:, 1])
for i, s in enumerate(st):
    wt = K['weights'][i]; L, m, u, q, f, r = along(s['pts'], 0.05); w = sm(f / s['fade'][0]) * sm((1 - f) / s['fade'][1]); w = w * np.exp(K['vary'] * (0.8 * n1(m, 5.0 / 0.05, rng) + 0.5 * n1(m, 1.6 / 0.05, rng)))
    if wt < 1: w = w * (1 - K['patch'] * sm((f - 0.55) / 0.4) * sm(0.5 + 1.5 * n1(m, 1.2 / 0.05, rng)))
    old = K['wold'][i] ** 1.2 * w * (sm((r - K['strong_from']) / K['strong_rise']) if wt >= 1 else 1.0); gas = wt * w * sm((r - K['arm_from']) / K['arm_rise']) * (1 - K['gap'] * sm(1.4 * n1(m, 2.2 / 0.05, rg) - 0.9))
    L2, m2, u2, q2, f2, r2 = along(s['pts'], 0.02); lane = sm(f2 / s['fade'][0]) * sm((1 - f2) / s['fade'][1]) * sm((r2 - K['arm_from']) / K['arm_rise']) * np.clip(1.0 + 0.3 * n1(m2, 1.5 / 0.02, rl) - 0.1, 0, 1) * min(1.0, 0.55 + 0.45 * wt)
    n = max(3, int(round(L / STEP)) + 1); v = np.linspace(0, L, n); xy = np.stack([np.interp(v, u, q[:, k]) for k in (0, 1)], 1); a = np.stack([np.interp(v, u, old), np.interp(v, u, gas), np.interp(v, u2, lane)], 1)
    data += np.round(xy * 1000).astype('<i2').tobytes() + np.clip(np.round(100 * np.sqrt(np.maximum(a, 0))), 0, 255).astype(np.uint8).tobytes(); rows.append([n, round(K['sigma'][i], 3), round(K['sig_old'][i], 3)])
b = base64.b64encode(data).decode(); print(len(rows), 'courses,', sum(r[0] for r in rows), 'points,', len(b), 'letters; strengths up to', a.max())
open(out, 'w').write('''// Look 6 of the galaxies (D3009): the default Milky Way's courses, kept as data (the user's choice of 22 December, layout
// (b): two great arms from the bar's tips, two lesser between them, a spur by the Sun; and the short pieces and spurs by
// the lot of the accepted pictures, trials/R7-20). Made once by docs/research/galaxy-look/b1/export_milky_way.py.
// Each course: how many points, how wide its gas and its old light lie; the points a quarter of a unit apart: first all
// their places (thousandths of a unit, 16 bits), then each one's strengths (100 times their root): old light, gas, the lane's pull.
import type { Course6 } from './galaxy6-courses.ts';

const COURSES: ReadonlyArray<readonly [number, number, number]> = %s;
const DATA = '%s';

export function milkyWayCourses(): Course6[] {
  const b = Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)), v = new DataView(b.buffer);
  let at = 0;
  return COURSES.map(([n, wide, wideOld]) => {
    const c: Course6 = { n, wide, wideOld, x: new Float64Array(n), y: new Float64Array(n), old: new Float64Array(n), gas: new Float64Array(n), lane: new Float64Array(n) };
    for (let i = 0; i < n; i++) { c.x[i] = v.getInt16(at + i * 4, true) / 1000; c.y[i] = v.getInt16(at + i * 4 + 2, true) / 1000; }
    at += n * 4;
    for (let i = 0; i < n; i++) { c.old[i] = (b[at + i * 3] / 100) ** 2; c.gas[i] = (b[at + i * 3 + 1] / 100) ** 2; c.lane[i] = (b[at + i * 3 + 2] / 100) ** 2; }
    at += n * 3;
    return c;
  });
}
''' % (json.dumps(rows).replace(' ', ''), b))
