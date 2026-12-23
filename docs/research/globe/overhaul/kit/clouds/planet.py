# The trial's weather for an own planet, from its own climate (as trial-planet.mjs reads it out of the throwaway copy): the
# cover's rule (cover.py), as much of it as the planet's own setting asks, and weather.py's shapes, the storm belts where
# the planet's are. A minute and a half at 2048 wide.
#   python3 planet.py <planet.json> <out.webp> [seed] [month 0-11] [width]
import json, os, subprocess, sys, numpy as np
from PIL import Image
J, OUT = sys.argv[1], sys.argv[2]; seed = sys.argv[3] if len(sys.argv) > 3 else '1'; month = sys.argv[4] if len(sys.argv) > 4 else '0'; width = int(sys.argv[5]) if len(sys.argv) > 5 else 2048
E = json.load(open(J)); F = OUT + '.d'; os.makedirs(F, exist_ok=True); lat, land, T, P, cur, area = (np.array(E[k]) for k in ('lat', 'land', 'T', 'P', 'currents', 'area')); sea = 1 - land; al = np.abs(lat); d = np.pi / 180
hold = 48 * np.exp(.066 * (np.minimum(T, 30) - 27)); f = 1 - np.exp(-P / hold / 2); cool = np.clip((26 - T) / 20, 0, 1)
c = 34 + 36 * f + 13 * sea + 23 * sea * cool + 2 * sea * np.clip(-cur / 4, 0, 1) * np.exp(-((al - 22) / 10) ** 2) - 19 * sea * f - 2 * np.clip((-15 - T) / 20, 0, 1)
W = np.repeat(area[None], 12, 0); mean = lambda a: (a * W).sum() / W.sum(); c = np.clip(mean(c) + (c - mean(c)) * 1.35, 0, 99) / 100
want = 1 - (1 - E['clouds']) ** 1.5; a, b = .02, 30.   # the planet's own setting rules how much, its climate where
for _ in range(50):
    g = (a * b) ** .5
    if mean(1 - (1 - c) ** g) < want: a = g
    else: b = g
own = 1 - (1 - c) ** g; json.dump(E, open(F + '/earth.json', 'w')); np.savez(F + '/rule.npz', stretched=100 * own)
print(f"{os.path.basename(J)}: day {E['dayHours']:.1f} h, belts' edge {E['hadley']:.0f} degrees, {E['cells']} cells; rain {E['meanRain']:.0f} mm a year; sea {100 * E['seaShare']:.0f} %; the setting {E['clouds']} asks {100 * want:.0f} % cover, the rule alone {100 * mean(c):.0f} %; over land {100 * (own * W * (land > .7)).sum() / max(1e-9, (W * (land > .7)).sum()):.0f}, sea {100 * (own * W * (land < .3)).sum() / max(1e-9, (W * (land < .3)).sum()):.0f}; from {100 * np.percentile(own, 5):.0f} to {100 * np.percentile(own, 95):.0f}")
s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'weather.py')).read().split('# ---- the sheet')[0].replace('W, H = 2048, 1024', f'W, H = {width}, {width // 2}').replace('at = winds(seed)', f"at = winds(seed, hadley={E['hadley']})").replace("ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../../..'))", "ROOT = ''")
s = s.replace("mid = np.exp(-(np.maximum(0, np.abs(al - 52) - 8) / 13) ** 2)", f"mid = np.exp(-(np.maximum(0, np.abs(al - {E['hadley'] + 17}) - 8) / 13) ** 2)")
open(F + '/run.py', 'w').write(s); r = subprocess.run([sys.executable, F + '/run.py', F, F + '/out.jpg', seed, month], capture_output=True, text=True); print(r.stdout.strip().split('\n')[-1], r.stderr[-600:]); Image.open(F + '/out.png').save(OUT, quality=92)
