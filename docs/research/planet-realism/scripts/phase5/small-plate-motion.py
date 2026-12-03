# How the Earth's small and middle plates that stand above a trench move against the greater plate behind them (Bird
# 2003): along the trench (a sliver carried sideways), away from the plate behind (a sea opening behind the arc) or
# towards it (the margin squeezed). For each such plate: the trench it stands above (its steps of class SUB with
# another plate), the plate behind (the one it shares the longest other boundary with, of those larger than itself), and its
# motion against that plate at the trench's middle, split along the trench and across it.
#   python small-plate-motion.py <PB2002_poles.dat.txt> <steps.json> <areas: out/earth-plate-areas.json or none>
import sys, json, numpy as np
R = 6371.0
def xyz(lon, lat):
    lo, la = np.radians(lon), np.radians(lat); return np.array([np.cos(la)*np.cos(lo), np.cos(la)*np.sin(lo), np.sin(la)])
pole = {}
for line in open(sys.argv[1]):
    p = line.split()
    if len(p) >= 4 and len(p[0]) == 2:
        try: pole[p[0]] = xyz(float(p[2]), float(p[1]))*np.radians(float(p[3]))
        except ValueError: pass
area = json.load(open(sys.argv[3])) if len(sys.argv) > 3 and sys.argv[3] != 'none' else {}
B = {}
for f in json.load(open(sys.argv[2]))['features']:
    pr = f['properties']; a, b = pr['PLATEBOUND'][:2], pr['PLATEBOUND'][-2:]; (p1, p2) = f['geometry']['coordinates']
    A, C = xyz(*p1), xyz(*p2); L = R*np.arccos(np.clip(A@C, -1, 1)); m = (A+C)/2; m /= np.linalg.norm(m); t = C-A; t -= (t@m)*m; t /= (np.linalg.norm(t) or 1)
    # (At a trench his sign between the names leans as the slab dips: with '/' the second plate goes down, with '\\'
    # the first.)
    sep = pr['PLATEBOUND'][2]; top = a if sep == '/' else b if sep == '\\' else None
    for x, y in ((a, b), (b, a)): B.setdefault(x, {}).setdefault(y, []).append((pr['STEPCLASS'] if pr['STEPCLASS'] != 'SUB' or top == x else 'under', L, m, t))
rows = []
for s in sorted(B):
    if s not in pole or area.get(s, 0) >= 1e7: continue
    trench = [(o, L, m, t) for o, v in B[s].items() for (c, L, m, t) in v if c == 'SUB']
    if sum(x[1] for x in trench) < 300: continue
    low = max(set(x[0] for x in trench), key=lambda o: sum(x[1] for x in trench if x[0] == o))
    tr = [x for x in trench if x[0] == low]; Lt = sum(x[1] for x in tr)
    others = {o: sum(x[1] for x in v) for o, v in B[s].items() if o != low and o in pole and area.get(o, 1e9) > area.get(s, 0)}
    if not others: continue
    up = max(others, key=others.get)
    par = nor = clo = 0.0
    for (_, L, m, t) in tr:
        v = np.cross(pole[s]-pole[up], m)*R; vl = np.cross(pole[low]-pole[s], m)*R; nrm = np.cross(m, t)
        if vl@nrm < 0: nrm = -nrm          # nrm points the way the lower plate moves: from the trench towards s
        par += L*abs(v@t); nor += L*(v@nrm); clo += L*(vl@nrm)
    rows.append((s, area.get(s, 0)/1e3, low, up, Lt, par/Lt, -nor/Lt, clo/Lt))
print('plate | thousand km2 | goes under it | plate behind | trench km | along the trench | towards the trench (a sea opens behind) or, if minus, towards the plate behind | the trench closes at   (km a Myr)')
for r in sorted(rows, key=lambda r: -r[4]): print('%s | %6.0f | %s | %s | %5.0f | %5.1f | %6.1f | %5.1f' % r)
w = np.array([r[4] for r in rows]); a = np.array([r[5] for r in rows]); o = np.array([r[6] for r in rows])
print('by trench length: moving mostly along the trench (over 5 km a Myr and more than across) %.0f %%; a sea opening behind (over 5 away) %.0f %%; squeezed (over 5 towards the plate behind) %.0f %%; hardly moving (under 5 each way) %.0f %%' % (
    100*w[(a > 5) & (a >= np.abs(o))].sum()/w.sum(), 100*w[(o > 5) & (o > a)].sum()/w.sum(), 100*w[(o < -5) & (-o > a)].sum()/w.sum(), 100*w[(a <= 5) & (np.abs(o) <= 5)].sum()/w.sum()))
