# NASA's mosaic of a region (plate carree) as seen straight down from a height through the globe's lens, north up:
#   python3 -I nasa-view.py <mosaic.jpg> <lat0,lon0,lat1,lon1 of the mosaic> <lon> <lat> <km up> <lens, degrees across> <W> <H> <out.png>
import sys
import numpy as np
from PIL import Image
src, box, lon0, lat0, km, fov, W, H, out = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], *[float(v) for v in sys.argv[3:7]], int(sys.argv[7]), int(sys.argv[8]), sys.argv[9]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); h, w = im.shape[:2]
R = 6371.0; rad = np.pi / 180
la, lo = lat0 * rad, lon0 * rad
up = np.array([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)])
east = np.array([-np.sin(lo), np.cos(lo), 0.0]); north = np.cross(up, east)
pos = up * (R + km); f = W / 2 / np.tan(fov * rad / 2)
x, y = np.meshgrid(np.arange(W) + 0.5, np.arange(H) + 0.5)
d = -up[None, None, :] + ((x - W / 2) / f)[..., None] * east + ((H / 2 - y) / f)[..., None] * north
d /= np.linalg.norm(d, axis=2, keepdims=True)
b = (d * pos).sum(2); c = (pos * pos).sum() - R * R; disc = b * b - c
hit = disc > 0; t = -b - np.sqrt(np.maximum(disc, 0)); p = pos + d * t[..., None]
lat = np.arcsin(np.clip(p[..., 2] / R, -1, 1)) / rad; lon = np.arctan2(p[..., 1], p[..., 0]) / rad
u = (lon - box[1]) / (box[3] - box[1]) * w - 0.5; v = (box[2] - lat) / (box[2] - box[0]) * h - 0.5
inside = hit & (u >= 0) & (u <= w - 1) & (v >= 0) & (v <= h - 1)
u0 = np.clip(np.floor(u).astype(int), 0, w - 2); v0 = np.clip(np.floor(v).astype(int), 0, h - 2); fu = np.clip(u - u0, 0, 1)[..., None]; fv = np.clip(v - v0, 0, 1)[..., None]
o = (im[v0, u0] * (1 - fu) + im[v0, u0 + 1] * fu) * (1 - fv) + (im[v0 + 1, u0] * (1 - fu) + im[v0 + 1, u0 + 1] * fu) * fv
o[~inside] = 0
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(out)
print(out, 'the mosaic covers %.1f%% of the view; a dot of the view %.2f km, of the mosaic %.2f km' % (100 * inside.mean(), 2 * km * np.tan(fov * rad / 2) / W, (box[3] - box[1]) * 111.2 * np.cos(la) / w))
