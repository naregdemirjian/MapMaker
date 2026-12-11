"""Real old walled towns, whole, at one scale: the walls, the gates, the squares and the town inside.

python3 oldtowns.py fetch   [data folder]
python3 oldtowns.py measure [data folder] [oldtowns.json]
python3 oldtowns.py draw    [data folder] [oldtowns.json] [out folder: the design's figure 15 is written there]

Data © OpenStreetMap contributors, Open Database Licence. Only numbers and pictures with that credit are kept.
"""
import json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path

here = Path(__file__).parent
mode = sys.argv[1] if len(sys.argv) > 1 else 'measure'
data = Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'data'
nump = Path(sys.argv[3]) if len(sys.argv) > 3 else here / 'oldtowns.json'
outd = Path(sys.argv[4]) if len(sys.argv) > 4 else here / 'out'
URL = 'https://overpass.openstreetmap.fr/api/interpreter'
VIEW = 1800.0  # metres across, every town drawn alike

# id, name, lat, lon of the middle of the walled town (set by hand, checked by the picture)
TOWNS = [
    ('monteriggioni', 'Monteriggioni', 43.3899, 11.2235),
    ('dubrovnik', 'Dubrovnik', 42.6410, 18.1090),
    ('aigues_mortes', 'Aigues-Mortes', 43.5660, 4.1916),
    ('avila', 'Ávila', 40.6564, -4.7021),
    ('rothenburg', 'Rothenburg ob der Tauber', 49.3757, 10.1780),
    ('tallinn', 'Tallinn', 59.4384, 24.7432),
    ('nordlingen', 'Nördlingen', 48.8510, 10.4884),
    ('jerusalem', 'Jerusalem, the Old City', 31.7783, 35.2316),
    ('york', 'York', 53.9590, -1.0815),
    ('lucca', 'Lucca', 43.8437, 10.5050),
    ('siena', 'Siena', 43.3194, 11.3320),
    ('pingyao', 'Pingyao', 37.2032, 112.1772),
    ('khiva', 'Khiva, Itchan Kala', 41.3780, 60.3605),
    ('galle', 'Galle Fort', 6.0265, 80.2170),
    ('visby', 'Visby', 57.6390, 18.2950),
]
# drawn on the sheet, from the smallest to the largest; the rest are measured only (Pingyao has no buildings mapped,
# Khiva's wall reads together with an outer one)
SHEET = ['monteriggioni', 'dubrovnik', 'aigues_mortes', 'galle', 'avila', 'rothenburg', 'tallinn', 'nordlingen', 'jerusalem', 'york', 'lucca', 'siena']


def bbox(lat, lon, half):
    dlat = half / 111320.0
    dlon = half / (111320.0 * math.cos(math.radians(lat)))
    return lat - dlat, lon - dlon, lat + dlat, lon + dlon


def query(b):
    s = '%.6f,%.6f,%.6f,%.6f' % b
    return f'''[out:json][timeout:120];
(
  way["building"]({s});
  way["highway"]({s});
  way["railway"~"^(rail|light_rail|subway|tram)$"]({s});
  way["natural"~"^(water|beach|coastline|wood|sand)$"]({s});
  way["waterway"~"^(river|canal|riverbank)$"]({s});
  way["leisure"~"^(park|pitch|garden|marina|playground)$"]({s});
  way["landuse"~"^(grass|forest|cemetery|recreation_ground|allotments)$"]({s});
  way["amenity"="parking"]({s});
  way["barrier"="city_wall"]({s});
  way["historic"~"^(citywalls|city_gate)$"]({s});
  way["place"="square"]({s});
);
out tags geom;
(
  relation["building"]({s});
  relation["natural"~"^(water|beach)$"]({s});
  relation["leisure"="park"]({s});
  relation["place"="square"]({s});
  relation["barrier"="city_wall"]({s});
  relation["historic"="citywalls"]({s});
);
out geom;
(
  node["historic"="city_gate"]({s});
  node["barrier"="city_gate"]({s});
);
out;'''


