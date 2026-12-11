# Phase 0 of the foundation plan: the yardstick's numbers for one world, at the regional size and for rivers and lakes.
# A world is a bench planet (its relief at 5 km and its water: chain.sh, water-lines.ts), the Earth as mapped
# ('earth': Natural Earth's land at 1:10m, HydroRIVERS, HydroLAKES), or the Earth through our relief (heights only).
# All are laid on the same grid (the cube's cells of about 10 km) and measured by the same code; Antarctica's
# latitudes (south of 60 S) are left out for every world. Land is what is not sea; water shut off from the ocean is
# a lake (the Caspian too), as the engine's own water has it.
#   python measure.py <scratch> <name> [<name> ...]      writes <scratch>/out/measure-<name>.json and prints it
import sys, os, json, numpy as np
from scipy import ndimage, sparse
from scipy.sparse import csgraph
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from planetlib import *
S = sys.argv[1]; REF = S+'/ref'
N2 = 1024; XYZ = cube_xyz(N2).reshape(-1, 3).astype(np.float64); AREA = cube_area(N2).reshape(-1).copy()
LAT = np.degrees(np.arcsin(XYZ[:, 2])); NORTH = LAT > -60
CELL = np.pi/2/N2
chord = lambda km: 2*np.sin(km/R/2)
arc = lambda ch: 2*np.arcsin(np.clip(ch/2, 0, 1))*R

