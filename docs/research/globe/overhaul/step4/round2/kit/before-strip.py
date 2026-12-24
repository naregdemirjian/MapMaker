# The sky before, laid out as patch.ts lays a part out (for comparing): python3 before-strip.py <before folder> <out prefix> l0 l1 b0 b1 ppd
import sys, math, json
import numpy as np
from PIL import Image
bef, out = sys.argv[1], sys.argv[2]; l0, l1, b0, b1, ppd = (float(v) for v in sys.argv[3:8])
W, H = int(round((l1 - l0) * ppd)), int(round((b1 - b0) * ppd))
def vec(l, b):
    l, b = np.radians(l), np.radians(b); return np.stack([np.cos(b) * np.cos(l), np.cos(b) * np.sin(l), np.sin(b)], -1)
L, B = np.meshgrid(l1 - (np.arange(W) + 0.5) / ppd, b1 - (np.arange(H) + 0.5) / ppd)
P = vec(L, B)
src = np.asarray(Image.open(bef + '/stars-glow-2k.webp').convert('RGB')).astype(np.float32)
SH, SW = src.shape[:2]
d_ = lambda a_, bb: np.array([math.cos(math.radians(bb)) * math.cos(math.radians(a_)), math.cos(math.radians(bb)) * math.sin(math.radians(a_)), math.sin(math.radians(bb))])
gx, gz = d_(266.40499, -28.93617), d_(192.85948, 27.12825); gz = gz - gx * (gx @ gz); gz /= np.linalg.norm(gz); gy = np.cross(gz, gx)
E = P[..., 0:1] * gx + P[..., 1:2] * gy + P[..., 2:3] * gz
ra = np.arctan2(E[..., 1], E[..., 0]); dec = np.arcsin(np.clip(E[..., 2], -1, 1))
px = ((0.5 - ra / (2 * math.pi)) % 1) * SW; py = (0.5 - dec / math.pi) * SH
img = 2 ** (src[np.clip(py.astype(int), 0, SH - 1), np.clip(px.astype(int), 0, SW - 1)] / 255 * 16 - 16)
(img / 3.6e-4).astype(np.float32).tofile(out + '.f32')
json.dump(dict(l0=l0, l1=l1, b0=b0, b1=b1, ppd=ppd, W=W, H=H), open(out + '.json', 'w'))
print(out, W, H)
