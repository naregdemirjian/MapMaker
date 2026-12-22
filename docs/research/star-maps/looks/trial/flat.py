# The flat map in the realistic view: a design trial on a map taken from the app (D6003, ../PLAN.md, ../BUILD.md).
#   python3 flat.py <shot> <out.png> [key=value ...]        shots: flat (the whole map), close
#   python3 flat.py flat out.png again=true exposure=1.3    lens and film alone, from the parts kept by the run before
# <shot> names a photograph of the app's map (app/<shot>.json: where each star stands; app/<shot>-*.png: the map's
# borders, routes and names as the app draws them, each as a layer). Space is drawn here; the app's layers are laid over.
# The pictures of the plan: flat and close with  'mood_shadows=[0.90,0.97,1.14]' 'mood_lights=[1.03,1.0,0.97]' g_scatter=1.2
import json, math, os, sys, tempfile, time
import numpy as np
from PIL import Image
from space import *

ROOT = os.path.dirname(os.path.abspath(__file__)) + '/'                 # map.json and app/ lie beside this file
CACHE = os.path.join(tempfile.gettempdir(), 'star-looks-trial') + '/'; os.makedirs(CACHE, exist_ok=True)

def layer(shot, name):
    return np.asarray(Image.open(f'{ROOT}app/{shot}-{name}.png').convert('RGBA'), np.float64) / 255

def poly_mask(points, to_px, W, H, ss=2):
    from PIL import ImageDraw
    im = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(im).polygon([tuple(np.array(to_px(p[0], p[1])) * ss) for p in points], fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float64) / 255

