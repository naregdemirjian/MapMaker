"""A strip of the new sky's glow above the sky before, through the app's film, and the light of both by latitude.
   python3 look.py <out.jpg> <l> <fov> <source>      (source: as applook.py's; TODAY_GLOW: the star map before)"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import applook as A
from PIL import Image
out, l, fov, src = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
d = A.rays(l, 0, fov)
mine = A.light(src, d); today = A.light('today', d)
img = np.concatenate([(A.film(mine) * 255 + 0.5).astype(np.uint8), np.full((6, A.W, 3), 60, np.uint8), (A.film(today) * 255 + 0.5).astype(np.uint8)], 0)
Image.fromarray(img).save(out, quality=92)
Yw = np.array([0.2126, 0.7152, 0.0722]); tm = A.today_map()
bs = [-30, -20, -14, -10, -8, -6, -4, -3, -2, -1, 0, 1, 2, 3, 4, 6, 8, 10, 14, 20, 30]
half = fov / 2 - 6
ls = [l + k for k in (-45, -30, -15, 0, 15, 30, 45) if abs(k) <= half]
print('  b    ' + ''.join('  l=%-4d new/before R/G   ' % x for x in ls))
for b in bs:
    row = '%4d  ' % b
    for x in ls:
        dd = np.array([A.gal(x + dl, b) for dl in np.arange(-4, 4.01, 0.5)])[None]
        m = A.light(src, dd)[0]; t = A.from_map(tm, dd)[0]
        row += '  %.3f/%.3f %.2f/%.2f  ' % ((m @ Yw).mean(), (t @ Yw).mean(), m[:, 0].mean() / max(m[:, 1].mean(), 1e-9), t[:, 0].mean() / t[:, 1].mean())
    print(row)
