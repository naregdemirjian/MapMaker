# Where the dead-straight runs of rivers lie (50 km and more within half a km of a straight line): over level ground,
# through hollows or down slopes (by the map's heights), and whether along one of the map's eight directions.
#   python straight-where.py <heights.i16> <lines.json>
import numpy as np, sys, json
src = open(sys.path[0] + '/river-shape.py').read().split("print(f\"{'':28s}")[0]; ns = {}; exec(src, ns); km, resample = ns['km'], ns['resample']
W, H = 4096, 2048; h = np.fromfile(sys.argv[1], np.int16).reshape(H, W); lines = json.load(open(sys.argv[2]))['lines']
tot = 0; kinds = {'level': 0, 'hollow': 0, 'slope': 0}; allk = {'level': 0, 'hollow': 0, 'slope': 0}; comp = 0; runs = []
for line in lines:
    if len(line) < 3: continue
    a = np.asarray(line, float); a[:, 0] = np.degrees(np.unwrap(np.radians(a[:, 0]))); p = km(line)
    seg = np.hypot(*np.diff(p, axis=0).T); s = np.concatenate([[0], np.cumsum(seg)])
    if s[-1] < 60: continue
    t = np.arange(0, s[-1], 1.0); q = np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1); g = np.stack([np.interp(t, s, a[:, 0]), np.interp(t, s, a[:, 1])], 1)
    i = (np.floor((g[:, 0] + 180) / 360 * W).astype(int)) % W; j = np.clip(np.floor((90 - g[:, 1]) / 180 * H).astype(int), 0, H - 1); z = h[j, i].astype(int)
    # The ground a point runs over: by the height 10 km on against its own.
    dz = np.concatenate([z[10:] - z[:-10], np.zeros(10, int)]); kind = np.where(dz == 0, 0, np.where(dz > 0, 1, 2)); n = len(q); tot += n
    for name, v in zip(allk, range(3)): allk[name] += (kind == v).sum()
    k = 0
    while k < n - 50:
        e = k + 50; ok = False
        while e < n:
            c = q[e] - q[k]; Lc = np.hypot(*c); dev = np.abs((q[k:e + 1, 0] - q[k, 0]) * c[1] - (q[k:e + 1, 1] - q[k, 1]) * c[0]) / max(Lc, 1e-9)
            if dev.max() >= 0.5: break
            ok = True; e += 10
        if ok:
            e -= 10
            for name, v in zip(kinds, range(3)): kinds[name] += (kind[k:e] == v).sum()
            d = g[e] - g[k]; ang = np.degrees(np.arctan2(d[1], d[0])) % 45; comp += (e - k) * ((ang < 3) | (ang > 42)); runs.append(e - k); k = e
        else: k += 10
st = sum(kinds.values())
print(f'straight runs: {100*st/tot:.1f} % of the length; of them over level ground {100*kinds["level"]/st:.0f} %, through hollows {100*kinds["hollow"]/st:.0f} %, down slopes {100*kinds["slope"]/st:.0f} %; along one of the eight directions {100*comp/st:.0f} %; runs: {len(runs)}, the middle {np.median(runs):.0f} km, the longest {max(runs)} km')
print(f'all river length: level {100*allk["level"]/tot:.0f} %, hollows {100*allk["hollow"]/tot:.0f} %, slopes {100*allk["slope"]/tot:.0f} %')