def sheet(nz, X, Y, s, to_px, stars, o):
    """The dust of a map as a flat sheet (what the flat map shows), and the light on it. X, Y: light-years at each point;
    s: points per light-year; stars carry 'sx','sy' (their points here)."""
    H, W = X.shape; zoom = s / 8.84
    # ---- dust: the look's own clouds, and the map's nebulae and rifts
    o = dict(o); o.setdefault('more_octaves', max(0, int(math.ceil(math.log2(max(1.0, s / 8.84))))))
    dust, fil = ambient_dust(nz, X, Y, o)
    regions = o.get('regions', [{'name': 'Veil of Ash', 'kind': 'nebula', 'points': [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]], 'colour': '#8a6cff'}])
    reg_d = np.zeros((H, W))
    more = max(0, int(math.ceil(math.log2(max(1.0, zoom)))))
    for rg in regions:
        m = poly_mask(rg['points'], to_px, W, H)
        size = math.sqrt(max(1.0, m.sum())) / s                           # the region's size in light-years
        wide = blur_pad(m, 0.24 * size * s)
        R = max(3.0, size * 0.42)
        wx = nz.fbm2(X / R * 0.6 + 3.0, Y / R * 0.6 + 8.0, 3) * 2; wy = nz.fbm2(X / R * 0.6 - 6.0, Y / R * 0.6 + 1.0, 3) * 2
        ux, uy = X / R + 0.6 * wx, Y / R + 0.6 * wy
        big = (nz.fbm2(ux * 0.9 + 40.1, uy * 0.9 - 13.3, 5) * 3.2)            # about -1 .. 1: the cloud's own shape
        bil = nz.fbm2(ux * 2.1 + 7.7, uy * 2.1 + 1.9, 7 + more) + 0.5
        body = smooth(0.22, 0.95, wide * 1.45 + 0.50 * big + 0.55 * (bil - 0.5) - 0.06) * smooth(0.03, 0.30, wide)     # no outline: it thins out raggedly
        heart = smooth(0.35, 1.0, wide * 1.2 + 0.75 * big)                    # a few bright hearts, not an even glow
        thread = nz.ridged2(ux * 3.1 + 1.7 + 0.4 * wy, uy * 3.1 + 4.9 - 0.4 * wx, 6 + more)
        lane = smooth(0.52, 0.82, nz.ridged2(ux * 1.5 - 5.0, uy * 1.5 + 2.0, 5 + more)) * smooth(0.42, 0.66, nz.fbm2(ux * 1.0 + 9.0, uy * 1.0, 4) + 0.5)
        rg['body'] = body; rg['lane'] = lane
        rg['dens'] = body ** 1.3 * (0.25 + 1.15 * heart ** 1.5) * (0.70 + 0.45 * smooth(0.3, 0.8, bil) + 0.30 * thread ** 2.4)
        reg_d += body * lane * 1.5 if rg['kind'] != 'rift' else body * (0.8 + 1.6 * bil)
    D = dust + reg_d

    # ---- light: every star lights the dust; the brightest cast shadows through it
    I, Fx, Fy = lit_by(stars, D, s, o)
    Ds = blur_pad(D, 1.3); Db = blur_pad(D, 5.0)
    key = math.radians(o.get('key_from', 135.0))                 # the side the galaxy's own light comes from
    kx, ky = -math.cos(key), math.sin(key)                       # on the picture (y runs down)
    def facing(Dm, lx, ly):
        gy, gx = np.gradient(Dm)
        gn = np.sqrt(gx * gx + gy * gy); ln = np.sqrt(lx * lx + ly * ly) + 1e-12
        return (gx * lx + gy * ly) / ((gn + 0.012 * (Dm.mean() + 1e-3)) * ln)      # +1 where the cloud's edge faces the light
    rel = o.get('relief', 0.6)
    shade = np.clip(1 + rel * (0.30 * facing(Ds, Fx, Fy) + 0.70 * facing(Db, Fx, Fy)), 0.25, 2.1)
    kshade = np.clip(1 + o.get('key_relief', 0.62) * (0.22 * facing(Ds, kx, ky) + 0.78 * facing(Db, kx, ky)), 0.18, 2.2)

    kappa = np.array(o.get('kappa', [0.60, 0.82, 1.15])) * o.get('opacity', 1.25)
    tau = D[..., None] * kappa
    trans = np.exp(-tau)
    blue = np.array(o.get('scatter_tint', [0.80, 1.0, 1.36]))
    amount = 1 - np.exp(-o.get('scatter_depth', 0.9) * D)
    scatter = I * blue * (amount * np.exp(-0.20 * D) * shade)[..., None] * o.get('albedo', 1.0)
    # dust lit by the galaxy's own faint light: grey-brown, lit from one side, dark where it is thick
    thick = smooth(0.15, 1.6, Db)[..., None]
    tone = np.array([0.68, 0.90, 1.30]) * (1 - thick) + np.array([1.12, 0.98, 0.86]) * thick
    amb = np.array(o.get('ambient', [0.0215, 0.0205, 0.0200])) * o.get('ambient_gain', 1.5)
    lit = (1 - np.exp(-1.0 * D)) * np.exp(-0.50 * D)
    veil = (1 - np.exp(-0.8 * Db)) * np.exp(-0.35 * Db)
    ambient = amb * tone * (0.72 * lit * kshade + 0.34 * veil)[..., None]
    emis = np.zeros((H, W, 3))
    lumI = I @ np.array([0.2126, 0.7152, 0.0722])
    for rg in regions:
        if rg['kind'] == 'rift': continue
        c = hexlin(rg['colour']); warm = hexlin(o.get('nebula_warm', '#ff5a86')); cool = hexlin(o.get('nebula_cool', '#4f8dff'))
        dn = rg['dens']; body = rg['body']
        t = smooth(0.2, 1.35, dn)[..., None]                                 # the thin edges cooler and deeper, the hearts paler
        col = (c * 0.62 + cool * 0.38) * (1 - t) + (c * 0.50 + warm * 0.16 + 0.34) * t
        raw = dn * (o.get('nebula_glow', 0.082) + o.get('nebula_lit', 0.5) * lumI) * np.exp(-0.8 * rg['lane'] * body) * (0.7 + 0.3 * kshade)
        soft = 0.58 * raw + 0.42 * blur_pad(raw, 0.45 * s)                    # a glowing gas, not a painted surface
        halo = blur_pad(body, 1.8 * s) * 0.012
        emis += col * soft[..., None] + (c * 0.6 + cool * 0.4) * halo[..., None]

    return dict(D=D, Db=Db, tau=tau, trans=trans, ambient=ambient, scatter=scatter, emis=emis, I=I, shade=shade, kshade=kshade, tone=tone, kappa=kappa, blue=blue, amb=amb, regions=regions)


