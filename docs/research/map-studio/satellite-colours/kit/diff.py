# python3 -I diff.py <before folder> <after folder>: every picture both hold, point for point
import sys, os
from PIL import Image
import numpy as np
a, b = sys.argv[1], sys.argv[2]
for f in sorted(os.listdir(a)):
    if not f.endswith('.png') or not os.path.exists(f'{b}/{f}'): continue
    x = np.asarray(Image.open(f'{a}/{f}').convert('RGB')).astype(int); y = np.asarray(Image.open(f'{b}/{f}').convert('RGB')).astype(int)
    if x.shape != y.shape: print(f, 'sizes differ', x.shape, y.shape); continue
    d = np.abs(x - y).max(axis=2); print(f'{f:40s} points that differ {100*(d>0).mean():7.3f} %   by more than 2: {100*(d>2).mean():7.3f} %   most {d.max()}')
