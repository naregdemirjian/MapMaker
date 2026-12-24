# The band's glow in boxes for three whole skies: the sky before, D1042's, a built one. python3 band3.py <before folder> <data/globe of D1042> <built folder>
import sys, math, numpy as np
from PIL import Image
LUM = np.array([0.2126, 0.7152, 0.0722])
def frame(W, H):
    ra = (0.5 - (np.arange(W) + 0.5) / W) * 2 * np.pi; dec = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
    d = np.stack([np.cos(dec)[:, None] * np.cos(ra)[None, :], np.cos(dec)[:, None] * np.sin(ra)[None, :], np.sin(dec)[:, None] * np.ones((1, W))], -1)
    d_ = lambda a_, bb: np.array([math.cos(math.radians(bb)) * math.cos(math.radians(a_)), math.cos(math.radians(bb)) * math.sin(math.radians(a_)), math.sin(math.radians(bb))])
    gx, gz = d_(266.40499, -28.93617), d_(192.85948, 27.12825); gz = gz - gx * (gx @ gz); gz /= np.linalg.norm(gz); gy = np.cross(gz, gx)
    return np.degrees(np.arctan2(d @ gy, d @ gx)), np.degrees(np.arcsin(np.clip(d @ gz, -1, 1))), np.cos(dec)[:, None] * np.ones((1, W))
def webp(path, small=1024):
    im = Image.open(path).convert('RGB'); a = 2 ** (np.asarray(im).astype(np.float32) / 255 * 16 - 16) @ LUM
    f = a.shape[1] // small
    return a.reshape(a.shape[0] // f, f, a.shape[1] // f, f).mean((1, 3)) if f > 1 else a
skies = [webp(sys.argv[1] + '/stars-glow-2k.webp'), webp(sys.argv[2] + '/sky-glow.webp'), webp(sys.argv[3] + '/sky-glow.webp')]
L, B, Wt = frame(skies[0].shape[1], skies[0].shape[0])
rows = ((12, 5), (5, 1.5), (1.5, -1.5), (-1.5, -5), (-5, -12))
print('l from..to   ' + '   '.join(f'b {a:>4}..{b:<4}     ' for a, b in rows) + '  (before / D1042 / now, x1000)')
for l1 in range(180, -180, -20):
    out = []
    for b1, b0 in rows:
        m = (L <= l1) & (L > l1 - 20) & (B <= b1) & (B > b0)
        out.append('/'.join(f'{1000 * (s[m] * Wt[m]).sum() / Wt[m].sum():3.0f}' for s in skies))
    print(f'{l1:>5}..{l1 - 20:<5} ' + '     '.join(out))
print('whole sky:', ' / '.join(f'{(s * Wt).sum() / Wt.sum():.5f}' for s in skies))
