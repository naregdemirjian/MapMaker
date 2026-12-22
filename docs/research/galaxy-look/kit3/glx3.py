# Round 3's copy of round 2's glx2.py (the bar's light mended; the rest as it was).
# Round 2's copy of round 1's glx.py (the march, the points, the camera), changed where round 2 says so.
# The galaxy-look prototype: one design -> a made galaxy (gas, dust, stars with ages) -> pictures from any side.
# Python with numpy, scipy, numba. Nothing here is in the app; PLAN.md says how each part is built there.
#   make(design) -> G (dict of maps and points);  render(G, cam) -> linear picture;  develop(lin) -> 8-bit picture
import numpy as np, numba as nb, math
from scipy import ndimage as ndi

EXT = 20.0  # half the side of the maps, kpc


# ---------- fields ----------
def grf(N, L, seed, width=0.45, ext=EXT):
    """A random field with structure near the size L (kpc), unit spread. Made in frequency space: no grid shows."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((N, N)).astype(np.float32))
    ky = np.fft.fftfreq(N)[:, None] * N
    kx = np.fft.rfftfreq(N)[None, :] * N
    k = np.sqrt(kx * kx + ky * ky) + 1e-6
    k0 = 2 * ext / L
    f *= np.exp(-0.5 * (np.log(k / k0) / width) ** 2)
    g = np.fft.irfft2(f, s=(N, N)).astype(np.float32)
    return g / g.std()


def powerfield(N, beta, seed, lmin=0.0, lmax=1e9, ext=EXT):
    """Random field with a power-law spectrum P ~ k^-beta between two sizes (kpc)."""
    rng = np.random.default_rng(seed)
    f = np.fft.rfft2(rng.standard_normal((N, N)).astype(np.float32))
    ky = np.fft.fftfreq(N)[:, None] * N
    kx = np.fft.rfftfreq(N)[None, :] * N
    k = np.sqrt(kx * kx + ky * ky) + 1e-6
    a = k ** (-beta / 2)
    if lmax < 1e8: a *= 1 - np.exp(-(k * lmax / (2 * ext)) ** 2)
    if lmin > 0: a *= np.exp(-(k * lmin / (2 * ext)) ** 2)
    g = np.fft.irfft2(f * a, s=(N, N)).astype(np.float32)
    return g / g.std()


def sample(field, x, y, ext=EXT, mode='wrap'):
    N = field.shape[0]
    u = (x + ext) / (2 * ext) * N - 0.5
    v = (y + ext) / (2 * ext) * N - 0.5
    return ndi.map_coordinates(field, [v, u], order=1, mode=mode).astype(np.float32)


def twist(field, X, Y, k, r0=4.0, dx=None, dy=None):
    """The field wound by the disc's uneven turning: looked up at the place turned back by k*ln(r)."""
    if dx is not None: X = X + dx; Y = Y + dy
    r = np.hypot(X, Y) + 1e-3
    a = k * np.log(r / r0 + 0.08)
    c, s = np.cos(a), np.sin(a)
    return sample(field, c * X + s * Y, -s * X + c * Y)


