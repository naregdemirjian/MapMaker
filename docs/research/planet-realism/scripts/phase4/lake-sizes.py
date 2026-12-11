# (D338) Lakes by size: as the app lays them (a cube mask from lakes-app.ts) and as the bench's water at 5 km has them
# (water-L3.bin); share of the land, number, and how many over 100, 1,000 and 10,000 km2. (Counted face by face: a
# lake over a face's edge counts twice.)
#   python lake-sizes.py <bench folder> <mask.u8>
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_area
from scipy import ndimage
folder, maskf = sys.argv[1:3]
P = Planet(folder, 3, True); N = P.N
A = cube_area(N)
def sizes(m):
    out = []
    for f in range(6):
        lab, n = ndimage.label(m[f], structure=np.ones((3, 3)))
        if n: out += list(ndimage.sum(A[f], lab, np.arange(1, n + 1)))
    return np.array(out)
def show(name, m):
    s = sizes(m); land = (P.h >= 0)
    print(f'{name:34s} {100 * (A * m).sum() / (A * land).sum():5.2f} % of land; lakes {len(s):5d}; over 100 km2 {int((s >= 100).sum()):4d}; over 1,000 {int((s >= 1000).sum()):3d}; over 10,000 {int((s >= 10000).sum()):3d}; greatest {s.max() if len(s) else 0:,.0f} km2')
app = np.fromfile(maskf, np.uint8).reshape(6, N, N) > 0
show('as the app lays them (20 km water)', app)
if P.kind is not None:
    show('the bench (5 km water)', ((P.kind == 2) | (P.kind == 3)) & (P.h >= 0))
