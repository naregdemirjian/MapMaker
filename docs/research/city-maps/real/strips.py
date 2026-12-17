"""Real strips, measured (D415): boulevards and main streets, river banks and quays, marinas, stops.

python3 strips.py fetch     downloads a small square round each place into tdata/ (kept out of the repository)
python3 strips.py measure   measures them: writes strips.json

Data © OpenStreetMap contributors, Open Database Licence. Only the numbers are kept.
"""
import json, math, re, statistics, sys, time, urllib.parse, urllib.request
from pathlib import Path
from shapely.geometry import LineString, Point, MultiPoint, box
from shapely import STRtree

URL = 'https://overpass.openstreetmap.fr/api/interpreter'
HERE = Path(__file__).parent
DATA = HERE / 'tdata'

# (id, kind, the street's name as a pattern, lat, lon): a point on the street; all of it within 500 m is measured.
STREETS = [
    ('paris-haussmann', 'boulevard', 'Boulevard Haussmann', 48.8745, 2.3250), ('paris-saint-germain', 'boulevard', 'Boulevard Saint-Germain', 48.8530, 2.3350),
    ('paris-champs-elysees', 'boulevard', 'Champs-.lys.es', 48.8705, 2.3050), ('paris-voltaire', 'boulevard', 'Boulevard Voltaire', 48.8600, 2.3780),
    ('paris-sebastopol', 'boulevard', 'Boulevard de S.bastopol', 48.8640, 2.3510), ('paris-grande-armee', 'boulevard', 'Grande Arm.e', 48.8760, 2.2880),
    ('paris-richard-lenoir', 'boulevard', 'Boulevard Richard', 48.8600, 2.3710), ('vienna-ring-uni', 'boulevard', 'Universit.tsring', 48.2125, 16.3610),
    ('vienna-opernring', 'boulevard', 'Opernring', 48.2030, 16.3660), ('berlin-linden', 'boulevard', 'Unter den Linden', 52.5170, 13.3880),
    ('berlin-kudamm', 'boulevard', 'Kurf.rstendamm', 52.5020, 13.3220), ('berlin-karl-marx', 'boulevard', 'Karl-Marx-Allee', 52.5180, 13.4350),
    ('barcelona-gracia', 'boulevard', 'Passeig de Gr.cia', 41.3920, 2.1650), ('barcelona-gran-via', 'boulevard', 'Gran Via de les Corts', 41.3870, 2.1640),
    ('barcelona-diagonal', 'boulevard', 'Avinguda Diagonal', 41.3950, 2.1560), ('barcelona-rambla', 'boulevard', '^la Rambla$', 41.3810, 2.1730),
    ('barcelona-rambla-cat', 'boulevard', 'Rambla de Catalunya', 41.3900, 2.1630), ('budapest-andrassy', 'boulevard', 'Andr.ssy', 47.5060, 19.0650),
    ('madrid-prado', 'boulevard', 'Paseo del Prado', 40.4140, -3.6930), ('madrid-castellana', 'boulevard', 'Paseo de la Castellana', 40.4350, -3.6890),
    ('lisbon-liberdade', 'boulevard', 'Avenida da Liberdade', 38.7200, -9.1450), ('buenosaires-mayo', 'boulevard', 'Avenida de Mayo', -34.6090, -58.3800),
    ('boston-commonwealth', 'boulevard', 'Commonwealth Avenue', 42.3520, -71.0800), ('newyork-park', 'boulevard', 'Park Avenue', 40.7650, -73.9700),
    ('brooklyn-eastern', 'boulevard', 'Eastern Parkway', 40.6700, -73.9500), ('mexico-reforma', 'boulevard', 'Paseo de la Reforma', 19.4280, -99.1650),
    ('melbourne-st-kilda', 'boulevard', 'St Kilda Road', -37.8300, 144.9710), ('milan-sempione', 'boulevard', 'Corso Sempione', 45.4800, 9.1650),
    ('london-oxford', 'main', 'Oxford Street', 51.5152, -0.1420), ('london-kensington', 'main', 'Kensington High Street', 51.5010, -0.1930),
    ('vienna-mariahilfer', 'main', 'Mariahilfer Stra', 48.1980, 16.3500), ('vienna-kaerntner', 'main', 'K.rntner Stra', 48.2050, 16.3710),
    ('cologne-hohe', 'main', 'Hohe Stra', 50.9370, 6.9560), ('cologne-schilder', 'main', 'Schildergasse', 50.9360, 6.9520),
    ('munich-kaufinger', 'main', 'Kaufingerstra', 48.1375, 11.5720), ('dublin-grafton', 'main', 'Grafton Street', 53.3420, -6.2600),
    ('amsterdam-kalver', 'main', 'Kalverstraat', 52.3700, 4.8920), ('madrid-fuencarral', 'main', 'Calle de Fuencarral', 40.4250, -3.7010),
    ('madrid-gran-via', 'main', '^Gran V.a$', 40.4200, -3.7040), ('istanbul-istiklal', 'main', 'stiklal', 41.0340, 28.9780),
    ('melbourne-bourke', 'main', 'Bourke Street', -37.8140, 144.9640), ('melbourne-chapel', 'main', 'Chapel Street', -37.8450, 144.9930),
    ('sydney-king', 'main', 'King Street', -33.8970, 151.1790), ('toronto-queen', 'main', 'Queen Street West', 43.6480, -79.3980),
    ('galena-main', 'main', 'Main Street', 42.4150, -90.4290), ('annapolis-main', 'main', 'Main Street', 38.9780, -76.4900),
    ('parkcity-main', 'main', 'Main Street', 40.6440, -111.4960), ('madison-main', 'main', 'Main Street', 38.7360, -85.3800),
    ('guildford-high', 'main', 'High Street', 51.2360, -0.5720), ('lewes-high', 'main', 'High Street', 50.8730, 0.0090),
    ('totnes-high', 'main', 'High Street', 50.4315, -3.6880), ('marlborough-high', 'main', 'High Street', 51.4210, -1.7300),
    ('winchester-high', 'main', 'High Street', 51.0625, -1.3130), ('edinburgh-high', 'main', 'High Street', 55.9500, -3.1880),
    ('bordeaux-catherine', 'main', 'Rue Sainte-Catherine', 44.8370, -0.5735), ('strasbourg-grand-rue', 'main', "Grand'Rue", 48.5810, 7.7440),
    ('freiburg-kajo', 'main', 'Kaiser-Joseph-Stra', 47.9950, 7.8500),
]
# (id, kind, lat, lon): a point on the bank; the banks within 400 m are measured.
BANKS = [
    ('paris-seine', 'river', 48.8610, 2.3300), ('london-embankment', 'river', 51.5075, -0.1210), ('budapest-danube', 'river', 47.4970, 19.0480),
    ('prague-vltava', 'river', 50.0850, 14.4130), ('florence-arno', 'river', 43.7680, 11.2500), ('rome-tiber', 'river', 41.9010, 12.4710),
    ('lyon-rhone', 'river', 45.7600, 4.8400), ('frankfurt-main', 'river', 50.1070, 8.6800), ('cologne-rhine', 'river', 50.9380, 6.9640),
    ('vienna-donaukanal', 'river', 48.2130, 16.3780), ('seville-guadalquivir', 'river', 37.3850, -5.9980), ('bilbao-nervion', 'river', 43.2660, -2.9330),
    ('melbourne-yarra', 'river', -37.8200, 144.9650), ('chicago-river', 'river', 41.8875, -87.6270), ('porto-douro', 'river', 41.1405, -8.6130),
    ('ljubljana', 'river', 46.0500, 14.5060), ('petersburg-neva', 'river', 59.9410, 30.3100), ('dublin-liffey', 'river', 53.3470, -6.2600),
    ('zurich-limmat', 'river', 47.3730, 8.5430), ('basel-rhine', 'river', 47.5600, 7.5900), ('newcastle-tyne', 'river', 54.9690, -1.6030),
    ('shanghai-bund', 'river', 31.2400, 121.4910),
    ('antwerp-rijnkaai', 'quay', 51.2330, 4.4010), ('hamburg-speicherstadt', 'quay', 53.5440, 9.9930), ('hamburg-schuppen-50', 'quay', 53.5270, 10.0000),
    ('liverpool-albert', 'quay', 53.4000, -2.9920), ('liverpool-stanley', 'quay', 53.4210, -2.9990), ('bristol-harbour', 'quay', 51.4480, -2.5980),
    ('buenosaires-madero', 'quay', -34.6080, -58.3640), ('rotterdam-rijnhaven', 'quay', 51.9040, 4.4880), ('bordeaux-bacalan', 'quay', 44.8620, -0.5560),
    ('gdansk-motlawa', 'quay', 54.3490, 18.6580), ('lubeck-trave', 'quay', 53.8700, 10.6790), ('bremen-europahafen', 'quay', 53.0930, 8.7750),
    ('duisburg-innenhafen', 'quay', 51.4400, 6.7700), ('dublin-custom-house', 'quay', 53.3490, -6.2480), ('montreal-old-port', 'quay', 45.5050, -73.5520),
    ('savannah-river-street', 'quay', 32.0815, -81.0900), ('amsterdam-handelskade', 'quay', 52.3760, 4.9300), ('ghent-graslei', 'quay', 51.0550, 3.7205),
    ('london-shad-thames', 'quay', 51.5035, -0.0740),
]
# (id, lat, lon, half the square's side)
MARINAS = [
    ('marina-del-rey', 33.9750, -118.4500, 1200), ('antibes-vauban', 43.5870, 7.1280, 700), ('brighton', 50.8110, -0.1030, 700),
    ('barcelona-olimpic', 41.3860, 2.2010, 600), ('la-rochelle-minimes', 46.1460, -1.1680, 900), ('auckland-westhaven', -36.8380, 174.7500, 900),
    ('vancouver-coal-harbour', 49.2920, -123.1260, 700), ('sydney-rushcutters', -33.8730, 151.2330, 600), ('miami-dinner-key', 25.7270, -80.2360, 700),
    ('san-diego-shelter', 32.7150, -117.2280, 900), ('palma', 39.5650, 2.6330, 900), ('kiel-schilksee', 54.4300, 10.1700, 600),
    ('lymington', 50.7540, -1.5300, 700), ('split-aci', 43.5020, 16.4290, 500), ('monaco-hercule', 43.7350, 7.4250, 500),
]
# (id, lat, lon): the middle of a square of 5 km
STOPS = [
    ('vienna', 48.2100, 16.3600), ('berlin', 52.5200, 13.4050), ('melbourne', -37.8136, 144.9631), ('zurich', 47.3769, 8.5417),
    ('amsterdam', 52.3700, 4.8900), ('prague', 50.0830, 14.4250), ('toronto', 43.6550, -79.3850), ('budapest', 47.4980, 19.0550),
]
DRIVE = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'busway'}
WALK = {'footway', 'path', 'cycleway', 'pedestrian', 'steps'}