def border_pairs(n, xyz):
    """Pairs of cells that touch across the cube's edges (indices into the flat cube)."""
    b = np.zeros((6, n, n), bool); b[:, 0] = b[:, -1] = b[:, :, 0] = b[:, :, -1] = True; idx = np.flatnonzero(b.ravel())
    pr = cKDTree(xyz[idx]).query_pairs(1.1*np.pi/2/n, output_type='ndarray'); a, c = idx[pr[:, 0]], idx[pr[:, 1]]
    keep = (a//(n*n)) != (c//(n*n)); return a[keep], c[keep]
PAIRS = {}
def components(mask, n=N2, xyz=None, area=None, diag=True):
    """Connected pieces of a mask on the cube (6, n, n): labels (flat, 0 outside) and each piece's area (km2)."""
    xyz = XYZ if xyz is None else xyz; area = AREA if area is None else area
    lab = np.zeros((6, n, n), np.int64); k = 0; st = np.ones((3, 3)) if diag else None
    for f in range(6):
        l, m = ndimage.label(mask[f], structure=st); l[l > 0] += k; lab[f] = l; k += m
    lab = lab.ravel()
    if n not in PAIRS: PAIRS[n] = border_pairs(n, xyz)
    a, c = PAIRS[n]; ok = (lab[a] > 0) & (lab[c] > 0)
    if ok.any():
        g = sparse.coo_matrix((np.ones(ok.sum()), (lab[a][ok], lab[c][ok])), shape=(k+1, k+1))
        _, root = csgraph.connected_components(g, directed=False); lab = root[lab]+1; lab[~mask.ravel()] = 0
        _, lab = np.unique(lab, return_inverse=True)   # 0 stays the outside (it is the smallest where there is any)
        if mask.all(): lab += 1
    ar = np.bincount(lab, weights=area)[1:]; return lab, ar

def rim(mask):
    """Cells of a mask (6, n, n) that touch a cell outside it (within a face)."""
    e = np.zeros_like(mask)
    e[:, 1:] |= mask[:, 1:] & ~mask[:, :-1]; e[:, :-1] |= mask[:, :-1] & ~mask[:, 1:]
    e[:, :, 1:] |= mask[:, :, 1:] & ~mask[:, :, :-1]; e[:, :, :-1] |= mask[:, :, :-1] & ~mask[:, :, 1:]; return e

def narrow(mask, rkm):
    """The part of a mask no disc of radius r fits into (its narrow places), and the part discs reach from inside."""
    m = mask.ravel(); out = rim(~mask).ravel()
    if not out.any(): return np.zeros_like(mask), mask.copy()
    idx = np.flatnonzero(m); d, _ = cKDTree(XYZ[out]).query(XYZ[idx], distance_upper_bound=chord(rkm), workers=-1)
    deep = np.zeros(m.size, bool); deep[idx[~np.isfinite(d)]] = True
    if not deep.any(): return mask.copy(), np.zeros_like(mask)
    db = rim(deep.reshape(mask.shape)).ravel(); rest = np.flatnonzero(m & ~deep)
    d2, _ = cKDTree(XYZ[db]).query(XYZ[rest], distance_upper_bound=chord(rkm), workers=-1)
    res = np.zeros(m.size, bool); res[rest[~np.isfinite(d2)]] = True
    return res.reshape(mask.shape), deep.reshape(mask.shape)

def basins(mask, rkm):
    """A mask's parts once what is narrower than 2 r is cut: each part's area (with the rim nearest it) and latitude."""
    _, deep = narrow(mask, rkm); lb, a = components(deep, diag=False)
    if not a.size: return a, a
    idx = np.flatnonzero(mask.ravel()); di = np.flatnonzero(deep.ravel())
    _, near = cKDTree(XYZ[di]).query(XYZ[idx], workers=-1); own = lb[di][near]
    ar = np.bincount(own, weights=AREA[idx], minlength=a.size+1)[1:]
    return ar, np.bincount(own, weights=AREA[idx]*LAT[idx], minlength=a.size+1)[1:]/np.maximum(1, ar)

def pieces(lab, ar, least):
    """For each piece of at least `least` km2: its area, its length (the farthest two of its cells apart, found by
    two sweeps), its middle (unit vector)."""
    order = np.argsort(lab, kind='stable'); start = np.searchsorted(lab[order], np.arange(1, ar.size+2)); out = []
    for k in np.flatnonzero(ar >= least):
        c = order[start[k]:start[k+1]]; p = XYZ[c]; mid = p.mean(0); mid /= np.linalg.norm(mid)
        a = p[np.argmin(p@mid)]; b = p[np.argmin(p@a)]; a = p[np.argmin(p@b)]
        out.append((ar[k], arc(np.linalg.norm(a-b))+R*CELL, mid, k+1))
    return out

def island_chains(c, reach=400.0, turn=30.0):
    """For each island (unit vectors of their middles), the longest row it is part of: islands each within `reach`
    of the next, the row turning less than `turn` degrees at each."""
    t = cKDTree(c); nb = t.query_ball_point(c, chord(reach)); best = np.ones(len(c), int); ct = np.cos(np.radians(turn))
    for i in range(len(c)):
        for j in nb[i]:
            if j == i: continue
            row = [i, j]; a, b = i, j
            while len(row) < 50:
                d = c[b]-c[a]; d /= np.linalg.norm(d); nxt = -1; bestc = ct
                for k in nb[b]:
                    if k in row: continue
                    e = c[k]-c[b]; cs = float(d@e)/np.linalg.norm(e)
                    if cs > bestc: bestc, nxt = cs, k
                if nxt < 0: break
                row.append(nxt); a, b = b, nxt
            for k in row: best[k] = max(best[k], len(row))
    return best

def wmedian(v, w):
    v, w = np.asarray(v, float), np.asarray(w, float)
    if v.size == 0: return float('nan')
    o = np.argsort(v); c = np.cumsum(w[o]); return float(v[o][np.searchsorted(c, c[-1]/2)])

# The worlds ------------------------------------------------------------------------------------------------------
def earth_land3():
    """The Earth's land (Natural Earth 1:10m) on the cube's cells of 5 km."""
    f = REF+'/earth-land3.npy'
    if os.path.exists(f): return np.load(f)
    from PIL import Image, ImageDraw, ImageFilter
    W, H = 18000, 9000; im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    for poly in natural_earth('10m')['land']:
        for k, r in enumerate(poly): d.polygon(list(zip((r[:, 0]+180)/360*W, (90-r[:, 1])/180*H)), fill=255 if k == 0 else 0)
    # The app's data holds the land in tiles of 10 degrees: closing joins the tiles, and opening takes away the walls
    # of land one dot wide that the tiles' edges leave across the sea (D329: one cut the Mediterranean in two).
    im = im.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    g = np.asarray(im.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))) > 127
    lon, lat = lonlat_of(cube_xyz(2048).reshape(-1, 3))
    out = g[np.clip(((90-lat)/180*H).astype(int), 0, H-1), np.clip(((lon+180)/360*W).astype(int), 0, W-1)].reshape(6, 2048, 2048)
    np.save(f, out); return out

