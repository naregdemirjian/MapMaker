"""The coast the app ships (yellow) and Natural Earth's (red) over the land of the fine heights, and how much of the land each has wrong.
python3 -I coast_view.py <repository> <a folder for tiles> <folder with Natural Earth's ne-10m.json as it comes> <views json> <out folder> <place> ..."""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, sketch
from PIL import Image, ImageDraw
repo, work, old, views, out = [a.rstrip('/') for a in sys.argv[1:6]]; sketch.repo, sketch.work = repo, work; V = {v[0]: v for v in json.load(open(views))}; os.makedirs(work + '/tiles', exist_ok=True)
load = lambda f: [[np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p] for p in json.load(open(f))['layers']['land']['items']]
def draw(P, b, pen, colour):
    m = Image.new('L', (b.w, b.h), 0); d = ImageDraw.Draw(m); e, s = b.west + b.w * b.d, b.north - b.h * b.d
    for p in P:
        lo, hi = p[0].min(axis=0), p[0].max(axis=0)
        for sh in (-360, 0, 360):
            if lo[0] + sh > e or hi[0] + sh < b.west or lo[1] > b.north or hi[1] < s: continue
            for i, a in enumerate(p): q = list(zip(((a[:, 0] + sh - b.west) / b.d).tolist(), ((b.north - a[:, 1]) / b.d).tolist())); d.polygon(q, fill=0 if i else 255); pen.line(q, fill=colour, width=1)
    return np.asarray(m) > 0
A, B = load(old + '/ne-10m.json'), load(repo + '/data/natural-earth/ne-10m.json')
for n in sys.argv[6:]:
    b = sketch.view(V[n], 0.5); land = np.nan_to_num(sketch.fine(b)) > 0.5
    im = Image.fromarray(np.where(land[..., None], (120, 120, 95), (40, 80, 120)).astype(np.uint8)); pen = ImageDraw.Draw(im); a = draw(A, b, pen, (255, 60, 50)); c = draw(B, b, pen, (255, 240, 80)); im.save(f'{out}/{n}.png'); L = max(1, land.sum())
    print('%-16s wrong: Natural Earth %5.1f %% of the land, the app %5.1f %%' % (n, 100 * (a != land).sum() / L, 100 * (c != land).sum() / L))