def bbox(lat, lon, half):
    dlat = half / 110574.0
    dlon = half / (111320.0 * math.cos(math.radians(lat)))
    return lat - dlat, lon - dlon, lat + dlat, lon + dlon


def jobs():
    for i, kind, rx, la, lo in STREETS:
        s = '%.6f,%.6f,%.6f,%.6f' % bbox(la, lo, 500)
        yield f'street-{i}', la, lo, f'''[out:json][timeout:120];
way["highway"~"^({'|'.join(sorted(DRIVE))})$"]["name"~"{rx}",i]({s})->.s;
(.s; way["building"](around.s:80); node["natural"="tree"](around.s:60); way["highway"](around.s:60);)->.w;
.w out tags geom;
relation["building"](around.s:80); out geom({s});'''
    for i, kind, la, lo in BANKS:
        s = '%.6f,%.6f,%.6f,%.6f' % bbox(la, lo, 500)
        yield f'bank-{i}', la, lo, f'''[out:json][timeout:120];
(way["natural"="water"]({s}); way["waterway"~"^(riverbank|dock)$"]({s}); way["building"]({s}); way["highway"]({s}); node["natural"="tree"]({s});)->.w;
.w out tags geom;'''
        # (The great rivers and the buildings with courts are relations: their parts inside the square.)
        yield f'bankrel-{i}', la, lo, f'[out:json][timeout:120];\n(relation["natural"="water"]({s}); relation["building"]({s});); out geom({s});'
    for i, la, lo, half in MARINAS:
        s = '%.6f,%.6f,%.6f,%.6f' % bbox(la, lo, half)
        yield f'marina-{i}', la, lo, f'[out:json][timeout:120];\n(way["man_made"="pier"]({s}); way["leisure"="marina"]({s});); out tags geom;'
    for i, la, lo in STOPS:
        s = '%.6f,%.6f,%.6f,%.6f' % bbox(la, lo, 2500)
        yield f'stops-{i}', la, lo, f'''[out:json][timeout:120];
(node["railway"~"^(tram_stop|station|halt)$"]({s}); way["railway"="platform"]({s}); way["public_transport"="platform"]({s});); out tags geom;'''


