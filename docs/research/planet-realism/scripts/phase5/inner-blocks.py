# The Earth's small plates (Bird 2003): how many, how large, how fast they move against their neighbours, and which of
# the Earth's shapes (measure.py's islands, narrow seas, seas nearly shut in, narrow lands) stand on them. A plate is
# great from 10 million km2 (the seven and Nazca's kind), middle from 1 million, small below; his wide zones (the
# "orogens", where no plate is rigid) are counted apart.
#   python inner-blocks.py <scratch> <PB2002_plates.json> <PB2002_poles.dat.txt> <steps.json> <PB2002_orogens.json>
import sys, os, json, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here+'/../phase0')
plates_f, poles_f, steps_f, oro_f = sys.argv[2:6]
sys.argv = sys.argv[:2]
from measure import *
from scipy.spatial import cKDTree

def inside(poly, x, y):
    r = np.zeros(x.shape, bool)
    for (a, b), (c, d) in zip(poly[:-1], poly[1:]):
        if b != d: r ^= ((b > y) != (d > y)) & (x < (c-a)*(y-b)/(d-b)+a)
    return r
# Each plate's cells, on a grid of half a degree. Each polygon is tested in a frame turned so that its middle lies at
# longitude 0 on the equator: no date line and no pole inside it there.
GW, GH = 720, 360; glon = (np.arange(GW)+0.5)/GW*360-180; glat = 90-(np.arange(GH)+0.5)/GH*180
GX, GY = np.meshgrid(glon, glat); GP = xyz_of(GX, GY); code = np.full(GX.shape, -1); names = []
for f in json.load(open(plates_f))['features']:
    nm = f['properties']['Code']
    if nm not in names: names.append(nm)
    k = names.index(nm); g = f['geometry']
    for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
        ring = np.array(poly[0], float); P = xyz_of(ring[:, 0], ring[:, 1])
        c = P.mean(0); c /= np.linalg.norm(c); e = np.cross([0, 0, 1.0], c); e = e/np.linalg.norm(e) if np.linalg.norm(e) > 1e-6 else np.array([0, 1.0, 0]); n3 = np.cross(c, e)
        M = np.stack([c, e, n3]); rl, rb = lonlat_of(P@M.T); gl, gb = lonlat_of(GP@M.T)
        m = inside(np.stack([rl, rb], 1), gl, gb) & ((GP@c) > -0.5)
        code[m & (code < 0)] = k
LON, LATD = lonlat_of(XYZ)
gi = np.clip(((90-LATD)/180*GH).astype(int), 0, GH-1); gj = np.clip(((LON+180)/360*GW).astype(int), 0, GW-1)
cell = code[gi, gj]
if (cell < 0).any():      # the poles' caps and slivers: the nearest cell that has a plate
    ok = np.flatnonzero(cell >= 0); bad = np.flatnonzero(cell < 0); cell[bad] = cell[ok[cKDTree(XYZ[ok]).query(XYZ[bad], workers=2)[1]]]
area = np.bincount(cell, weights=AREA, minlength=len(names))
klass = np.where(area >= 1e7, 2, np.where(area >= 1e6, 1, 0))      # 0 small, 1 middle, 2 great
oro = np.zeros(XYZ.shape[0], bool)
for f in json.load(open(oro_f))['features']: oro |= inside(np.array(f['geometry']['coordinates'][0]), LON, LATD)
zone = np.where(oro, 3, klass[cell]); ZN = ['small plates (under 1 million km2)', 'middle plates (1 to 10 million)', 'great plates', 'wide zones (no rigid plate)']
print('plates: %d; small %d, middle %d, great %d' % (len(names), (klass == 0).sum(), (klass == 1).sum(), (klass == 2).sum()))
print('small plates, thousand km2:', ', '.join('%s %d' % (names[k], area[k]/1e3) for k in np.argsort(area) if klass[k] == 0))
print('middle plates, million km2:', ', '.join('%s %.1f' % (names[k], area[k]/1e6) for k in np.argsort(area) if klass[k] == 1))
tot = AREA[NORTH].sum()
land, _ = land_of('earth'); m = land.ravel()
print('share of the surface (north of 60 S), and of the land: ' + '; '.join('%s %.1f %%, %.1f %%' % (ZN[z], 100*AREA[(zone == z) & NORTH].sum()/tot, 100*AREA[(zone == z) & NORTH & m].sum()/AREA[NORTH & m].sum()) for z in range(4)))

