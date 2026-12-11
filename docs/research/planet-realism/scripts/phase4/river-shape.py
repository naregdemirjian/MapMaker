# How rivers' lines are shaped, as the eye meets them at 1,000 km across: for lines given as [lon, lat] points.
#   python river-shape.py name=lines.json ... [earth=<rivers10.npz>]
# Measures, of all river length:
#   compass   the share heading within 3 degrees of one of the map's eight directions (over 10 km of river; by chance 13 %)
#   straight  the share in runs of 50 km and more that leave their straight line by less than half a km
#   bends     turns of more than 20 degrees for each 100 km of river (10 km chords)
#   winding   a river's length over the straight distance, for stretches of 100 km (the middle and the tenths)
import numpy as np, sys, json
R = 6371.0
def km(line):
    line = np.asarray(line, float); la = np.radians(line[:, 1]); lo = np.radians(np.unwrap(np.radians(line[:, 0])) * 180 / np.pi)
    c = np.cos(la.mean()); return np.stack([lo * c * R, la * R], 1)
def resample(p, d):
    seg = np.hypot(*np.diff(p, axis=0).T); s = np.concatenate([[0], np.cumsum(seg)])
    if s[-1] < 2 * d: return None
    t = np.arange(0, s[-1], d); return np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1)
def measure(lines, grid=True):
    tot = comp = strt = 0.0; bends = 0; wind = []
    for line in lines:
        if len(line) < 3: continue
        p = km(line); q = resample(p, 1.0)
        if q is None or len(q) < 60: continue
        n = len(q); tot += n
        # Headings over 10 km, in the map's own plane (longitude against latitude, as the map's cells lie).
        ll = np.asarray(line, float); ll[:, 0] = np.degrees(np.unwrap(np.radians(ll[:, 0])))
        seg = np.hypot(*np.diff(p, axis=0).T); s = np.concatenate([[0], np.cumsum(seg)]); t = np.arange(0, s[-1], 1.0)
        g = np.stack([np.interp(t, s, ll[:, 0]), np.interp(t, s, ll[:, 1])], 1)
        d = g[10:] - g[:-10]; a = np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 45; comp += ((a < 3) | (a > 42)).sum()
        # Straight runs: from each point the longest stretch ahead within half a km of its chord; counted greedily.
        i = 0
        while i < n - 50:
            j = i + 50; ok = False
            while j < n:
                c = q[j] - q[i]; L = np.hypot(*c)
                dev = np.abs((q[i:j + 1, 0] - q[i, 0]) * c[1] - (q[i:j + 1, 1] - q[i, 1]) * c[0]) / max(L, 1e-9)
                if dev.max() >= 0.5: break
                ok = True; j += 10
            if ok: strt += j - 10 - i; i = j - 10
            else: i += 10
        # Turns: between chords of 10 km.
        h = np.arctan2(*(q[10::10] - q[:-10:10]).T[::-1]); dh = np.abs((np.diff(h) + np.pi) % (2 * np.pi) - np.pi); bends += (dh > np.radians(20)).sum()
        for k in range(0, n - 100, 100): wind.append(100.0 / max(1e-9, np.hypot(*(q[k + 100] - q[k]))))
    w = np.percentile(wind, [10, 50, 90]) if wind else [0, 0, 0]
    return tot, 100 * comp / max(tot, 1), 100 * strt / max(tot, 1), 100 * bends / max(tot, 1), w
def earth(npz, least=150.0):
    z = np.load(npz); off = z['off']; C = z['coords']; ids = z['HYRIV_ID']; nxt = z['NEXT_DOWN']; q = z['DIS_AV_CMS']
    keep = q >= least; idx = {int(i): k for k, i in enumerate(ids)}
    fed = np.zeros(len(ids), bool)
    for k in np.nonzero(keep)[0]:
        d = idx.get(int(nxt[k]));
        if d is not None: fed[d] = True
    traced = np.zeros(len(ids), bool); lines = []
    def pts(k, prev):
        c = C[off[k]:off[k + 1]]
        if prev is not None and np.hypot(*(c[0] - prev)) > np.hypot(*(c[-1] - prev)): c = c[::-1]
        return c
    order = np.argsort(-z['DIST_DN_KM'])
    for k in order:
        if not keep[k] or fed[k] or traced[k]: continue
        line = []; prev = None; cur = k
        while cur is not None and keep[cur]:
            c = pts(cur, prev)
            if prev is None:
                d = idx.get(int(nxt[cur]))
                if d is not None:
                    e = C[off[d]:off[d + 1]]; dn = min(np.hypot(*(c[-1] - e[0])), np.hypot(*(c[-1] - e[-1]))); up = min(np.hypot(*(c[0] - e[0])), np.hypot(*(c[0] - e[-1])))
                    if up < dn: c = c[::-1]
            line.append(c); prev = c[-1]
            if traced[cur]: break
            traced[cur] = True; cur = idx.get(int(nxt[cur]))
        line = np.concatenate(line)
        if np.abs(np.diff(line[:, 0])).max() > 180: continue
        lines.append(line)
    return lines
print(f"{'':28s} {'river km':>10s} {'compass %':>10s} {'straight %':>11s} {'bends/100km':>12s}   winding 100 km (tenth, middle, nine tenths)")
for a in sys.argv[1:]:
    name, f = a.split('=')
    lines = earth(f) if f.endswith('.npz') else json.load(open(f))['lines']
    t, c, s, b, w = measure(lines)
    print(f"{name:28s} {t:10,.0f} {c:10.1f} {s:11.1f} {b:12.2f}   {w[0]:.2f} {w[1]:.2f} {w[2]:.2f}")