def fetch():
    DATA.mkdir(exist_ok=True)
    for name, la, lo, q in jobs():
        f = DATA / f'{name}.json'
        if f.exists() and f.stat().st_size > 200:
            continue
        body = urllib.parse.urlencode({'data': q}).encode()
        for attempt in range(4):
            try:
                req = urllib.request.Request(URL, data=body, headers={'User-Agent': 'city-layout-study/1.0'})
                with urllib.request.urlopen(req, timeout=180) as r:
                    raw = r.read()
                d = json.loads(raw)
                d['centre'] = [la, lo]
                f.write_text(json.dumps(d))
                print(name, len(d['elements']), 'elements', round(len(raw) / 1e6, 2), 'MB', flush=True)
                time.sleep(1.5)
                break
            except Exception as e:  # a busy server: wait and try again
                print(name, 'failed:', str(e)[:120], flush=True)
                time.sleep(15 * (attempt + 1))


def load(name):
    """A place's ways as (tags, points in metres, id) and its nodes as (tags, point); a relation's members share its id."""
    d = json.loads((DATA / f'{name}.json').read_text())
    more = DATA / f"{name.replace('bank-', 'bankrel-')}.json"
    if name.startswith('bank-') and more.exists():
        d['elements'] += json.loads(more.read_text())['elements']
    la0, lo0 = d['centre']
    kx, ky = 111320.0 * math.cos(math.radians(la0)), 110574.0
    P = lambda g: ((g['lon'] - lo0) * kx, (g['lat'] - la0) * ky)
    ways, nodes = [], []
    for e in d['elements']:
        t = e.get('tags', {})
        if e['type'] == 'node':
            nodes.append((t, P(e)))
        elif e['type'] == 'way' and e.get('geometry'):
            c = [P(g) for g in e['geometry'] if g]
            if len(c) >= 2:
                ways.append((t, c, e['id']))
        elif e['type'] == 'relation':
            for m in e.get('members', []):
                if m.get('type') != 'way' or not m.get('geometry'):
                    continue
                run = []
                for g in m['geometry'] + [None]:
                    if g is None:
                        if len(run) >= 2:
                            ways.append((t, run, -e['id']))
                        run = []
                    else:
                        run.append(P(g))
    return ways, nodes


