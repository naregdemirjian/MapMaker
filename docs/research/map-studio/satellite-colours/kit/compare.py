# Two folders of the same pictures compared point for point; the interface's own buttons left out (Map Studio, D4014).
#   python3 -I compare.py <folder> <other folder> <folder for pictures of the differences, eight times as strong>
import sys, os, glob
import numpy as np
from PIL import Image
A, B, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True); rows = []
for f in sorted(glob.glob(A + '/*.png')):
    n = os.path.basename(f); g = B + '/' + n
    if not os.path.exists(g): print(n, 'missing in the second'); continue
    a = np.asarray(Image.open(f).convert('RGB')).astype(int); b = np.asarray(Image.open(g).convert('RGB')).astype(int)
    if a.shape != b.shape: print(n, 'sizes differ', a.shape, b.shape); continue
    d = np.abs(a - b).max(axis=2); m = np.ones(d.shape, bool)
    m[:50, :50] = False; m[-150:, -70:] = False; m[-45:, :140] = False     # the menu button, the zoom buttons, the scale
    dm = d * m; n1, n8 = int((dm > 0).sum()), int((dm > 8).sum()); rows.append((n, n1, n8, int(dm.max()), int(d.max())))
    if n1:
        ys, xs = np.nonzero(dm); box = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
        Image.fromarray((np.clip(dm * 8, 0, 255)).astype(np.uint8)).save(f'{OUT}/diff-{n}')
    else: box = None
    print(f'{n:34s} differing points {n1:8d}  by more than 8: {n8:7d}  largest {int(dm.max()):3d}  where {box}  (in the buttons: {int((d * ~m).max())})')
same = sum(1 for r in rows if r[1] == 0)
print(f'{same} of {len(rows)} pictures the same point for point outside the buttons')
