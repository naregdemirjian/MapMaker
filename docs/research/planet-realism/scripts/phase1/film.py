# Phase 1 of the foundation plan: one planet's history drawn from film.ts's data: a small map every 50 million
# years. Land green, the continents' crust under the sea pale blue, the ocean's floor dark; white lines where plates
# that move apart from one another meet.   python film.py <film.bin> <out.png> [title]
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
b = open(sys.argv[1], 'rb').read(); n, F = np.frombuffer(b, '<u4', 2); o = 8
ll = np.frombuffer(b, '<f4', 2*n, o).reshape(n, 2); o += 8*n; times = np.frombuffer(b, '<f4', F, o); o += 4*F
xyz = np.stack([np.cos(ll[:, 1])*np.cos(ll[:, 0]), np.cos(ll[:, 1])*np.sin(ll[:, 0]), np.sin(ll[:, 1])], 1)
W, H = 480, 240; lon = (np.arange(W)+.5)/W*2*np.pi-np.pi; lat = np.pi/2-(np.arange(H)+.5)/H*np.pi; LO, LA = np.meshgrid(lon, lat)
_, near = cKDTree(xyz).query(np.stack([np.cos(LA)*np.cos(LO), np.cos(LA)*np.sin(LO), np.sin(LA)], -1).reshape(-1, 3)); near = near.reshape(H, W)
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14)
cols = 4; rows = (F+cols-1)//cols; out = Image.new('RGB', (cols*(W+4), rows*(H+24)+(26 if len(sys.argv) > 3 else 0)), (14, 17, 23)); d = ImageDraw.Draw(out); y0 = 0
if len(sys.argv) > 3: d.text((6, 4), sys.argv[3], fill=(240, 240, 240), font=font); y0 = 26
for f in range(F):
    h = np.frombuffer(b, '<i2', n, o); o += 2*n; kind = np.frombuffer(b, 'u1', n, o); o += n; unit = np.frombuffer(b, 'u1', n, o); o += n
    img = np.zeros((H, W, 3), np.uint8); img[:] = (20, 50, 74)
    hh, kk, uu = h[near], kind[near], unit[near]
    img[(kk == 2) & (hh <= 0)] = (70, 120, 150); img[hh > 0] = (86, 104, 80)
    e = np.zeros((H, W), bool); e[:, 1:] |= uu[:, 1:] != uu[:, :-1]; e[1:] |= uu[1:] != uu[:-1]; img[e] = (235, 235, 235)
    x, y = (f % cols)*(W+4), y0+(f//cols)*(H+24)
    out.paste(Image.fromarray(img), (x, y+22)); d.text((x+4, y+3), '%d million years ago: %d plates' % (round(times[f]), len(set(unit))), fill=(220, 220, 220), font=font)
out.save(sys.argv[2]); print(sys.argv[2], out.size)