class Hits:
    """Lines to shoot at: the first one a ray meets, and how far off."""
    def __init__(self, lines):
        self.g = [l for l, _ in lines]
        self.k = [k for _, k in lines]
        self.t = STRtree(self.g) if self.g else None

    def first(self, x, y, nx, ny, reach):
        if not self.t or reach <= 0:
            return None
        ray, p, best = LineString([(x, y), (x + nx * reach, y + ny * reach)]), Point(x, y), None
        for i in self.t.query(ray):
            g = self.g[i]
            if ray.intersects(g):
                d = p.distance(ray.intersection(g))
                if best is None or d < best[0]:
                    best = (d, self.k[i])
        return best

    def crossing(self, a, b):
        if not self.t:
            return set()
        seg = LineString([a, b])
        return {self.k[i] for i in self.t.query(seg) if seg.intersects(self.g[i])}


def med(v):
    return statistics.median(v) if v else None


def q(v, p):
    if not v:
        return None
    s = sorted(v)
    return s[min(len(s) - 1, max(0, int(round(p * (len(s) - 1)))))]


def r1(v, n=1):
    return None if v is None else round(v, n)


def qs(v, n=1):
    return None if not v else [r1(q(v, 0.25), n), r1(med(v), n), r1(q(v, 0.75), n)]


def walk(c, step):
    """Points along a line every `step` metres with the way it runs there."""
    L = LineString(c)
    out, s = [], step / 2
    while s < L.length - 0.5:
        a, b = L.interpolate(max(0, s - 0.5)), L.interpolate(min(L.length, s + 0.5))
        d = math.hypot(b.x - a.x, b.y - a.y) or 1
        p = L.interpolate(s)
        out.append((p.x, p.y, (b.x - a.x) / d, (b.y - a.y) / d, s))
        s += step
    return out