def smooth01(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


# ---------- the design (the "foundation": what the studio's dials set) ----------
def design(**kw):
    d = dict(seed=1, N=2048,
             arms=2, pitch=14.0, arm_start=3.0, arm_phase=0.0, arm_strength=1.0, arm_wobble=0.5, minor=0.5,
             alt=0.0, ragged=0.0,          # 0 clean arms .. 1 fleecy (many short pieces)
             bar=0.0, bar_len=3.5, bar_axis=0.35, bar_angle=25.0,
             hR=3.4, rmax=15.0, hz_old=0.30, bulge=1.0, bulge_r=0.55, bulge_q=0.7,
             gas=1.0, gas_hole=0.6, young=1.0, hii=1.0, dust=1.0, corot=11.0,
             ring=0.0, ring_r=5.0, ring_w=0.5, disc=1.0, irregular=0.0, warp=0.0, nstars=3_000_000)
    d.update(kw); return d


def make(d, log=print, **hkw):
    N = d['N']; rng = np.random.default_rng(d['seed']); sd = d['seed'] * 1000
    ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT
    X, Y = np.meshgrid(ax, ax)
    R = np.hypot(X, Y) + 1e-4; TH = np.arctan2(Y, X)
    G = dict(d=d, N=N)

    # --- arms: wound curves that wander, swell and fade (never perfect spirals) ---
    cot = 1 / math.tan(math.radians(d['pitch']))
    wob = d['arm_wobble']
    ph_n = wob * (0.55 * grf(N, 10.0, sd + 1) + 0.2 * grf(N, 4.0, sd + 2))        # the phase wanders (a tenth of the arm spacing)
    pitch_n = 1 + 0.07 * wob * grf(N, 16.0, sd + 3)                             # the winding changes with place
    m = d['arms']
    lr = np.log(R / d['arm_start'])
    psi = m * (TH - cot * pitch_n * lr - d['arm_phase']) + ph_n
    fade = smooth01((R - 0.75 * d['arm_start']) / (0.5 * d['arm_start'] + 0.1)) * smooth01((1.2 * d['rmax'] - R) / (0.35 * d['rmax']))
    amp = (1 + d['alt'] * np.cos(psi / 2 + 0.4)) * np.exp(0.45 * wob * grf(N, 5.0, sd + 4)) * fade
    psi2 = (2 * m) * (TH - cot * 1.3 * lr - 0.7) + 0.8 * grf(N, 7.0, sd + 5)
    minor = d['minor'] * smooth01((R - 1.2 * d['arm_start']) / 3.0) * smooth01(0.6 + 0.6 * grf(N, 7.0, sd + 6)) * fade
    A_old = amp * np.exp(1.6 * (np.cos(psi - 0.3) - 1)) + 0.5 * minor * np.exp(1.6 * (np.cos(psi2) - 1))
    shift = 0.55                                                               # the gas piles up on the inner edge
    A_gas = amp * np.exp(2.4 * (np.cos(psi - shift) - 1)) + 0.7 * minor * np.exp(4.0 * (np.cos(psi2 - shift) - 1))
    A_sf = amp * np.exp(3.0 * (np.cos(psi - 0.15) - 1)) + 0.7 * minor * np.exp(3.0 * (np.cos(psi2 - 0.15) - 1))
    if d['ragged'] > 0:   # fleecy discs: many short wound pieces in place of long arms
        fl = np.zeros_like(R)
        for i, (L, k) in enumerate([(5.0, 3.2), (3.0, 2.6), (1.8, 2.2)]):
            fl += smooth01(0.5 + 1.2 * twist(grf(N, L, sd + 40 + i), X, Y, k))
        fl = fl / 3
        q = d['ragged']
        A_old = (1 - q) * A_old + q * 0.5 * fl; A_gas = (1 - q) * A_gas + q * 1.3 * fl ** 2.5; A_sf = (1 - q) * A_sf + q * 1.2 * fl ** 2
    s_arm = d['arm_strength']; A_old *= s_arm; A_gas *= s_arm; A_sf *= s_arm

    # --- bar ---
    ba = math.radians(d['bar_angle']); cb, sb = math.cos(ba), math.sin(ba)
    xb = cb * X + sb * Y; yb = -sb * X + cb * Y
    bl = d['bar_len']
    barfoot = np.exp(-((np.abs(xb) / bl) ** 2.2 + (np.abs(yb) / (bl * d['bar_axis'])) ** 2.0)) * d['bar']
    # the bar's two dust lanes: on its leading edges, offset, curving into the middle
    lane = np.zeros_like(R)
    # --- turbulence fields (used to keep the bar's lanes from being ruler lines) ---
    dxs = 0.35 * grf(N, 2.5, sd + 10) + 0.14 * grf(N, 0.9, sd + 11)
    dys = 0.35 * grf(N, 2.5, sd + 13) + 0.14 * grf(N, 0.9, sd + 14)
    if d['bar'] > 0:
        xw = xb + 0.25 * dxs; yw = yb + 0.2 * dys
        off = 0.22 * bl * d['bar_axis'] * (1.0 + 1.2 * np.abs(xw) / bl)
        for sg in (1, -1):
            lane += np.exp(-((yw - sg * off * np.tanh(xw * sg * 3 / bl)) / (0.11 * bl)) ** 2) \
                    * smooth01(xw * sg / (0.2 * bl)) * smooth01(1.15 - np.abs(xw) / bl)
        lane *= d['bar'] * np.exp(0.6 * grf(N, 1.5, sd + 16))

    # --- old light, face on (the smooth cream ground) ---
    lop = d.get('lop', 0.12); ph0 = 2 * np.pi * np.random.default_rng(sd + 90).random()
    R = R / (1 + lop * np.cos(TH - ph0) + 0.05 * grf(N, 12.0, sd + 91))   # edge and reach, not the middle's shape
    disc = d['disc'] * np.exp(-R / d['hR']) * smooth01((d['rmax'] * 1.25 - R) / (0.8 * d['rmax']))
    old = disc * (1 + 1.5 * (ndi.gaussian_filter(A_old, 0.45 * N / (2 * EXT)) - 0.25)) + 0.0 * barfoot
    if d['ring'] > 0:
        old += d['ring'] * 0.25 * np.exp(-d['ring_r'] / d['hR']) * np.exp(-((R - d['ring_r']) / (1.6 * d['ring_w'])) ** 2)
    if d['irregular'] > 0: old = old * np.exp(0.6 * d['irregular'] * grf(N, 3.0, sd + 70))
    G['old2d'] = old.astype(np.float32)

    # --- gas ---
    gas_env = np.exp(-R / (1.6 * d['hR'])) * smooth01((d['rmax'] * 1.35 - R) / (0.5 * d['rmax'])) \
              * (1 - d['gas_hole'] * np.exp(-(R / (0.9 * max(bl, 1.5))) ** 2) * (1 - 0.0))
    if 'gas_r' in d: gas_env = np.exp(-((R - d['gas_r']) / (0.3 * d['gas_r'])) ** 2).astype(np.float32)
    if d['irregular'] > 0: gas_env = gas_env * np.exp(1.0 * d['irregular'] * grf(N, 2.5, sd + 71))
    arm_gas = 0.5 + 2.6 * A_gas
    if d['ring'] > 0: arm_gas += 3.0 * d['ring'] * np.exp(-((R - d['ring_r']) / d['ring_w']) ** 2)
    if d['bar'] > 0: arm_gas = arm_gas * (1 - 0.8 * barfoot / max(d['bar'], 1e-3)) + 1.6 * lane \
                               + 0.5 * d['bar'] * np.exp(-((np.hypot(X + 0.3 * dxs, Y + 0.3 * dys) - 0.16 * bl) / (0.08 * bl)) ** 2)
    sfmask = (0.25 + A_sf + (3.0 * d['ring'] * np.exp(-((R - d['ring_r']) / d['ring_w']) ** 2) if d['ring'] > 0 else 0)) \
        * smooth01((d['rmax'] * 1.3 - R) / (0.5 * d['rmax']))
    if d['bar'] > 0: sfmask = sfmask * (1 - 0.8 * smooth01(barfoot / d['bar'] * 1.3))
    import hist
    start = gas_env * arm_gas
    G['arm_gas'] = arm_gas
    vol, cl = hist.history(d, start[::2, ::2], (arm_gas / 2.6).astype(np.float32), sfmask[::4, ::4].astype(np.float32), rng, N=N,
                           log=log, nclusters=int(100000 * d['young']), **hkw)
    gas = vol.sum(0)
    G.update(stars_from(cl, d, rng, log))
    vol *= 1.8 * d['dust'] / gas[(R > 0.2 * d['rmax']) & (R < 0.6 * d['rmax'])].mean() / (2 * hist.ZH / vol.shape[0])   # face on, the middle disc dims green light by about a third
    # what dims light is the cold dense part of the gas: thin gas is nearly clear, lanes are dark, the densest knots capped
    col = vol.sum(0) * (2 * hist.ZH / vol.shape[0]) + 1e-6
    la, lp, lc = d.get('dlaw', (1.3, 0.8, 9.0))
    vol *= ((col / la) ** lp / (1 + col / lc))[None]
    G['dust'] = vol
    cl = G['clusters']

    # --- glowing gas round the newborn: the gas itself, lit; so its shapes are the gas's shapes ---
    sel = cl['age'] < 7
    ion = np.minimum(cl['mass'][sel], 60.0) ** 1.25 * np.clip(1.15 - cl['age'][sel] / 7.0, 0, 1); ion *= cl['mass'][sel].sum() / ion.sum()
    sp = splat2d(N, cl['x'][sel], cl['y'][sel], ion)
    pxk = 1 / (2 * EXT / N)
    glow = ndi.gaussian_filter(sp, 0.016 * pxk) * 1.0 + ndi.gaussian_filter(sp, 0.045 * pxk) * 0.9 + ndi.gaussian_filter(sp, 0.12 * pxk) * 0.35
    fine = gas / (ndi.gaussian_filter(gas, 0.15 * pxk) + 1e-6)
    G['hii'] = (1.1 * d['hii'] * glow * (0.15 + np.clip(fine, 0, 4.0)) ** 1.6 * 0.75).astype(np.float32)

    # the light that falls on the dust (for the little it scatters back): the stars' glow, blurred
    no = d.get('nold', 1_500_000)
    p = (old * (R < 1.4 * d['rmax'])).ravel().astype(np.float64); p /= p.sum()
    idx = rng.choice(p.size, no, p=p)
    ox = X.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N; oy = Y.ravel()[idx] + (rng.random(no) - 0.5) * 2 * EXT / N
    ol = (1 - rng.random(no) * (1 - 3000.0 ** -1.35)) ** (-1 / 1.35) * 0.07
    oc = np.tile(np.array([1.0, 0.78, 0.55], np.float32), (no, 1)); oc[rng.random(no) < 0.3] = np.array([1.0, 0.9, 0.8], np.float32)
    st = G['stars']
    G['stars'] = dict(x=np.concatenate([st['x'], ox.astype(np.float32)]), y=np.concatenate([st['y'], oy.astype(np.float32)]),
                      z=np.concatenate([st['z'], (0.25 * rng.standard_normal(no)).astype(np.float32)]),
                      lum=np.concatenate([st['lum'], ol.astype(np.float32)]), col=np.concatenate([st['col'], oc]),
                      age=np.concatenate([st['age'], np.full(no, 5000, np.float32)]))
    M = 256
    axm = (np.arange(M, dtype=np.float32) + 0.5) / M * 2 * EXT - EXT; Xm, Ym = np.meshgrid(axm, axm); Rm = np.hypot(Xm, Ym)
    zw = (0.035 * grf(M, 5.0, sd + 90) + 0.02 * grf(M, 2.0, sd + 91)) * smooth01(Rm / 3.0) \
        + d['warp'] * 0.9 * smooth01((Rm - 0.55 * d['rmax']) / (0.8 * d['rmax'])) ** 2 * np.sin(np.arctan2(Ym, Xm) - 0.6)
    G['zw'] = zw.astype(np.float32)
    st = G['stars']; st['z'] = (st['z'] + sample(G['zw'], st['x'], st['y'], mode='nearest')).astype(np.float32)
    young2d = splat2d(512, G['stars']['x'], G['stars']['y'], G['stars']['lum'])
    G['field'] = ndi.gaussian_filter(young2d, 3.0).astype(np.float32)
    G['bar3'] = (cb, sb)
    return G


def gas_cascade(N, X, Y, sd, dxs, dys, log, kfac=None):
    """Trial A2: gas as wound clouds. Each band of sizes is a heavy-tailed (log-normal) cloud field, wound by its age:
    large things are old and wound into long trailing wisps, small things young and clumpy. Just past an arm the
    winding starts afresh (kfac small), so wisps leave the lane steeply and bend over on their way to the next arm."""
    comps = np.zeros((4, N, N), np.float32)
    if kfac is None: kfac = 1.0
    r = np.hypot(X, Y) + 1e-3
    lr = np.log(r / 4.0 + 0.08)
    def tw(f, k):
        a = k * kfac * lr; c, s = np.cos(a), np.sin(a)
        return sample(f, c * X + s * Y, -s * X + c * Y)
    # (sizes kpc, winding, which part, spread)
    bands = [(8.0, 1.2, 3.2, 0, 0.9), (1.2, 0.5, 3.0, 1, 1.0), (0.5, 0.2, 2.2, 1, 0.8), (0.5, 0.12, 2.0, 2, 1.1),
             (0.12, 0.05, 1.2, 2, 0.8), (0.12, 0.03, 0.7, 3, 1.3)]
    acc = [np.zeros((N, N), np.float32) for _ in range(4)]
    for i, (lmax, lmin, k, c, sg) in enumerate(bands):
        acc[c] += sg * tw(powerfield(N, 2.9, sd + 110 + i, lmin=lmin, lmax=lmax), k)
    big = acc[0]
    comps[0] = np.exp(0.8 * big) * 0.30                               # thin haze
    comps[1] = np.exp(0.9 * big + 1.15 * acc[1]) * 0.45               # lanes and long wisps
    comps[2] = np.exp(0.7 * big + 0.8 * acc[1] + 1.1 * acc[2]) * 0.30  # filaments
    comps[3] = np.exp(0.5 * big + 0.6 * acc[1] + 0.8 * acc[2] + 1.0 * acc[3]) * 0.22  # small dense clouds
    for c in range(4): comps[c] /= comps[c].mean() / [0.30, 0.45, 0.30, 0.22][c]
    return comps


def splat2d(N, x, y, w, ext=EXT):
    u = ((x + ext) / (2 * ext) * N).astype(np.int64); v = ((y + ext) / (2 * ext) * N).astype(np.int64)
    ok = (u >= 0) & (u < N) & (v >= 0) & (v < N)
    out = np.bincount(v[ok] * N + u[ok], weights=w[ok], minlength=N * N)
    return out.reshape(N, N).astype(np.float32)


def stars_from(clusters, d, rng, log):
    """The history's clusters (place, age, weight) become stars: points with ages, spreading as they age.
    Nothing is drawn as a blob: a star cloud is many points."""
    cx = clusters['x'].astype(np.float64); cy = clusters['y'].astype(np.float64); mass = clusters['mass'].astype(np.float64)
    age = clusters['age'].astype(np.float64); nc = cx.size
    # every cluster has a small motion of its own (some 7 km/s): no birth line stays a sharp edge
    cx = cx + age * 0.007 * rng.standard_normal(nc); cy = cy + age * 0.007 * rng.standard_normal(nc)
    # stars of each cluster
    ns = int(d['nstars'] * min(1.0, d['young']))
    w = mass * (age + 4.0) ** -0.25
    cnt = rng.multinomial(ns, w / w.sum())
    ci = np.repeat(np.arange(nc), cnt)
    a = age[ci]
    spread = (0.010 * mass[ci] ** 0.33 + 0.0045 * a ** 1.0 * (0.4 + 1.2 * rng.random(ns))) * np.exp(0.7 * rng.standard_normal(ns))   # kpc
    # ragged cluster shapes: stars sit in a few sub-clumps
    sub = rng.integers(0, 5, ns)
    subdx = rng.standard_normal((nc, 5)).astype(np.float32); subdy = rng.standard_normal((nc, 5)).astype(np.float32)
    sx = cx[ci] + spread * (0.9 * subdx[ci, sub] + 0.6 * rng.standard_normal(ns))
    sy = cy[ci] + spread * (0.9 * subdy[ci, sub] + 0.6 * rng.standard_normal(ns))
    ox = sx - cx[ci]; oy = sy - cy[ci]
    rr = np.hypot(cx[ci], cy[ci]) + 0.3
    ux = cx[ci] / rr; uy = cy[ci] / rr                      # outward
    dr = ox * ux + oy * uy; dt_ = -ox * uy + oy * ux        # across, along the turning
    dt_ = dt_ - dr * (0.225 / np.maximum(rr, 1.0)) * np.minimum(a, 120.0) * 0.3   # outer stars fall behind
    sx = cx[ci] + dr * ux - dt_ * uy; sy = cy[ci] + dr * uy + dt_ * ux
    sz = (0.035 + 0.0012 * a) * rng.standard_normal(ns)
    # brightness: a steep law, very few bright; fading with age
    lum = (1 - rng.random(ns) * (1 - 1000.0 ** -1.6)) ** (-1 / 1.6)
    lum *= (a + 3.0) ** -0.85 * 9.0
    # colour by age (linear r,g,b): newborn blue-white, then white, then cream
    t = np.clip(np.log10(a + 1.0) / 2.2, 0, 1)[:, None]
    col = (1 - t) * np.array([0.55, 0.74, 1.0]) + t * np.array([0.88, 0.92, 1.0])
    # a few red supergiants
    red = rng.random(ns) < 0.03
    col[red] = np.array([1.0, 0.6, 0.35])
    stars = dict(x=sx.astype(np.float32), y=sy.astype(np.float32), z=sz.astype(np.float32), lum=lum.astype(np.float32),
                 col=col.astype(np.float32), age=a.astype(np.float32))
    log(f'clusters {nc}, stars {ns}')
    return dict(clusters=clusters, stars=stars)


# ---------- the picture: light marched through the dust, colour by colour ----------
ZH = 0.40   # round 2: the dust cloud is 24 slices between -0.4 and +0.4 kpc
HIIZ = 0.13
ZSTR = float(__import__("os").environ.get("GLX_ZS", "1.0"))   # trial: the dust layer stretched in height (the picture divides its strength alike)
KAPPA = np.array([0.72, 1.0, 1.38], np.float32)      # red, green, blue: blue is dimmed most (reddening)
OLDCOL = np.array([1.0, 0.92, 0.80], np.float32)
BULGECOL = np.array([1.0, 0.87, 0.68], np.float32)
HIICOL = np.array([1.0, 0.30, 0.45], np.float32)
SCATCOL = np.array([0.55, 0.72, 1.0], np.float32)


@nb.njit(inline='always')
def bil(a, x, y, ext):
    N = a.shape[0]
    u = (x + ext) / (2 * ext) * N - 0.5; v = (y + ext) / (2 * ext) * N - 0.5
    if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: return 0.0
    i = int(u); j = int(v); fu = u - i; fv = v - j
    return (a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv


@nb.njit(inline='always')
def dustat(vol, x, y, z, ext):
    NZ = vol.shape[0]; N = vol.shape[1]
    u = (x + ext) / (2 * ext) * N - 0.5; v = (y + ext) / (2 * ext) * N - 0.5; t = (z / ZSTR + ZH) / (2 * ZH) * NZ - 0.5
    if u < 0 or v < 0 or u >= N - 1 or v >= N - 1 or t <= -1 or t >= NZ: return 0.0
    i = int(u); j = int(v); fu = u - i; fv = v - j
    l = int(math.floor(t)); ft = t - l
    s = 0.0
    if l >= 0:
        a = vol[l]; s += (1 - ft) * ((a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv)
    if l + 1 < NZ:
        a = vol[l + 1]; s += ft * ((a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv)
    return s


@nb.njit(parallel=True, fastmath=True)
def march(W, H, cam, zw, old2d, dust, hii, field, P, kappa0, oldcol, bulgecol, hiicol, scatcol, KAP, dbox, hbox):
    # cam: origin o (3), right (3), up (3), dir (3), scale kpc per pixel
    out = np.zeros((H, W, 3), np.float32)
    ext = 20.0
    hzo, Lb, rb, q, Ld, Lbar, bl, bax, cb, sb, scat, bz = P
    for j in nb.prange(H):
        for i in range(W):
            px = (i - W / 2 + 0.5) * cam[12]; py = (H / 2 - j - 0.5) * cam[12]
            ox = cam[0] + px * cam[3] + py * cam[6]; oy = cam[1] + px * cam[4] + py * cam[7]; oz = cam[2] + px * cam[5] + py * cam[8]
            dx, dy, dz = cam[9], cam[10], cam[11]
            # the ray inside a ball of 26 kpc
            b = ox * dx + oy * dy + oz * dz; c = ox * ox + oy * oy + oz * oz - 26.0 * 26.0
            disc = b * b - c
            if disc <= 0: continue
            sq = math.sqrt(disc); t = -b - sq; t1 = -b + sq
            h = (i * 374761393 + j * 668265263) & 0x7fffffff; h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff
            jit = (h & 0xffff) / 65536.0
            T0 = 1.0; T1 = 1.0; T2 = 1.0; L0 = 0.0; L1 = 0.0; L2 = 0.0
            first = True
            while t < t1:
                x = ox + t * dx; y = oy + t * dy; z = oz + t * dz
                R2 = x * x + y * y; az = abs(z)
                m = math.sqrt(R2 + z * z / (q * q))
                # step: fine in the dust layer, coarser outside, always fine near the middle
                if az < 1.3: ds = min(0.012 / (abs(dz) + 0.08), 0.09)
                else: ds = max(0.03, 0.3 * (az - 1.25) / (abs(dz) + 1e-3)); ds = min(ds, 1.0)
                ds = min(ds, 0.12 * m + 0.02)
                if first: t += ds * jit; first = False; x = ox + t * dx; y = oy + t * dy; z = oz + t * dz; R2 = x * x + y * y; m = math.sqrt(R2 + z * z / (q * q)); az = abs(z)
                # old stars
                e = 0.0
                zl = z
                if az < 5.0 and R2 < ext * ext:
                    zl = z - bil(zw, x, y, ext)
                    sz = 1.0 / math.cosh(zl / hzo); s2z = 1.0 / math.cosh(zl / 0.9)
                    e = Ld * bil(old2d, x, y, ext) * (0.78 * sz * sz / (2 * hzo) + 0.22 * s2z * s2z / 1.8)
                eb = Lb * (1.0 + (m / rb) ** 2) ** -1.6 * math.exp(-(m / (9 * rb)) ** 2) + 2.5 * Lb * (1.0 + (m / 0.07) ** 2) ** -1.5      # round 2: a small bright heart in a smooth climb
                if Lbar > 0:
                    xb = cb * x + sb * y; yb = -sb * x + cb * y
                    s2 = (abs(xb) / bl) ** 2.4 + (abs(yb) / (bl * bax)) ** 2
                    if s2 < 60:
                        # round 3: the bar is a flat body, thicker toward the middle (round 2's stood out of the disc as a pillar)
                        hb = bz * (0.5 + 0.7 * math.exp(-(xb / (0.4 * bl)) ** 2)); cz = 1.0 / math.cosh(z / hb)
                        eb += Lbar * 1.9 * math.exp(-2.1 * s2 ** 0.45) * cz * cz * 0.2 / hb
                wo = 0.7 * min(max((math.sqrt(R2) - 2.5) / 9.0, 0.0), 1.0)
                j0 = e * (oldcol[0] * (1 - wo) + 0.78 * wo) + eb * bulgecol[0]; j1 = e * (oldcol[1] * (1 - wo) + 0.86 * wo) + eb * bulgecol[1]
                j2 = e * (oldcol[2] * (1 - wo) + 1.0 * wo) + eb * bulgecol[2]
                rho = 0.0
                if abs(zl) < 0.6 * ZSTR and R2 < ext * ext:
                    rho = dustat(dust, x - dbox[0], y - dbox[1], zl, dbox[2]) * kappa0       # round 2: the dust cloud may be a finer one of the part in view
                    zz = zl / HIIZ      # round 2: glowing gas stands taller than the dust that bore it (it has broken out)
                    if zz * zz < 12:
                        g = bil(hii, x - hbox[0], y - hbox[1], hbox[2]) * math.exp(-zz * zz) / (HIIZ * 1.7725)
                        j0 += g * hiicol[0]; j1 += g * hiicol[1]; j2 += g * hiicol[2]
                    if rho > 0 and scat > 0:   # the little light the dust throws back
                        f = bil(field, x, y, ext) * scat * rho
                        j0 += f * scatcol[0]; j1 += f * scatcol[1]; j2 += f * scatcol[2]
                a0 = math.exp(-rho * KAP[0] * ds); a1 = math.exp(-rho * KAP[1] * ds); a2 = math.exp(-rho * KAP[2] * ds)
                L0 += T0 * j0 * ds * (0.5 + 0.5 * a0); L1 += T1 * j1 * ds * (0.5 + 0.5 * a1); L2 += T2 * j2 * ds * (0.5 + 0.5 * a2)
                T0 *= a0; T1 *= a1; T2 *= a2
                t += ds
                if T1 < 1e-4 and T0 < 1e-4: break
            out[j, i, 0] = L0; out[j, i, 1] = L1; out[j, i, 2] = L2
    return out


@nb.njit(parallel=True, fastmath=True)
def points(W, H, cam, zw, sx, sy, sz, lum, col, dust, kappa0, KAP, out, dbox):
    ext = 20.0
    n = sx.shape[0]
    dx, dy, dz = cam[9], cam[10], cam[11]
    us = np.empty(n, np.float32); vs = np.empty(n, np.float32); att = np.empty((n, 3), np.float32)
    for k in nb.prange(n):
        x = sx[k]; y = sy[k]; z = sz[k]
        rx = x - cam[0]; ry = y - cam[1]; rz = z - cam[2]
        us[k] = (rx * cam[3] + ry * cam[4] + rz * cam[5]) / cam[12] + W / 2
        vs[k] = H / 2 - (rx * cam[6] + ry * cam[7] + rz * cam[8]) / cam[12]
        if us[k] < 1 or vs[k] < 1 or us[k] >= W - 2 or vs[k] >= H - 2:
            att[k, 0] = -1.0; continue
        # dust between the star and the camera
        tau = 0.0; t = 0.0
        ds = min(0.012 / (abs(dz) + 0.08), 0.09)
        h = (k * 2654435761) & 0xffff
        t = ds * (h / 65536.0)
        while True:
            xx = x - t * dx; yy = y - t * dy; zz = z - t * dz
            if abs(zz) > 1.3 or xx * xx + yy * yy > ext * ext: break
            tau += dustat(dust, xx - dbox[0], yy - dbox[1], zz - bil(zw, xx, yy, ext), dbox[2]) * kappa0 * ds
            t += ds
            if tau > 12: break
        att[k, 0] = math.exp(-tau * KAP[0]); att[k, 1] = math.exp(-tau * KAP[1]); att[k, 2] = math.exp(-tau * KAP[2])
    for k in range(n):
        if att[k, 0] < 0: continue
        i = int(us[k]); j = int(vs[k]); fu = us[k] - i; fv = vs[k] - j
        for c in range(3):
            v = lum[k] * col[k, c] * att[k, c]
            out[j, i, c] += v * (1 - fu) * (1 - fv); out[j, i + 1, c] += v * fu * (1 - fv)
            out[j + 1, i, c] += v * (1 - fu) * fv; out[j + 1, i + 1, c] += v * fu * fv


def camera(incl=0.0, az=0.0, width_kpc=44.0, W=1916, H=1118, target=(0, 0, 0), roll=0.0):
    """Looking at the target from 'incl' degrees off the pole (0 = from above, 90 = edge on), turned by az."""
    i = math.radians(incl); a = math.radians(az)
    d = np.array([-math.sin(i) * math.cos(a), -math.sin(i) * math.sin(a), -math.cos(i)])
    right = np.array([-math.sin(a), math.cos(a), 0.0])
    up = np.cross(right, d)
    if roll:
        r = math.radians(roll); right, up = math.cos(r) * right + math.sin(r) * up, -math.sin(r) * right + math.cos(r) * up
    o = np.array(target, float) - 60.0 * d
    return np.concatenate([o, right, up, d, [width_kpc / W]]).astype(np.float32), W, H


def render(G, cam, kappa0=1.0, scat=0.0, star_gain=1.0, hii_gain=1.0, old_gain=1.0):
    camv, W, H = cam
    d = G['d']
    P = np.array([d['hz_old'], 2.2 * d['bulge'], d['bulge_r'], d['bulge_q'], 1.3 * old_gain, 1.6 * d['bar'], d['bar_len'], d['bar_axis'],
                  math.cos(math.radians(d['bar_angle'])), math.sin(math.radians(d['bar_angle'])), scat, 0.45], np.float32)
    scale = camv[12]
    lin = march(W, H, camv, G['zw'], G['old2d'], G['dust'], G['hii'] * hii_gain, G['field'], P, kappa0,
                OLDCOL, BULGECOL, HIICOL, SCATCOL, KAPPA, np.array(G.get('dbox', (0, 0, 20.0)), np.float32), np.array(G.get('hbox', (0, 0, 20.0)), np.float32))
    pts = np.zeros((H, W, 3), np.float32)
    s = G['stars']
    # a point's light per pixel grows as the view comes closer
    points(W, H, camv, G['zw'], s['x'], s['y'], s['z'], s['lum'] * (star_gain * 1.8e-5 / (scale * scale)), s['col'], G['dust'],
           kappa0, KAPPA, pts, np.array(G.get('dbox', (0, 0, 20.0)), np.float32))
    return lin, pts


def front_sky(H, W, seed):
    """What every telescope picture has besides the galaxy: a few stars of our own galaxy in front, the bright ones with
    the telescope's four spikes, and small far galaxies. Own code, by lot."""
    rng = np.random.default_rng(seed + 4242); out = np.zeros((H, W, 3), np.float32); k = H * W / (1916 * 1118.0)
    yy, xx = np.mgrid[-40:41, -40:41].astype(np.float32)
    for i in range(int(34 * k) + 2):                           # far galaxies: small soft ovals, warm
        x = rng.integers(45, W - 45); y = rng.integers(45, H - 45); a = 1.2 + 5.0 * rng.random() ** 2.5; q = 0.25 + 0.75 * rng.random(); th = np.pi * rng.random()
        u = (xx * np.cos(th) + yy * np.sin(th)) / a; v = (-xx * np.sin(th) + yy * np.cos(th)) / (a * q)
        col = np.array([1.0, 0.72 + 0.2 * rng.random(), 0.45 + 0.4 * rng.random()], np.float32)
        out[y - 40:y + 41, x - 40:x + 41] += (0.5 * rng.random() ** 2 + 0.06) * np.exp(-np.hypot(u, v))[..., None] * col
    n = int(150 * k) + 4
    b = (1 - rng.random(n) * (1 - 500.0 ** -0.9)) ** (-1 / 0.9) * 0.9                         # brightness: few bright
    for i in range(n):
        x = rng.integers(45, W - 45); y = rng.integers(45, H - 45); t = rng.random()
        col = np.array([1.0, 0.75 + 0.25 * t, 0.45 + 0.75 * t], np.float32) if rng.random() < 0.7 else np.array([0.8, 0.9, 1.0], np.float32)
        r2 = xx * xx + yy * yy; core = np.exp(-r2 / 1.3) + 0.012 / (1 + r2 / 4.0) ** 1.4
        L = min(30.0, 1.3 * b[i] ** 0.45); ax = np.abs(xx); ay = np.abs(yy)
        spike = (np.exp(-ay * ay / 0.5) * np.exp(-ax / (L / 3 + 0.3)) + np.exp(-ax * ax / 0.5) * np.exp(-ay / (L / 3 + 0.3))) * 0.035 * (b[i] > 25)
        out[y - 40:y + 41, x - 40:x + 41] += b[i] * (core + spike)[..., None] * col
    return out


def develop(lin, pts, seed=0, Q=8.0, soft=0.3, white=14.0, noise=0.006, sky=0.012, psf=0.75, glow=True, front=True):
    """The camera: the telescope's blur and glow, the asinh stretch that keeps colours (Lupton and others 2004),
    the sensor's grain."""
    img = lin + ndi.gaussian_filter(pts, (psf, psf, 0))
    if front: img = img + front_sky(img.shape[0], img.shape[1], seed)
    if glow:
        img = 0.90 * img + 0.07 * ndi.gaussian_filter(img, (3.0, 3.0, 0)) + 0.03 * ndi.gaussian_filter(img, (14.0, 14.0, 0))
    rng = np.random.default_rng(seed)
    img = img + sky * np.array([0.8, 0.9, 1.1]) * 0.02
    I = img.mean(2) + 1e-9
    f = np.arcsinh(Q * I / soft) / (Q * I / soft) / soft * (soft / np.arcsinh(Q * white / soft) * Q / 1.0)
    f = np.arcsinh(Q * I / soft) / np.arcsinh(Q * white / soft) / I
    rgb = img * f[..., None]
    mx = rgb.max(2)
    over = mx > 1
    rgb[over] = rgb[over] / mx[over][:, None] * (1 - 0.0) + 0.0
    rgb = rgb + noise * rng.standard_normal(rgb.shape) * (0.6 + rgb) ** 0.5 + noise * 0.5 * rng.standard_normal(rgb.shape[:2])[..., None]
    rgb = np.clip(rgb, 0, 1) ** (1 / 1.0)
    return (rgb * 255 + 0.5).astype(np.uint8)