def render(shot, o):
    t0 = time.time()
    data = json.load(open(ROOT + 'map.json')); app = json.load(open(f'{ROOT}app/{shot}.json'))
    W, H = app['W'], app['H']; bx, by = app['box']['x'], app['box']['y']
    where = {s['name']: s['foot'] for s in app['stars'] if s['foot']}
    stars = [dict(st) for st in data['stars'] if st['vis'] != 2 and st['name'] in where]
    # the app's view: picture place = A . (x, y, 1), found from where the app drew the stars
    M = np.array([[st['x'], st['y'], 1.0] for st in stars]); P = np.array([[where[st['name']][0] - bx, where[st['name']][1] - by] for st in stars])
    A = np.linalg.lstsq(M, P, rcond=None)[0]
    s = float(np.sqrt(abs(np.linalg.det(A[:2]))))                    # picture points per light-year
    inv = np.linalg.inv(A[:2])
    to_px = lambda x, y: tuple(np.array([x, y, 1.0]) @ A)
    yy, xx = np.mgrid[0:H, 0:W]
    q = np.stack([xx + 0.5 - A[2, 0], yy + 0.5 - A[2, 1]], -1) @ inv
    X, Y = q[..., 0], q[..., 1]
    zoom = s / 8.84
    nz = Noise(o.get('seed', 7))
    for st in stars:
        st['sx'], st['sy'] = to_px(st['x'], st['y'])
        st['lum'] = luminosity(st['mag'])
        st['col'] = hexlin(STAR_LIGHT.get(st['cls'], STAR_LIGHT['?']))
        st['lum_d'] = st['lum'] ** o.get('light_curve', 0.36) * o.get('light', 2.4)

    sh = sheet(nz, X, Y, s, to_px, stars, o)
    tau, trans, ambient, scatter, emis = sh['tau'], sh['trans'], sh['ambient'], sh['scatter'], sh['emis']
    sky, far = far_sky(nz, W, H, o)

    # ---- the stars of the map, as lights
    S = np.zeros((H, W, 3))
    gain = o.get('star_gain', 18.0)
    for st in sorted(stars, key=lambda q: q['lum']):
        sx, sy = st['sx'], st['sy']
        if sx < -200 or sy < -200 or sx > W + 200 or sy > H + 200: continue
        ix, iy = int(np.clip(sx, 0, W - 1)), int(np.clip(sy, 0, H - 1))
        behind = float(np.clip(0.5 - st['h'] / 16.0, 0, 1))
        att = np.exp(-tau[iy, ix] * behind * 0.8)
        flux = max(o.get('star_floor', 0.55), gain * st['lum'] ** o.get('star_curve', 0.42)) * (zoom ** 0.6)
        star_image(S, sx, sy, st['col'] * att, flux, o)

    np.savez(f'{CACHE}{o.get("cache", shot)}.npz', sky=sky.astype(np.float32), trans=trans.astype(np.float32), ambient=ambient.astype(np.float32),
             scatter=scatter.astype(np.float32), emis=emis.astype(np.float32), stars=S.astype(np.float32))
    print('space worked out in %.1f s (%.2f points per light-year)' % (time.time() - t0, s))
    return finish_picture(shot, o)