def extent(coords, ux, uy):
    v = [x * ux + y * uy for x, y in coords]
    return max(v) - min(v)


def runs(seq, step):
    """Fronts along a side: stretches of one building (None: no front), in metres; the first and the last left out."""
    out, cur, n = [], object(), 0
    for k in seq + [object()]:
        if k is cur or (k == cur and k is not None):
            n += 1
        else:
            if n:
                out.append((cur, n * step))
            cur, n = k, 1
    return out[1:-1]


def street(place, ways, nodes):
    rx = re.compile(place[2], re.I)
    named = [(t, c, i) for t, c, i in ways if t.get('highway') in DRIVE and rx.search(t.get('name', ''))]
    bc = {}
    for t, c, i in ways:
        if 'building' in t:
            bc.setdefault(i, []).extend(c)
    blds = Hits([(LineString(c), i) for t, c, i in ways if 'building' in t])
    roads = Hits([(LineString(c), i) for t, c, i in ways if t.get('highway') in DRIVE])
    walks = Hits([(LineString(c), i) for t, c, i in ways if t.get('highway') in WALK and t.get('footway') not in ('sidewalk', 'crossing')])
    mine = {i for _, _, i in named}
    widths, fronts, depths, built, lanes, twins, middle, secs = [], [], [], [0, 0], [], [], [0, 0], []
    for t, c, i in named:
        pts = walk(c, 2)
        hit = {1: [], -1: []}
        for x, y, ux, uy, s in pts:
            for sg in (1, -1):
                hit[sg].append(blds.first(x, y, -uy * sg, ux * sg, 120))
        for sg in (1, -1):
            ds = [h[0] for h in hit[sg] if h]
            m = med(ds) if len(ds) >= 10 else None
            hit[sg] = [(h if (h and m is not None and h[0] <= m * 1.3 + 4) else None) for h in hit[sg]]
            built[0] += sum(1 for h in hit[sg] if h)
            built[1] += len(hit[sg])
            for k, l in runs([h[1] if h else None for h in hit[sg]], 2):
                if k is not None:
                    fronts.append(l)
        for n, (x, y, ux, uy, s) in enumerate(pts):
            a, b = hit[1][n], hit[-1][n]
            if not a or not b:
                continue
            w = a[0] + b[0]
            widths.append(w)
            for h in (a, b):
                if n % 5 == 0:
                    depths.append(extent(bc[h[1]], -uy, ux))
            if n % 5 == 0:
                A, B = (x - uy * a[0], y + ux * a[0]), (x + uy * b[0], y - ux * b[0])
                cross = roads.crossing(A, B)
                lanes.append(len(cross))
                twins.append(len(cross & mine))
                cx, cy = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2
                third = ((cx - uy * w / 6, cy + ux * w / 6), (cx + uy * w / 6, cy - ux * w / 6))
                middle[1] += 1
                middle[0] += 1 if walks.crossing(*third) else 0
            secs.append((x, y, -uy, ux, (a[0] - b[0]) / 2, w))
    if len(widths) < 40:
        return None
    W = med(widths)
    res = {'kind': place[1], 'length': round(len(widths) * 2 / max(1, med(twins) or 1)), 'width': qs(widths), 'front': qs(fronts), 'depth': qs(depths),
           'built': r1(100 * built[0] / max(1, built[1]), 0), 'roads_across': med(lanes), 'own_lines': med(twins),
           'walk_in_middle': r1(100 * middle[0] / max(1, middle[1]), 0)}
    # Trees between the fronts: how far from the middle, how far apart in their row, how many rows.
    good = [s for s in secs if s[5] <= W * 1.35]
    trees = [xy for t, xy in nodes if t.get('natural') == 'tree']
    if good and trees:
        st = STRtree([Point(s[0], s[1]) for s in good])
        offs = []
        for x, y in trees:
            s = good[st.nearest(Point(x, y))]
            if math.hypot(x - s[0], y - s[1]) > s[5]:
                continue
            o = (x - s[0]) * s[2] + (y - s[1]) * s[3] - s[4]
            if abs(o) < s[5] / 2:
                offs.append((o, x, y, s[5]))
        if len(offs) >= 15:
            gaps = []
            for o, x, y, w in offs:
                d = [math.hypot(x - x2, y - y2) for o2, x2, y2, _ in offs if (x2, y2) != (x, y) and abs(o2 - o) <= 1.5]
                if d:
                    gaps.append(min(d))
            per100 = len(offs) / max(1, res['length']) * 100
            res['trees'] = {'count': len(offs), 'per_100m': r1(per100), 'apart': qs(gaps), 'rows': r1(per100 * (med(gaps) or 0) / 100),
                            'from_middle': qs([abs(o) for o, *_ in offs]), 'from_middle_share': qs([abs(o) / (w / 2) for o, _, _, w in offs], 2)}
    return res


