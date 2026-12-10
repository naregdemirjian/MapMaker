"""(D370) Two runs of `same.e2e.ts` compared: every array of each relief (Standard, High) by its fingerprint, the map's
pictures (Standard, the close-up, High) pixel by pixel, and the times side by side.
    python3 same.py <before.json> <after.json>
"""
import json
import sys

import numpy as np
from PIL import Image

a_path, b_path = sys.argv[1], sys.argv[2]
a, b = json.load(open(a_path)), json.load(open(b_path))
same = True
for part in ('standard', 'high'):
    fa, fb = a.get(part) or {}, b.get(part) or {}
    differ = sorted(k for k in set(fa) | set(fb) if fa.get(k) != fb.get(k))
    same &= not differ
    print(f'{part}: {len(fa)} and {len(fb)} entries, differing: {differ or "none"}')
for name in ('standard', 'closeup', 'high'):
    try:
        pa = np.asarray(Image.open(a_path[:-5] + f'-{name}.png').convert('RGB')).astype(int)
        pb = np.asarray(Image.open(b_path[:-5] + f'-{name}.png').convert('RGB')).astype(int)
    except FileNotFoundError:
        print(f'{name}: no picture')
        continue
    if pa.shape != pb.shape:
        print(f'{name}: sizes differ {pa.shape} {pb.shape}')
        same = False
        continue
    d = np.abs(pa - pb).max(-1)
    ys, xs = np.nonzero(d)
    where = f' (x {xs.min()} to {xs.max()}, y {ys.min()} to {ys.max()}: the map\'s buttons, if there)' if len(xs) else ''
    print(f'{name}: pixels differing {len(xs)}{where}')
times_a = {e['what']: e['seconds'] for e in a['log']}
for e in b['log']:
    ta = times_a.get(e['what'])
    if ta is not None and e['seconds'] is not None:
        print(f'{e["what"]}: {ta:.1f} s → {e["seconds"]:.1f} s')
print('the same land' if same else 'NOT the same land')
