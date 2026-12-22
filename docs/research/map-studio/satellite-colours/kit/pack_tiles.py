"""Packs the parts of the rule for the close-in colouring (D4004) into data/terrain/mapcolour/<x>-<y>.webp:
32 tiles of 1,024 x 1,024 cells (4.9 km), each one picture with six parts one under the other: the open land's
colour, the woods' colour, then in grey the woods' share, the lasting ice's share, the plants' density and the snow
line (25 m a step). The snow line is worked out here: by latitude; where the data has lasting ice, by that ice's
height on the Earth's 10 km heights (never far below the latitude's except where ice fields are wide); higher in
dry mountains.
usage: python3 -I pack_tiles.py <scratch folder> <parts folder> <out folder>"""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
W, parts, out = sys.argv[1], sys.argv[2], sys.argv[3]
L = f'{W}/l1/world8192'; w, h, T = 8192, 4096, 1024
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rgb = lambda p: np.fromfile(p, dtype=np.uint8).reshape(h, w, 3)
u8 = lambda p: np.fromfile(p, dtype=np.uint8).reshape(h, w)
ice = u8(f'{L}/ice.u8').astype(np.float32) / 255 * (u8(f'{L}/glnear.u8').astype(np.float32) / 255)   # (D4008) only near mapped glaciers
hh = np.repeat(np.repeat(np.fromfile(f'{W}/work/earth-4096.i16', dtype='<i2').reshape(2048, 4096).astype(np.float32), 2, 0), 2, 1)
lat = np.abs(90 - (np.arange(h) + 0.5) * 180 / h)
sl_lat = np.interp(lat, [0, 20, 30, 40, 46, 60, 70, 80, 90], [4800, 5400, 5450, 4600, 3150, 2000, 1700, 600, 0]).astype(np.float32)[:, None]
# (D4008) The raise inland at 30 to 46 degrees is the north's (Tibet's plateau); the south keeps the table before.
south = ((np.arange(h) + 0.5) * 180 / h > 90)[:, None]
sl_lat = np.where(south, np.interp(lat, [0, 20, 30, 40, 46, 60, 70, 80, 90], [4800, 5400, 5350, 3900, 2950, 2000, 1700, 600, 0]).astype(np.float32)[:, None], sl_lat)
# (D4007) the southern middle latitudes' line lies lower (sea all round: New Zealand)
sl_lat = sl_lat - 750 * (ss(lat, 34, 40) * (1 - ss(lat, 50, 56)))[:, None] * ((np.arange(h) + 0.5) * 180 / h > 90)[:, None]
temp = 27 - 0.0082 * lat[:, None] ** 2 - 6.5 * np.maximum(hh, 0) / 1000
ice = ice * (1 - ss(temp, 4, 10))                                      # (not the salt pans)
icy = ss(ice, 0.5, 0.9)                                                # cells that are mostly ice: their mean height is the ice's
blur = lambda x, s: gaussian_filter(x, s, mode=('nearest', 'wrap'))
den = blur(icy, 12); est = blur(icy * hh, 12) / np.maximum(den, 1e-4) + 120
est = est + 300 * ss(est, 4300, 5200)                                 # (D4007) the highest, driest ranges: rock and dry valleys between the snow
wide = blur(ice, 12)
low = sl_lat - 150 - 1700 * ss(wide, 0.12, 0.45)
k = ss(den, 0.002, 0.02)
near = ss(blur(ice, 3), 0.02, 0.12)
sl = (sl_lat + 250 - 400 * near) * (1 - k) + np.clip(est, low, sl_lat + 900) * k
# Dry mountains hold their snow higher (Tibet's north side, the Atacama): by how little grows around, outside the cold lands.
dry = 1 - ss(blur(u8(f'{L}/plants.u8').astype(np.float32) / 255, 8), 0.05, 0.25)
sl = sl + 60 * dry * (1 - ss(lat[:, None], 42, 55)) * (1 - ss(wide, 0.12, 0.45))
sl = blur(sl, 3)
print('snow line: Everest %.0f, Rongbuk %.0f, Alps %.0f, Patagonia %.0f, Mt Cook %.0f, Aconcagua %.0f, Denali %.0f, Colorado %.0f, Brooks %.0f, Atacama %.0f, Norway %.0f' % tuple(sl[int((90 - la) / 180 * h), int((lo + 180) / 360 * w)] for la, lo in [(27.9, 86.9), (28.4, 86.8), (46, 7.9), (-49.5, -73.5), (-43.6, 170.1), (-32.65, -70), (63.1, -151), (39, -106), (68.3, -150), (-24, -68), (61.6, 7)]))
grey = lambda a: np.repeat(a[..., None], 3, axis=2)
stack = [rgb(f'{parts}/open.rgb'), rgb(f'{parts}/woods.rgb'), grey(u8(f'{parts}/woods.u8')), grey(np.round(ice * 255).astype(np.uint8)), grey(u8(f'{L}/plants.u8')), grey(np.clip(np.round(sl / 25), 0, 255).astype(np.uint8))]
os.makedirs(out, exist_ok=True); total = 0
for ty in range(h // T):
    for tx in range(w // T):
        im = np.concatenate([a[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T] for a in stack], axis=0)
        p = f'{out}/{tx}-{ty}.webp'; Image.fromarray(im).save(p, 'WEBP', quality=92, method=6); total += os.path.getsize(p)
print('tiles', (w // T) * (h // T), 'bytes', total)