def bank(place, ways, nodes, half=400):
    inner = box(-half, -half, half, half)
    water = []
    for t, c, i in ways:
        if t.get('natural') == 'water' or t.get('waterway') in ('riverbank', 'dock'):
            g = LineString(c).intersection(inner)
            for l in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])):
                if l.geom_type == 'LineString' and l.length >= 150:
                    water.append(l)
    bc = {}
    for t, c, i in ways:
        if 'building' in t:
            bc.setdefault(i, []).extend(c)
    edge = Hits([(l, 0) for l in water])
    blds = Hits([(LineString(c), i) for t, c, i in ways if 'building' in t])
    roads = Hits([(LineString(c), i) for t, c, i in ways if t.get('highway') in DRIVE - {'pedestrian'}])
    walks = Hits([(LineString(c), i) for t, c, i in ways if t.get('highway') in WALK])
    dist, road, walkd, fronts, depths, secs, all_n, with_road, with_walk, longs = [], [], [], [], [], [], 0, 0, 0, {}
    for l in water:
        seq = []
        for x, y, ux, uy, s in walk(list(l.coords), 5):
            all_n += 1
            found = []
            for sg in (1, -1):
                nx, ny = -uy * sg, ux * sg
                x0, y0 = x + nx * 0.7, y + ny * 0.7
                b = blds.first(x0, y0, nx, ny, 250)
                if not b:
                    continue
                w = edge.first(x0, y0, nx, ny, b[0])
                if not w:
                    found.append((b, nx, ny, x0, y0))
            if len(found) != 1:
                seq.append(None)
                continue
            b, nx, ny, x0, y0 = found[0]
            dist.append(b[0])
            seq.append(b[1])
            depths.append(extent(bc[b[1]], nx, ny))
            longs[b[1]] = extent(bc[b[1]], -ny, nx)
            r = roads.first(x0, y0, nx, ny, b[0])
            w = walks.first(x0, y0, nx, ny, b[0])
            if r:
                road.append(r[0]); with_road += 1
            if w:
                walkd.append(w[0]); with_walk += 1
            secs.append((x, y, nx, ny, b[0]))
        fronts += [l2 for k, l2 in runs(seq, 5) if k is not None]
    if len(dist) < 30:
        return None
    res = {'kind': place[1], 'bank': all_n * 5, 'measured': len(dist) * 5, 'to_fronts': qs(dist), 'road_between': r1(100 * with_road / len(dist), 0),
           'to_road': qs(road), 'walk_between': r1(100 * with_walk / len(dist), 0), 'to_walk': qs(walkd), 'front': qs(fronts, 0), 'depth': qs(depths, 0), 'long': qs(list(longs.values()), 0)}
    trees = [xy for t, xy in nodes if t.get('natural') == 'tree']
    if trees:
        st = STRtree([Point(s[0], s[1]) for s in secs])
        offs = []
        for x, y in trees:
            s = secs[st.nearest(Point(x, y))]
            o = (x - s[0]) * s[2] + (y - s[1]) * s[3]
            if math.hypot(x - s[0], y - s[1]) <= s[4] + 5 and 0 <= o <= s[4]:
                offs.append(o)
        if len(offs) >= 15:
            res['trees'] = {'per_100m': r1(len(offs) / (len(dist) * 5) * 100), 'from_water': qs(offs)}
    return res


