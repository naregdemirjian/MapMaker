# pic.py heights.i16 out.png lon lat spanKm name=lines.json ...   (land/sea from heights, rivers drawn in each panel)
import sys, json, numpy as np
from PIL import Image, ImageDraw
h = np.fromfile(sys.argv[1], np.int16).reshape(2048, 4096)
out, lon0, lat0, span = sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
sets = [a.split('=', 1) for a in sys.argv[6:]]
S = 700; R = 6371.0; c = np.cos(np.radians(lat0))
dlat = span / 2 / (np.pi * R / 180); dlon = dlat / c
def px(lo, la): return ((lo - lon0 + dlon) / (2 * dlon) * S, (lat0 + dlat - la) / (2 * dlat) * S)
ys = np.linspace(lat0 + dlat, lat0 - dlat, S); xs = np.linspace(lon0 - dlon, lon0 + dlon, S)
J = np.clip(((90 - ys) / 180 * 2048).astype(int), 0, 2047); I = (((xs + 180) / 360 * 4096).astype(int)) % 4096
hh = h[J][:, I].astype(float)
img = np.zeros((S, S, 3), np.uint8); land = hh > 0
img[~land] = (170, 200, 225)
t = np.clip(hh / 2500, 0, 1)[..., None]
img[land] = (np.array([225, 220, 190]) * (1 - t) + np.array([170, 140, 110]) * t)[land].astype(np.uint8)
panels = []
for name, f in sets:
    im = Image.fromarray(img.copy()); d = ImageDraw.Draw(im)
    r = json.load(open(f))
    for line, rk in zip(r['lines'], r['ranks']):
        a = np.asarray(line)
        if len(a) < 2: continue
        a[:, 0] = np.degrees(np.unwrap(np.radians(a[:, 0])))
        for sh in (-360, 0, 360):
            if a[:, 0].max() + sh < lon0 - dlon or a[:, 0].min() + sh > lon0 + dlon: continue
            if a[:, 1].max() < lat0 - dlat or a[:, 1].min() > lat0 + dlat: continue
            p = [px(x + sh, y) for x, y in a]
            d.line(p, fill=(40, 90, 200), width=2 if rk <= 2 else 1)
    d.text((8, 8), f'{name}  {span:.0f} km across', fill=(0, 0, 0))
    panels.append(im)
W = Image.new('RGB', (S * len(panels) + 10 * (len(panels) - 1), S), 'white')
for k, p in enumerate(panels): W.paste(p, (k * (S + 10), 0))
W.save(out)
