"""Measures each whole city's frame: how its main roads, motorways and railways are laid out round the centre.

python3 citymeasure.py [data folder] [out json] [city id ...]
What is measured, in a square of 50 km (the README says how far to trust each):
  grid      the share of main-road length that lies within 10 degrees of one grid's two directions (23 % by chance)
  outward   of the main roads 2 to 20 km out, the share that runs outward (within 30 degrees of the line from the
            centre) and the share that runs round it (within 30 degrees of the circle); a third each by chance
  rings     motorways and trunk roads that go round the centre: how far out, and how much of the circle (on land)
  spokes    motorways and trunk roads that leave the city, counted 12 km out; main roads counted 6 km out
  spacing   the mean distance between neighbouring main roads 2 to 12 km out (twice the land / their length), and
            for a grid city the distance at which its main roads repeat
  rail      railway corridors counted 8 km out; metro stations within 10 km and the usual distance between them
  airports  the two largest: their size, how far out, their longest runway
"""
import json, math, sys
from pathlib import Path
import numpy as np
from shapely import STRtree, points
from cities import CITIES, HALF
from cityload import City, ROADS

STEP = 50.0


def pieces(lines, key=None):
    """Every line cut into pieces of about STEP metres: midpoints, unit directions, lengths and the line's index."""
    M, D, L, I = [], [], [], []
    for i, r in enumerate(lines):
        p = r['pts']
        v = np.diff(p, axis=0)
        l = np.hypot(v[:, 0], v[:, 1])
        ok = l > 0.5
        if not ok.any():
            continue
        a, v, l = p[:-1][ok], v[ok], l[ok]
        n = np.maximum(1, np.round(l / STEP).astype(int))
        idx = np.repeat(np.arange(len(l)), n)
        k = np.concatenate([np.arange(m) for m in n])
        f = (k + 0.5) / n[idx]
        M.append(a[idx] + v[idx] * f[:, None])
        D.append(v[idx] / l[idx][:, None])
        L.append(l[idx] / n[idx])
        I.append(np.full(len(idx), i))
    if not M:
        z = np.zeros((0, 2))
        return z, z, np.zeros(0), np.zeros(0, int)
    return np.concatenate(M), np.concatenate(D), np.concatenate(L), np.concatenate(I)


def clusters(values, gap):
    """Sorted values in groups split wherever two neighbours are more than `gap` apart: a list of arrays of indices."""
    if len(values) == 0:
        return []
    o = np.argsort(values)
    cut = np.where(np.diff(values[o]) > gap)[0] + 1
    return np.split(o, cut)


def circ_clusters(angles, gap):
    """The same round a circle (angles in degrees)."""
    g = clusters(angles, gap)
    if len(g) > 1 and (angles[g[0]].min() + 360 - angles[g[-1]].max()) <= gap:
        g = [np.concatenate([g[-1], g[0]])] + g[1:-1]
    return g


