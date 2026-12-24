# The middle's light in boxes, the sky before beside trials: python3 mid.py <before prefix> <trial prefix> ...
import sys, json, numpy as np
LUM = np.array([0.2126, 0.7152, 0.0722])
def load(pre):
    j = json.load(open(pre + '.json')); a = np.fromfile(pre + '.f32', np.float32).reshape(j['H'], j['W'], 3) * 3.6e-4
    return a @ LUM, j['l1'] - (np.arange(j['W']) + 0.5) / j['ppd'], j['b1'] - (np.arange(j['H']) + 0.5) / j['ppd']
skies = [load(p) for p in sys.argv[1:]]
cols = [(36, 24), (24, 12), (12, 0), (0, -12), (-12, -24), (-24, -36)]
print('light x1000, columns l ' + ', '.join(f'{a}..{b}' for a, b in cols) + '   (' + ' / '.join(p.split('/')[-1] for p in sys.argv[1:]) + ')')
for (b1, b0) in ((22, 15), (15, 8), (8, 4), (4, 1.5), (1.5, -1.5), (-1.5, -4), (-4, -8), (-8, -15), (-15, -22)):
    print(f'b {b1:>5}..{b0:<5} ' + '  '.join('/'.join(f'{1000 * a[(B <= b1) & (B > b0)][:, (L <= l1) & (L > l0)].mean():3.0f}' for a, L, B in skies) for l1, l0 in cols))
