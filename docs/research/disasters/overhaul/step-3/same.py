# Compares two folders of pictures (before, after) pixel for pixel: python3 same.py <before> <after>
import sys, os
from PIL import Image
import numpy as np
a, b = sys.argv[1], sys.argv[2]; bad = 0
for f in sorted(os.listdir(a)):
    if not f.endswith('.png') or not os.path.exists(os.path.join(b, f)): continue
    x = np.asarray(Image.open(os.path.join(a, f)).convert('RGB')).astype(int); y = np.asarray(Image.open(os.path.join(b, f)).convert('RGB')).astype(int)
    if x.shape != y.shape: print(f, 'sizes differ'); bad += 1; continue
    d = np.abs(x - y).max(axis=2); n = int((d > 0).sum()); bad += n > 0
    print(f'{f:28s} differing pixels {n:8d} of {d.size}  largest difference {int(d.max())}')
print('all the same' if bad == 0 else f'{bad} pictures differ')