def fetch():
    data.mkdir(parents=True, exist_ok=True)
    for i, name, la, lo in TOWNS:
        f = data / f'old_{i}.json'
        b = bbox(la, lo, VIEW / 2 + 100)
        if f.exists() and f.stat().st_size > 2000 and abs(json.loads(f.read_text())['bbox'][0] - b[0]) < 1e-9:
            continue
        body = urllib.parse.urlencode({'data': query(b)}).encode()
        for attempt in range(4):
            try:
                req = urllib.request.Request(URL, data=body, headers={'User-Agent': 'city-layout-study/1.0'})
                with urllib.request.urlopen(req, timeout=180) as r:
                    raw = r.read()
                d = json.loads(raw)
                d['bbox'] = b
                f.write_text(json.dumps(d))
                print(i, len(d['elements']), 'elements', round(len(raw) / 1e6, 2), 'MB', flush=True)
                break
            except Exception as e:  # a busy server: wait and try again
                print(i, 'failed:', str(e)[:120], flush=True)
                time.sleep(15 * (attempt + 1))
        time.sleep(4)
    print('done', flush=True)


def load(i):
    """The town as a sample of the neighbourhood tool, with its walls, gates and squares beside it."""
    from shapely.geometry import LineString, Point, Polygon
    from shapely.ops import unary_union
    from osmload import Sample
    f = data / f'old_{i}.json'
    S = Sample(f)
    d = json.loads(f.read_text())
    kx, ky = 111320.0 * math.cos(math.radians(S.lat0)), 110574.0
    P = lambda g: [((p['lon'] - S.lon0) * kx, (p['lat'] - S.lat0) * ky) for p in g]
    walls, gates, squares = [], [], []
    for el in d['elements']:
        t = el.get('tags') or {}
        if el['type'] == 'node':
            if t.get('historic') == 'city_gate' or t.get('barrier') == 'city_gate':
                gates.append(Point((el['lon'] - S.lon0) * kx, (el['lat'] - S.lat0) * ky))
            continue
        g = P(el.get('geometry') or []) if el['type'] == 'way' else []
        if el['type'] == 'way' and (t.get('barrier') == 'city_wall' or t.get('historic') == 'citywalls') and len(g) >= 2:
            walls.append(LineString(g))
        if el['type'] == 'relation' and (t.get('barrier') == 'city_wall' or t.get('historic') == 'citywalls'):
            for m in el.get('members', []):  # a wall mapped as one thing of many stretches
                mg = P(m.get('geometry') or [])
                if m.get('type') == 'way' and len(mg) >= 2:
                    walls.append(LineString(mg))
        if el['type'] == 'way' and t.get('historic') == 'city_gate' and len(g) >= 2:
            gates.append(LineString(g).centroid)
        if t.get('place') == 'square':
            if el['type'] == 'way' and len(g) >= 4 and g[0] == g[-1]:
                squares.append(Polygon(g).buffer(0))
            elif el['type'] == 'relation':
                for m in el.get('members', []):
                    mg = P(m.get('geometry') or [])
                    if m.get('role') != 'inner' and len(mg) >= 4 and mg[0] == mg[-1]:
                        squares.append(Polygon(mg).buffer(0))
    squares += [a for a in S.footarea]
    return S, walls, gates, squares


