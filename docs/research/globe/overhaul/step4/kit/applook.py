"""The sky's glow as the app's film shows it (the eye's camera, settled on the sky alone): a view as the globe's camera
frames it (1,250 x 681 dots, the lens's angle across), from today's star map, a whole map of mine (glow.f32) or a strip.
   python3 applook.py <out.jpg> <l> <b> <fov> source [source ...]
   source: today | map:<glow.f32>:<W>:<H>[:unit] | strip:<f32>:<W>:<H>:<l0>:<l1>:<b0>:<b1>[:unit]
Sources are stacked top to bottom. The film is the globe's own (light.ts FILM, shaders.ts film) at the scale the eye's
camera shows the sky alone in the dark: the star map's numbers straight into the film (fitted on a shot of today's sky:
1.00). SCALE in the environment multiplies the light."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
W, H = 1250, 681
SCALE = float(os.environ.get('SCALE', '1'))
# (Today's star map: the app's own file, or one kept from before the new sky was put in its place.)
TODAY_GLOW = os.environ.get('TODAY_GLOW', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', '..', '..', 'data', 'globe', 'stars-glow-2k.webp'))
FILM = dict(k=1.8, toe=0.008, n=2.4, sat=1.1, p=0.7)
INSET = np.array([[0.842479062253094, 0.0423282422610123, 0.0423756549057051], [0.0784335999999992, 0.878468636469772, 0.0784336], [0.0792237451477643, 0.0791661274605434, 0.879142973793104]]).T
OUTSET = np.array([[1.19687900512017, -0.0528968517574562, -0.0529716355144438], [-0.0980208811401368, 1.15190312990417, -0.0980434501171241], [-0.0990297440797205, -0.0989611768448433, 1.15107367264116]]).T
def film(c):
    c = np.maximum(c @ INSET.T, 1e-10)
    u = (c * FILM['k']) ** FILM['p']
    u = u * c / (c + FILM['toe']) / (1 + u ** FILM['n']) ** (1 / FILM['n'])
    l = u @ np.array([0.2126, 0.7152, 0.0722])
    u = (l[..., None] + FILM['sat'] * (u - l[..., None])) @ OUTSET.T
    return np.clip(u, 0, 1)
def dirv(ra, dec): return np.array([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])
X = dirv(np.radians(266.40499), np.radians(-28.93617)); Z0 = dirv(np.radians(192.85948), np.radians(27.12825)); Z = Z0 - (X @ Z0) * X; Z /= np.linalg.norm(Z); Y = np.cross(Z, X)
AX = np.stack([X, Y, Z], 1)            # galactic to equatorial
def gal(l, b): l, b = np.radians(l), np.radians(b); return AX @ np.array([np.cos(b) * np.cos(l), np.cos(b) * np.sin(l), np.sin(b)])
def rays(l, b, fov, up=None):
    fwd = gal(l, b); up = gal(0, 90) if up is None else up
    up = up - (up @ fwd) * fwd; up /= np.linalg.norm(up); right = np.cross(fwd, up)
    t = np.tan(np.radians(fov) / 2)
    x = (np.arange(W) + 0.5 - W / 2) / (W / 2) * t; y = (H / 2 - (np.arange(H) + 0.5)) / (W / 2) * t
    d = fwd[None, None, :] + x[None, :, None] * right[None, None, :] + y[:, None, None] * up[None, None, :]
    return d / np.linalg.norm(d, axis=-1, keepdims=True)
def from_map(m, d):
    GH, GW = m.shape[:2]
    ra = np.arctan2(d[..., 1], d[..., 0]); dec = np.arcsin(np.clip(d[..., 2], -1, 1))
    u = ((0.5 - ra / (2 * np.pi)) % 1.0) * GW - 0.5; v = (0.5 - dec / np.pi) * GH - 0.5
    return np.stack([ndi.map_coordinates(m[..., c], [v, u], order=1, mode='grid-wrap') for c in range(3)], -1)
def from_strip(m, l0, l1, b0, b1, d):
    Hs, Ws = m.shape[:2]
    g = d @ AX                                                    # equatorial to galactic
    l = np.degrees(np.arctan2(g[..., 1], g[..., 0])); b = np.degrees(np.arcsin(np.clip(g[..., 2], -1, 1)))
    mid = (l0 + l1) / 2; l = (l - mid + 180) % 360 - 180 + mid
    u = (l1 - l) / (l1 - l0) * Ws - 0.5; v = (b1 - b) / (b1 - b0) * Hs - 0.5
    out = np.stack([ndi.map_coordinates(m[..., c], [v, u], order=1, mode='nearest') for c in range(3)], -1)
    out[(u < 0) | (u > Ws - 1) | (v < 0) | (v > Hs - 1)] = 0
    return out
def today_map():
    g = np.asarray(Image.open(TODAY_GLOW).convert('RGB')).astype(np.float32)
    return 2.0 ** (16 * g / 255 - 16)
def light(src, d):
    p = src.split(':')
    if p[0] == 'today': return from_map(today_map(), d)
    if p[0] == 'map': return from_map(np.fromfile(p[1], np.float32).reshape(int(p[3]), int(p[2]), 3), d) * (float(p[4]) if len(p) > 4 else 3.6e-4)
    if p[0] == 'strip': return from_strip(np.fromfile(p[1], np.float32).reshape(int(p[3]), int(p[2]), 3), *[float(v) for v in p[4:8]], d) * (float(p[8]) if len(p) > 8 else 3.6e-4)
    raise SystemExit('source?')
if __name__ == '__main__':
    out, l, b, fov = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
    d = rays(l, b, fov)
    rows = [(film(light(s, d) * SCALE) * 255 + 0.5).astype(np.uint8) for s in sys.argv[5:]]
    Image.fromarray(np.concatenate(rows, 0)).save(out, quality=92)