def land_of(name):
    """A world's land on the 10 km cube (with water shut off from the ocean counted as land: lakes), and its planet."""
    pl = None
    if name == 'earth': l3 = earth_land3()
    else:
        pl = Planet(S+'/s2/'+name); l3 = (pl.kind != 1) if pl.kind is not None else (pl.h > 0)
    land = l3.reshape(6, N2, 2, N2, 2).mean((2, 4)) >= 0.5
    lab, ar = components(~land, diag=False); ocean = lab == (np.argmax(ar)+1)
    return ~ocean.reshape(land.shape), pl

def shapes(land):
    out = {}; m = land.ravel(); nl = NORTH & m; ns = NORTH & ~m; L = AREA[nl].sum(); Sea = AREA[ns].sum()
    out['land, % of the surface'] = round(100*AREA[m].sum()/AREA.sum(), 1)
    lab, ar = components(land); srt = np.sort(ar)[::-1]; tot = ar.sum()
    out['land masses over 1 million km2'] = int((ar > 1e6).sum())
    out['the two greatest land masses, % of the land'] = round(100*srt[:2].sum()/tot, 1)
    out['land masses of 1 to 10 million km2'] = int(((ar > 1e6) & (ar < 1e7)).sum())
    out['land masses over 1,000 km2'] = int((ar > 1e3).sum())
    # Narrow places, by width.
    for r in (400, 100):
        res, _ = narrow(land, r); out['land with nothing wider than %d km, %% of the land' % (2*r)] = round(100*AREA[res.ravel() & NORTH].sum()/L, 1)
        if r == 100: nres = res
    sres, sdeep = narrow(~land, 100)
    out['sea with nothing wider than 200 km, % of the sea'] = round(100*AREA[sres.ravel() & NORTH].sum()/Sea, 2)
    # How long the narrow pieces are: length squared over area (a round piece 1.3, Italy's boot about 8).
    for key, res in (('land', nres), ('sea', sres)):
        lb, a = components(res & NORTH.reshape(res.shape)); ps = pieces(lb, a, 2000)
        el = np.array([p[1]**2/p[0] for p in ps]); aa = np.array([p[0] for p in ps])
        out['narrow %s (under 200 km wide, pieces over 2,000 km2): pieces' % key] = len(ps)
        out['narrow %s: how long for its area (length2/area), middle by area' % key] = round(wmedian(el, aa), 1)
        out['long narrow %s (length2/area 4 or more), %% of the land' % key] = round(100*aa[el >= 4].sum()/L, 2) if len(ps) else 0.0
        out['long narrow %s: pieces over 500 km long' % key] = int(sum(1 for p in ps if p[1]**2/p[0] >= 4 and p[1] >= 500))
    # Islands (land masses under 1 million km2).
    ps = [p for p in pieces(lab, ar, 300) if p[0] < 1e6 and np.degrees(np.arcsin(p[2][2])) > -60]
    big = [p for p in ps if p[0] >= 5000]
    out['islands of 300 km2 to 1 million km2, per 100 million km2 of land'] = round(len(ps)/L*1e8)
    out['islands over 5,000 km2: how long for their area, middle by area'] = round(wmedian([p[1]**2/p[0] for p in big], [p[0] for p in big]), 1)
    if len(ps) >= 3:
        c = np.array([p[2] for p in ps]); ch = island_chains(c)
        out['islands in rows of four or more (each within 400 km of the next, the row bending under 30 degrees a step), %'] = round(100*float((ch >= 4).mean()), 1)
        out['islands in rows of four or more, per 100 million km2 of land'] = round((ch >= 4).sum()/L*1e8)
    # Seas nearly shut in: the sea's basins once straits narrower than 100 km are closed, but the greatest (the ocean).
    basin, latb = basins(~land, 50)
    if basin.size:
        sel = (np.arange(basin.size) != np.argmax(basin)) & (basin >= 50000) & (latb > -60)
        out['seas nearly shut in (straits under 100 km; over 50,000 km2): number'] = int(sel.sum())
        out['seas nearly shut in, % of the sea'] = round(100*basin[sel].sum()/Sea, 2)
        out['seas nearly shut in: the greatest, million km2'] = round(float(basin[sel].max())/1e6, 2) if sel.any() else 0.0
    # The solid lands: the land's parts once necks narrower than 200 km are cut (Suez and Panama on the Earth).
    solid, _ = basins(land, 100); ss = np.sort(solid)[::-1]
    out['solid lands over 1 million km2 (necks under 200 km cut)'] = int((solid > 1e6).sum())
    out['solid lands of 1 to 10 million km2'] = int(((solid > 1e6) & (solid < 1e7)).sum())
    out['the two greatest solid lands, % of the land'] = round(100*ss[:2].sum()/tot, 1)
    # The coast's raggedness, stretch by stretch: in each block of 640 km, the coast's length measured with 10 km
    # cells over its length with 80 km cells.
    def edges(mk): return (mk[:, :, 1:] != mk[:, :, :-1]), (mk[:, 1:] != mk[:, :-1])
    B = 64; nb = N2//B
    eh, ev = edges(land); fine = np.zeros((6, nb, nb))
    fine += np.add.reduceat(np.add.reduceat(np.pad(eh, ((0, 0), (0, 0), (0, 1))), np.arange(0, N2, B), 1), np.arange(0, N2, B), 2)
    fine += np.add.reduceat(np.add.reduceat(np.pad(ev, ((0, 0), (0, 1), (0, 0))), np.arange(0, N2, B), 1), np.arange(0, N2, B), 2)
    co = land.reshape(6, N2//8, 8, N2//8, 8).mean((2, 4)) >= 0.5; ch, cv = edges(co); Bc = B//8; nc = N2//8
    coarse = np.add.reduceat(np.add.reduceat(np.pad(ch, ((0, 0), (0, 0), (0, 1))), np.arange(0, nc, Bc), 1), np.arange(0, nc, Bc), 2).astype(float)
    coarse += np.add.reduceat(np.add.reduceat(np.pad(cv, ((0, 0), (0, 1), (0, 0))), np.arange(0, nc, Bc), 1), np.arange(0, nc, Bc), 2)
    blat = LAT.reshape(6, nb, B, nb, B).mean((2, 4)); ok = (coarse >= 4) & (blat > -60); rag = fine[ok]/(8*coarse[ok])
    p10, p50, p90 = np.percentile(rag, [10, 50, 90])
    out['coast raggedness by 640 km stretch (length at 10 km over length at 80 km): stretches'] = int(ok.sum())
    out['coast raggedness: lowest tenth, middle, highest tenth'] = [round(float(x), 2) for x in (p10, p50, p90)]
    out['coast raggedness: highest tenth over lowest tenth'] = round(float(p90/p10), 2)
    out['coast raggedness: stretches nearly smooth (under 1.15), %'] = round(100*float((rag < 1.15).mean()), 1)
    out['coast raggedness: stretches very ragged (over 2), %'] = round(100*float((rag > 2).mean()), 1)
    return out, L

# Rivers and lakes ------------------------------------------------------------------------------------------------
def follow(nxt, pos, start, steps, reach_km=100.0):
    """From each start, down the river until 100 km of path: the path's length over the straight line."""
    cur = start.copy(); ln = np.zeros(start.size); done = np.zeros(start.size, bool)
    for _ in range(steps):
        nx = nxt[cur]; live = ~done & (nx >= 0) & (nx != cur)
        ln[live] += arc(np.linalg.norm(pos[nx[live]]-pos[cur[live]], axis=1)); cur[live] = nx[live]
        done |= ~live | (ln >= reach_km)
        if done.all(): break
    ok = ln >= reach_km; st = arc(np.linalg.norm(pos[cur[ok]]-pos[start[ok]], axis=1)); return ln[ok]/np.maximum(1e-9, st)

def water_planet(pl, L):
    out = {}; n = pl.M; xyz = cube_xyz(n).reshape(-1, 3).astype(np.float64); ca = cube_area(n).reshape(-1)
    kind = pl.kind.ravel(); flow = pl.flow.ravel(); recv = pl.recv.astype(np.int64); me = np.arange(recv.size)
    lat = np.degrees(np.arcsin(xyz[:, 2])); land = (kind != 1) & (lat > -60); L3 = ca[land].sum()
    seg = arc(np.linalg.norm(xyz[recv]-xyz, axis=1))
    for thr in (10, 100, 1000):
        out['rivers of %d m3/s or more: km for each million km2 of land' % thr] = round(seg[land & (flow >= thr)].sum()/L3*1e6)
    # Upstream area and the longest way up, by waves from the sources down.
    up = np.where(kind != 1, ca, 0.0); far = np.zeros(recv.size); indeg = np.bincount(recv[recv != me], minlength=recv.size)
    front = np.flatnonzero((indeg == 0) & (kind != 1))
    while front.size:
        r = recv[front]; go = (r != front) & (kind[r] != 1); f, r = front[go], r[go]
        np.add.at(up, r, up[f]); np.maximum.at(far, r, far[f]+seg[f]); np.subtract.at(indeg, r, 1)
        front = np.unique(r[indeg[r] == 0])
    mouth = (kind != 1) & (kind[recv] == 1) & (recv != me); sink = (kind != 1) & (recv == me)
    allland = ca[kind != 1].sum()
    out['land draining to no sea, % of the land'] = round(100*up[sink].sum()/allland, 1)
    big = np.flatnonzero(mouth & (up >= 1e5) & (lat > -60))
    out['rivers to the sea draining over 100,000 km2, per 100 million km2 of land'] = round(big.size/L3*1e8, 1)
    out['the greatest river basin, % of the land'] = round(100*float(up[mouth | sink].max())/allland, 1)
    b = np.flatnonzero((mouth | sink) & (up >= 5e4))
    out['basins over 50,000 km2: the main river\'s length over the root of the area, middle'] = round(float(np.median(far[b]/np.sqrt(up[b]))), 2) if b.size else float('nan')
    st = np.flatnonzero(land & (flow >= 100)); nxt = np.where(kind[recv] == 1, -1, recv)
    w = follow(nxt, xyz, st, 60); out['rivers of 100 m3/s or more: path over straight line across 100 km, middle'] = round(float(np.median(w)), 2) if w.size else float('nan')
    # Lakes.
    lake = ((kind == 2) | (kind == 3)).reshape(6, n, n); lb, a = components(lake, n, xyz, ca)
    la = np.bincount(lb, weights=ca*lat, minlength=a.size+1)[1:]/np.maximum(1e-9, a); a = a[la > -60]; la = la[la > -60]
    lakes_out(out, a, la, L3)
    p1 = Planet(pl.folder, level=1)
    if p1.kind is not None:   # (as the app lays them today: the water worked out on cells of 20 km, D281)
        n1 = p1.M; x1 = cube_xyz(n1).reshape(-1, 3).astype(np.float64); c1 = cube_area(n1).reshape(-1); k1 = p1.kind.ravel()
        lb, a = components(((k1 == 2) | (k1 == 3)).reshape(6, n1, n1), n1, x1, c1); la1 = np.degrees(np.arcsin(x1[:, 2]))
        la = np.bincount(lb, weights=c1*la1, minlength=a.size+1)[1:]/np.maximum(1e-9, a); a = a[la > -60]
        out['as the app lays lakes today (20 km): lakes over 1,000 km2, per 100 million km2 of land'] = round((a >= 1000).sum()/L3*1e8, 1)
        out['as the app lays lakes today (20 km): land under lakes, %'] = round(100*a.sum()/L3, 2)
    return out

def lakes_out(out, a, la, L):
    for t in (100, 1000, 10000): out['lakes over %s km2, per 100 million km2 of land' % format(t, ',')] = round((a >= t).sum()/L*1e8, 1)
    k = a >= 50
    out['land under lakes over 50 km2, %'] = round(100*a[k].sum()/L, 2)
    out['the greatest lake, thousand km2'] = round(float(a.max())/1e3) if a.size else 0
    out['lakes over 50 km2: share of their area beyond 45 degrees of latitude, %'] = round(100*a[k & (np.abs(la) > 45)].sum()/max(1e-9, a[k].sum()))
    out['lakes over 50 km2: share of their number beyond 45 degrees of latitude, %'] = round(100*(k & (np.abs(la) > 45)).sum()/max(1, k.sum()))

def water_earth(L):
    out = {}; hr = hydro_rivers(REF); q = hr['DIS_AV_CMS']; co = hr['coords'].astype(np.float64); off = hr['off']
    a = xyz_of(co[off[:-1], 0], co[off[:-1], 1]); b = xyz_of(co[off[1:]-1, 0], co[off[1:]-1, 1]); ch = arc(np.linalg.norm(a-b, axis=1))
    lat = co[off[:-1], 1]; ok = lat > -60
    for thr in (10, 100, 1000):
        out['rivers of %d m3/s or more: km for each million km2 of land' % thr] = round(ch[ok & (q >= thr)].sum()/L*1e6)
    wig = float(hr['LENGTH_KM'][q >= 10].sum()/ch[q >= 10].sum()); out['(the mapped rivers\' length over their length at 5 km steps)'] = round(wig, 2)
    o = dict(np.load(REF+'/outlets.npz')); up = o['UPLAND_SKM'].astype(float); allland = up.sum()
    out['land draining to no sea, % of the land'] = round(100*up[o['ENDORHEIC'] == 1].sum()/allland, 1)
    out['rivers to the sea draining over 100,000 km2, per 100 million km2 of land'] = round(((o['ENDORHEIC'] == 0) & (up >= 1e5)).sum()/allland*1e8, 1)
    out['the greatest river basin, % of the land'] = round(100*float(up.max())/allland, 1)
    b5 = up >= 5e4
    out['basins over 50,000 km2: the main river\'s length over the root of the area, middle'] = round(float(np.median(o['DIST_UP_KM'][b5]/wig/np.sqrt(up[b5]))), 2)
    ids = hr['HYRIV_ID']; order = np.argsort(ids); nd = hr['NEXT_DOWN']; pos = np.searchsorted(ids[order], nd); pos[pos >= ids.size] = 0
    nxt = np.where((nd > 0) & (ids[order][pos] == nd), order[pos], -1)
    st = np.flatnonzero(ok & (q >= 100)); w = follow(nxt, a, st, 200)
    out['rivers of 100 m3/s or more: path over straight line across 100 km, middle'] = round(float(np.median(w)), 2)
    hl = dict(np.load(REF+'/lakes10.npz')); k = (hl['Lake_type'] != 2) & (hl['Pour_lat'] > -60)
    lakes_out(out, hl['Lake_area'][k].astype(float), hl['Pour_lat'][k].astype(float), L); return out

if __name__ == '__main__':
    os.makedirs(S+'/out', exist_ok=True)
    for name in sys.argv[2:]:
        land, pl = land_of(name); out, L = shapes(land)
        if name == 'earth': out.update(water_earth(L))
        elif pl.kind is not None: out.update(water_planet(pl, L))
        json.dump(out, open(S+'/out/measure-%s.json' % name, 'w'), indent=1)
        print('==', name); [print('  %s: %s' % kv) for kv in out.items()]
