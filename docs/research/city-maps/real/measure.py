"""Measures the real samples: how big the blocks are, how wide the streets are from front to front, how big the
buildings are and how unequal, how they stand to the street, how much ground they cover; and, for seafronts, what
lies between the water and the first buildings.

python3 measure.py [data folder] [out.json]
Data © OpenStreetMap contributors (ODbL); only numbers leave this script.
"""
import json, math, sys
from collections import Counter
from pathlib import Path
import numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import unary_union, polygonize
from shapely import STRtree
from osmload import Sample
from samples import FABRICS, FRONTS

here = Path(__file__).parent
data = Path(sys.argv[1]) if len(sys.argv) > 1 else here / 'data'
outp = Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'numbers.json'
MAINB = 30.0  # m²: smaller footprints are sheds and garages, mapped in some cities and not in others


def pct(a, q):
    return float(np.percentile(a, q)) if len(a) else None


def r1(v, n=1):
    return None if v is None else round(float(v), n)


def mrr(g):
    """The smallest turned rectangle round a shape: (short side, long side, angle of the long side in degrees)."""
    r = g.minimum_rotated_rectangle
    if r.geom_type != 'Polygon':
        return None
    c = list(r.exterior.coords)
    e1 = math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1])
    e2 = math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1])
    if e1 >= e2:
        ang = math.degrees(math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]))
        return e2, e1, ang
    ang = math.degrees(math.atan2(c[2][1] - c[1][1], c[2][0] - c[1][0]))
    return e1, e2, ang


def fold90(a):
    """An angle difference folded into 0 to 45 degrees (a rectangle has four like sides)."""
    a = abs(a) % 90.0
    return min(a, 90.0 - a)


