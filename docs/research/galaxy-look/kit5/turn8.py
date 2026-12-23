# The turn: one galaxy, the same stars, from above to edge on.  python3 turn8.py <galaxy> <out.jpg> [lats=90,75,...] [lon=-60] [dist=16] [key=value]
import sys, os, time, pickle, numpy as np
from PIL import Image, ImageDraw
import cam8, make7, light8
O = cam8.O; name, out = sys.argv[1:3]; lats = (90, 75, 60, 45, 28, 14, 6, 0.01); lon = -60.0; dist = 16.0; gk = {}; c = {}
for a in sys.argv[3:]:
    k, v = a.split('=', 1)
    if k == 'lats': lats = eval('(' + v + ',)')
    elif k == 'lon': lon = float(v)
    elif k == 'dist': dist = float(v)
    else: (gk if k in make7.F7 or k in cam8.F8 or k in light8.L8 else c)[k] = eval(v)
G = pickle.load(open(O + 'G3_%s.pkl' % name, 'rb')); G['K'] = {**G['K'], **make7.F7, **cam8.F8, **light8.L8, **G.get('own', {}), **gk}; light8.light8(G, G['K']); keep = {}; T = []; w0, W = 420, 1080
for l in lats:
    t = time.time(); y = max(0.12, abs(np.sin(np.radians(l)))); h = int(min(1118, 2 * round(1040 * y / 2) + 60)); cam = cam8.camera(l, lon, 0.0, (0, 0, 0), crop=(w0, (1118 - h) // 2), dist=dist); L = cam8.expose(G, cam, W, h, keep=keep, fine=1.0 if l > 20 else 0.35)
    im = Image.fromarray(cam8.develop(L, cam, c, 7)); im.save(O + out[:-4] + '_%02d.jpg' % round(l), quality=93); ImageDraw.Draw(im).text((8, 6), '%d degrees from face on' % round(90 - l), fill=(255, 240, 190)); T.append(im); print(l, h, '%.0f s' % (time.time() - t), flush=True)
cols = [[], []]; hs = [0, 0]
for im in T: k = 0 if hs[0] <= hs[1] else 1; cols[k].append((im, hs[k])); hs[k] += im.height + 8
o = Image.new('RGB', (2 * W + 8, max(hs) - 8)); [o.paste(im, (k * (W + 8), y)) for k in (0, 1) for im, y in cols[k]]; o.save(O + out, quality=90)
