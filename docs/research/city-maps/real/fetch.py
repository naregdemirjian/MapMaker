"""Fetches each sample's buildings, streets, water and open ground from OpenStreetMap (an Overpass server).

python3 fetch.py [data folder]     (what is already there is kept)
Data © OpenStreetMap contributors, Open Database Licence. Only numbers and pictures with that credit are kept.
"""
import json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path
from samples import FABRICS, FRONTS

URL = 'https://overpass.openstreetmap.fr/api/interpreter'
out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / 'data')
out.mkdir(parents=True, exist_ok=True)


def bbox(lat, lon, half):
    dlat = half / 111320.0
    dlon = half / (111320.0 * math.cos(math.radians(lat)))
    return lat - dlat, lon - dlon, lat + dlat, lon + dlon


def query(b):
    s = '%.6f,%.6f,%.6f,%.6f' % b
    return f'''[out:json][timeout:120];
(
  way["building"]({s});
  relation["building"]({s});
  way["highway"]({s});
  way["railway"~"^(rail|light_rail|subway|tram)$"]({s});
  way["natural"~"^(water|beach|coastline|wood|sand)$"]({s});
  relation["natural"~"^(water|beach)$"]({s});
  way["waterway"~"^(river|canal|riverbank)$"]({s});
  way["leisure"~"^(park|pitch|garden|marina|playground|swimming_pool)$"]({s});
  relation["leisure"="park"]({s});
  way["landuse"~"^(grass|forest|cemetery|recreation_ground|allotments)$"]({s});
  way["amenity"="parking"]({s});
  way["man_made"~"^(pier|breakwater|groyne)$"]({s});
);
out tags geom;
(
  relation["building"]({s});
  relation["natural"~"^(water|beach)$"]({s});
  relation["leisure"="park"]({s});
);
out geom;'''


todo = [(i, la, lo, h) for i, _, _, la, lo, h in FABRICS] + [(i, la, lo, max(h, 500)) for i, _, la, lo, h in FRONTS]
for i, la, lo, h in todo:
    f = out / f'{i}.json'
    b = bbox(la, lo, h)
    if f.exists() and f.stat().st_size > 2000 and abs(json.loads(f.read_text())['bbox'][0] - b[0]) < 1e-9:
        continue
    body = urllib.parse.urlencode({'data': query(b)}).encode()
    for attempt in range(4):
        try:
            req = urllib.request.Request(URL, data=body, headers={'User-Agent': 'city-layout-study/1.0'})
            with urllib.request.urlopen(req, timeout=180) as r:
                raw = r.read()
            d = json.loads(raw)
            # (relations come twice: first bare, then with their members' shapes; keep the second)
            seen = set()
            keep = []
            for el in reversed(d['elements']):
                k = (el['type'], el['id'])
                if k in seen:
                    continue
                seen.add(k)
                keep.append(el)
            d['elements'] = keep[::-1]
            d['bbox'] = b
            f.write_text(json.dumps(d))
            print(i, len(d['elements']), 'elements', round(len(raw) / 1e6, 2), 'MB', flush=True)
            break
        except Exception as e:  # a busy server: wait and try again
            print(i, 'failed:', str(e)[:120], flush=True)
            time.sleep(15 * (attempt + 1))
    time.sleep(4)
print('done', flush=True)