def fabric(S):
    sq = S.square
    area_ha = sq.area / 1e4
    res = {'side_m': r1(2 * S.hx, 0)}
    B = [b for b in S.buildings if sq.contains(b['g'].centroid)]
    A = np.array([b['g'].area for b in B])
    main = [b for b in B if b['g'].area >= MAINB]
    Am = np.array([b['g'].area for b in main])
    res['buildings'] = len(B)
    res['main_buildings'] = len(main)
    if len(main) < 20:
        res['too_few'] = True
        return res
    res['per_ha'] = r1(len(main) / area_ha)
    res['small_share'] = r1(100 * (len(B) - len(main)) / max(1, len(B)))
    U = unary_union([b['g'] for b in B]).intersection(sq)
    res['covered_pct'] = r1(100 * U.area / sq.area)
    for q in (10, 50, 90, 99):
        res[f'area_p{q}'] = r1(pct(Am, q), 0)
    res['area_max'] = r1(Am.max(), 0)
    res['disparity_90_10'] = r1(pct(Am, 90) / pct(Am, 10))
    srt = np.sort(Am)[::-1]
    k = max(1, int(round(len(srt) * 0.1)))
    res['top10_share'] = r1(100 * srt[:k].sum() / srt.sum())
    res['ln_sigma'] = r1(float(np.std(np.log(Am))), 2)

    # attached: buildings that share a wall
    geoms = [b['g'] for b in main]
    tree = STRtree(geoms)
    parent = list(range(len(geoms)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    pairs = tree.query(geoms, predicate='dwithin', distance=0.25)
    touch = np.zeros(len(geoms), bool)
    for i, j in zip(pairs[0], pairs[1]):
        if i < j:
            touch[i] = touch[j] = True
            a, b = find(i), find(j)
            if a != b:
                parent[a] = b
    res['attached_pct'] = r1(100 * touch.mean())
    groups = Counter(find(i) for i in range(len(geoms)))
    gs = np.array(sorted(groups.values()))
    res['row_median'] = r1(float(np.median(gs[gs > 1])) if (gs > 1).any() else 1, 0)
    res['row_max'] = int(gs.max())
    # the gap to the nearest neighbour that is not attached
    near = tree.query_nearest(geoms, exclusive=True, return_distance=True, all_matches=False)
    gaps = near[1]
    free = gaps[gaps > 0.25]
    res['gap_median'] = r1(float(np.median(free)) if len(free) else None)

    # shape
    rects = [mrr(g) for g in geoms]
    ok = [r for r in rects if r]
    res['width_median'] = r1(float(np.median([r[0] for r in ok])))
    res['depth_median'] = r1(float(np.median([r[1] for r in ok])))
    res['rectangular'] = r1(float(np.median([g.area / (r[0] * r[1]) for g, r in zip(geoms, rects) if r and r[0] * r[1] > 0])), 2)

    # floors, where written
    lv = np.array([b['levels'] for b in main if b['levels']])
    res['levels_known_pct'] = r1(100 * len(lv) / len(main))
    if len(lv) >= 30:
        res['levels_p50'], res['levels_p90'], res['levels_max'] = r1(pct(lv, 50), 0), r1(pct(lv, 90), 0), r1(lv.max(), 0)

    # streets
    car = [s for s in S.streets if s['cls'] in ('main', 'local') and not s['tunnel']]
    inner = sq.buffer(-25)
    for cls in ('main', 'local', 'service', 'foot'):
        L = sum(s['g'].intersection(sq).length for s in S.streets if s['cls'] == cls and not s['tunnel'])
        res[f'km_{cls}'] = r1(L / 1000 / (sq.area / 1e6), 1)
    if not car:
        return res
    lines = [s['g'] for s in car]
    stree = STRtree(lines)

    # how each building stands to its nearest street
    setb, align = [], []
    ni = stree.query_nearest(geoms, return_distance=True, all_matches=False)
    for bi, si, dd in zip(ni[0][0], ni[0][1], ni[1]):
        if dd > 60 or not rects[bi]:
            continue
        setb.append(dd)
        l = lines[si]
        t = l.project(geoms[bi].centroid)
        a, b = l.interpolate(max(0, t - 3)), l.interpolate(min(l.length, t + 3))
        sa = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
        align.append(fold90(rects[bi][2] - sa))
    setb, align = np.array(setb), np.array(align)
    res['setback_p25'], res['setback_p50'] = r1(pct(setb, 25)), r1(pct(setb, 50))
    res['aligned_pct'] = r1(100 * float((align <= 10).mean())) if len(align) else None

    # street space from front to front: rays to both sides
    allg = [b['g'] for b in B]
    btree = STRtree(allg)
    step, reach = 12.0, 70.0
    perway, hits, tries = [], 0, 0
    for s in car:
        l = s['g']
        if l.length < 30:
            continue
        ws, lefts, rights = [], [], []
        for d in np.arange(step / 2, l.length, step):
            p = l.interpolate(d)
            if not inner.contains(p):
                continue
            a, b = l.interpolate(max(0, d - 1.5)), l.interpolate(min(l.length, d + 1.5))
            tx, ty = b.x - a.x, b.y - a.y
            n = math.hypot(tx, ty)
            if n == 0:
                continue
            nx, ny = -ty / n, tx / n
            tries += 1
            dd = []
            for sg in (1, -1):
                ray = LineString([(p.x, p.y), (p.x + sg * nx * reach, p.y + sg * ny * reach)])
                best = None
                for i in btree.query(ray, predicate='intersects'):
                    v = p.distance(allg[i])
                    if best is None or v < best:
                        best = v
                dd.append(best)
            if dd[0] is None or dd[1] is None or dd[0] < 1.0 or dd[1] < 1.0:
                continue
            hits += 1
            ws.append(dd[0] + dd[1])
            lefts.append(dd[0])
            rights.append(dd[1])
        if len(ws) >= 3:
            rag = float(np.mean([np.subtract(*np.percentile(x, [75, 25])) for x in (lefts, rights)]))
            perway.append((s['cls'], float(np.median(ws)), l.length, rag, len(ws)))
    res['enclosed_pct'] = r1(100 * hits / max(1, tries))
    if len(perway) >= 5:
        def wq(rows, q):
            if not rows:
                return None
            v = np.array([r[1] for r in rows]); w = np.array([r[4] for r in rows], float)
            o = np.argsort(v); c = np.cumsum(w[o]) / w.sum()
            return float(v[o][min(len(v) - 1, int(np.searchsorted(c, q / 100)))])
        for q in (10, 50, 90):
            res[f'front_p{q}'] = r1(wq(perway, q))
        # the commonest width (2 m steps): wide avenues are drawn as several lines and would count several times
        hist = np.zeros(400)
        for r in perway:
            hist[min(399, int(round(r[1])))] += r[4]
        smooth = np.convolve(hist, np.ones(7), mode='same')  # the commonest width, within 3 m either way
        res['front_common'] = int(np.argmax(smooth))
        res['front_main'] = r1(wq([r for r in perway if r[0] == 'main'], 50))
        res['front_local'] = r1(wq([r for r in perway if r[0] == 'local'], 50))
        res['line_ragged'] = r1(float(np.median([r[3] for r in perway])))

    # blocks: the faces of the street network
    faces = [f for f in polygonize(unary_union(lines)) if inner.buffer(25).contains(f.centroid)]
    blocks = []
    for f in faces:
        r = mrr(f)
        if f.area >= 2000 and r and r[0] >= 22:
            blocks.append((f, r))
    res['blocks'] = len(blocks)
    if len(blocks) >= 4:
        ba = np.array([f.area for f, _ in blocks])
        res['block_area_p50'] = r1(pct(ba, 50), 0)
        res['block_short'] = r1(float(np.median([r[0] for _, r in blocks])), 0)
        res['block_long'] = r1(float(np.median([r[1] for _, r in blocks])), 0)
        res['block_area_p10'], res['block_area_p90'] = r1(pct(ba, 10), 0), r1(pct(ba, 90), 0)
        net = []
        for f, _ in blocks:
            inside = [allg[i] for i in btree.query(f, predicate='intersects')]
            if inside:
                net.append(unary_union(inside).intersection(f).area / f.area)
        res['block_built_pct'] = r1(100 * float(np.median(net))) if net else None

    # crossings
    deg, coords = {}, {}
    key = lambda c: (round(c[0], 1), round(c[1], 1))
    for l in lines:
        cs = list(l.coords)
        for a, b in zip(cs, cs[1:]):
            ka, kb = key(a), key(b)
            if ka == kb:
                continue
            deg.setdefault(ka, set()).add(kb)
            deg.setdefault(kb, set()).add(ka)
            coords[ka], coords[kb] = a, b
    nodes = [k for k, v in deg.items() if len(v) >= 3 and inner.contains(Point(coords[k]))]
    ends = [k for k, v in deg.items() if len(v) == 1 and inner.contains(Point(coords[k]))]
    # nodes closer than 14 m are one crossing (two carriageways, a staggered crossing)
    if nodes:
        pts = [Point(coords[k]) for k in nodes]
        pt = STRtree(pts)
        par = list(range(len(pts)))

        def f2(i):
            while par[i] != i:
                par[i] = par[par[i]]
                i = par[i]
            return i
        pr = pt.query(pts, predicate='dwithin', distance=14)
        for i, j in zip(pr[0], pr[1]):
            if i < j:
                a, b = f2(i), f2(j)
                if a != b:
                    par[a] = b
        cl = {}
        for i, k in enumerate(nodes):
            cl.setdefault(f2(i), set()).add(k)
        four = three = 0
        for ks in cl.values():
            arms = set()
            for k in ks:
                arms |= {n for n in deg[k] if n not in ks}
            if len(arms) >= 4:
                four += 1
            elif len(arms) == 3:
                three += 1
        res['crossings_per_km2'] = r1((four + three) / (inner.area / 1e6), 0)
        res['fourway_pct'] = r1(100 * four / max(1, four + three))
        res['dead_ends_per_km2'] = r1(len(ends) / (inner.area / 1e6), 0)
    return res


def front(S):
    """Cross-sections of a seafront: from the water inland."""
    res = {}
    if not S.coast:
        return {'no_coast': True}
    sq = S.square
    inner = sq.buffer(-40)
    beach = unary_union(S.beach) if S.beach else None
    foota = unary_union(S.footarea) if S.footarea else None
    B = [b for b in S.buildings]
    allg = [b['g'] for b in B]
    btree = STRtree(allg) if allg else None
    foot = [s for s in S.streets if s['cls'] == 'foot' or s['h'] == 'pedestrian']
    road = [s for s in S.streets if s['cls'] in ('main', 'local') and s['h'] != 'pedestrian' and not s['tunnel']]
    ftree = STRtree([s['g'] for s in foot]) if foot else None
    rtree = STRtree([s['g'] for s in road]) if road else None
    rows = []
    walk_names, road_names, road_classes, road_lanes = Counter(), Counter(), Counter(), Counter()
    for l in S.coast:
        for d in np.arange(10, l.length, 20.0):
            p = l.interpolate(d)
            if not inner.contains(p):
                continue
            a, b = l.interpolate(max(0, d - 2)), l.interpolate(min(l.length, d + 2))
            tx, ty = b.x - a.x, b.y - a.y
            n = math.hypot(tx, ty)
            if n == 0:
                continue
            nx, ny = -ty / n, tx / n  # to the left of the line: the land
            back, far = 80.0, 450.0
            ray = LineString([(p.x - nx * back, p.y - ny * back), (p.x + nx * far, p.y + ny * far)])
            o = Point(p.x - nx * back, p.y - ny * back)

            def along(g):
                return o.distance(g) - back
            row = {}
            if beach is not None:
                x = ray.intersection(beach)
                if not x.is_empty and x.length > 3:
                    row['beach'] = x.length
                    xs = [o.distance(Point(c)) - back for part in (x.geoms if hasattr(x, 'geoms') else [x]) for c in part.coords]
                    row['beach_in'] = max(xs)
            land = LineString([(p.x, p.y), (p.x + nx * far, p.y + ny * far)])
            if btree is not None:
                best = None
                for i in btree.query(land, predicate='intersects'):
                    v = p.distance(allg[i])
                    if best is None or v < best:
                        best = v
                if best is not None:
                    row['building'] = best
            if rtree is not None:
                best, who = None, None
                for i in rtree.query(land, predicate='intersects'):
                    v = p.distance(land.intersection(road[i]['g']))
                    if best is None or v < best:
                        best, who = v, road[i]
                if best is not None:
                    row['road'] = best
                    road_names[who['name'] or '?'] += 1
                    road_classes[who['h']] += 1
                    if who['lanes']:
                        road_lanes[who['lanes']] += 1
            if ftree is not None:
                best, who = None, None
                seg = LineString([(p.x - nx * 30, p.y - ny * 30), (p.x + nx * far, p.y + ny * far)])
                for i in ftree.query(seg, predicate='intersects'):
                    v = o.distance(seg.intersection(foot[i]['g'])) - back
                    if best is None or v < best:
                        best, who = v, foot[i]
                if best is not None:
                    row['walk'] = best
                    if who['name']:
                        walk_names[who['name']] += 1
            if foota is not None and 'building' in row:
                x = LineString([(p.x, p.y), (p.x + nx * row['building'], p.y + ny * row['building'])]).intersection(foota)
                if not x.is_empty and x.length > 1:
                    row['walk_area'] = x.length
            rows.append(row)
    # where the shore has sand along most of it, the sections without sand (a harbour beside it) are left out
    if rows and sum('beach' in r for r in rows) >= 0.4 * len(rows):
        rows = [r for r in rows if 'beach' in r]
    res['sections'] = len(rows)

    def stat(k, need=8):
        v = np.array([r[k] for r in rows if k in r])
        if len(v) < need:
            return None
        return {'n': int(len(v)), 'p10': r1(pct(v, 10), 0), 'p50': r1(pct(v, 50), 0), 'p90': r1(pct(v, 90), 0)}
    for k in ('beach', 'beach_in', 'walk', 'walk_area', 'road', 'building'):
        res[k] = stat(k)
    # behind the sand: from the beach's inner edge to the road's middle, and from there to the first fronts
    v = np.array([r['road'] - r['beach_in'] for r in rows if 'road' in r and 'beach_in' in r])
    res['sand_to_road'] = {'p50': r1(pct(v, 50), 0), 'p10': r1(pct(v, 10), 0), 'p90': r1(pct(v, 90), 0)} if len(v) >= 8 else None
    v = np.array([r['building'] - r['road'] for r in rows if 'road' in r and 'building' in r])
    res['road_to_fronts'] = {'p50': r1(pct(v, 50), 0)} if len(v) >= 8 else None
    v = np.array([r['building'] - r['beach_in'] for r in rows if 'building' in r and 'beach_in' in r])
    res['sand_to_fronts'] = {'p50': r1(pct(v, 50), 0), 'p10': r1(pct(v, 10), 0), 'p90': r1(pct(v, 90), 0)} if len(v) >= 8 else None
    res['walk_name'] = walk_names.most_common(2)
    res['road_name'] = road_names.most_common(2)
    res['road_class'] = road_classes.most_common(2)
    res['road_lanes'] = road_lanes.most_common(2)
    # the first row of buildings against those behind
    if allg and res.get('building'):
        coast = unary_union(S.coast)
        lim = res['building']['p50'] + 45
        fr = [b for b in B if b['g'].area >= MAINB and b['g'].distance(coast) <= lim and sq.contains(b['g'].centroid)]
        bk = [b for b in B if b['g'].area >= MAINB and b['g'].distance(coast) > lim + 60 and sq.contains(b['g'].centroid)]
        if len(fr) >= 5 and len(bk) >= 10:
            res['front_row_area'] = r1(float(np.median([b['g'].area for b in fr])), 0)
            res['behind_area'] = r1(float(np.median([b['g'].area for b in bk])), 0)
            lf = [b['levels'] for b in fr if b['levels']]
            lb = [b['levels'] for b in bk if b['levels']]
            if len(lf) >= 5 and len(lb) >= 10:
                res['front_row_levels'], res['behind_levels'] = r1(float(np.median(lf)), 0), r1(float(np.median(lb)), 0)
    if S.beach:
        res['beach_ha'] = r1(unary_union(S.beach).intersection(sq).area / 1e4)
    return res


if __name__ == '__main__':
    out = {'fabrics': {}, 'fronts': {}}
    for i, name, fam, la, lo, h in FABRICS:
        f = data / f'{i}.json'
        if not f.exists():
            continue
        S = Sample(f)
        r = fabric(S)
        r.update(name=name, family=fam)
        out['fabrics'][i] = r
        print(i, {k: v for k, v in r.items() if k in ('main_buildings', 'per_ha', 'covered_pct', 'area_p50', 'disparity_90_10', 'front_p50', 'block_short', 'block_long', 'attached_pct')}, flush=True)
    for i, name, la, lo, h in FRONTS:
        f = data / f'{i}.json'
        if not f.exists():
            continue
        S = Sample(f)
        r = front(S)
        r.update(name=name)
        out['fronts'][i] = r
        print(i, {k: (v['p50'] if isinstance(v, dict) and 'p50' in v else v) for k, v in r.items() if k in ('sections', 'beach', 'walk', 'road', 'building', 'sand_to_road')}, flush=True)
    outp.write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print('written', outp)