def measure(C):
    half = C.half
    mask = C.land_mask(50)
    n = mask.shape[0]

    def on_land(x, y):
        c = np.clip(((x + half) / 50).astype(int), 0, n - 1)
        r = np.clip(((half - y) / 50).astype(int), 0, n - 1)
        return mask[r, c] == 1

    yy, xx = np.mgrid[0:n, 0:n]
    cx, cy = (xx + 0.5) * 50 - half, half - (yy + 0.5) * 50
    rr = np.hypot(cx, cy)

    def land_km2(r0, r1):
        return float(((rr >= r0) & (rr < r1) & (mask == 1)).sum() * 2500 / 1e6)

    out = {'land_km2_20': round(land_km2(0, 20000), 1), 'water_share': round(float(1 - mask.mean()), 3)}

    # ---- the main roads in pieces, a dual carriageway's two sides counted as one road
    M, D, L, I = pieces(C.roads)
    inside = (np.abs(M[:, 0]) < half) & (np.abs(M[:, 1]) < half)
    M, D, L, I = M[inside], D[inside], L[inside], I[inside]
    cls = np.array([ROADS.index(r['cls']) for r in C.roads])[I]
    one = np.array([r['one'] for r in C.roads])[I]
    W = np.ones(len(L))
    oi = np.where(one)[0]
    if len(oi):
        tree = STRtree(points(M[oi]))
        a, b = tree.query(points(M[oi]), predicate='dwithin', distance=45.0)
        opp = (D[oi][a] * D[oi][b]).sum(1) < -0.8
        twin = np.zeros(len(oi), bool)
        twin[a[opp]] = True
        W[oi[twin]] = 0.5
    WL = W * L
    r = np.hypot(M[:, 0], M[:, 1])
    big = cls <= 1  # motorways and trunk roads
    out['km'] = {'motorway': round(float(WL[big].sum() / 1000)), 'primary': round(float(WL[cls == 2].sum() / 1000)), 'secondary': round(float(WL[cls == 3].sum() / 1000))}

    # ---- one grid? (the directions of the main roads within 20 km)
    k20 = r < 20000
    ang = (np.degrees(np.arctan2(D[:, 1], D[:, 0])) % 180.0)
    h = np.bincount((ang[k20] % 90).astype(int) % 90, weights=WL[k20], minlength=90)
    win = np.array([sum(h[(g + d) % 90] for d in range(-10, 11)) for g in range(90)])
    g0 = int(win.argmax())
    out['grid'] = {'share': round(float(win.max() / h.sum()), 3), 'angle': g0}
    k5 = r < 5000  # the same for the middle alone: a gridded middle makes false rings of its own streets
    h5 = np.bincount((ang[k5] % 90).astype(int) % 90, weights=WL[k5], minlength=90)
    out['grid']['share_5km'] = round(float(max(sum(h5[(g + d) % 90] for d in range(-10, 11)) for g in range(90)) / max(h5.sum(), 1)), 3)

    # ---- outward or round (2 to 20 km out)
    k = (r >= 2000) & (r < 20000)
    cosa = np.abs((D * (M / np.maximum(r, 1)[:, None])).sum(1))
    radial, ringy = cosa > math.cos(math.radians(30)), cosa < math.cos(math.radians(60))
    tot = WL[k].sum()
    out['outward'] = round(float(WL[k & radial].sum() / tot), 3)
    out['round'] = round(float(WL[k & ringy].sum() / tot), 3)
    tb = WL[k & big].sum()
    out['motorway_outward'] = round(float(WL[k & big & radial].sum() / tb), 3) if tb > 20000 else None
    out['motorway_round'] = round(float(WL[k & big & ringy].sum() / tb), 3) if tb > 20000 else None

    # ---- rings: in every 5-degree sector, groups of pieces that run round the centre; chained from sector to sector
    phi = np.degrees(np.arctan2(M[:, 1], M[:, 0])) % 360.0

    def possible(rad):
        """The sectors in which a ring at this distance would lie on land and inside the square."""
        a = np.radians(np.arange(72) * 5 + 2.5)
        x, y = rad * np.cos(a), rad * np.sin(a)
        return (np.abs(x) < half) & (np.abs(y) < half) & on_land(x, y)

    def rings_of(which, strict):
        sel = np.where(which & (cosa < math.cos(math.radians(40))) & (r > 1500) & (r < half))[0]
        sec = (phi[sel] // 5).astype(int)
        nodes, held = [], []  # (sector, radius) and the pieces of each
        for s in range(72):
            ii = sel[sec == s]
            for g in clusters(r[ii], 800.0):
                jj = ii[g]
                rad = float(np.average(r[jj], weights=WL[jj]))
                if WL[jj].sum() >= 0.5 * rad * math.radians(5):
                    nodes.append((s, rad))
                    held.append(M[jj])

        def touch(i, j, reach):
            d = held[i][:, None, :] - held[j][None, :, :]
            return float(np.hypot(d[..., 0], d[..., 1]).min()) <= reach
        parent = list(range(len(nodes)))

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i

        by = {}
        for i, (s, rad) in enumerate(nodes):
            by.setdefault(s, []).append(i)
        for i, (s, rad) in enumerate(nodes):
            for step in (1, 2):  # the next sector, or the one after it (a gap of one sector is bridged)
                for j in by.get((s + step) % 72, []):
                    # the same road going on: close in distance from the centre; among the many main streets
                    # (strict) its pieces must meet as well, or any dense web of streets would count as rings
                    if abs(nodes[j][1] - rad) <= (0.13 * rad + 400) * step and (not strict or touch(i, j, 250 + (step - 1) * rad * math.radians(5) * 1.3)):
                        parent[find(i)] = find(j)
        comp = {}
        for i in range(len(nodes)):
            comp.setdefault(find(i), []).append(i)
        found = []
        for ids in comp.values():
            secs = {}
            for i in ids:
                secs.setdefault(nodes[i][0], []).append(nodes[i][1])
            if len(secs) < 24:
                continue
            # a chain may hold several rings joined by a slanting road: take them apart by their order outward
            m = int(np.median([len(v) for v in secs.values()]))
            base = np.array([sorted(v) for v in secs.values() if len(v) == m])
            mids = np.median(base, axis=0)
            for kk in range(m):
                lo = mids[kk] * 0.72 if kk == 0 else (mids[kk - 1] + mids[kk]) / 2
                hi = mids[kk] * 1.45 if kk == m - 1 else (mids[kk] + mids[kk + 1]) / 2
                got = {s: [x for x in v if lo <= x < hi] for s, v in secs.items()}
                got = {s: v for s, v in got.items() if v}
                poss = possible(mids[kk])
                if poss.sum() < 18:
                    continue
                cover = sum(1 for s in got if poss[s]) / poss.sum()
                if cover >= 0.6 and len(got) >= 24:
                    allr = [x for v in got.values() for x in v]
                    found.append({'km': round(float(mids[kk]) / 1000, 1), 'from': round(min(allr) / 1000, 1), 'to': round(max(allr) / 1000, 1),
                                  'cover': round(cover, 2), 'of_circle': round(len(got) / 72, 2)})
        return sorted(found, key=lambda x: x['km'])

    out['rings'] = rings_of(big, False)
    out['rings_main'] = rings_of(cls <= 2, True)

    # ---- spokes: roads that run outward, counted where they cross a circle
    def spokes(which, at, width=350, gap_m=500):
        ii = np.where(which & (np.abs(r - at) < width) & (cosa > math.cos(math.radians(40))))[0]
        return len(circ_clusters(phi[ii], math.degrees(gap_m / at))) if len(ii) else 0

    out['spokes'] = {'motorways_12km': spokes(big, 12000), 'main_6km': spokes(cls <= 2, 6000), 'main_12km': spokes(cls <= 2, 12000)}

    # ---- how far apart the main roads lie (2 to 12 km out, on land)
    k = (r >= 2000) & (r < 12000) & on_land(M[:, 0], M[:, 1])
    A = land_km2(2000, 12000) * 1e6
    out['spacing_m'] = {'all': round(float(2 * A / max(WL[k].sum(), 1))), 'primary_up': round(float(2 * A / max(WL[k & (cls <= 2)].sum(), 1)))}
    k = (r < 20000) & on_land(M[:, 0], M[:, 1]) & big
    out['motorway_every_km'] = round(float(2 * land_km2(0, 20000) * 1e6 / max(WL[k].sum(), 1)) / 1000, 1)

    # ---- for a grid: the distance at which the main roads repeat, along each of its two directions
    rep = []
    for axis in (0, 1):
        th = math.radians(g0 + 90 * axis)
        u = np.array([math.cos(th), math.sin(th)])
        v = np.array([-u[1], u[0]])
        al = (np.abs(D @ u) > math.cos(math.radians(10))) & (r < 12000) & (cls >= 2)
        hh = np.bincount(((M[al] @ v + 12000) / 20).astype(int).clip(0, 1199), weights=WL[al], minlength=1200).astype(float)
        if (hh > 0).sum() < 20:
            rep.append({'m': 0, 'strength': 0})
            continue
        hh = np.minimum(hh, np.percentile(hh[hh > 0], 60))  # a wide motorway counts as one road, not ten
        hh -= hh.mean()
        ac = np.correlate(hh, hh, 'full')[len(hh) - 1:]
        # the highest peak between 200 m and 3 km that comes after the first dip
        dip = next((j for j in range(2, 150) if ac[j] <= ac[j + 1]), 149)
        pk = [j for j in range(max(dip, 10), 150) if ac[j] > ac[j - 1] and ac[j] >= ac[j + 1]]
        j = max(pk, key=lambda j: ac[j]) if pk else 0
        rep.append({'m': j * 20, 'strength': round(float(ac[j] / ac[0]), 2) if j else 0})
    out['grid']['repeat'] = rep

    # ---- railways and stations
    Mr, Dr, Lr, Ir = pieces([x for x in C.rails if x['kind'] == 'rail'])
    if len(Mr):
        rr2 = np.hypot(Mr[:, 0], Mr[:, 1])
        ii = np.where(np.abs(rr2 - 8000) < 300)[0]
        ph = np.degrees(np.arctan2(Mr[ii, 1], Mr[ii, 0])) % 360
        out['rail_lines_8km'] = len(circ_clusters(ph, math.degrees(400 / 8000))) if len(ii) else 0
    else:
        out['rail_lines_8km'] = 0
    st = np.array([(x, y) for x, y, kind, _ in C.stations if kind == 'metro' and math.hypot(x, y) < 10000])
    merged = []
    for p in st:
        if not any(math.hypot(p[0] - q[0], p[1] - q[1]) < 250 for q in merged):
            merged.append(p)
    merged = np.array(merged)
    out['metro'] = {'stations_10km': len(merged)}
    if len(merged) >= 12:
        dd = np.hypot(merged[:, None, 0] - merged[None, :, 0], merged[:, None, 1] - merged[None, :, 1])
        np.fill_diagonal(dd, 1e9)
        out['metro']['apart_m'] = round(float(np.median(dd.min(1))))
    out['rail_stations'] = len([1 for x, y, kind, _ in C.stations if kind == 'rail' and abs(x) < half and abs(y) < half])

    # ---- airports, industry, parks
    from shapely.geometry import LineString, Point

    def runways_whole():
        """Runways as whole strips: a runway drawn in several pieces is put together where the pieces lie on one
        straight line (joining by shared ends fails where two runways cross)."""
        segs = []
        for w in C.runways:
            p = np.asarray(w['pts'], float)
            if w['len'] < 200 or len(p) < 2:
                continue
            v = p[-1] - p[0]
            n = np.hypot(*v)
            if n < 1:
                continue
            v = v / n
            if v[0] < 0 or (v[0] == 0 and v[1] < 0):
                v = -v
            segs.append((p[0], p[-1], v))
        used, strips = [False] * len(segs), []
        for i, (a0, a1, v) in enumerate(segs):
            if used[i]:
                continue
            used[i] = True
            lo, hi = sorted((float(a0 @ v), float(a1 @ v)))
            grew = True
            while grew:
                grew = False
                for j, (b0, b1, u) in enumerate(segs):
                    if used[j] or abs(float(u @ v)) < 0.9994:  # within 2 degrees
                        continue
                    off = max(abs(float((q - a0) @ np.array([-v[1], v[0]]))) for q in (b0, b1))
                    t0, t1 = sorted((float(b0 @ v), float(b1 @ v)))
                    if off < 40 and t0 < hi + 150 and t1 > lo - 150:
                        lo, hi, used[j], grew = min(lo, t0), max(hi, t1), True, True
            mid = a0 + v * ((lo + hi) / 2 - float(a0 @ v))
            strips.append((hi - lo, Point(float(mid[0]), float(mid[1]))))
        return strips

    strips = runways_whole()
    air = []
    for a in C.aero:
        hold = a['g'].buffer(200)
        runs = [ln for ln, mid in strips if hold.contains(mid)]
        if not runs or max(runs) < 1500:
            continue
        c = a['g'].centroid
        civil = 'iata' in a['tags'] and 'military' not in a['tags']
        air.append({'name': a['name'], 'km2': round(a['area'] / 1e6, 1), 'out_km': round(math.hypot(c.x, c.y) / 1000, 1), 'runway_m': round(max(runs)),
                    'runways': len([x for x in runs if x > 1500]), 'civil': civil, 'cut': not C.square.contains(a['g'])})
    air.sort(key=lambda a: (not a['civil'], -a['km2']))
    out['airports'] = air[:3]
    ind = [(a['area'], math.hypot(a['g'].centroid.x, a['g'].centroid.y)) for a in C.industry]
    ind = [x for x in ind if x[1] < 20000]
    if ind:
        ar, di = np.array(ind).T
        o = np.argsort(di)
        cum = np.cumsum(ar[o])
        out['industry'] = {'km2_20': round(float(ar.sum() / 1e6), 1), 'share_of_land': round(float(ar.sum() / 1e6 / max(out['land_km2_20'], 1)), 3), 'half_within_km': round(float(di[o][np.searchsorted(cum, cum[-1] / 2)] / 1000), 1)}
    pk = [a for a in C.parks if a['tags'].get('leisure') == 'park' and a['g'].centroid.distance(Point(0, 0)) < 10000]
    if pk:
        b = max(pk, key=lambda a: a['area'])
        out['largest_park_10km'] = {'name': b['name'], 'ha': round(b['area'] / 1e4), 'out_km': round(math.hypot(b['g'].centroid.x, b['g'].centroid.y) / 1000, 1)}
    return out


if __name__ == '__main__':
    here = Path(__file__).parent
    data = Path(sys.argv[1]) if len(sys.argv) > 1 else here / 'cdata'
    dest = Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'citynumbers.json'
    only = set(sys.argv[3:])
    res = json.loads(dest.read_text()) if dest.exists() and only else {}
    for cid, name, fam, la, lo in CITIES:
        if (only and cid not in only) or not (data / f'{cid}.lines.json').exists():
            continue
        C = City(data, cid, la, lo, HALF)
        m = measure(C)
        m.update({'name': name, 'family': fam})
        res[cid] = m
        rg = ', '.join(f"{x['km']} km ({round(x['cover'] * 100)} %)" for x in m['rings']) or 'none'
        rg += ' | main: ' + (', '.join(f"{x['km']} ({round(x['cover'] * 100)} %)" for x in m['rings_main']) or 'none')
        print(f"{name:16s} km {m['km']} grid {m['grid']['share']:.2f} @{m['grid']['angle']:2d}°  out {m['outward']:.2f} round {m['round']:.2f}  rings {rg}  spokes {m['spokes']}  "
              f"every {m['spacing_m']['all']} m  repeat {m['grid']['repeat']}  motorway/{m['motorway_every_km']} km  rail {m['rail_lines_8km']}  metro {m['metro']}  air {m['airports'][:1]}", flush=True)
    dest.write_text(json.dumps(res, indent=1, ensure_ascii=False))
