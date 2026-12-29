"""The lasting ice of the whole Earth for the terrain view's height colours from afar (D2000): data/terrain/earth-ice-4096.webp, 4,096 x 2,048
(10 km, laid like the heights): the ice's own tone, and in its alpha how far the place is ice. From ice_tiles.py's ice-share.u8 and
ice-bare.u8, by the app's own rule and tones (src/terrain/ice.ts, read from there).
usage: python3 -I ice_far.py <work folder> <repository> <out.webp>"""
import sys, re, os
import numpy as np
from PIL import Image
w, repo, out = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/'), sys.argv[3]; src = open(repo + '/src/terrain/ice.ts').read(); ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
T = {k: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) for k, h in re.findall(r"(snow|grey|blue): hex\('#([0-9a-f]{6})'\)", src)}; G = float(re.search(r'GREY_AT = ([0-9.]+)', src).group(1)); assert len(T) == 3
S, B = (np.fromfile(f'{w}/ice-{n}.u8', dtype=np.uint8).reshape(4096, 8192).astype(np.float32) / 255 for n in ('share', 'bare')); two = lambda a: a.reshape(2048, 2, 4096, 2).mean(axis=(1, 3)); s = two(S); t = (two(B * (S + 0.01)) / (s + 0.01))[..., None]
lat = np.abs(90 - (np.arange(2048) + 0.5) * 180 / 2048)[:, None]; k = ss(lat, 57, 60); a = s * k + ss(s, 0.15, 0.6) * (1 - k); c = np.where(t < G, T['snow'] + (T['grey'] - T['snow']) * t / G, T['grey'] + (T['blue'] - T['grey']) * (t - G) / (1 - G))
im = np.concatenate([np.round(c), np.round(a * 255)[..., None]], axis=2).astype(np.uint8); Image.fromarray(im, 'RGBA').save(out, 'WEBP', quality=88, alpha_quality=88, method=6, exact=True); print(out, os.path.getsize(out))
