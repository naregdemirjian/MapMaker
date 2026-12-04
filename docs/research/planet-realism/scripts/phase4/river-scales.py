# At which sizes rivers wind: a river's length over the straight distance for stretches of 100 km, after the line is
# smoothed along itself over 0, 2, 5, 10, 20 and 40 km (bends smaller than that are gone). By the water carried too.
#   python river-scales.py name=lines.json ... [earth=<rivers10.npz>]
import numpy as np, sys, json
from scipy.ndimage import gaussian_filter1d
src = open(sys.path[0] + '/river-shape.py').read().split("print(f\"{'':28s}")[0]
ns = {}; exec(src, ns); km, resample, earth = ns['km'], ns['resample'], ns['earth']
SIG = [0, 2, 5, 10, 20, 40]
print(f"{'':30s} " + ' '.join(f'{("%d km" % s) if s else "as is":>7s}' for s in SIG) + '    (length over straight distance, stretches of 100 km: the middle)')
for a in sys.argv[1:]:
    name, f = a.split('=')
    lines = earth(f) if f.endswith('.npz') else json.load(open(f))['lines']
    out = []
    for sg in SIG:
        w = []
        for line in lines:
            if len(line) < 3: continue
            q = resample(km(line), 1.0)
            if q is None or len(q) < 150: continue
            if sg: q = np.stack([gaussian_filter1d(q[:, 0], sg, mode='nearest'), gaussian_filter1d(q[:, 1], sg, mode='nearest')], 1)
            seg = np.hypot(*np.diff(q, axis=0).T); s = np.concatenate([[0], np.cumsum(seg)])
            for k in range(0, len(q) - 100, 100): w.append((s[k + 100] - s[k]) / max(1e-9, np.hypot(*(q[k + 100] - q[k]))))
        out.append(np.median(w))
    print(f'{name:30s} ' + ' '.join(f'{v:7.2f}' for v in out))
