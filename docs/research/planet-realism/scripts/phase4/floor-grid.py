# The valley floors of a relief on the map's grid: for each of the map's cells (4,096 x 2,048, about 10 km) the lowest
# of the relief's cells (about 5 km, the cube's six faces: relief.i16) whose middle lies in it; the sea where the map's
# own heights (heights.i16) say sea; the map's height where no cell of the relief's lies in it.
#   python floor-grid.py <bench folder> <out.i16>
import sys, numpy as np
import os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import *
folder, out = sys.argv[1:3]; W, H = 4096, 2048
d = np.fromfile(folder + '/relief.i16', dtype='<i2'); N = int(round((d.size / 6) ** 0.5)); h = np.fromfile(folder + '/heights.i16', np.int16).reshape(H, W)
floor = np.full(H * W, 32767, np.int16)
for f in range(6):
    xyz = cube_xyz(N)[f].reshape(-1, 3)
    lon = np.degrees(np.arctan2(xyz[:, 1], xyz[:, 0])); lat = np.degrees(np.arcsin(np.clip(xyz[:, 2], -1, 1)))
    k = np.clip(np.floor((90 - lat) / 180 * H).astype(np.int64), 0, H - 1) * W + (np.floor((lon + 180) / 360 * W).astype(np.int64) % W)
    np.minimum.at(floor, k, d[f * N * N:(f + 1) * N * N])
floor = floor.reshape(H, W); none = floor == 32767
res = np.where(none, h, floor); land = h > 0
res = np.where(land, np.maximum(res, 1), h).astype(np.int16)
res.tofile(out)
print(f'{none.mean()*100:.1f} % of the map\'s cells hold no cell of the relief; on land the floor lies {np.median((h - res)[land]):.0f} m under the mean (middle), {np.percentile((h - res)[land], 90):.0f} m (nine tenths)')
