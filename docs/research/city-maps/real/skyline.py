"""Real skylines: how tall the buildings of a centre of towers are, and where the tall ones stand.

python3 skyline.py fetch   [data folder]
python3 skyline.py measure [data folder] [skylines.json]
python3 skyline.py draw    [data folder] [skylines.json] [out folder: the design's figure 16 is written there]

Data © OpenStreetMap contributors, Open Database Licence. Only numbers and pictures with that credit are kept.
A height is the mapped height; where only floors are mapped, 3.5 m a floor (said in the numbers as `from_floors`).
"""
import json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path

here = Path(__file__).parent
mode = sys.argv[1] if len(sys.argv) > 1 else 'measure'
data = Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'data'
nump = Path(sys.argv[3]) if len(sys.argv) > 3 else here / 'skylines.json'
outd = Path(sys.argv[4]) if len(sys.argv) > 4 else here / 'out'
URL = 'https://overpass.openstreetmap.fr/api/interpreter'
FLOOR = 3.5

# id, name, south, west, north, east; the side the skyline is seen from ('W': from the west, looking east)
PLACES = [
    ('manhattan', 'New York: Manhattan below Central Park', 40.6995, -74.0200, 40.7690, -73.9680, 'W'),
    ('chicago', 'Chicago: the Loop and the Near North Side', 41.8650, -87.6480, 41.9050, -87.6100, 'E'),
]


def query(b):
    s = '%.6f,%.6f,%.6f,%.6f' % b
    return f'''[out:json][timeout:240];
(
  way["building"]({s});
  way["building:part"]({s});
  way["natural"~"^(water|coastline)$"]({s});
);
out tags geom;
(
  relation["building"]({s});
  relation["natural"="water"]({s});
);
out geom;'''


def fetch():
    data.mkdir(parents=True, exist_ok=True)
    for i, name, s, w, n, e, side in PLACES:
        f = data / f'sky_{i}.json'
        if f.exists() and f.stat().st_size > 2000:
            continue
        body = urllib.parse.urlencode({'data': query((s, w, n, e))}).encode()
        for attempt in range(4):
            try:
                req = urllib.request.Request(URL, data=body, headers={'User-Agent': 'city-layout-study/1.0'})
                with urllib.request.urlopen(req, timeout=400) as r:
                    raw = r.read()
                d = json.loads(raw)
                d['bbox'] = (s, w, n, e)
                f.write_text(json.dumps(d))
                print(i, len(d['elements']), 'elements', round(len(raw) / 1e6, 2), 'MB', flush=True)
                break
            except Exception as ex:  # a busy server: wait and try again
                print(i, 'failed:', str(ex)[:120], flush=True)
                time.sleep(20 * (attempt + 1))
        time.sleep(5)
    print('done', flush=True)


def _num(v):
    try:
        return float(str(v).replace('m', '').strip().split(' ')[0].split(';')[0].replace(',', '.'))
    except ValueError:
        return None


def load(i):
    """The buildings with a footprint and a height (None where neither height nor floors are mapped). A tower mapped
    in parts takes the height of its tallest part."""
    from shapely.geometry import Polygon
    from shapely.strtree import STRtree
    from osmload import Sample
    f = data / f'sky_{i}.json'
    S = Sample(f)
    kx, ky = 111320.0 * math.cos(math.radians(S.lat0)), 110574.0
    parts, ph = [], []
    for el in json.loads(f.read_text())['elements']:
        t = el.get('tags') or {}
        if el['type'] != 'way' or 'building:part' not in t or t['building:part'] == 'no':
            continue
        h = _num(t['height']) if 'height' in t else None
        if h is None and 'building:levels' in t:
            lv = _num(t['building:levels'])
            h = lv * FLOOR if lv else None
        g = [((p['lon'] - S.lon0) * kx, (p['lat'] - S.lat0) * ky) for p in el.get('geometry') or []]
        if h is None or not (2 <= h <= 900) or len(g) < 4 or g[0] != g[-1]:
            continue
        parts.append(Polygon(g).buffer(0).representative_point())
        ph.append(h)
    tree = STRtree(parts) if parts else None
    B = []
    for b in S.buildings:
        h, src = b['height'], 'height'
        if h is None and b['levels']:
            h, src = b['levels'] * FLOOR, 'floors'
        if h is not None and not (2 <= h <= 900):
            h = None
        if tree is not None:
            inside = tree.query(b['g'], predicate='contains')
            if len(inside):
                top = max(ph[k] for k in inside)
                if h is None or top > h:
                    h, src = top, 'parts'
        c = b['g'].centroid
        B.append({'g': b['g'], 'a': b['g'].area, 'h': h, 'src': src if h is not None else None, 'x': c.x, 'y': c.y})
    return S, B


