# A world's islands, narrow seas, seas nearly shut in, narrow lands (measure.py's own shapes, on the cube's cells of
# 10 km) and, for the Earth, large lakes, by what stands at them: a rift (within 150 km of a rift on land, or of a
# spreading ridge where the sea is narrow or nearly shut in: a rift that became a sea), the last ice age's ice (rough
# boxes; worlds on the Earth's map only: 'earth' and names beginning 'e-'), a belt where plates close (within 600 km
# of a trench or a collision), another boundary (within 600 km), or none of these. The boundaries are the relief
# source's own lines (trench-lines.mjs: the Earth's are Bird's), so the Earth, the Earth through our relief and the
# planets are read the same way. Prints each world, then the Earth beside the middle of the other worlds.
#   python shape-causes.py <scratch> <name>=<lines.json> [...]       (writes <scratch>/out/causes-<name>.json)
# With MAP=<folder> in the environment each world's map is drawn too (<folder>/causes-<name>.png, 2400 dots wide,
# 85 N to 60 S): islands, narrow seas and seas nearly shut in (paler) in their cause's colour: a rift orange, the ice
# blue, a closing belt red, another boundary purple, none black; the boundaries' own lines thin.
import sys, os, json, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here+'/../phase0')
worlds = [a.split('=', 1) for a in sys.argv[2:]]
sys.argv = sys.argv[:2]
from measure import *
from scipy.spatial import cKDTree

KINDS = ['a rift', 'the ice age\'s ice', 'a closing belt', 'another boundary', 'none']
LON, LATD = lonlat_of(XYZ); lo, la = LON, LATD
ICE = ((lo > -140) & (lo < -50) & (la >= 40.5)) | ((lo > -170) & (lo <= -140) & (la >= 54) & (la <= 62)) | ((lo >= -75) & (lo < -10) & (la >= 59)) | \
      ((lo >= -12) & (lo < 40) & (la >= 52)) | ((lo >= 40) & (lo < 110) & (la >= 66)) | ((lo > -80) & (lo < -62) & (la <= -41)) | (la <= -48) | ((lo > 165) & (lo < 175) & (la <= -43.5))

def zones(lines_f, iced):
    by = {k: [] for k in range(1, 6)}
    for l in json.load(open(lines_f))['lines']:
        p = np.array(l['pts'])
        for a, b in zip(p[:-1], p[1:]):
            n = max(1, int(arc(np.linalg.norm(a-b))/20))
            for t in (np.arange(n)+0.5)/n: q = a*(1-t)+b*t; by[l['kind']].append(q/np.linalg.norm(q))
    def near(kinds, km):
        pts = [q for k in kinds for q in by[k]]
        return arc(cKDTree(np.array(pts)).query(XYZ, workers=2)[0]) < km if pts else np.zeros(XYZ.shape[0], bool)
    return dict(rift=near([2], 150), ridge=near([1], 150), close=near([3, 4], 600), other=near([1, 2, 5], 600),
                ice=ICE if iced else np.zeros(XYZ.shape[0], bool), km={k: 20*len(v) for k, v in by.items()})

def cause_of(z, cells, sea):
    """A piece's cause: a rift where a third of it lies by one; else what most of it lies by."""
    a = AREA[cells]; tot = a.sum(); r = z['rift'][cells] | (z['ridge'][cells] if sea else False)
    if a[r].sum() >= tot/3: return 0
    if a[z['ice'][cells]].sum() >= tot/2: return 1
    if a[z['close'][cells]].sum() >= tot/2: return 2
    if a[z['other'][cells]].sum() >= tot/2: return 3
    return 4

def cells_of(lab):
    order = np.argsort(lab, kind='stable'); start = np.searchsorted(lab[order], np.arange(1, lab.max()+2))
    return lambda k: order[start[k-1]:start[k]]

