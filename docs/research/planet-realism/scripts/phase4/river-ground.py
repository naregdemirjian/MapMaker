# Of a planet's river length (lines through cells' middles, heights.i16): how much runs over level ground (the next
# cell as high, to the metre), through a hollow (the next cell higher) and down a slope; and the slope's steepness.
#   python river-ground.py <heights.i16> <lines.json>
import numpy as np, sys, json
W, H = 4096, 2048
h = np.fromfile(sys.argv[1], np.int16).reshape(H, W); lines = json.load(open(sys.argv[2]))['lines']
lev = hol = slo = 0; drops = []
for line in lines:
    a = np.asarray(line, float); i = (np.floor((a[:, 0] + 180) / 360 * W).astype(int)) % W; j = np.clip(np.floor((90 - a[:, 1]) / 180 * H).astype(int), 0, H - 1)
    z = h[j, i].astype(int); d = z[1:] - z[:-1]; land = (z[:-1] > 0) & (z[1:] > 0)
    lev += ((d == 0) & land).sum(); hol += ((d > 0) & land).sum(); slo += ((d < 0) & land).sum(); drops += list(-d[(d < 0) & land])
t = lev + hol + slo; drops = np.array(drops)
print(f'level ground {100*lev/t:.0f} %, through a hollow (uphill by the heights) {100*hol/t:.0f} %, down a slope {100*slo/t:.0f} %; of the steps down: 1 m {100*(drops==1).mean():.0f} %, 2 to 5 m {100*((drops>1)&(drops<=5)).mean():.0f} %, more {100*(drops>5).mean():.0f} %')
