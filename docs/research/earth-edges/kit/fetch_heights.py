"""Mapterhorn's height tiles of rows y0..y1 at a zoom, kept in a folder as <z>-<x>-<y>.webp (an empty file: no tile there, open sea).
python3 fetch_heights.py <folder> <z> <y0> <y1> [x0 x1]      or      fetch_heights.py <folder> list <a file with "z x y" on each line>"""
import sys, os, urllib.request, urllib.error, time
from concurrent.futures import ThreadPoolExecutor
d = sys.argv[1]
if sys.argv[2] == 'list': Q = [tuple(int(v) for v in l.split()) for l in open(sys.argv[3]) if l.strip()]
else:
    z, y0, y1 = int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]); x0, x1 = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (0, 2 ** z - 1)
    Q = [(z, x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
os.makedirs(d, exist_ok=True); t0 = time.time(); st = dict(had=0, got=0, sea=0, bad=0, bytes=0)
def one(q):
    z, x, y = q; f = f'{d}/{z}-{x}-{y}.webp'
    if os.path.exists(f): st['had'] += 1; return
    for a in range(5):
        try:
            b = urllib.request.urlopen(urllib.request.Request(f'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            open(f + '.part', 'wb').write(b); os.replace(f + '.part', f); st['got'] += 1; st['bytes'] += len(b); return
        except urllib.error.HTTPError as e:
            if e.code in (404, 204): open(f, 'wb').close(); st['sea'] += 1; return
            time.sleep(1.5 ** a)
        except Exception: time.sleep(1.5 ** a)
    st['bad'] += 1; print('not had', z, x, y, flush=True)
with ThreadPoolExecutor(16) as ex:
    for i, _ in enumerate(ex.map(one, Q)):
        if i % 1000 == 999: print(i + 1, 'of', len(Q), st, round(time.time() - t0), 's', flush=True)
print('done', st, round(time.time() - t0), 's')
