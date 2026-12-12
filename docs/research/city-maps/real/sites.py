"""Real sites, measured (D414): parks, cemeteries, schools, car parks, pitches, squares and markets of eight cities.

python3 sites.py fetch     downloads a square of 3 km round each city's middle into sdata/ (kept out of the repository)
python3 sites.py measure   measures every site: writes sites.json

Data © OpenStreetMap contributors, Open Database Licence. Only the numbers are kept.
"""
import json, math, statistics, sys, time, urllib.parse, urllib.request
from pathlib import Path
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import make_valid, STRtree

URL = 'https://overpass.openstreetmap.fr/api/interpreter'
HERE = Path(__file__).parent
DATA = HERE / 'sdata'
# (name, lat, lon): the middle of a square of 3 km of ordinary city, old parts and newer ones.
CITIES = [
    ('paris', 48.8650, 2.3750), ('london', 51.5290, -0.0700), ('berlin', 52.5300, 13.4150), ('vienna', 48.2100, 16.3400),
    ('barcelona', 41.4000, 2.1750), ('newyork', 40.6800, -73.9750), ('buenosaires', -34.6000, -58.4350), ('melbourne', -37.8000, 144.9800),
]
HALF = 1500.0


def bbox(lat, lon, half):
    dlat = half / 110574.0
    dlon = half / (111320.0 * math.cos(math.radians(lat)))
    return lat - dlat, lon - dlon, lat + dlat, lon + dlon


def query(b):
    s = '%.6f,%.6f,%.6f,%.6f' % b
    return f'''[out:json][timeout:180];
(
  way["leisure"~"^(park|pitch|playground|garden|track)$"]({s});
  relation["leisure"="park"]({s});
  way["landuse"~"^(cemetery|forest)$"]({s});
  relation["landuse"="cemetery"]({s});
  way["amenity"~"^(school|parking|marketplace|grave_yard)$"]({s});
  relation["amenity"="school"]({s});
  way["place"="square"]({s});
  way["highway"="pedestrian"]["area"="yes"]({s});
  way["highway"~"^(footway|path|pedestrian|cycleway|service|track|steps)$"]({s});
  way["building"]({s});
  way["natural"~"^(water|wood)$"]({s});
  node["natural"="tree"]({s});
);
out tags geom;'''


def fetch():
    DATA.mkdir(exist_ok=True)
    for name, la, lo in CITIES:
        f = DATA / f'{name}.json'
        if f.exists() and f.stat().st_size > 2000:
            continue
        b = bbox(la, lo, HALF)
        body = urllib.parse.urlencode({'data': query(b)}).encode()
        for attempt in range(4):
            try:
                req = urllib.request.Request(URL, data=body, headers={'User-Agent': 'city-layout-study/1.0'})
                with urllib.request.urlopen(req, timeout=240) as r:
                    raw = r.read()
                d = json.loads(raw)
                d['bbox'] = b
                f.write_text(json.dumps(d))
                print(name, len(d['elements']), 'elements', round(len(raw) / 1e6, 1), 'MB', flush=True)
                break
            except Exception as e:  # a busy server: wait and try again
                print(name, 'failed:', str(e)[:120], flush=True)
                time.sleep(20 * (attempt + 1))


def polys(g):
    if g is None or g.is_empty:
        return []
    if not g.is_valid:
        g = make_valid(g)
    if g.geom_type == 'Polygon':
        return [g] if g.area > 0 else []
    if hasattr(g, 'geoms'):
        return [p for q in g.geoms for p in polys(q)]
    return []


def load(path):
    d = json.loads(Path(path).read_text())
    s, w, n, e = d['bbox']
    lat0, lon0 = (s + n) / 2, (w + e) / 2
    kx, ky = 111320.0 * math.cos(math.radians(lat0)), 110574.0
    P = lambda g: [((p['lon'] - lon0) * kx, (p['lat'] - lat0) * ky) for p in g]
    out = {k: [] for k in ('park', 'cemetery', 'school', 'parking', 'market', 'square', 'pitch', 'playground', 'wood', 'water', 'building', 'path', 'aisle', 'tree')}

    def area_of(el):
        if el['type'] == 'way':
            g = P(el.get('geometry') or [])
            if len(g) >= 4 and g[0] == g[-1]:
                ps = polys(Polygon(g))
                return unary_union(ps) if ps else None
            return None
        rings = [P(m.get('geometry') or []) for m in el.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]
        ps = [q for r in rings if len(r) >= 4 and r[0] == r[-1] for q in polys(Polygon(r))]
        return unary_union(ps) if ps else None

    for el in d['elements']:
        t = el.get('tags') or {}
        if el['type'] == 'node':
            if t.get('natural') == 'tree':
                out['tree'].append(Point((el['lon'] - lon0) * kx, (el['lat'] - lat0) * ky))
            continue
        hw = t.get('highway')
        if hw and not (hw == 'pedestrian' and t.get('area') == 'yes'):
            g = P(el.get('geometry') or [])
            if len(g) >= 2:
                (out['aisle'] if t.get('service') == 'parking_aisle' else out['path']).append((LineString(g), hw, t.get('service')))
            continue
        a = area_of(el)
        if a is None:
            continue
        if t.get('building'):
            out['building'].append(a)
        elif t.get('leisure') == 'park':
            out['park'].append(a)
        elif t.get('landuse') == 'cemetery' or t.get('amenity') == 'grave_yard':
            out['cemetery'].append(a)
        elif t.get('amenity') == 'school':
            out['school'].append(a)
        elif t.get('amenity') == 'parking':
            if t.get('parking', 'surface') == 'surface' and not t.get('building'):
                out['parking'].append(a)
        elif t.get('amenity') == 'marketplace':
            out['market'].append(a)
        elif t.get('place') == 'square' or hw == 'pedestrian':
            out['square'].append(a)
        elif t.get('leisure') == 'pitch':
            out['pitch'].append((a, t.get('sport', '')))
        elif t.get('leisure') == 'playground':
            out['playground'].append(a)
        elif t.get('natural') == 'wood' or t.get('landuse') == 'forest':
            out['wood'].append(a)
        elif t.get('natural') == 'water':
            out['water'].append(a)
    return out


