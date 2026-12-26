# The globe's own sky (its glow and its star points), read as the app reads them; and the colour of heat.
import numpy as np, os, zlib, struct
from PIL import Image
G = os.environ['ROOT'] + '/data/globe/'
def points(name):
    b = open(G + name, 'rb').read(); assert b[:4] == b'STP2'
    n, w, h = struct.unpack('<iii', b[4:16]); raw = zlib.decompress(b[16:])
    k = np.cumsum(np.frombuffer(raw, '<u4', n).astype(np.int64)); sub = np.frombuffer(raw, 'u1', n, n * 4)
    x = (k % w) + ((sub >> 4) + .5) / 16; y = (k // w) + ((sub & 15) + .5) / 16
    light = 2.0 ** (np.frombuffer(raw, 'u1', n * 3, n * 5).reshape(n, 3) / 255 * 26 - 16)
    ra = (.5 - x / w) * 2 * np.pi; dec = (.5 - y / h) * np.pi
    d = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1)
    return d.astype(np.float32), light.astype(np.float32)
_g = None
def glow_map():
    global _g
    if _g is None:
        a = np.asarray(Image.open(G + 'sky-glow.webp').convert('RGB'), np.float32) / 255; _g = (2.0 ** (16 * a - 16)).astype(np.float32)
    return _g
def glow(d):  # (..., 3) directions -> light, bilinear
    g = glow_map(); h, w, _ = g.shape
    ra = np.arctan2(d[..., 1], d[..., 0]); dec = np.arcsin(np.clip(d[..., 2], -1, 1))
    x = (.5 - ra / (2 * np.pi)) * w - .5; y = np.clip((.5 - dec / np.pi) * h - .5, 0, h - 1.001)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    a, b = x0 % w, (x0 + 1) % w
    return ((g[y0, a] * (1 - fx) + g[y0, b] * fx) * (1 - fy) + (g[y0 + 1, a] * (1 - fx) + g[y0 + 1, b] * fx) * fy)
# --- heat's colour: Planck's law through the eye's three curves (CIE 1931, the fits of Wyman, Sloan and Shirley 2013), in linear sRGB
lam = np.arange(380., 781., 5.)
def _g2(x, m, a, b): t = (x - m) * np.where(x < m, a, b); return np.exp(-.5 * t * t)
X = 1.056 * _g2(lam, 599.8, .0264, .0323) + .362 * _g2(lam, 442., .0624, .0374) - .065 * _g2(lam, 501.1, .0490, .0382)
Y = .821 * _g2(lam, 568.8, .0213, .0247) + .286 * _g2(lam, 530.9, .0613, .0322)
Z = 1.217 * _g2(lam, 437., .0845, .0278) + .681 * _g2(lam, 459., .0385, .0725)
M = np.array([[3.2406, -1.5372, -.4986], [-.9689, 1.8758, .0415], [.0557, -.2040, 1.0570]])
_T = np.exp(np.linspace(np.log(700.), np.log(1e8), 700))
_c = []
for T in _T:
    B = 1 / (lam / 555.) ** 5 / np.expm1(1.4388e7 / (lam * T)); _c.append(M @ np.array([(B * X).sum(), (B * Y).sum(), (B * Z).sum()]))
_c = np.array(_c); _sun = np.array([np.interp(5772., _T, _c[:, i]) for i in range(3)]); _ys = _sun @ [.2126, .7152, .0722]
_c = np.maximum(_c, 0) / _ys
def heat(T):  # visible light of a glowing face of T kelvin (the Sun's face: 1), linear sRGB
    lt = np.log(np.clip(T, 700., 1e8)); return np.stack([np.interp(lt, np.log(_T), _c[:, i]) for i in range(3)], -1)
def srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= .0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - .055)
if __name__ == '__main__':
    for n in ('sky-stars.bin', 'sky-stars-own.bin'): d, l = points(n); print(n, len(d), l.max(), np.median(l.max(1)))
    print('glow', glow_map().shape, glow_map().max()); 
    for T in (1500, 3000, 4500, 5772, 1e4, 3e4, 1e5, 1e6, 1e7): c = heat(np.array(T)); print(int(T), (c / c.max()).round(3), 'light', float((c @ [.2126, .7152, .0722]).round(4)))
