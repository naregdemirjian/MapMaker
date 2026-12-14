# How much of each piece's pattern runs in lines (valleys, ridges, streaks): the energy-weighted coherence of its
# brightness's structure tensor (Gaussian of 3 pixels). Saves lines.npy (for pieces.npy) and a sheet of the least, the
# middling and the most linear pieces.
#   python -I lines.py <out folder> <sheet.png>
import sys, numpy as np
from scipy import ndimage as nd
from PIL import Image
OUT = sys.argv[1]
allp = np.load(f'{OUT}/pieces.npy').astype(np.float32)
def lineness(p):
    L = p.mean(-1)
    gy, gx = np.gradient(L)
    a = nd.gaussian_filter(gx * gx, 3); b = nd.gaussian_filter(gx * gy, 3); c = nd.gaussian_filter(gy * gy, 3)
    tr = a + c; det = a * c - b * b; disc = np.sqrt(np.maximum(0, tr * tr / 4 - det))
    l1 = tr / 2 + disc; l2 = tr / 2 - disc
    coh = ((l1 - l2) / (l1 + l2 + 1e-6)) ** 2
    w = tr[8:-8, 8:-8]; return float((coh[8:-8, 8:-8] * w).sum() / (w.sum() + 1e-9))
lines = np.array([lineness(p) for p in allp], np.float32)
np.save(f'{OUT}/lines.npy', lines)
print('lineness: percentiles 5 25 50 75 95:', np.round(np.percentile(lines, [5, 25, 50, 75, 95]), 3))
lib = allp; ll = lines
order = np.argsort(ll)
def tile(p):
    L = p.mean(-1); s = 3 * max(1, np.sqrt((L ** 2).mean())); return np.clip(128 + 127 * L / s, 0, 255)
rows = []
for sel in (order[:10], order[len(order) // 2 - 5:len(order) // 2 + 5], order[-10:]):
    rows.append(np.concatenate([np.pad(np.kron(tile(lib[i]), np.ones((2, 2))), 2, constant_values=255) for i in sel], 1))
Image.fromarray(np.concatenate(rows, 0).astype(np.uint8)).save(sys.argv[2])
print('least', np.round(ll[order[:10]], 3), 'middle', np.round(ll[order[len(order)//2]], 3), 'most', np.round(ll[order[-10:]], 3))