def world(name, lines_f):
    z = zones(lines_f, name == 'earth' or name.startswith('e-'))
    land, _ = land_of(name); rows = {}; m = land.ravel(); north = NORTH.reshape(land.shape)
    L = AREA[m & NORTH].sum(); per = 1e8/L
    # The surface by cause (a cell's own, in the pieces' order of causes), for the land and for the sea within 60 S.
    cell = np.where(z['rift'], 0, np.where(z['ice'], 1, np.where(z['close'], 2, np.where(z['other'], 3, 4))))
    rows['share of the surface, %'] = [round(100*AREA[(cell == c) & NORTH].sum()/AREA[NORTH].sum(), 1) for c in range(5)]
    lab, ar = components(land); get = cells_of(lab); n = np.zeros(5); paint = np.zeros(XYZ.shape[0], np.uint8)
    for p in pieces(lab, ar, 300):
        if p[0] < 1e6 and np.degrees(np.arcsin(p[2][2])) > -60: c = cause_of(z, get(p[3]), False); n[c] += 1; paint[get(p[3])] = 1+c
    rows['islands of 300 km2 to 1 million, for each 100 million km2 of land'] = (n*per).round(1).tolist()
    nres, _ = narrow(land, 100); sres, _ = narrow(~land, 100)
    for key, res, sea in (('narrow land', nres, False), ('narrow sea', sres, True)):
        lb, a = components(res & north); get = cells_of(lb); n = np.zeros(5); nl = np.zeros(5)
        for p in pieces(lb, a, 2000):
            c = cause_of(z, get(p[3]), sea); n[c] += 1
            if sea: paint[get(p[3])] = 1+c
            if p[1]**2/p[0] >= 4 and p[1] >= 500: nl[c] += 1
        rows[key+', pieces'] = n.tolist(); rows[key+', long ones over 500 km'] = nl.tolist()
    # Seas nearly shut in (straits under 100 km closed; over 50,000 km2; not the ocean).
    _, deep = narrow(~land, 50); lb, a = components(deep, diag=False); n = np.zeros(5); ars = np.zeros(5)
    if a.size:
        idx = np.flatnonzero(~m); di = np.flatnonzero(deep.ravel())
        _, nearest = cKDTree(XYZ[di]).query(XYZ[idx], workers=2); own = lb[di][nearest]
        ar2 = np.bincount(own, weights=AREA[idx], minlength=a.size+1)[1:]; latb = np.bincount(own, weights=AREA[idx]*LAT[idx], minlength=a.size+1)[1:]/np.maximum(1, ar2)
        for k in np.flatnonzero((np.arange(ar2.size) != np.argmax(ar2)) & (ar2 >= 50000) & (latb > -60)):
            c = cause_of(z, idx[own == k+1], True); n[c] += 1; ars[c] += ar2[k]; q = idx[own == k+1]; paint[q[paint[q] == 0]] = 11+c
    rows['seas nearly shut in'] = n.tolist(); rows['seas nearly shut in, thousand km2'] = (ars/1e3).round().tolist()
    if os.environ.get('MAP'): draw(name, land, paint, lines_f)
    rows['boundaries, thousand km (ridge, rift, trench, collision, transform)'] = [round(z['km'][k]/1e3, 1) for k in range(1, 6)]
    if name == 'earth':
        hl = dict(np.load(REF+'/lakes10.npz')); k = (hl['Lake_type'] != 2) & (hl['Pour_lat'] > -60) & (hl['Lake_area'] >= 1000)
        _, at = cKDTree(XYZ).query(xyz_of(hl['Pour_long'][k].astype(float), hl['Pour_lat'][k].astype(float)))
        rows['lakes over 1,000 km2 (the Earth\'s mapped lakes, by their outlet)'] = [int((cell[at] == c).sum()) for c in range(5)]
    return rows

def draw(name, land, paint, lines_f):
    from PIL import Image, ImageDraw
    W, H = 2400, 967; lo = (np.arange(W)+0.5)/W*360-180; la = 85-(np.arange(H)+0.5)/H*145
    LO, LA = np.meshgrid(lo, la); _, at = cKDTree(XYZ).query(xyz_of(LO.ravel(), LA.ravel()), workers=2)
    col = np.array([[236, 242, 247], [226, 122, 0], [30, 110, 200], [200, 40, 40], [140, 70, 170], [40, 40, 40]], np.uint8)
    img = np.where(land.ravel()[at][:, None], np.array([205, 205, 198], np.uint8), col[0]); p = paint[at]
    solid = (p > 0) & (p < 10); img[solid] = col[p[solid]]
    pale = p > 10; img[pale] = (col[p[pale]-10].astype(int)*0.45+np.array([236, 242, 247])*0.55).astype(np.uint8)
    im = Image.fromarray(img.reshape(H, W, 3)); d = ImageDraw.Draw(im)
    lc = {1: (150, 170, 190), 2: (226, 122, 0), 3: (200, 40, 40), 4: (200, 40, 40), 5: (170, 170, 170)}
    for l in json.load(open(lines_f))['lines']:
        x, y = lonlat_of(np.array(l['pts'])); px = (x+180)/360*W; py = (85-y)/145*H
        for i in range(len(px)-1):
            if abs(px[i+1]-px[i]) < W/4: d.line([(px[i], py[i]), (px[i+1], py[i+1])], fill=lc[l['kind']], width=2 if l['kind'] in (2, 3, 4) else 1)
    im.save(os.environ['MAP']+'/causes-%s.png' % name)

res = {}
for name, f in worlds:
    out = S+'/out/causes-%s.json' % name
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(f) and not os.environ.get('MAP'): res[name] = json.load(open(out)); continue
    res[name] = world(name, f); json.dump(res[name], open(out, 'w'), indent=1)
fmt = lambda v: ' | '.join('%8s' % (('%.1f' % x) if x != int(x) else int(x)) for x in v)
single = [n for n in res if n == 'earth' or n.startswith('e-')]; rest = [n for n in res if n not in single]
print('%-70s %s' % ('', ' | '.join('%8s' % k[:8] for k in KINDS)))
for name in single:
    print('==', name)
    for k, v in res[name].items(): print('  %-68s %s' % (k[:68], fmt(v)))
if rest:
    print('== the middle of %d worlds (%s to %s)' % (len(rest), rest[0], rest[-1]))
    for k in res[rest[0]]: print('  %-68s %s' % (k[:68], fmt(np.median([res[n][k] for n in rest], 0).round(1))))
