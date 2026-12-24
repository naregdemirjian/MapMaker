"""Draws a strip made by strip.ts beside the same stretch of today's sky map.  python3 strip.py <strip.f32> <W> <H> <l0> <l1> <b0> <b1> <out.jpg> [today]"""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
f, W, H, l0, l1, b0, b1, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), *[float(v) for v in sys.argv[4:8]], sys.argv[8]
GLOW_UNIT = float(os.environ.get('GLOW_UNIT', '1e-4')); K = 0.12 * float(os.environ.get('EXPO', '5.5'))
def film(x):
    x = np.maximum(x, 0); l = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    t = l / (l + 0.18 * 2.2); y = x * (t / np.maximum(l, 1e-9))[..., None]
    y = y + (np.maximum(y - 1, 0).sum(-1, keepdims=True)) * 0.5
    return (np.clip(y, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)
mine = np.fromfile(f, np.float32).reshape(H, W, 3) * GLOW_UNIT
rows = [film(mine * K)]
if len(sys.argv) > 9:
    g = np.asarray(Image.open('/home/user/MapMaker/data/globe/stars-glow-2k.webp').convert('RGB')).astype(np.float32); glow = 2.0 ** (16 * g / 255 - 16); GH, GW = glow.shape[:2]
    def dirv(ra, dec): return np.array([np.cos(dec)*np.cos(ra), np.cos(dec)*np.sin(ra), np.sin(dec)])
    X = dirv(np.radians(266.40499), np.radians(-28.93617)); Z0 = dirv(np.radians(192.85948), np.radians(27.12825)); Z = Z0 - (X@Z0)*X; Z /= np.linalg.norm(Z); Y = np.cross(Z, X); AX = np.stack([X, Y, Z], 1)
    l = np.radians(l1 - (np.arange(W) + 0.5) / W * (l1 - l0)); b = np.radians(b1 - (np.arange(H) + 0.5) / H * (b1 - b0))
    dg = np.stack([np.cos(b)[:, None] * np.cos(l)[None, :], np.cos(b)[:, None] * np.sin(l)[None, :], np.sin(b)[:, None] * np.ones((1, W))], -1); d = dg @ AX.T
    ra = np.arctan2(d[..., 1], d[..., 0]); dec = np.arcsin(np.clip(d[..., 2], -1, 1))
    u = ((0.5 - ra/(2*np.pi)) % 1.0) * GW - 0.5; v = (0.5 - dec/np.pi) * GH - 0.5
    td = np.stack([ndi.map_coordinates(glow[..., c], [v, u], order=1, mode='grid-wrap') for c in range(3)], -1)
    rows.append(film(td * K))
    Yw = np.array([0.2126, 0.7152, 0.0722])
    print('lum mine/today: mean %.4f / %.4f   median %.4f / %.4f   p90 %.4f / %.4f  p99 %.4f / %.4f' % ((mine@Yw).mean(), (td@Yw).mean(), np.median(mine@Yw), np.median(td@Yw), np.percentile(mine@Yw, 90), np.percentile(td@Yw, 90), np.percentile(mine@Yw, 99), np.percentile(td@Yw, 99)))
    # by latitude
    lm = (mine@Yw).mean(1); lt = (td@Yw).mean(1); bb = b1 - (np.arange(H) + 0.5) / H * (b1 - b0)
    if os.environ.get('PROFILE'):
      for q in range(0, H, max(1, H // 16)): print('  b %6.1f  mine %.4f  today %.4f' % (bb[q], lm[q:q+max(1,H//16)].mean(), lt[q:q+max(1,H//16)].mean()))
Image.fromarray(np.concatenate(rows, 0)).save(out, quality=92)
