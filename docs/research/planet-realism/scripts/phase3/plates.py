# Phase 3 of the foundation plan: a planet's plates today drawn from plates.ts's file: each plate its own shade (land
# lighter, sea darker), and the boundary lines: trenches red, collision belts yellow, rifts orange, ridges white,
# sliding faults grey.   python plates.py <plates.json> <out.png> [title]
import sys, json, colorsys, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
d = json.load(open(sys.argv[1])); lon, lat = np.radians(d['lon']), np.radians(d['lat']); unit = np.array(d['unit']); h = np.array(d['h']); kind = np.array(d['kind'])
xyz = np.stack([np.cos(lat)*np.cos(lon), np.cos(lat)*np.sin(lon), np.sin(lat)], 1)
W, H = 1600, 800; lo = (np.arange(W)+.5)/W*2*np.pi-np.pi; la = np.pi/2-(np.arange(H)+.5)/H*np.pi; LO, LA = np.meshgrid(lo, la)
_, near = cKDTree(xyz).query(np.stack([np.cos(LA)*np.cos(LO), np.cos(LA)*np.sin(LO), np.sin(LA)], -1).reshape(-1, 3)); near = near.reshape(H, W)
order = np.argsort(-np.bincount(unit)); rank = np.empty_like(order); rank[order] = np.arange(order.size)
def colour(u, land, cont):
    r, g, b = colorsys.hsv_to_rgb((rank[u]*0.618) % 1, 0.45 if land else 0.55, 0.78 if land else (0.42 if cont else 0.3)); return int(255*r), int(255*g), int(255*b)
img = np.zeros((H, W, 3), np.uint8)
for u in np.unique(unit):
    for land in (0, 1):
        for cont in (0, 1):
            m = (unit[near] == u) & ((h[near] > 0) == bool(land)) & ((kind[near] == 2) == bool(cont))
            if m.any(): img[m] = colour(u, land, cont)
im = Image.fromarray(img); dr = ImageDraw.Draw(im)
COL = {1: (245, 245, 245), 2: (255, 150, 40), 3: (235, 40, 40), 4: (250, 230, 60), 5: (150, 150, 150)}
for l in d['lines']:
    p = [((x+180)/360*W, (90-y)/180*H) for x, y in l['pts']]
    for a, b in zip(p[:-1], p[1:]):
        if abs(a[0]-b[0]) < W/2: dr.line([a, b], fill=COL.get(l['kind'], (0, 0, 0)), width=3 if l['kind'] in (3, 4, 2) else 1)
out = Image.new('RGB', (W, H+30), (14, 17, 23)); out.paste(im, (0, 30))
ImageDraw.Draw(out).text((8, 6), (sys.argv[3] if len(sys.argv) > 3 else '')+'   trenches red, collisions yellow, rifts orange, ridges white, sliding faults grey', fill=(235, 235, 235), font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15))
out.save(sys.argv[2]); print(sys.argv[2])
