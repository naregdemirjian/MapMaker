# The older ages' gas against the kit's:  python3 cmppast.py <folder>
import sys, numpy as np
from scipy import ndimage as ndi
D = sys.argv[1]; a, b = (np.fromfile(D + '/' + n, np.float32).reshape(9, 1024, 1024) for n in ('past.bin', 'my-past.bin'))
for g in range(9):
    k, m = a[g], b[g]; on = ndi.gaussian_filter(k, 25) > 1; q = [np.percentile(v[on], [10, 50, 90, 99]) for v in (k, m)]; far = [ndi.gaussian_filter(v, 13) for v in (k, m)]
    print('age %d: amount %.4f; spread %.2f against %.2f; tenth, half, nine tenths, 99 hundredths: %s against %s; alike at a cell %.2f, at 500 pc %.3f' % (g + 1, m.sum() / k.sum(), m[on].std(), k[on].std(), np.round(q[1], 2), np.round(q[0], 2), np.corrcoef(k[on], m[on])[0, 1], np.corrcoef(far[0][on], far[1][on])[0, 1]))