def measure():
    import numpy as np
    out = {}
    for i, name, s, w, n, e, side in PLACES:
        if not (data / f'sky_{i}.json').exists():
            continue
        S, B = load(i)
        main = [b for b in B if b['a'] >= 30]
        known = [b for b in main if b['h'] is not None]
        H = np.array([b['h'] for b in known])
        A = np.array([b['a'] for b in known])
        land = S.square.area
        sea = S.sea()
        if sea is not None:
            land -= sea.intersection(S.square).area
        for g in S.water:
            land -= g.intersection(S.square).area
        r = {'name': name, 'km2': round(S.square.area / 1e6, 1), 'land_km2': round(land / 1e6, 1), 'buildings': len(main),
             'height_known_pct': round(100 * len(known) / max(1, len(main)), 1),
             'from_floors_pct': round(100 * sum(1 for b in known if b['src'] == 'floors') / max(1, len(known)), 1)}
        for q in (10, 50, 75, 90, 99):
            r[f'h_p{q}'] = round(float(np.percentile(H, q)), 1)
        r['h_max'] = round(float(H.max()))
        r['over'] = {str(t): int((H >= t).sum()) for t in (50, 100, 150, 200, 300)}
        r['over_per_km2'] = {str(t): round(float((H >= t).sum() / (land / 1e6)), 1) for t in (50, 100, 150, 200)}
        vol = H * A
        order = np.argsort(-H)
        top = order[:max(1, len(H) // 10)]
        r['tallest_tenth_volume_pct'] = round(float(100 * vol[top].sum() / vol.sum()), 1)
        r['tallest_tenth_ground_pct'] = round(float(100 * A[top].sum() / A.sum()), 1)
        # the bigger the footprint, the taller: the usual footprint of low, mid and tall buildings
        r['footprint_by_height'] = {k: round(float(np.median(A[m]))) for k, m in (('under_30', H < 30), ('30_100', (H >= 30) & (H < 100)), ('100_200', (H >= 100) & (H < 200)), ('over_200', H >= 200)) if m.sum() >= 5}
        # where the tall ones stand: cells of 250 m; a "peak" cell holds a building of 150 m or more
        XY = np.array([[b['x'], b['y']] for b in known])
        cx, cy = ((XY[:, 0] + S.hx) // 250).astype(int), ((XY[:, 1] + S.hy) // 250).astype(int)
        cells = {}
        for k in range(len(H)):
            cells.setdefault((cx[k], cy[k]), []).append(H[k])
        tall = [c for c, v in cells.items() if max(v) >= 150]
        r['cells_250m'] = len(cells)
        r['cells_with_150m'] = len(tall)
        r['cells_with_150m_pct'] = round(100 * len(tall) / max(1, len(cells)), 1)
        # inside the tower cells most buildings are still low
        inpeak = np.array([h for c in tall for h in cells[c]])
        if len(inpeak):
            r['in_tower_cells'] = {'buildings': int(len(inpeak)), 'h_p50': round(float(np.percentile(inpeak, 50)), 1), 'h_p90': round(float(np.percentile(inpeak, 90)), 1),
                                   'under_30m_pct': round(float(100 * (inpeak < 30).mean()), 1), 'over_150m_pct': round(float(100 * (inpeak >= 150).mean()), 1)}
        # how fast the heights fall away from the towers: the 90th percentile height by distance to the nearest 200 m tower
        T = XY[H >= 200]
        if len(T) >= 3:
            d = np.sqrt(((XY[:, None, :] - T[None, :, :]) ** 2).sum(2))
            d[d < 1] = 1e9
            dn = d.min(1)
            fall = {}
            for lo, hi in ((0, 150), (150, 300), (300, 600), (600, 1000), (1000, 2000)):
                m = (dn >= lo) & (dn < hi)
                if m.sum() >= 20:
                    fall[f'{lo}_{hi}'] = {'h_p50': round(float(np.percentile(H[m], 50)), 1), 'h_p90': round(float(np.percentile(H[m], 90)), 1)}
            r['by_distance_from_200m_tower'] = fall
            # towers beside towers: from each 150 m building to the nearest other one
            T2 = XY[H >= 150]
            d2 = np.sqrt(((T2[:, None, :] - T2[None, :, :]) ** 2).sum(2))
            d2[d2 < 1] = 1e9
            r['tower_to_tower_m'] = {'p50': round(float(np.percentile(d2.min(1), 50))), 'p90': round(float(np.percentile(d2.min(1), 90)))}
        out[i] = r
        print(i, json.dumps(r, ensure_ascii=False), flush=True)
    nump.write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print('written', nump)


def draw():
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    nums = json.loads(nump.read_text())
    K = 2
    FD = '/usr/share/fonts/opentype/inter/'
    font = lambda w, s: ImageFont.truetype(f'{FD}Inter-{w}.otf', int(s * K))
    BG, CARD, INK, SOFT, LINE, WATER, GROUND = '#f3f1ed', '#ffffff', '#1f1d1b', '#6b6660', '#ddd8d0', '#a8cbe3', '#f6f3ee'
    STEPS = [(0, '#e4ded3'), (15, '#f1d9a7'), (30, '#f0b96b'), (60, '#e58a43'), (100, '#cf5a36'), (150, '#a0303f'), (200, '#63204c'), (300, '#2b1338')]
    UNKNOWN = '#c9c5be'

    def colour(h):
        if h is None:
            return UNKNOWN
        c = STEPS[0][1]
        for t, col in STEPS:
            if h >= t:
                c = col
        return c

    pad, gap, head = 28, 20, 92
    mapw, skyw, panel_h, sky_h = 520, 1180, 600, 250
    Wd = pad * 2 + mapw + gap + skyw
    Hd = head + len(PLACES) * (panel_h + gap) + 44
    im = Image.new('RGB', (Wd * K, Hd * K), BG)
    d = ImageDraw.Draw(im)
    d.text((pad * K, 24 * K), 'Real skylines: how tall, and where the tall ones stand', font=font('Bold', 23), fill=INK)
    d.text((pad * K, 56 * K), 'Left: every building coloured by its height. Right: the same buildings seen from the side, both cities at one scale and the heights not stretched.', font=font('Regular', 13.5), fill=SOFT)
    fT, fN, fS = font('SemiBold', 13.5), font('Regular', 11.5), font('Regular', 9.5)
    loaded = {i: load(i) for i, *_ in PLACES if i in nums}
    m_per_px = max(2 * S.hy for S, B in loaded.values()) / (skyw - 90) / K  # one scale for all
    y = head
    for i, name, s, w, n, e, side in PLACES:
        if i not in nums:
            continue
        r = nums[i]
        S, B = loaded[i]
        d.rectangle([pad * K - 1, y * K - 1, (Wd - pad) * K, (y + panel_h) * K], fill=CARD, outline=LINE)
        # ---- the map
        sc = min(mapw / (2 * S.hx), panel_h / (2 * S.hy))
        mw, mh = int(2 * S.hx * sc * K), int(2 * S.hy * sc * K)
        tile = Image.new('RGB', (mw, mh), GROUND)
        td = ImageDraw.Draw(tile)
        X = lambda p: ((p[0] + S.hx) * sc * K, (S.hy - p[1]) * sc * K)
        sea = S.sea()
        for g in ([sea] if sea is not None else []) + S.water:
            for p in (g.geoms if hasattr(g, 'geoms') else [g]):
                if p.geom_type == 'Polygon':
                    td.polygon([X(c) for c in p.exterior.coords], fill=WATER)
        for b in sorted(B, key=lambda b: b['h'] or 0):
            for p in (b['g'].geoms if hasattr(b['g'], 'geoms') else [b['g']]):
                td.polygon([X(c) for c in p.exterior.coords], fill=colour(b['h']))
        im.paste(tile, (pad * K + (mapw * K - mw) // 2, y * K + (panel_h * K - mh) // 2))
        d = ImageDraw.Draw(im)
        # ---- the side view: seen from the west (north to the left) or from the east (north to the right); true heights
        x0 = (pad + mapw + gap) * K
        d.text((x0, (y + 14) * K), name, font=fT, fill=INK)
        top = (y + 44) * K
        base = top + (sky_h - 40) * K
        d.rectangle([x0, top, x0 + (skyw - 16) * K, top + sky_h * K], fill='#fbfaf7')
        right = x0 + (skyw - 70) * K
        for t in (100, 200, 300, 400, 500):
            yy = base - t / m_per_px
            d.line([x0 + 14 * K, yy, right, yy], fill='#e6e1d8', width=1)
            d.text((right + 6 * K, yy - 6 * K), f'{t} m', font=fS, fill=SOFT)
        known = [b for b in B if b['h'] is not None and b['a'] >= 30]
        depth = (lambda b: -b['x']) if side == 'W' else (lambda b: b['x'])  # far ones first
        xs = [b['x'] for b in known]
        lo, hi = min(xs), max(xs)
        for b in sorted(known, key=depth):
            y0, y1 = b['g'].bounds[1], b['g'].bounds[3]
            u0, u1 = ((S.hy - y1), (S.hy - y0)) if side == 'W' else ((y0 + S.hy), (y1 + S.hy))
            px0, px1 = x0 + 14 * K + u0 / m_per_px, x0 + 14 * K + u1 / m_per_px
            t = (b['x'] - lo) / max(1, hi - lo)
            near = t if side == 'E' else 1 - t  # 1 = nearest to the eye
            g = int(205 - 150 * near)
            d.rectangle([px0, base - b['h'] / m_per_px, max(px1, px0 + 1), base], fill=(g, g - 4, g - 10))
        d.line([x0 + 14 * K, base, right, base], fill=INK, width=K)
        kmpx = 1000 / m_per_px
        d.rectangle([x0 + 14 * K, base + 14 * K, x0 + 14 * K + kmpx, base + 17 * K], fill=INK)
        d.text((x0 + 14 * K + kmpx + 6 * K, base + 9 * K), '1 km', font=fS, fill=INK)
        note = 'seen from the west: north to the left' if side == 'W' else 'seen from the east: north to the right'
        d.text((right - d.textlength(note, font=fS), base + 9 * K), note, font=fS, fill=SOFT)
        # ---- the words
        o, tc = r['over'], r.get('in_tower_cells', {})
        fb = r['footprint_by_height']
        lines = [
            f"{r['buildings']:,} buildings on {r['land_km2']} km² of land; a height is mapped for {round(r['height_known_pct'])} % of them.",
            f"Half are under {round(r['h_p50'])} m, nine in ten under {round(r['h_p90'])} m; the tallest is {r['h_max']} m.",
            f"Over 100 m: {o['100']} · over 150 m: {o['150']} · over 200 m: {o['200']} · over 300 m: {o['300']}.",
            f"The tallest tenth of the buildings stands on {round(r['tallest_tenth_ground_pct'])} % of the built ground and holds {round(r['tallest_tenth_volume_pct'])} % of the building volume.",
            f"A building of 150 m or more stands in {round(r['cells_with_150m_pct'])} % of the 250 m squares; even in those squares {round(tc.get('under_30m_pct', 0))} % of the buildings are under 30 m.",
            f"From one tower of 150 m or more to the next: {r.get('tower_to_tower_m', {}).get('p50', '?')} m.",
            'The taller, the larger on the ground. Usual footprint: ' + ' · '.join(f"{lab} {fb[k]:,} m²" for k, lab in (('under_30', 'under 30 m:'), ('30_100', '30 to 100 m:'), ('100_200', '100 to 200 m:'), ('over_200', 'over 200 m:')) if k in fb) + '.',
        ]
        fall = r.get('by_distance_from_200m_tower')
        if fall:
            lines.append('Heights fall away fast. Nine in ten buildings are under: ' + ' · '.join(f"{round(v['h_p90'])} m ({k.split('_')[0]} to {k.split('_')[1]} m from a 200 m tower)" for k, v in list(fall.items())[:3]) + ',')
            lines.append('    ' + ' · '.join(f"{round(v['h_p90'])} m ({k.split('_')[0]} to {k.split('_')[1]} m)" for k, v in list(fall.items())[3:]) + '.')
        for q, l in enumerate(lines):
            d.text((x0, top + (sky_h + 16 + 17 * q) * K), l, font=fN, fill=INK)
        y += panel_h + gap
        print(name, flush=True)
    # the key
    kx, ky = pad * K, (Hd - 34) * K
    for t, col in STEPS:
        d.rectangle([kx, ky, kx + 16 * K, ky + 11 * K], fill=col)
        lab = f'{t} m +' if t else 'under 15 m'
        d.text((kx + 21 * K, ky - 1 * K), lab, font=fS, fill=INK)
        kx += (21 + 8) * K + int(d.textlength(lab, font=fS)) + 6 * K
    d.rectangle([kx, ky, kx + 16 * K, ky + 11 * K], fill=UNKNOWN)
    d.text((kx + 21 * K, ky - 1 * K), 'height not mapped', font=fS, fill=INK)
    d.text(((Wd - pad) * K - d.textlength('Map data © OpenStreetMap contributors.', font=fN), ky - 2 * K), 'Map data © OpenStreetMap contributors.', font=fN, fill=SOFT)
    w, h = im.size
    im = im.resize((1800, round(h * 1800 / w)), Image.LANCZOS)
    outd.mkdir(parents=True, exist_ok=True)
    im.save(outd / '16-real-skylines.jpg', quality=84, optimize=True, progressive=True)
    print(im.size)


if __name__ == '__main__':
    {'fetch': fetch, 'measure': measure, 'draw': draw}[mode]()