def sides(a):
    """The long and the short side of the tightest box round a shape."""
    r = a.minimum_rotated_rectangle
    c = list(r.exterior.coords)
    e = sorted([math.dist(c[0], c[1]), math.dist(c[1], c[2])])
    return e[1], e[0]


def med(v):
    return round(statistics.median(v), 3) if v else None


def q(v, p):
    if not v:
        return None
    v = sorted(v)
    return round(v[min(len(v) - 1, int(p * len(v)))], 3)


def measure():
    rows = {k: [] for k in ('park', 'cemetery', 'school', 'parking', 'square', 'market')}
    pitches = {}
    for name, _, _ in CITIES:
        f = DATA / f'{name}.json'
        if not f.exists():
            continue
        d = load(f)

        def tree_of(items):
            return (STRtree(items), items) if items else (None, [])

        def inside(tr, a):
            t, items = tr
            return [items[i] for i in t.query(a)] if t is not None else []

        tb, tw, twa = tree_of(d['building']), tree_of(d['wood']), tree_of(d['water'])
        tpi, tpl = tree_of([p for p, _ in d['pitch']]), tree_of(d['playground'])
        tpa, tai = tree_of([l for l, _, _ in d['path']]), tree_of([l for l, _, _ in d['aisle']])
        ttr = tree_of(d['tree'])
        share = lambda tr, a: sum(x.intersection(a).area for x in inside(tr, a)) / a.area
        length = lambda tr, a: sum(x.intersection(a).length for x in inside(tr, a))
        for kind, lo, hi in (('park', 0.5, 60), ('cemetery', 0.5, 80), ('school', 0.2, 8), ('parking', 0.15, 10), ('square', 0.05, 6), ('market', 0.03, 5)):
            for a in d[kind]:
                ha = a.area / 1e4
                if ha < lo or ha > hi:
                    continue
                long, short = sides(a)
                r = {'city': name, 'ha': round(ha, 2), 'long': round(long), 'short': round(short), 'fill': round(a.area / (long * short), 2)}
                bs = [b for b in inside(tb, a) if b.intersection(a).area > 0.5 * b.area]
                r['built'] = round(sum(b.area for b in bs) / a.area, 3)
                r['buildings'] = len(bs)
                r['biggest'] = round(max([b.area for b in bs], default=0))
                if kind in ('park', 'cemetery', 'school', 'square'):
                    r['paths_m_ha'] = round(length(tpa, a) / ha)
                    r['wood'] = round(share(tw, a), 3)
                    r['water'] = round(share(twa, a), 3)
                    r['pitch'] = round(share(tpi, a), 3)
                    r['play'] = round(share(tpl, a), 3)
                    r['trees_ha'] = round(sum(1 for p in inside(ttr, a) if a.contains(p)) / ha, 1)
                if kind == 'parking':
                    r['aisle_m_ha'] = round(length(tai, a) / ha)
                rows[kind].append(r)
        for a, sport in d['pitch']:
            s = sport.split(';')[0] or 'unknown'
            long, short = sides(a)
            if a.area / (long * short) > 0.9:
                pitches.setdefault(s, []).append((round(long, 1), round(short, 1)))
    out = {'credit': 'Map data © OpenStreetMap contributors (ODbL)', 'cities': [c[0] for c in CITIES], 'summary': {}, 'pitches': {}, 'sites': rows}
    for kind, rs in rows.items():
        s = {'count': len(rs)}
        for key in ('ha', 'long', 'short', 'fill', 'built', 'buildings', 'biggest', 'paths_m_ha', 'wood', 'water', 'pitch', 'play', 'trees_ha', 'aisle_m_ha'):
            v = [r[key] for r in rs if key in r]
            if v:
                s[key] = [q(v, 0.25), med(v), q(v, 0.75)]
        if kind == 'parking':
            v = [r['aisle_m_ha'] for r in rs if r.get('aisle_m_ha', 0) > 150]
            s['mapped_aisles'] = len(v)
            s['aisle_m_ha_mapped'] = [q(v, 0.25), med(v), q(v, 0.75)]
        if kind in ('park', 'cemetery'):
            v = [r['trees_ha'] for r in rs if r['trees_ha'] > 5]
            s['mapped_trees'] = len(v)
            s['trees_ha_mapped'] = [q(v, 0.25), med(v), q(v, 0.75)]
        out['summary'][kind] = s
    for sport, v in sorted(pitches.items(), key=lambda kv: -len(kv[1])):
        if len(v) >= 8:
            out['pitches'][sport] = {'count': len(v), 'long': [q([x[0] for x in v], 0.25), med([x[0] for x in v]), q([x[0] for x in v], 0.75)], 'short': [q([x[1] for x in v], 0.25), med([x[1] for x in v]), q([x[1] for x in v], 0.75)]}
    (HERE / 'sites.json').write_text(json.dumps(out, indent=1))
    for k, s in out['summary'].items():
        print(k, json.dumps(s))
    for k, s in out['pitches'].items():
        print('pitch', k, json.dumps(s))


if __name__ == '__main__':
    (fetch if (sys.argv[1:] or ['measure'])[0] == 'fetch' else measure)()
