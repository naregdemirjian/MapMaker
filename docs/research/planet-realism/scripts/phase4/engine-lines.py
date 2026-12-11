# The rivers of the engine's own water at about 5 km (water-L3.bin of a bench folder) as lines, like the app's routine
# gives them: from each source of `least` m3/s down to the sea or the river joined.
#   python engine-lines.py <bench folder> <out.json> [least=150] [smooth passes=0]
import sys, os, json, numpy as np
import os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import *
folder, out = sys.argv[1:3]; least = float(sys.argv[3]) if len(sys.argv) > 3 else 150.0; passes = int(sys.argv[4]) if len(sys.argv) > 4 else 0
pl = Planet(folder); M = pl.M; flow = pl.flow.ravel(); recv = pl.recv; kind = pl.kind.ravel(); n = flow.size
xyz = cube_xyz(M).reshape(-1, 3).astype(np.float64)
if passes:
    order = np.argsort(flow, kind='stable'); up = np.arange(n); up[recv[order]] = order
    self_ = recv == np.arange(n); up[self_] = np.flatnonzero(self_)
    s = xyz
    for _ in range(passes): s = s[up]+2*s+s[recv]; s /= np.linalg.norm(s, axis=1, keepdims=True)
    xyz = s
river = (flow >= least) & (kind != 1)
fed = np.zeros(n, bool); fed[recv[river]] = True
traced = np.zeros(n, bool); lines = []; inlake = 0; tot = 0
lon = np.degrees(np.arctan2(xyz[:, 1], xyz[:, 0])); lat = np.degrees(np.arcsin(np.clip(xyz[:, 2], -1, 1)))
for s0 in np.flatnonzero(river & ~fed)[np.argsort(-flow[np.flatnonzero(river & ~fed)])][::-1]:
    k = s0; pts = []
    while True:
        pts.append((float(lon[k]), float(lat[k]))); tot += 1; inlake += kind[k] in (2, 3)
        if traced[k] or kind[k] == 1 or recv[k] == k or not river[k]: break
        traced[k] = True; k = recv[k]
    if len(pts) >= 3: lines.append(pts)
json.dump({'lines': lines}, open(out, 'w'))
print(len(lines), 'rivers;', f'{100*inlake/max(tot,1):.1f} % of their points lie in lakes')
