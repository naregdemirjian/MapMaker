# Masks on the 16,384 x 8,192 grid (2.44 km): the Earth's land (Natural Earth 1:10m), its lakes (Natural Earth, and
# water the Blue Marble shows), its rivers (Natural Earth 1:10m, a belt by their rank), and where the pattern's pieces
# may come from (wild land, not by a coast, a lake or a river, not ice, north of 60 degrees south).
#   python -I masks.py <download folder> <earth dump (4,096)> <natural-earth folder>
import sys, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
DL, DUMP, NE = sys.argv[1:4]
GW, GH = 16384, 8192; D = 360 / GW
Image.MAX_IMAGE_PIXELS = None
def xy(lon, lat): return ((lon + 180) / D, (90 - lat) / D)
def lines_of(flat, q):
    x = y = 0; out = []
    for i in range(0, len(flat) - 1, 2):
        x += flat[i]; y += flat[i + 1]; out.append((x * q, y * q))
    return out
def draw_lines(img, coords, width):
    dr = ImageDraw.Draw(img)
    for line in coords:
        pts = [xy(lon, lat) for lon, lat in line]
        seg = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            if abs(b[0] - a[0]) > GW / 2:
                if len(seg) > 1: dr.line(seg, fill=255, width=width)
                seg = [b]
            else: seg.append(b)
        if len(seg) > 1: dr.line(seg, fill=255, width=width)
        else: dr.point(seg, fill=255)
def fill_polys(img, items, q):
    dr = ImageDraw.Draw(img)
    for poly in items:
        rings = [lines_of(r, q) for r in poly]
        for k, ring in enumerate(rings):
            pts = [xy(lon, lat) for lon, lat in ring]
            if len(pts) >= 3: dr.polygon(pts, fill=255 if k == 0 else 0)
ne10 = json.load(open(f'{NE}/ne-10m.json')); q = ne10['quantum']
land = Image.new('L', (GW, GH), 0); fill_polys(land, ne10['layers']['land']['items'], q)
lakes = Image.new('L', (GW, GH), 0); fill_polys(lakes, ne10['layers']['lakes']['items'], q)
rv = json.load(open(f'{NE}/rivers-10m.json')); rq = rv['quantum']; items = rv['layers']['rivers']['items']; ranks = rv['layers']['rivers']['ranks']
rivers = Image.new('L', (GW, GH), 0)
for width, sel in ((7, lambda r: r <= 2), (5, lambda r: 3 <= r <= 5), (3, lambda r: r >= 6)):
    draw_lines(rivers, [lines_of(it, rq) for it, r in zip(items, ranks) if sel(r)], width)
land = np.asarray(land) > 0; lakes = np.asarray(lakes) > 0; rivers = np.asarray(rivers) > 0
print('land share', land.mean(), 'lakes', lakes.mean(), 'rivers', rivers.mean(), flush=True)
np.packbits(land).tofile(f'{DL}/land.bits'); np.packbits(lakes).tofile(f'{DL}/lakes.bits'); np.packbits(rivers).tofile(f'{DL}/rivers.bits')
# Water the photograph shows (lakes, wide rivers, flooded land), by rows of strips.
bm = np.memmap(f'{DL}/bm.u8', np.uint8, 'r', shape=(GH, GW, 3))
water = np.zeros((GH, GW), bool)
for r0 in range(0, GH, 512):
    img = bm[r0:r0 + 512].astype(np.int16); L = img.mean(-1)
    # (The Blue Marble's water is near black: red under 10, green under 18; its dark forests are not.)
    water[r0:r0 + 512] = (img[..., 0] < 10) & (img[..., 1] < 18) & (img[..., 2] < 24)
water &= land
print('photo water on land', water.mean() / land.mean(), flush=True)
np.packbits(water).tofile(f'{DL}/pwater.bits')
# Where pieces may come from: wild land (the Earth dump's, at 10 km), not ice, north of 60 S; away from the sea (3 px),
# lakes and the photograph's water (2 px), rivers (their belt).
wild4 = np.fromfile(f'{DUMP}/wild.u8', np.uint8).reshape(2048, 4096) > 0
kind4 = np.fromfile(f'{DUMP}/kind.u8', np.uint8).reshape(2048, 4096); kinds = json.load(open(f'{DUMP}/kinds.json'))
ice4 = (kind4 == kinds.index('ice')) | (kind4 == kinds.index('seaIce'))
wild = np.repeat(np.repeat(wild4 & ~ice4, 4, 0), 4, 1)
wet = nd.binary_dilation(lakes | water, iterations=2) | rivers
coastal = nd.binary_dilation(~land, iterations=3)
ok = land & wild & ~wet & ~coastal
ok[int((90 + 60) / D):] = False
print('pieces may come from (share of land)', ok.sum() / land.sum(), flush=True)
np.packbits(ok).tofile(f'{DL}/ok.bits')