def marina(place, ways):
    piers = []
    for t, c, i in ways:
        if t.get('man_made') != 'pier':
            continue
        if c[0] == c[-1] and len(c) >= 4:
            m = MultiPoint(c).minimum_rotated_rectangle
            if m.geom_type != 'Polygon':
                continue
            p = list(m.exterior.coords)
            e = [(math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]), k) for k in range(2)]
            (ln, k), (wd, _) = max(e), min(e)
            a, b = p[k], p[k + 1]
            off = ((p[k + 2][0] - p[k + 1][0]) / 2, (p[k + 2][1] - p[k + 1][1]) / 2)
            piers.append({'len': ln, 'wide': wd, 'a': (a[0] + off[0], a[1] + off[1]), 'b': (b[0] + off[0], b[1] + off[1])})
        else:
            # a line: its straight stretch from end to end
            ln = LineString(c).length
            piers.append({'len': ln, 'wide': None, 'a': c[0], 'b': c[-1], 'bent': math.hypot(c[-1][0] - c[0][0], c[-1][1] - c[0][1]) < ln * 0.9})
    main = [p for p in piers if p['len'] >= 40 and not p.get('bent')]
    small = [p for p in piers if p['len'] < 25]
    apart = []
    for p in main:
        ax, ay = p['a']; bx, by = p['b']
        L = math.hypot(bx - ax, by - ay) or 1
        ux, uy = (bx - ax) / L, (by - ay) / L
        best = None
        for o in main:
            if o is p:
                continue
            ox, oy = (o['a'][0] + o['b'][0]) / 2, (o['a'][1] + o['b'][1]) / 2
            oL = math.hypot(o['b'][0] - o['a'][0], o['b'][1] - o['a'][1]) or 1
            if abs(((o['b'][0] - o['a'][0]) * ux + (o['b'][1] - o['a'][1]) * uy) / oL) < 0.94:
                continue
            al = (ox - ax) * ux + (oy - ay) * uy
            ac = abs((ox - ax) * -uy + (oy - ay) * ux)
            if -0.25 * L <= al <= 1.25 * L and 6 < ac < 200 and (best is None or ac < best):
                best = ac
        if best:
            apart.append(best)
    if len(main) < 5:
        return None
    return {'piers': len(piers), 'main': len(main), 'main_len': qs([p['len'] for p in main], 0), 'main_wide': qs([p['wide'] for p in main if p['wide']]),
            'apart': qs(apart, 0), 'fingers': len(small), 'finger_len': qs([p['len'] for p in small]), 'fingers_a_main': r1(len(small) / len(main)),
            'finger_every': r1(2 * sum(p['len'] for p in main) / len(small)) if len(small) >= 20 else None}


def stops(place, ways, nodes):
    kinds = {'tram': [], 'metro': [], 'train': []}
    for t, xy in nodes:
        r = t.get('railway')
        k = 'tram' if r == 'tram_stop' else 'metro' if (t.get('station') == 'subway' or t.get('subway') == 'yes') else 'train' if r in ('station', 'halt') else None
        if k == 'train' and t.get('station') in ('light_rail', 'funicular', 'monorail'):
            k = None
        if k:
            kinds[k].append((t.get('name', ''), xy))
    res = {}
    for k, v in kinds.items():
        # one stop for all the points of one name within 150 m
        groups = []
        for name, (x, y) in v:
            for g in groups:
                if g[0] == name and math.hypot(g[1] / g[3] - x, g[2] / g[3] - y) < 150:
                    g[1] += x; g[2] += y; g[3] += 1
                    break
            else:
                groups.append([name, x, y, 1])
        pts = [(g[1] / g[3], g[2] / g[3]) for g in groups]
        near = [min(math.hypot(x - x2, y - y2) for x2, y2 in pts if (x2, y2) != (x, y)) for x, y in pts] if len(pts) >= 5 else []
        res[k] = {'stops': len(pts), 'to_nearest': qs(near, 0)}
    plat = {'tram': [], 'metro': [], 'train': []}
    wide = {'tram': [], 'metro': [], 'train': []}
    tree = {k: (STRtree([Point(p) for _, p in v]) if v else None) for k, v in kinds.items()}
    for t, c, i in ways:
        if t.get('railway') != 'platform' and t.get('public_transport') != 'platform':
            continue
        if t.get('bus') == 'yes' or t.get('highway') == 'bus_stop':
            continue
        k = 'tram' if t.get('tram') == 'yes' else 'metro' if t.get('subway') == 'yes' else 'train' if t.get('train') == 'yes' else None
        mid = Point(sum(x for x, _ in c) / len(c), sum(y for _, y in c) / len(c))
        if not k:
            best = None
            for kk, tr in tree.items():
                if tr:
                    d = mid.distance(tr.geometries[tr.nearest(mid)])
                    if d < 120 and (best is None or d < best[0]):
                        best = (d, kk)
            k = best[1] if best else None
        if not k:
            continue
        if c[0] == c[-1] and len(c) >= 4:
            m = MultiPoint(c).minimum_rotated_rectangle
            if m.geom_type != 'Polygon':
                continue
            p = list(m.exterior.coords)
            e = sorted(math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]) for j in range(2))
            plat[k].append(e[1]); wide[k].append(e[0])
        else:
            plat[k].append(LineString(c).length)
    for k in plat:
        res[k]['platforms'] = len(plat[k])
        res[k]['platform_len'] = qs(plat[k], 0)
        res[k]['platform_wide'] = qs(wide[k])
    return res


