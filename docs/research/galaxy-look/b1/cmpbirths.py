# The app's births against the kit's:  python3 cmpbirths.py <folder> [picture.png]
import sys, numpy as np
from scipy import ndimage as ndi
from PIL import Image
D = sys.argv[1]; k, m = [np.fromfile(D + '/' + n, np.float32).reshape(-1, 5) for n in ('clusters.bin', 'my-clusters.bin')]; A = [0, 4, 8, 14, 22, 35, 55, 85, 130, 200, 300]
line = lambda n, a, b, f='%9.3g': print('%-34s' % n, ' '.join(f % v for v in a), '\n%-34s' % '   (the kit)', ' '.join(f % v for v in b))
line('clusters by age group', *[np.histogram(q[:, 4], A)[0] for q in (m, k)], '%9d'); print('mass: mean, in ten thousand the heaviest', [(round(float(q[:, 3].mean()), 3), round(float(np.percentile(q[:, 3], 99.99)), 1)) for q in (m, k)])
R = [0, 2, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20]
for a, b in ((0, 8), (8, 35), (35, 300)):
    q = [v[(v[:, 4] >= a) & (v[:, 4] < b)] for v in (m, k)]; line('share by radius, %d to %d' % (a, b), *[np.histogram(np.hypot(v[:, 0], v[:, 1]), R)[0] / len(v) * 100 for v in q], '%9.2f')
    H = [np.histogram2d(v[:, 1], v[:, 0], bins=1024, range=[[-20, 20]] * 2)[0] for v in q]; y, x = np.mgrid[:1024, :1024] / 1024 * 40 - 20; on = (np.hypot(x, y) > 5) & (np.hypot(x, y) < 13); out = []
    for s in (0.05, 0.1, 0.2, 0.4, 0.8): g = [ndi.gaussian_filter(h, s * 25.6)[on] for h in H]; out.append([g[0].std() / g[0].mean(), g[1].std() / g[1].mean(), np.corrcoef(*g)[0, 1]])
    out = np.array(out).T; line('  unevenness at 50 to 800 pc', out[0], out[1]); print('  alike', np.round(out[2], 3))
    z = [v[np.hypot(v[:, 0], v[:, 1]) < 12][:, 2] * 1000 for v in q]; print('  height, spread (pc)', [round(float(v.std()), 1) for v in z])
if len(sys.argv) > 2:
    p = []
    for v in (k, m): w = v[v[:, 4] < 15]; h = np.histogram2d(w[:, 1], w[:, 0], bins=900, range=[[-9, 9]] * 2, weights=w[:, 3])[0]; p.append((255 * np.clip(1 - np.exp(-ndi.gaussian_filter(h, 0.7) / 1.5), 0, 1)).astype(np.uint8)[::-1])
    Image.fromarray(np.hstack([p[0], np.full((900, 6), 255, np.uint8), p[1]])).save(sys.argv[2])
