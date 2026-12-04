# A picture: the year's rain and snow measured, the engine's on the Earth as test planet, and the engine's less the measured.
#   python -I rain-map.py <cells-climate.f32> <out.png>      (after climate-vs-earth.py)
# With a trial's rain (rain-trial.ts) as a third word: the measured, the trial's, and both differences side by side.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
cells, out = sys.argv[1:3]; trial = sys.argv[3] if len(sys.argv) > 3 else None
d = np.fromfile(cells, '<f4').reshape(-1, 40).astype(float); lon, lat = d[:, 0], d[:, 1]; P = d[:, 16:28].sum(1)
m_ = np.load(cells.replace('.f32', '-measured.npz')); RP = m_['RP'].sum(1); both = m_['both']
rad = np.radians; cxyz = np.c_[np.cos(rad(lat))*np.cos(rad(lon)), np.cos(rad(lat))*np.sin(rad(lon)), np.sin(rad(lat))]
K = 4; H, W = 145*K, 360*K; glat = 85-(np.arange(H)+0.5)/K; glon = -180+(np.arange(W)+0.5)/K; LO, LA = np.meshgrid(glon, glat)
near = cKDTree(cxyz).query(np.c_[np.cos(rad(LA.ravel()))*np.cos(rad(LO.ravel())), np.cos(rad(LA.ravel()))*np.sin(rad(LO.ravel())), np.sin(rad(LA.ravel()))])[1].reshape(H, W)
def ramp(v, stops):
    xs = np.array([s[0] for s in stops], float); cs = np.array([s[1] for s in stops], float)
    return np.stack([np.interp(v, xs, cs[:, k]) for k in range(3)], -1)
WET = [(0, (250, 240, 200)), (250, (235, 225, 150)), (500, (190, 220, 140)), (1000, (110, 190, 150)), (2000, (40, 120, 180)), (3500, (20, 40, 110))]
DIFF = [(-1500, (120, 20, 20)), (-500, (220, 110, 80)), (0, (245, 245, 245)), (500, (90, 140, 210)), (1500, (20, 30, 110))]
sea = np.array([205, 215, 225.0])
def panel(v, stops, title, ticks):
    img = np.where(both[near][..., None], ramp(v[near], stops), sea).astype(np.uint8); im = Image.fromarray(img); dr = ImageDraw.Draw(im)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
    except Exception: f = ImageFont.load_default()
    dr.rectangle((8, H-250, 430, H-8), fill=(255, 255, 255)); dr.text((16, H-244), title, fill=(0, 0, 0), font=f)
    for k, t in enumerate(ticks):
        c = tuple(int(x) for x in ramp(np.array([float(t)]), stops)[0]); dr.rectangle((16, H-200+30*k, 46, H-176+30*k), fill=c, outline=(90, 90, 90)); dr.text((56, H-202+30*k), ('%+d' % t if stops is DIFF else '%d' % t)+' mm', fill=(0, 0, 0), font=f)
    return np.array(im)
img = np.vstack([panel(RP, WET, 'Measured rain and snow, a year', (100, 300, 700, 1500, 3000)), panel(P, WET, 'The engine\'s, same land', (100, 300, 700, 1500, 3000)),
                 panel(P-RP, DIFF, 'The engine\'s less the measured', (-1000, -400, 0, 400, 1000))])
if trial:
    Q = np.fromfile(trial, '<f4').reshape(-1, 12).astype(float).sum(1)
    img = np.vstack([np.hstack([panel(RP, WET, 'Measured rain and snow, a year', (100, 300, 700, 1500, 3000)), panel(Q, WET, 'The trial\'s, same land', (100, 300, 700, 1500, 3000))]),
                     np.hstack([panel(P-RP, DIFF, 'Today\'s less the measured', (-1000, -400, 0, 400, 1000)), panel(Q-RP, DIFF, 'The trial\'s less the measured', (-1000, -400, 0, 400, 1000))])])
Image.fromarray(img).save(out)