def within_walls(walls):
    """The ground inside the walls: the wall lines closed over their gaps (150 m, then 300, then 450: the first that
    closes a ring worth the length of wall mapped). None where too little of the wall is left to say."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    if not walls:
        return None
    lines = unary_union(walls)
    for gap in (150, 300, 450):
        band = lines.buffer(gap / 2)
        best = None
        for p in (band.geoms if hasattr(band, 'geoms') else [band]):
            full = Polygon(p.exterior).buffer(-gap / 2)
            if full.is_empty:
                continue
            full = max(full.geoms, key=lambda q: q.area) if hasattr(full, 'geoms') else full
            if best is None or full.area > best.area:
                best = full
        # a closed ring holds about its length squared over 4 pi; a wall with open ends holds next to nothing
        if best is not None and best.area >= 1e4 and best.area >= 0.3 * best.exterior.length ** 2 / (4 * math.pi) and best.exterior.length <= 1.6 * lines.length:
            return best
    return None


def measure():
    import numpy as np
    from shapely.geometry import Point
    from measure import fabric
    out = {}
    for i, name, la, lo in TOWNS:
        if not (data / f'old_{i}.json').exists():
            continue
        S, walls, gates, squares = load(i)
        W = within_walls(walls)
        r = {'name': name, 'walls_mapped_m': round(sum(w.length for w in walls))}
        if W is None:
            r['no_walls'] = True
            out[i] = r
            print(i, 'walls not closed', r['walls_mapped_m'], flush=True)
            continue
        box_ = W.minimum_rotated_rectangle
        xs, ys = box_.exterior.coords.xy
        sides = sorted((math.hypot(xs[1] - xs[0], ys[1] - ys[0]), math.hypot(xs[2] - xs[1], ys[2] - ys[1])))
        r.update(walled_ha=round(W.area / 1e4, 1), across_short=round(sides[0]), across_long=round(sides[1]), round_km=round(W.exterior.length / 1000, 2))
        # gates: the mapped ones on the wall, those within 60 m of each other counted once
        near = [g for g in gates if W.exterior.distance(g) < 80]
        seen = []
        for g in near:
            if all(g.distance(h) > 60 for h in seen):
                seen.append(g)
        r['gates'] = len(seen)
        S.square = W  # the town inside the walls, measured as a neighbourhood
        for st in S.streets:  # in an old town the lanes for walking are its streets
            if st['cls'] in ('foot', 'service') and st['h'] in ('footway', 'path', 'steps', 'service'):
                st['cls'] = 'local'
        fb = fabric(S)
        r['inside'] = {k: fb.get(k) for k in ('main_buildings', 'per_ha', 'covered_pct', 'area_p10', 'area_p50', 'area_p90', 'area_max', 'disparity_90_10', 'attached_pct',
                                               'front_p10', 'front_p50', 'front_p90', 'front_common', 'block_short', 'block_long', 'blocks', 'crossings_per_km2', 'fourway_pct',
                                               'dead_ends_per_km2', 'km_main', 'km_local', 'km_foot', 'too_few')}
        sq = [s for s in squares if s.area >= 600 and W.buffer(20).contains(s.centroid)]
        if sq:
            big = max(sq, key=lambda s: s.area)
            bx = big.minimum_rotated_rectangle
            x2, y2 = bx.exterior.coords.xy
            sd = sorted((math.hypot(x2[1] - x2[0], y2[1] - y2[0]), math.hypot(x2[2] - x2[1], y2[2] - y2[1])))
            r['square'] = {'m2': round(big.area), 'short': round(sd[0]), 'long': round(sd[1]), 'count': len(sq)}
        out[i] = r
        print(i, {k: v for k, v in r.items() if k != 'inside'}, {k: r['inside'].get(k) for k in ('per_ha', 'covered_pct', 'area_p50', 'front_p10', 'front_common', 'block_short', 'block_long')}, flush=True)
    nump.write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print('written', nump)


def draw():
    nums = json.loads(nump.read_text())
    sys.argv = [sys.argv[0], str(data), str(here / 'numbers.json'), str(outd)]
    import draw as D
    from PIL import Image, ImageDraw
    K, font = D.K, D.font
    WALL, GATE, SQUARE = '#b3402a', '#b3402a', '#e7b65c'
    ids = [i for i in SHEET if i in nums and not nums[i].get('no_walls')]
    names = {i: n for i, n, *_ in TOWNS}
    cols, mapsz, pad, gap, capt, head = 4, 420, 28, 16, 96, 92
    rows = math.ceil(len(ids) / cols)
    Wd = pad * 2 + cols * mapsz + (cols - 1) * gap
    Hd = head + rows * (mapsz + capt + gap) + 50
    im = Image.new('RGB', (Wd * K, Hd * K), D.BG)
    d = ImageDraw.Draw(im)
    d.text((pad * K, 24 * K), 'Old walled towns at one scale', font=font('Bold', 23), fill=D.INK)
    d.text((pad * K, 56 * K), f'Each square is {VIEW / 1000:.1f} km across. The wall in red with its gates, the largest square or market street in yellow; the numbers are of the town inside the wall.',
           font=font('Regular', 13.5), fill=D.SOFT)
    fT, fN, fS = font('SemiBold', 13.5), font('Regular', 11.5), font('Regular', 9.5)
    n0 = lambda v: f'{v:,.0f}'
    for k, i in enumerate(ids):
        r = nums[i]
        S, walls, gates, squares = load(i)
        W = within_walls(walls)
        x = (pad + (k % cols) * (mapsz + gap)) * K
        y = (head + (k // cols) * (mapsz + capt + gap)) * K
        d.rectangle([x - 1, y - 1, x + mapsz * K, y + (mapsz + capt) * K], fill=D.CARD, outline=D.LINE)
        tile = D.draw_map(S, mapsz, VIEW)
        td = ImageDraw.Draw(tile)
        s = mapsz * K / VIEW
        X = lambda p: ((p[0] + VIEW / 2) * s, (VIEW / 2 - p[1]) * s)
        sq = [q for q in squares if q.area >= 600 and W.buffer(20).contains(q.centroid)]
        if sq:  # the largest open place in yellow, the buildings standing in it left as they are
            big = max(sq, key=lambda q: q.area)
            mask = Image.new('L', tile.size, 0)
            md = ImageDraw.Draw(mask)
            for p in (big.geoms if hasattr(big, 'geoms') else [big]):
                md.polygon([X(c) for c in p.exterior.coords], fill=255)
            for b in S.buildings:
                if big.intersects(b['g']):
                    for p in (b['g'].geoms if hasattr(b['g'], 'geoms') else [b['g']]):
                        if p.area < 3e4:
                            md.polygon([X(c) for c in p.exterior.coords], fill=0)
            tile.paste(SQUARE, (0, 0), mask)
            td = ImageDraw.Draw(tile)
        for w in walls:
            td.line([X(c) for c in w.coords], fill=WALL, width=int(2.2 * K), joint='curve')
        seen = []
        for g in gates:
            if W.exterior.distance(g) < 80 and all(g.distance(h) > 60 for h in seen):
                seen.append(g)
                c = X((g.x, g.y))
                td.ellipse([c[0] - 4.5 * K, c[1] - 4.5 * K, c[0] + 4.5 * K, c[1] + 4.5 * K], fill='#ffffff', outline=GATE, width=int(1.8 * K))
        im.paste(tile, (x, y))
        d = ImageDraw.Draw(im)
        if k == 0:
            bx, by = x + 12 * K, y + (mapsz - 16) * K
            wpx = 200 / VIEW * mapsz
            d.rectangle([bx - 5 * K, by - 16 * K, bx + (wpx + 12) * K, by + 8 * K], fill='#ffffff')
            d.rectangle([bx, by, bx + wpx * K, by + 3 * K], fill=D.INK)
            d.text((bx, by - 14 * K), '200 m', font=fS, fill=D.INK)
        ty = y + (mapsz + 9) * K
        d.text((x + 10 * K, ty), names[i], font=fT, fill=D.INK)
        ins = r['inside']
        l1 = f"inside the wall {n0(r['walled_ha'])} ha, {n0(r['across_short'])} × {n0(r['across_long'])} m · {r['round_km']:.1f} km round"
        l1 += f" · {r['gates']} gates" if r['gates'] >= 3 else ''
        if ins.get('too_few') or not ins.get('per_ha'):
            ls = [l1, 'too few buildings mapped']
        else:
            l2 = f"{n0(ins['per_ha'])} buildings a hectare · {n0(ins['covered_pct'])} % built on · usual one {n0(ins['area_p50'])} m²"
            f1, f9 = ins.get('front_p10'), ins.get('front_p50')
            l3 = (f"streets {n0(f1)} to {n0(f9)} m from front to front" if f1 and f9 else 'no street fronts read')
            if ins.get('block_short'):
                l3 += f" · blocks {n0(ins['block_short'])} × {n0(ins['block_long'])} m"
            l4 = f"crossings: {n0(ins['fourway_pct'])} % four-way" if ins.get('fourway_pct') is not None else ''
            if r.get('square'):
                l4 = f"largest open place {n0(r['square']['short'])} × {n0(r['square']['long'])} m" + (' · ' + l4 if l4 else '')
            ls = [l1, l2, l3, l4]
        for q, l in enumerate(ls):
            d.text((x + 10 * K, ty + (21 + 15 * q) * K), l, font=fN, fill=D.INK)
        print(names[i], flush=True)
    d.text((pad * K, (Hd - 38) * K), 'North up. Buildings black; streets white; water blue; green: parks and gardens. Streets: from house front to house front, the narrow ones to the usual. '
           'Blocks: between street centre lines. Map data © OpenStreetMap contributors.', font=font('Regular', 11.5), fill=D.SOFT)
    print(D.save(im, outd / '15-real-old-towns'))


if __name__ == '__main__':
    {'fetch': fetch, 'measure': measure, 'draw': draw}[mode]()
