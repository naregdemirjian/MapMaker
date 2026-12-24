# Two folders of stills compared dot by dot: python3 -I same.py <before> <now> [<folder for the difference pictures>]
# For each still of both: the same to the last dot, or how many dots differ, by how much at most, and where
# (the smallest box about them, in dots). A difference picture (eight times brighter) is written where asked.
import sys, os
import numpy as np
from PIL import Image
a, b = sys.argv[1], sys.argv[2]; out = sys.argv[3] if len(sys.argv) > 3 else None
if out: os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(a)):
    if not f.endswith('.png') or not os.path.exists(os.path.join(b, f)): continue
    x = np.asarray(Image.open(os.path.join(a, f)).convert('RGB')).astype(int); y = np.asarray(Image.open(os.path.join(b, f)).convert('RGB')).astype(int)
    if x.shape != y.shape: print(f'{f}: sizes differ {x.shape} {y.shape}'); continue
    d = np.abs(x - y).sum(axis=2); n = int((d > 0).sum())
    if n == 0: print(f'{f}: the same, dot for dot'); continue
    ys, xs = np.nonzero(d); big = int((d > 6).sum())
    print(f'{f}: {n} dots differ ({100 * n / d.size:.2f} %), {big} by more than 6 in all, the most {int(d.max())}; within x {xs.min()} to {xs.max()}, y {ys.min()} to {ys.max()}')
    if out: Image.fromarray(np.clip(d * 8, 0, 255).astype('uint8')).save(os.path.join(out, f))