def finish_picture(shot, o):
    """Lens, film, and the map's own layers: quick, so the balance of the lights can be tried."""
    c = np.load(f'{CACHE}{o.get("cache", shot)}.npz')
    g = lambda k, d=1.0: o.get(k, d)
    H0 = c['sky'] * c['trans'] * g('g_sky') + c['ambient'] * g('g_ambient') * np.array(g('tint_dust', [1, 1, 1])) + c['scatter'] * g('g_scatter') * np.array(g('tint_light', [1, 1, 1])) + c['emis'] * g('g_emis')
    S = c['stars'] * g('g_stars')
    def lens(hdr): return finish(grade(film(hdr, o), o), o)
    B0 = bloom(H0, o); BS = bloom(S, o)
    F0 = lens(B0); F1 = lens(B0 + BS)
    if not o.get('furniture', True): return F1
    # the picture as the app would stack it: space, the map's lines, the stars' light as a layer, the names
    pic = F0
    for name, strength in (('grid', 1.0), ('fills', 0.22), ('glow', 1.0), ('lines', 0.92), ('routes', 0.9), ('stalks', 0.5)):
        L = layer(shot, name); L[..., 3] *= o.get(name, strength); pic = over(pic, L)
    light = as_layer(F0, F1)
    pic = over(pic, light)
    print('the stars as a layer over space: largest difference from the true picture %.5f' % np.abs(over(F0, light) - F1).max())
    if o.get('region_names', True):
        from PIL import ImageDraw, ImageFont, ImageFilter
        app = json.load(open(f'{ROOT}app/{shot}.json')); data = json.load(open(ROOT + 'map.json'))
        where = {st['name']: st['foot'] for st in app['stars'] if st['foot']}
        st = [q for q in data['stars'] if q['name'] in where]
        A = np.linalg.lstsq(np.array([[q['x'], q['y'], 1.0] for q in st]), np.array([[where[q['name']][0] - app['box']['x'], where[q['name']][1] - app['box']['y']] for q in st]), rcond=None)[0]
        sc = float(np.sqrt(abs(np.linalg.det(A[:2])))) / 8.73
        Hh, Ww = pic.shape[:2]; ss = 2
        ink = Image.new('L', (Ww * ss, Hh * ss), 0); d = ImageDraw.Draw(ink)
        fnt = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Italic.otf', int(13.5 * ss * sc ** 0.5))
        for (nm, cx, cy) in o.get('region_labels', [('Veil of Ash', 7.0, 33.6)]):
            x, y = np.array([cx, cy, 1.0]) @ A; tr = 3.2 * ss * sc ** 0.5
            wd = sum(fnt.getlength(ch) + tr for ch in nm); x0 = x * ss - wd / 2
            for ch in nm:
                d.text((x0, y * ss), ch, font=fnt, fill=255, anchor='lm'); x0 += fnt.getlength(ch) + tr
        sh = np.asarray(ink.filter(ImageFilter.GaussianBlur(2.4 * ss)).resize((Ww, Hh), Image.LANCZOS), np.float64)[..., None] / 255
        tx = np.asarray(ink.resize((Ww, Hh), Image.LANCZOS), np.float64)[..., None] / 255
        pic = pic * (1 - np.clip(sh * 1.3, 0, 0.6)); pic = pic * (1 - tx * 0.86) + np.array([0.93, 0.88, 1.0]) * tx * 0.86
    for name in ('marks', 'labels', 'names'):
        L = layer(shot, name); L[..., 3] *= o.get(name, 0.6 if name == 'marks' else 1.0); pic = over(pic, L)
    return pic


def grade(lin, o):
    """A mood: the picture's colours leant one way (shadows and lights each towards a colour)."""
    sh = np.array(o.get('mood_shadows', [1.0, 1.0, 1.0])); hi = np.array(o.get('mood_lights', [1.0, 1.0, 1.0]))
    lum = (lin @ np.array([0.2126, 0.7152, 0.0722]))[..., None]
    t = smooth(0.0, 0.5, lum)
    return np.clip(lin * (sh * (1 - t) + hi * t), 0, 1)


if __name__ == '__main__':
    o = {}
    for a in sys.argv[3:]:
        k, v = a.split('=', 1)
        try: o[k] = json.loads(v)
        except Exception: o[k] = v
    img = finish_picture(sys.argv[1], o) if o.pop('again', False) else render(sys.argv[1], o)
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[2])
    print('saved', sys.argv[2])
