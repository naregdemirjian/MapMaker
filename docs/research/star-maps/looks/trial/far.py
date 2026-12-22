# The realistic view far in: a design trial (D6007). Space alone, without the map's lines; the view is given by its
# middle (light-years) and how many times closer it is than the whole trial map.
#   python3 far.py <out.png> cx=0 cy=0 zoom=8 [key=value ...]          dustkind=old gives the design's dust alone
# The rule tried and kept here: THE SAME CLOUDS AGAIN AT AN EIGHTH OF THE SIZE. The design's dust (space.py,
# ambient_dust) is right while the whole map or a good part of it is in view; 8 times closer its banks are larger than
# the picture and what is left is haze. So a second generation of the very same formula, an eighth as large, multiplies
# the first, and a third multiplies both: each comes in as its banks grow large on the picture. Every zoom then has the
# richness of the whole-map view, and the whole-map view and the plan's close-up are unchanged.
# Tried here and not kept: a hollow blown clear round each star (reads as a black ring); lumps at full strength down
# to a few points on the picture (reads as grain); bent, stretched threads at large sizes (reads as pulled taffy);
# a smaller clear space round the star close in (burns the picture out).
import json, math, os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import space
from space import *
import flat

HOME = 8.84   # picture points to a light-year when the whole trial map is in view (a picture 1,274 points wide)

def dust_far(nz, x, y, o):
    """The design's dust, and closer in the same clouds again at an eighth of the size, and again."""
    S = o.get('dust_size', 24.0); s_px = o['s_px']; step = o.get('gen_step', 8.0)
    d, fil = space.ambient_dust(nz, x, y, o)
    floor = o.get('gen_floor', 0.12); k = 1
    while True:
        Sk = S / step ** k
        ratio = Sk * s_px / (S * HOME)          # 1: this generation is as large on the picture as the first is on the whole map
        w = float(smooth(o.get('gen_lo', 0.25), o.get('gen_hi', 0.8), ratio))
        if w <= 0.0: break
        ok = dict(o); ok['dust_size'] = Sk; ok['dust'] = 1.0
        ok['dust_dx'] = o.get('dust_dx', 0.0) + 13.7 * k; ok['dust_dy'] = o.get('dust_dy', 0.0) - 8.3 * k     # its own place in the noise
        # as many layers as its size on the picture needs: one more for each doubling, one fewer for each halving
        ok['more_octaves'] = int(math.ceil(math.log2(ratio))) if ratio >= 1 else int(math.floor(math.log2(ratio) + 0.5))
        dk, _ = space.ambient_dust(nz, x, y, ok)
        # thin where the small clouds have gaps, thick where they heap: about 1 on average (0.24 is the dust's mean)
        factor = np.minimum(floor + (1 - floor) * dk / o.get('gen_mean', 0.24), o.get('gen_most', 5.0))
        d = d * (1 - w + w * factor)
        k += 1
    return d, fil

def render(out, o):
    t0 = time.time()
    W, H = int(o.get('W', 1274)), int(o.get('H', 970))
    data = json.load(open(flat.ROOT + 'map.json'))
    zoom = float(o.get('zoom', 1.0)); s = HOME * zoom; cx, cy = float(o.get('cx', 0.0)), float(o.get('cy', 0.0))
    to_px = lambda x, y: ((x - cx) * s + W / 2, (cy - y) * s + H / 2)
    yy, xx = np.mgrid[0:H, 0:W]
    X = (xx + 0.5 - W / 2) / s + cx; Y = cy - (yy + 0.5 - H / 2) / s
    nz = Noise(o.get('seed', 7))
    stars = [dict(st) for st in data['stars'] if st['vis'] != 2]
    for st in stars:
        st['sx'], st['sy'] = to_px(st['x'], st['y'])
        st['lum'] = luminosity(st['mag'])
        st['col'] = hexlin(STAR_LIGHT.get(st['cls'], STAR_LIGHT['?']))
        st['lum_d'] = st['lum'] ** o.get('light_curve', 0.36) * o.get('light', 2.4)
    o['s_px'] = s
    flat.ambient_dust = space.ambient_dust if o.get('dustkind') == 'old' else dust_far
    sh = flat.sheet(nz, X, Y, s, to_px, stars, o)
    tau, trans, ambient, scatter, emis = sh['tau'], sh['trans'], sh['ambient'], sh['scatter'], sh['emis']
    sky, _ = far_sky(nz, W, H, o)
    S = np.zeros((H, W, 3)); gain = o.get('star_gain', 18.0)
    for st in sorted(stars, key=lambda q: q['lum']):
        sx, sy = st['sx'], st['sy']
        if sx < -200 or sy < -200 or sx > W + 200 or sy > H + 200: continue
        ix, iy = int(np.clip(sx, 0, W - 1)), int(np.clip(sy, 0, H - 1))
        behind = float(np.clip(0.5 - st['h'] / 16.0, 0, 1))
        att = np.exp(-tau[iy, ix] * behind * 0.8)
        flux = max(o.get('star_floor', 0.55), gain * st['lum'] ** o.get('star_curve', 0.42)) * (zoom ** 0.6)
        star_image(S, sx, sy, st['col'] * att, flux, o)
    g = lambda k, d=1.0: o.get(k, d)
    H0 = sky * trans * g('g_sky') + ambient * g('g_ambient') * np.array(g('tint_dust', [1, 1, 1])) + scatter * g('g_scatter', 1.2) * np.array(g('tint_light', [1, 1, 1])) + emis * g('g_emis')
    # a camera's exposure: where the view is mostly lit dust the film takes less (never more), the same for the same view
    if o.get('auto', True):
        mid = float(np.exp(np.mean(np.log(H0 @ np.array([0.2126, 0.7152, 0.0722]) + 0.004))))
        ev = max(o.get('auto_least', 0.35), min(1.0, (o.get('auto_mid', 0.030) / mid) ** o.get('auto_power', 0.6)))
        o = dict(o); o['exposure'] = o.get('exposure', 1.0) * ev
        print('middle light %.4f, exposure x%.2f' % (mid, ev))
    o.setdefault('mood_shadows', [0.90, 0.97, 1.14]); o.setdefault('mood_lights', [1.03, 1.0, 0.97])
    F1 = finish(flat.grade(film(bloom(H0, o) + bloom(S * g('g_stars'), o), o), o), o)
    Image.fromarray((np.clip(F1, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out)
    D = sh['D']
    print('%s: %.1f s; dust mean %.2f, share of clear space (dust under 0.08) %.2f' % (out, time.time() - t0, D.mean(), (D < 0.08).mean()))

if __name__ == '__main__':
    o = {}
    for kv in sys.argv[2:]:
        k, v = kv.split('=', 1)
        try: o[k] = json.loads(v)
        except Exception: o[k] = v
    render(sys.argv[1], o)
