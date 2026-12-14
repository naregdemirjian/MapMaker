# A picture of the great rivers: the real Earth's mapped rivers (HydroRIVERS) beside bench worlds' (their water at
# 5 km), each river drawn by the water it carries: 100, 1,000 and 10,000 m3/s and more.
#   python great-rivers-map.py <bench> <out.jpg> "<title>=<world folder>" ...     (the real Earth is drawn first)
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import Planet, cube_xyz, hydro_rivers, lonlat_of
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
S, out = sys.argv[1:3]; worlds = [a.split('=', 1) for a in sys.argv[3:]]
W, H = 1800, 900; SEA = np.array([214, 226, 236]); LAND = np.array([238, 234, 222]); COL = {100: np.array([150, 185, 225]), 1000: np.array([40, 95, 190]), 10000: np.array([10, 30, 110])}
def px(lon, lat): return np.clip(((lon+180)/360*W).astype(int), 0, W-1), np.clip(((90-lat)/180*H).astype(int), 0, H-1)
def panel(land, pts, title, note):
    img = np.where(land[..., None], LAND, SEA).astype(np.uint8)
    for t, grow in ((100, 0), (1000, 1), (10000, 2)):
        m = np.zeros((H, W), bool); i, j = pts[t]; m[j, i] = True
        if grow: m = ndimage.binary_dilation(m, iterations=grow)
        img[m & land] = COL[t]
    im = Image.fromarray(img[: int(H*150/180)]); dr = ImageDraw.Draw(im)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30); g = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 24)
    except Exception: f = g = ImageFont.load_default()
    dr.rectangle((0, im.height-78, 820, im.height), fill=(255, 255, 255)); dr.text((12, im.height-74), title, fill=(0, 0, 0), font=f); dr.text((12, im.height-36), note, fill=(40, 40, 40), font=g)
    return np.array(im)
panels = []; xyz = None; earth_land = None
for title, folder in worlds:
    P = Planet(folder, 3); n = P.M
    if xyz is None: xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); lon, lat = lonlat_of(xyz); ci, cj = px(lon, lat)
    kind = P.kind.ravel(); flow = P.flow.ravel(); isl = kind != 1
    cnt = np.bincount(cj*W+ci, minlength=W*H).reshape(H, W); lc = np.bincount(cj[isl]*W+ci[isl], minlength=W*H).reshape(H, W); land = lc*2 > np.maximum(1, cnt)
    land = np.where(cnt > 0, land, ndimage.maximum_filter(land, 3))
    if earth_land is None and 'Earth' in title: earth_land = land
    recv = P.recv.astype(np.int64); seg = 2*6371*np.arcsin(np.minimum(1, np.linalg.norm(xyz[recv]-xyz, axis=1)/2)); from planetlib import cube_area
    A = cube_area(n).reshape(-1)[isl & ((lat > -60) | ('Earth' not in title))].sum()/1e6; sel = isl & ((lat > -60) | ('Earth' not in title))
    km = [seg[sel & (flow >= t)].sum()/A for t in (1000, 10000)]
    panels.append(panel(land, {t: (ci[isl & (flow >= t)], cj[isl & (flow >= t)]) for t in (100, 1000, 10000)}, title, 'rivers of 1,000 m3/s: %d km for each million km2 of land; of 10,000: %d' % tuple(km)))
hr = hydro_rivers(S+'/ref'); q = hr['DIS_AV_CMS']; co = hr['coords'].astype(np.float64); off = hr['off']; reach = np.repeat(np.arange(q.size), np.diff(off))
a_ = co[off[:-1]]; b_ = co[off[1:]-1]
def xyzof(lo, la): lo, la = np.radians(lo), np.radians(la); return np.c_[np.cos(la)*np.cos(lo), np.cos(la)*np.sin(lo), np.sin(la)]
ch = 2*6371*np.arcsin(np.minimum(1, np.linalg.norm(xyzof(a_[:, 0], a_[:, 1])-xyzof(b_[:, 0], b_[:, 1]), axis=1)/2)); kmE = [ch[q >= t].sum()/134.1 for t in (1000, 10000)]
ei, ej = px(co[:, 0], co[:, 1])
first = panel(earth_land if earth_land is not None else np.ones((H, W), bool), {t: (ei[q[reach] >= t], ej[q[reach] >= t]) for t in (100, 1000, 10000)}, 'The real Earth (mapped rivers)', 'rivers of 1,000 m3/s: %d km for each million km2 of land; of 10,000: %d' % tuple(kmE))
panels = [first] + panels
if len(panels) % 2: panels.append(np.full_like(panels[0], 255))
rows = [np.hstack(panels[k:k+2]) for k in range(0, len(panels), 2)]
Image.fromarray(np.vstack(rows)).save(out, quality=88)
