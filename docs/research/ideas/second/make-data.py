"""The coasts, borders, rivers and cities of the sketchbook's try-out page, from the software's own Natural Earth data.
Fine round Europe and the Middle East (what the backdrop shows), coarse elsewhere.   python3 make-data.py <out.json>"""
import json, sys, math
from collections import defaultdict
ROOT = '/home/user/MapMaker/data/natural-earth/'
FINE = (-16, 6, 84, 68)          # lon, lat, lon, lat
T = json.load(open(ROOT + 'countries-50m.json'))

def ring(d):
    x, y = d[0], d[1]; out = [(x, y)]
    for i in range(2, len(d), 2): x += d[i]; y += d[i + 1]; out.append((x, y))
    if out[0] != out[-1]: out.append(out[0])
    return out

rings = [(ci, pi, ri, ring(r)) for ci, c in enumerate(T['countries']) for pi, p in enumerate(c['polygons']) for ri, r in enumerate(p)]
own, near = defaultdict(set), defaultdict(set)
for ci, _, _, r in rings:
    for a, b in zip(r, r[1:]):
        if a != b: own[(min(a, b), max(a, b))].add(ci); near[a].add(b); near[b].add(a)
arcs = {}
for ci, _, _, r in rings:
    e = [(a, b) for a, b in zip(r, r[1:]) if a != b]; n = len(e)
    if n < 3: continue
    who = [frozenset(own[(min(a, b), max(a, b))]) for a, b in e]
    cut = [i for i in range(n) if who[i] != who[i - 1] or len(near[e[i][0]]) != 2]
    if not cut: arcs[('ring', min(r), len(r))] = (who[0], r); continue
    for k, i in enumerate(cut):
        j = cut[(k + 1) % len(cut)]; m = (j - i) % n or n
        pts = [e[(i + q) % n][0] for q in range(m)] + [e[(i + m - 1) % n][1]]
        key = min((pts[0], pts[1], pts[-1]), (pts[-1], pts[-2], pts[0])); arcs[key] = (who[i], pts)

def simple(pts, tol):
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    st = [(0, len(pts) - 1)]
    if pts[0] == pts[-1]:
        f = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2); keep[f] = True; st = [(0, f), (f, len(pts) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        (x1, y1), (x2, y2) = pts[a], pts[b]; dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1; best, bi = 0, a
        for i in range(a + 1, b):
            d = abs((pts[i][0] - x1) * dy - (pts[i][1] - y1) * dx) / L
            if d > best: best, bi = d, i
        if best > tol: keep[bi] = True; st += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

def fine(pts):
    xs = [p[0] / 1e4 for p in pts]; ys = [p[1] / 1e4 for p in pts]
    return max(xs) > FINE[0] and min(xs) < FINE[2] and max(ys) > FINE[1] and min(ys) < FINE[3]
def thin(pts): return simple(pts, 170 if fine(pts) else 1500)
def pack(pts):
    out = []; px = py = 0
    for x, y in pts:
        x, y = round(x / 100), round(y / 100); out += [x - px, y - py]; px, py = x, y
    return out

coast = [thin(p) for w, p in arcs.values() if len(w) == 1]
border = [(sorted(w), thin(p)) for w, p in arcs.values() if len(w) == 2]
# The coast's pieces joined into closed rings: the land in one shape, so that a rubbed-out border leaves no seam.
ends = defaultdict(list); closed = []
for i, p in enumerate(coast):
    if p[0] == p[-1]: closed.append(p)
    else: ends[p[0]].append((i, 0)); ends[p[-1]].append((i, 1))
used = set(i for i, p in enumerate(coast) if p[0] == p[-1])
for i, p in enumerate(coast):
    if i in used: continue
    used.add(i); cur = list(p)
    while cur[-1] != cur[0]:
        nx = [(j, s) for j, s in ends[cur[-1]] if j not in used]
        if not nx: cur.append(cur[0]); break
        j, s = nx[0]; used.add(j); q = coast[j] if s == 0 else coast[j][::-1]; cur += q[1:]
    closed.append(cur)
def area(r): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:])) / 2e8
closed = [r for r in closed if len(r) > 3 and abs(area(r)) > (0.004 if fine(r) else 0.25)]

def inside(r):   # a point well inside a ring: the middle of its widest run on a few level lines
    ys = [p[1] for p in r]; lo, hi = min(ys), max(ys); best = (-1, r[0])
    for k in range(1, 12):
        y = lo + (hi - lo) * k / 12; xs = sorted(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) for a, b in zip(r, r[1:]) if (a[1] > y) != (b[1] > y))
        for a, b in zip(xs[::2], xs[1::2]):
            w = (b - a) * (1 - abs(k - 6) / 14)
            if w > best[0]: best = (w, ((a + b) / 2, y))
    return best[1]
lands = []
for c in T['countries']:
    rs = sorted((ring(p[0]) for p in c['polygons']), key=lambda r: -abs(area(r)))
    m = inside(rs[0]); f = fine(rs[0])
    isl = [inside(r) for r in rs[1:40] if abs(area(r)) > (0.004 if f else 0.25)]
    lands.append([c['name'], round(m[0] / 100), round(m[1] / 100), round(abs(area(rs[0])), 1), [round(v / 100) for p in isl for v in p]])

def line(d):
    x, y = d[0], d[1]; out = [(x, y)]
    for i in range(2, len(d), 2): x += d[i]; y += d[i + 1]; out.append((x, y))
    return out
river = [simple(l, 300) for l in map(line, json.load(open(ROOT + 'rivers-50m.json'))['layers']['rivers']['items']) if fine(l) and len(l) > 6]
P = json.load(open(ROOT + 'places-10m.json'))['places']
near = [p for p in P if -12 < p[1] < 75 and 12 < p[2] < 62 and (p[5] > 3.3e6 or (p[4] == 2 and p[5] > 1.1e6))]
city = [[p[0], round(p[1] * 100), round(p[2] * 100)] for p in sorted(near, key=lambda p: -p[5])[:60]]
json.dump({'coast': [pack(r) for r in closed], 'border': [w + pack(p) for w, p in border], 'river': [pack(p) for p in river], 'lands': lands, 'city': city}, open(sys.argv[1], 'w'), separators=(',', ':'), ensure_ascii=False)
print('coast', len(closed), 'border', len(border), 'river', len(river), 'city', len(city), file=sys.stderr)
