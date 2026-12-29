"""Antarctica's blue ice (bare ice, swept clean by the wind) as a share (0 to 255) on the frame of polar_masks.py's south.u8 (EPSG:3031, 400 m),
from the Landsat Image Mosaic of Antarctica (USGS, BAS, NASA; public domain; south of 82.5 S its makers' own fill from MODIS):
where the ice is far bluer than snow and yet bright (not a shadow, not water).
usage: python3 -I blue.py <the mosaic's .tif> <work folder>"""
import sys, time
import numpy as np
from PIL import Image
from scipy.ndimage import median_filter
Image.MAX_IMAGE_PIXELS = None
tif, w = sys.argv[1], sys.argv[2].rstrip('/'); t0 = time.time()
im = Image.open(tif); X0, Y0, R = im.tag_v2[33922][3], im.tag_v2[33922][4], im.tag_v2[33550][0]; W, H = im.size
N, C = 17000, 400; s = np.zeros((N, N), dtype=np.float32); n = np.zeros((N, N), dtype=np.float32)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
i = np.clip(((X0 + (np.arange(W) + 0.5) * R + N * C / 2) / C).astype(int), 0, N - 1)
for y0 in range(0, H, 512):
    a = np.asarray(im.crop((0, y0, W, min(H, y0 + 512)))).astype(np.float32)
    v = ss((a[..., 2] - a[..., 0]) / np.maximum(a[..., 2], 1), 0.18, 0.40) * ss(a[..., 2], 110, 175); k = (a.max(axis=2) > 20).astype(np.float32)
    for r in range(a.shape[0]):
        j = int((N * C / 2 - (Y0 - (y0 + r + 0.5) * R)) / C)
        s[j] += np.bincount(i, weights=v[r], minlength=N); n[j] += np.bincount(i, weights=k[r], minlength=N)
b = np.where(n > 0, s / np.maximum(n, 1), 0); b = median_filter(b, 3)        # (single specks: the crevasses' shadows)
np.round(np.clip(b, 0, 1) * 255).astype(np.uint8).tofile(w + '/blue.u8')
code = np.memmap(w + '/south.u8', dtype=np.uint8, mode='r', shape=(N, N)); print('blue ice', round(float(b[code > 0].sum()) * C * C / 1e6), 'km2', round(time.time() - t0), 's')
