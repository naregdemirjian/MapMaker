"""Fetches each whole city's frame from OpenStreetMap (an Overpass server): main roads, railways and stations,
the shore, rivers and large water, airports, industry and parks, in a square of 50 km (four requests a city).

python3 cityfetch.py [data folder] [city id ...]     (what is already there is kept)
Data © OpenStreetMap contributors, Open Database Licence. Only numbers and pictures with that credit are kept.
"""
import json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path
from cities import CITIES, HALF

URL = 'https://overpass.openstreetmap.fr/api/interpreter'
out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / 'cdata')
only = set(sys.argv[2:])
out.mkdir(parents=True, exist_ok=True)


def bbox(lat, lon, half):
    dlat = half / 110574.0
    dlon = half / (111320.0 * math.cos(math.radians(lat)))
    return lat - dlat, lon - dlon, lat + dlat, lon + dlon


def queries(b):
    s = '%.6f,%.6f,%.6f,%.6f' % b
    head = '[out:json][timeout:300][maxsize:1073741824];'
    return {
        # the frame: lines only
        'lines': f'''{head}
(
  way["highway"~"^(motorway|trunk|primary|secondary)$"]({s});
  way["railway"~"^(rail|subway|light_rail)$"]["service"!~"."]({s});
  way["natural"="coastline"]({s});
  way["waterway"~"^(river|canal)$"]({s});
  way["aeroway"="runway"]({s});
);
out tags geom;''',
        # stations, as points
        'points': f'''{head}
node["railway"="station"]({s});
out;''',
        # areas: water, airports, industry, parks and woods (the small ones are dropped when read)
        'areas': f'''{head}
(
  way["natural"="water"]({s});
  way["aeroway"="aerodrome"]({s});
  way["landuse"~"^(industrial|port|harbour|railway)$"]({s});
  way["leisure"~"^(park|nature_reserve|golf_course)$"]({s});
  way["landuse"="forest"]({s});
  way["natural"="wood"]({s});
);
out tags geom;''',
        # the same kinds mapped as relations (large water, parks and woods), whole, so that their shapes close
        'rels': f'''{head}
(
  relation["natural"="water"]({s});
  relation["aeroway"="aerodrome"]({s});
  relation["landuse"~"^(industrial|port|harbour)$"]({s});
  relation["leisure"~"^(park|nature_reserve)$"]({s});
  relation["landuse"="forest"]({s});
  relation["natural"="wood"]({s});
);
out geom;''',
    }


def ask(q):
    body = urllib.parse.urlencode({'data': q}).encode()
    for attempt in range(5):
        try:
            req = urllib.request.Request(URL, data=body, headers={'User-Agent': 'city-layout-study/1.0'})
            with urllib.request.urlopen(req, timeout=400) as r:
                raw = r.read()
            d = json.loads(raw)
            if d.get('remark') and 'error' in d['remark']:
                raise RuntimeError(d['remark'][:100])
            return d, len(raw)
        except Exception as e:  # a busy server: wait and try again
            print('  failed:', str(e)[:120], flush=True)
            time.sleep(20 * (attempt + 1))
    return None, 0


for i, name, _, la, lo in CITIES:
    if only and i not in only:
        continue
    b = bbox(la, lo, HALF)
    for part, q in queries(b).items():
        f = out / f'{i}.{part}.json'
        if f.exists() and f.stat().st_size > 2000:
            continue
        d, n = ask(q)
        if d is None:
            print(i, part, 'GIVEN UP', flush=True)
            continue
        d['bbox'] = b
        f.write_text(json.dumps(d))
        print(i, part, len(d['elements']), 'elements', round(n / 1e6, 1), 'MB', flush=True)
        time.sleep(5)
print('done', flush=True)
