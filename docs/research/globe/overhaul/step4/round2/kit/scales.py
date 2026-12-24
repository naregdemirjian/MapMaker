# How broken a part of the sky is, size by size: the spread of log2 light between two blurs (a band of sizes), for the
# sky before and for ours, in bands of latitude.   python3 scales.py <patch prefix of the sky before> <ours> [...]
import sys, json
import numpy as np
from scipy import ndimage as ndi
LUM = np.array([0.2126, 0.7152, 0.0722])
def load(pre):
    j = json.load(open(pre + '.json')); a = np.fromfile(pre + '.f32', np.float32).reshape(j['H'], j['W'], 3) @ LUM
    return j, np.log2(np.maximum(a, 1e-3))
SIZES = [0.25, 0.5, 1, 2, 4, 8]
rows = {}
for pre in sys.argv[1:]:
    j, g = load(pre); ppd = j['ppd']
    B = j['b1'] - (np.arange(j['H']) + 0.5) / ppd
    out = []
    for lo, hi in ((-12, -4), (-4, 4), (4, 12)):
        m = (B >= lo) & (B < hi)
        r = []
        for s in SIZES:
            d = ndi.gaussian_filter(g, s * ppd * 0.5, mode='nearest') - ndi.gaussian_filter(g, s * ppd, mode='nearest')
            x = d[m][:, int(8 * ppd):-int(8 * ppd)]
            r.append((x.std(), ((x - x.mean()) ** 3).mean() / x.std() ** 3))
        out.append(r)
    rows[pre] = out
print('spread of log2 light by size (deg): ' + ' '.join(f'{s:>11}' for s in SIZES) + '   (spread, skew)')
for k, name in enumerate(('b -12..-4', 'b -4..4', 'b 4..12')):
    for pre in sys.argv[1:]:
        print(f'{name:10} {pre.split("/")[-1]:10} ' + ' '.join(f'{a:5.3f},{b:5.1f}' for a, b in rows[pre][k]))
