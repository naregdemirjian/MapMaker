# The app's light (reflectance x cos, as a satellite would measure it) beside EPIC's, place by place.
import sys, json, math; S = sys.argv[1]   # the folder with shots/ and refs/
import numpy as np
from PIL import Image
from film import *
def load(n):
    m = json.load(open(f'{S}/shots/light/{n}.json')); a = np.fromfile(f'{S}/shots/light/{n}.f32', np.float32).reshape(m['H'], m['W'], 3)[::-1]; return a.astype(np.float64), m, np.asarray(Image.open(f'{S}/shots/light/{n}.png').convert('RGB')).astype(float)
if __name__ == '__main__':
    a, m, png = load('epic-africa'); print({k: m[k] for k in ('W', 'H', 'exposure', 'power', 'sat', 'E', 'gain', 'bloom', 'vignette')})
    yy, xx = np.mgrid[:m['H'], :m['W']]; v = ((xx + .5) / m['W'] - .5) ** 2 + ((yy + .5) / m['H'] - .5) ** 2
    mine = 255 * enc(agx(a * m['exposure'], m['power'], m['sat']) * (1 - m['vignette'] * v * 1.6)[..., None])
    print('my numbers against the app\'s own picture: mean difference', np.abs(mine - png).mean().round(2), 'largest 1%', np.quantile(np.abs(mine - png), .99).round(1))