def across(rows, key, sub=None, n=1):
    """The places' middles of one number: quarter, middle, three quarters, and how many places."""
    v = []
    for r in rows:
        x = r.get(key) if sub is None else (r.get(key) or {}).get(sub)
        if isinstance(x, list):
            x = x[1]
        if x is not None:
            v.append(x)
    return {'places': len(v), 'q': qs(v, n)}


def measure():
    out = {'streets': {}, 'banks': {}, 'marinas': {}, 'stops': {}, 'summary': {}}
    for p in STREETS:
        try:
            r = street(p, *load(f'street-{p[0]}'))
        except FileNotFoundError:
            r = None
        if r:
            out['streets'][p[0]] = r
            print(p[0], r['kind'], 'width', r['width'], 'front', r['front'], 'depth', r['depth'], 'built', r['built'], 'lines', r['own_lines'], 'walk mid', r['walk_in_middle'], 'trees', r.get('trees'), flush=True)
        else:
            print(p[0], 'nothing', flush=True)
    for p in BANKS:
        try:
            r = bank(p, *load(f'bank-{p[0]}'))
        except FileNotFoundError:
            r = None
        if r:
            out['banks'][p[0]] = r
            print(p[0], r, flush=True)
        else:
            print(p[0], 'nothing', flush=True)
    for p in MARINAS:
        try:
            r = marina(p, load(f'marina-{p[0]}')[0])
        except FileNotFoundError:
            r = None
        if r:
            out['marinas'][p[0]] = r
            print(p[0], r, flush=True)
        else:
            print(p[0], 'nothing', flush=True)
    for p in STOPS:
        try:
            r = stops(p, *load(f'stops-{p[0]}'))
        except FileNotFoundError:
            continue
        out['stops'][p[0]] = r
        print(p[0], r, flush=True)
    S = out['summary']
    for kind in ('boulevard', 'main'):
        rows = [r for r in out['streets'].values() if r['kind'] == kind]
        S[kind] = {k: across(rows, k) for k in ('width', 'front', 'depth', 'built', 'own_lines', 'walk_in_middle')}
        for k in ('per_100m', 'apart', 'rows', 'from_middle', 'from_middle_share'):
            S[kind]['trees_' + k] = across([r['trees'] for r in rows if r.get('trees')], k, n=2)
    for kind in ('river', 'quay'):
        rows = [r for r in out['banks'].values() if r['kind'] == kind]
        S[kind] = {k: across(rows, k) for k in ('to_fronts', 'road_between', 'to_road', 'walk_between', 'to_walk', 'front', 'depth', 'long')}
        S[kind]['trees_per_100m'] = across([r['trees'] for r in rows if r.get('trees')], 'per_100m')
        S[kind]['trees_from_water'] = across([r['trees'] for r in rows if r.get('trees')], 'from_water')
    rows = list(out['marinas'].values())
    S['marina'] = {k: across(rows, k) for k in ('main_len', 'main_wide', 'apart', 'finger_len', 'finger_every')}
    for k in ('tram', 'metro', 'train'):
        rows = [r[k] for r in out['stops'].values()]
        S[k] = {x: across(rows, x, n=0 if x != 'platform_wide' else 1) for x in ('to_nearest', 'platform_len', 'platform_wide')}
    (HERE / 'strips.json').write_text(json.dumps(out, indent=1))
    print(json.dumps(S, indent=1))


if __name__ == '__main__':
    fetch() if sys.argv[1:] == ['fetch'] else measure()