# How fast plates move against each other along each boundary, by the smaller plate's kind.
pole = {}
for line in open(poles_f):
    p = line.split()
    if len(p) >= 4 and len(p[0]) == 2:
        try: pole[p[0]] = xyz_of(np.array(float(p[2])), np.array(float(p[1])))*np.radians(float(p[3]))
        except ValueError: pass
rows = {}
for f in json.load(open(steps_f))['features']:
    a, b = f['properties']['PLATEBOUND'][:2], f['properties']['PLATEBOUND'][-2:]; c = f['properties']['STEPCLASS']
    if a not in pole or b not in pole or a not in names or b not in names: continue
    (p1, p2) = f['geometry']['coordinates']; A, B = xyz_of(np.array(p1[0]), np.array(p1[1])), xyz_of(np.array(p2[0]), np.array(p2[1]))
    L = arc(np.linalg.norm(A-B)); mid = (A+B)/2; mid /= np.linalg.norm(mid)
    v = np.linalg.norm(np.cross(pole[a]-pole[b], mid))*R      # km a million years
    k = min(klass[names.index(a)], klass[names.index(b)]); land_kind = c[0] == 'C'
    rows.setdefault((k, land_kind), []).append((L, v))
print('boundaries by the smaller plate\'s size: thousand km; the speed across in the middle (by length), km a Myr; share slower than 10')
for (k, lk), v in sorted(rows.items()):
    v = np.array(v); o = np.argsort(v[:, 1]); cs = np.cumsum(v[o, 0]); med = v[o, 1][np.searchsorted(cs, cs[-1]/2)]
    print('   %-34s %-24s %5.1f | %5.1f | %3.0f %%' % (ZN[k], 'within continents' if lk else 'at sea or at a trench', v[:, 0].sum()/1e3, med, 100*v[v[:, 1] < 10, 0].sum()/v[:, 0].sum()))

# The shapes by the kind of plate they stand on (most of their area).
def kind_of(cells):
    return int(np.argmax(np.bincount(zone[cells], weights=AREA[cells], minlength=4)))
def cells_of(lab):
    order = np.argsort(lab, kind='stable'); start = np.searchsorted(lab[order], np.arange(1, lab.max()+2))
    return lambda k: order[start[k-1]:start[k]]
north = NORTH.reshape(land.shape); out = {}
lab, ar = components(land); get = cells_of(lab); n = np.zeros(4)
for p in pieces(lab, ar, 300):
    if p[0] < 1e6 and np.degrees(np.arcsin(p[2][2])) > -60: n[kind_of(get(p[3]))] += 1
out['islands of 300 km2 to 1 million'] = n
nres, _ = narrow(land, 100); sres, _ = narrow(~land, 100)
for key, res in (('narrow land', nres), ('narrow sea', sres)):
    lb, a = components(res & north); get = cells_of(lb); n = np.zeros(4); nl = np.zeros(4)
    for p in pieces(lb, a, 2000):
        c = kind_of(get(p[3])); n[c] += 1
        if p[1]**2/p[0] >= 4 and p[1] >= 500: nl[c] += 1
    out[key+', pieces'] = n; out[key+', long ones over 500 km'] = nl
_, deep = narrow(~land, 50); lb, a = components(deep, diag=False); n = np.zeros(4); ars = np.zeros(4)
idx = np.flatnonzero(~m); di = np.flatnonzero(deep.ravel()); _, nearest = cKDTree(XYZ[di]).query(XYZ[idx], workers=2); own = lb[di][nearest]
ar2 = np.bincount(own, weights=AREA[idx], minlength=a.size+1)[1:]; latb = np.bincount(own, weights=AREA[idx]*LAT[idx], minlength=a.size+1)[1:]/np.maximum(1, ar2)
for k in np.flatnonzero((np.arange(ar2.size) != np.argmax(ar2)) & (ar2 >= 50000) & (latb > -60)):
    c = kind_of(idx[own == k+1]); n[c] += 1; ars[c] += ar2[k]
out['seas nearly shut in'] = n; out['seas nearly shut in, thousand km2'] = (ars/1e3).round()
print('%-40s %s' % ('', ' | '.join('%-12s' % z[:12] for z in ZN)))
for k, v in out.items(): print('%-40s %s' % (k, ' | '.join('%12d' % x for x in v)))
np.save(S+'/out/earth-plate-zone.npy', zone.astype(np.uint8))
json.dump({names[k]: float(area[k]) for k in range(len(names))}, open(S+'/out/earth-plate-areas.json', 'w'))
