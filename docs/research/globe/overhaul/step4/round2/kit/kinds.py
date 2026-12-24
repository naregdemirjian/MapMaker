# The dimming of a sky (against ours with no dust) fitted to the three kinds of catalogued clouds, box by box.
#   python3 kinds.py <no dust prefix> <sky prefix> [<sky prefix> ...]
import sys, json, numpy as np
LUM = np.array([0.2126, 0.7152, 0.0722])
def load(pre):
    j = json.load(open(pre + '.json')); a = np.fromfile(pre + '.f32', np.float32).reshape(j['H'], j['W'], 3) * 3.6e-4
    return j, a @ LUM
jn, non = load(sys.argv[1])
import os
d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../../../../scripts/sky-near-clouds.json')))
dark = np.array([c[:3] for c in d['dark']], float); dark[:, 0] = (dark[:, 0] + 180) % 360 - 180
def grid(j): return j['l1'] - (np.arange(j['W']) + 0.5) / j['ppd'], j['b1'] - (np.arange(j['H']) + 0.5) / j['ppd']
Ln, Bn = grid(jn)
for pre in sys.argv[2:]:
    j, a = load(pre); L, B = grid(j); rows = []
    for (b1, b0) in ((4, 2), (6, 4), (8, 6), (12, 8), (-2, -4), (-4, -6), (-6, -8), (-8, -12)):
        for l1 in range(180, -180, -6):
            l0 = l1 - 6
            tau = np.log(non[(Bn <= b1) & (Bn > b0)][:, (Ln <= l1) & (Ln > l0)].mean() / a[(B <= b1) & (B > b0)][:, (L <= l1) & (L > l0)].mean())
            area = 6 * (b1 - b0) * np.cos(np.radians(0.5 * (b1 + b0)))
            m = (dark[:, 0] <= l1) & (dark[:, 0] > l0) & (dark[:, 1] <= b1) & (dark[:, 1] > b0); k = dark[m, 2]
            rows.append((l1 - 3, 0.5 * (b1 + b0), tau, (k == 2).sum() / area, (k == 1).sum() / area, (k == 0).sum() / area))
    r = np.array(rows)
    print(pre.split('/')[-1])
    for name, m in (('all', np.ones(len(r), bool)), ('within 60 deg of the middle', np.abs(r[:, 0]) < 60), ('farther round', np.abs(r[:, 0]) >= 60)):
        A = np.stack([np.ones(m.sum()), r[m, 3], r[m, 4], r[m, 5]], 1); co, *_ = np.linalg.lstsq(A, r[m, 2], rcond=None)
        print(f'  {name:28s} tau = {co[0]:5.2f} + {co[1]:5.2f} x clumps + {co[2]:5.2f} x thin + {co[3]:5.2f} x old   (correlation {np.corrcoef(A @ co, r[m, 2])[0, 1]:.2f}; mean tau {r[m, 2].mean():.2f})')
