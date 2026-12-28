"""Both polar caps of GEBCO_2026 (heights in metres, the ice's surface where there is ice; 15 seconds of arc), row by row
from the public file by range requests: <out>/gebco-n.i16 (from the north pole down to <lat n>) and gebco-s.i16 (from
<lat s> down to the south pole), north first, 86,400 columns from 180 W; and gebco-sub.i16, from <lat s> to 79 S of the
sister file, which has the sea floor under the floating ice (for the sea where shelves have broken off since).
2.5 GB and 0.8 GB, about three minutes. Public domain (GEBCO Compilation Group 2026, doi 10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa).
usage: python3 -I gebco.py <out folder> [<lat n>, 59] [<lat s>, -59]
       python3 -I gebco.py <out folder> middle      gebco-mid.i16 alone: 61 N to 61 S, for sea_mends.py (5 GB, 4 minutes)"""
import sys, os, time, urllib.request
import numpy as np
from concurrent.futures import ThreadPoolExecutor
G = 'https://dap.ceda.ac.uk/bodc/gebco/global/gebco_2026/'
SURFACE, UNDER = G + 'ice_surface_elevation/netcdf/GEBCO_2026.nc', G + 'sub_ice_topography_bathymetry/netcdf/GEBCO_2026_sub_ice.nc'
OFF, W, H = 1058396, 86400, 43200                    # where the heights begin in both files (plain int16 rows, from south to north)
out = sys.argv[1].rstrip('/'); MIDDLE = sys.argv[2:3] == ['middle']; sys.argv = sys.argv[:2] if MIDDLE else sys.argv; ln, ls = (float(sys.argv[k]) if len(sys.argv) > k else v for k, v in ((2, 59), (3, -59)))
CH = 60
def rows(url, a, n):                                  # rows a..a+n-1 of a file (south first)
    lo = OFF + a * W * 2; hi = lo + n * W * 2 - 1
    for k in range(8):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={'Range': f'bytes={lo}-{hi}', 'User-Agent': 'Mozilla/5.0'}), timeout=120)
            b = r.read()
            if r.status == 206 and len(b) == n * W * 2: return np.frombuffer(b, dtype='<i2').reshape(n, W)
            err = (r.status, len(b))
        except Exception as e: err = e
        time.sleep(2 * (k + 1))
    raise SystemExit(f'rows {a}: {err}')
def cap(url, name, r0, r1):                                # the file's rows r0..r1-1, written north first
    f = f'{out}/{name}'; n = r1 - r0
    with open(f, 'wb') as q: q.truncate(n * W * 2)
    m = np.memmap(f, dtype='<i2', mode='r+', shape=(n, W)); t = time.time(); done = 0
    def one(a):
        k = min(CH, r1 - a); d = rows(url, a, k); m[r1 - a - k:r1 - a] = d[::-1]; return k
    with ThreadPoolExecutor(4) as ex:
        for k in ex.map(one, range(r0, r1, CH)):
            done += k
            if done % 1200 < CH: print(name, done, 'of', n, round(time.time() - t), 's', flush=True)
    m.flush()
s1 = round((ls + 90) * 240)
for url, name, a, b in ((SURFACE, 'gebco-mid.i16', 29 * 240, 151 * 240),) if MIDDLE else ((SURFACE, 'gebco-s.i16', 0, s1), (SURFACE, 'gebco-n.i16', round((ln + 90) * 240), H), (UNDER, 'gebco-sub.i16', 11 * 240, s1)):
    if os.path.exists(f'{out}/{name}') and os.path.getsize(f'{out}/{name}') == (b - a) * W * 2: print(name, 'there already'); continue
    cap(url, name + '.part', a, b); os.rename(f'{out}/{name}.part', f'{out}/{name}')
print('done')
