# A design trial of the realistic view of a star map ("Deep space"): the same arithmetic the app's graphics
# card would do for every pixel, written out in numpy so that a picture can be judged before anything is built.
# Nothing here is random at run time: every cloud and far star comes from fixed seeds.
#
#   light arriving  = far sky x what the dust lets through
#                   + star light scattered by the dust (bluer than the star, brighter on the side facing it)
#                   + the glow of nebulae
#                   + the stars themselves (a telescope's image of a point: core, halo, spikes)
#   picture         = lens glow (bloom) -> film curve (tone map) -> vignette, grain
import json, math
import numpy as np

# ------------------------------------------------------------------ noise

class Noise:
    """Gradient noise (Perlin), 2D and 3D, the same on every machine."""
    def __init__(self, seed):
        r = np.random.RandomState(seed)
        p = np.arange(256, dtype=np.int32); r.shuffle(p)
        self.p = np.concatenate([p, p])
        a = r.rand(256) * 2 * np.pi
        self.g2 = np.stack([np.cos(a), np.sin(a)], 1)
        g = r.randn(256, 3); self.g3 = g / np.linalg.norm(g, axis=1, keepdims=True)

    @staticmethod
    def fade(t): return t * t * t * (t * (t * 6 - 15) + 10)

    def n2(self, x, y):
        xi = np.floor(x).astype(np.int32); yi = np.floor(y).astype(np.int32)
        xf = x - xi; yf = y - yi; xi &= 255; yi &= 255
        u = self.fade(xf); v = self.fade(yf); p = self.p
        def dot(ix, iy, dx, dy):
            g = self.g2[p[p[ix] + iy] & 255]
            return g[..., 0] * dx + g[..., 1] * dy
        a = dot(xi, yi, xf, yf); b = dot(xi + 1, yi, xf - 1, yf)
        c = dot(xi, yi + 1, xf, yf - 1); d = dot(xi + 1, yi + 1, xf - 1, yf - 1)
        return (a + u * (b - a)) + v * ((c + u * (d - c)) - (a + u * (b - a)))

    def n3(self, x, y, z):
        xi = np.floor(x).astype(np.int32); yi = np.floor(y).astype(np.int32); zi = np.floor(z).astype(np.int32)
        xf = x - xi; yf = y - yi; zf = z - zi; xi &= 255; yi &= 255; zi &= 255
        u = self.fade(xf); v = self.fade(yf); w = self.fade(zf); p = self.p
        def dot(ix, iy, iz, dx, dy, dz):
            g = self.g3[p[p[p[ix] + iy] + iz] & 255]
            return g[..., 0] * dx + g[..., 1] * dy + g[..., 2] * dz
        def lerp(a, b, t): return a + t * (b - a)
        x1 = lerp(dot(xi, yi, zi, xf, yf, zf), dot(xi + 1, yi, zi, xf - 1, yf, zf), u)
        x2 = lerp(dot(xi, yi + 1, zi, xf, yf - 1, zf), dot(xi + 1, yi + 1, zi, xf - 1, yf - 1, zf), u)
        y1 = lerp(x1, x2, v)
        x1 = lerp(dot(xi, yi, zi + 1, xf, yf, zf - 1), dot(xi + 1, yi, zi + 1, xf - 1, yf, zf - 1), u)
        x2 = lerp(dot(xi, yi + 1, zi + 1, xf, yf - 1, zf - 1), dot(xi + 1, yi + 1, zi + 1, xf - 1, yf - 1, zf - 1), u)
        return lerp(y1, lerp(x1, x2, v), w)

    def fbm2(self, x, y, octaves=5, gain=0.5, lac=2.03):
        s = 0.0; a = 0.5; f = 1.0
        for i in range(octaves):
            s = s + a * self.n2(x * f + 17.1 * i, y * f - 9.7 * i); a *= gain; f *= lac
        return s  # about -0.5 .. 0.5

    def ridged2(self, x, y, octaves=5, gain=0.55, lac=2.07):
        s = 0.0; a = 0.5; f = 1.0; w = 1.0
        for i in range(octaves):
            n = 1.0 - np.abs(self.n2(x * f + 5.3 * i, y * f + 8.9 * i)) * 2.0
            n = np.clip(n, 0, 1) ** 2 * w; w = np.clip(n * 1.6, 0, 1)
            s = s + a * n; a *= gain; f *= lac
        return s  # 0 .. about 1

    def fbm3(self, x, y, z, octaves=4, gain=0.5, lac=2.03):
        s = 0.0; a = 0.5; f = 1.0
        for i in range(octaves):
            s = s + a * self.n3(x * f + 17.1 * i, y * f - 9.7 * i, z * f + 3.3 * i); a *= gain; f *= lac
        return s

    def ridged3(self, x, y, z, octaves=4, gain=0.55, lac=2.07):
        s = 0.0; a = 0.5; f = 1.0; w = 1.0
        for i in range(octaves):
            n = 1.0 - np.abs(self.n3(x * f + 5.3 * i, y * f + 8.9 * i, z * f - 2.1 * i)) * 2.0
            n = np.clip(n, 0, 1) ** 2 * w; w = np.clip(n * 1.6, 0, 1)
            s = s + a * n; a *= gain; f *= lac
        return s


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def srgb_to_lin(c): c = np.asarray(c, np.float64); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin_to_srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
def hexlin(h): h = h.lstrip('#'); return srgb_to_lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

# The colour of each type of star's light (black-body colours, a little richer than a screen white-point shows them).
STAR_LIGHT = {
    'O': '#8fa8ff', 'B': '#9fb6ff', 'A': '#c4d2ff', 'F': '#f3f1ff', 'G': '#fff0d2', 'K': '#ffcf96', 'M': '#ffab72',
    'L': '#ff7e4a', 'T': '#e0486a', 'W': '#b9cdff', '?': '#dcdcdc',
}

def luminosity(mag): return 10 ** (-0.4 * (mag - 4.83))  # in Suns, from the absolute magnitude

# ------------------------------------------------------------------ the dust

def ambient_dust(nz, x, y, o):
    """How much dust lies along the line of sight at each place of the map (x, y in light-years).
    Cloud banks with clear space between them; inside a bank billows, combed wisps and a few dark knots."""
    S = o.get('dust_size', 24.0); more = o.get('more_octaves', 0)
    px, py = x / S + o.get('dust_dx', 0.0), y / S + o.get('dust_dy', 0.0)
    wx = nz.fbm2(px * 0.5 + 11.3, py * 0.5 + 4.1, 3) * 2; wy = nz.fbm2(px * 0.5 - 7.1, py * 0.5 + 23.7, 3) * 2
    a = o.get('warp', 0.55)
    qx, qy = px + a * wx, py + a * wy
    # where the banks are
    env = nz.fbm2(qx * 0.40 + 5.5, qy * 0.40 - 2.5, 4) + 0.5
    E = smooth(o.get('dust_from', 0.47), o.get('dust_to', 0.63), env)
    # billows: heaped, with ragged edges
    bil = nz.fbm2(qx * 1.25, qy * 1.25, 7 + more) + 0.5
    body = smooth(0.42, 0.66, bil + 0.22 * (E - 0.5)) * E
    # wisps: fine threads that follow the flow
    fx, fy = px + 1.25 * a * wx, py + 1.25 * a * wy
    v2x = nz.fbm2(fx * 1.6 + 3.3, fy * 1.6 - 1.7, 3) * 2; v2y = nz.fbm2(fx * 1.6 + 17.9, fy * 1.6 + 6.2, 3) * 2
    fil = nz.ridged2(fx * 2.3 + 0.30 * v2x, fy * 2.3 + 0.30 * v2y, 7 + more)
    fine = nz.ridged2(fx * 6.1 + 0.45 * v2y, fy * 6.1 - 0.45 * v2x, 5 + more)
    Es = smooth(o.get('dust_from', 0.47) - 0.10, o.get('dust_to', 0.63), env)
    d = body * (0.50 + 0.85 * fil ** 1.7 + 0.30 * fine ** 2 * fil) + Es * (0.05 + 0.34 * fil ** 2.6 + 0.10 * fine ** 3)
    knot = smooth(0.68, 0.84, bil) * E * (0.7 + 0.6 * fil)
    d = d + 1.5 * knot * o.get('cores', 1.0)
    return d * o.get('dust', 1.0), fil

def blur(img, sigma):
    """A Gaussian blur (through the frequencies: exact, and quick at any width)."""
    if sigma <= 0: return img
    h, w = img.shape[:2]
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
    if img.ndim == 2: return np.fft.irfft2(np.fft.rfft2(img) * g, s=(h, w))
    return np.stack([np.fft.irfft2(np.fft.rfft2(img[..., c]) * g, s=(h, w)) for c in range(img.shape[2])], -1)

def blur_pad(img, sigma):
    """The same without the picture's edges wrapping round."""
    p = int(min(max(8, sigma * 3), min(img.shape[:2]) - 1))
    pad = ((p, p), (p, p)) + (((0, 0),) if img.ndim == 3 else ())
    return blur(np.pad(img, pad, mode='reflect'), sigma)[p:-p, p:-p]

# ------------------------------------------------------------------ the far sky

def far_sky(nz, W, H, o, shift=(0.0, 0.0)):
    """Thousands of faint far stars and the faint glow of those too far to tell apart."""
    r = np.random.RandomState(o.get('sky_seed', 4))
    n = int(o.get('sky_stars', 24000) * W * H / (1274 * 970))
    sx = (r.rand(n) * 1.3 - 0.15) * W + shift[0]; sy = (r.rand(n) * 1.3 - 0.15) * H + shift[1]
    flux = 0.0095 * r.rand(n) ** (-1 / 1.15)            # many faint, few bright
    flux = np.minimum(flux, 1.6) * o.get('sky_gain', 1.0)
    t = r.rand(n)[:, None]
    cols = np.where(t < 0.26, hexlin('#ffdcb8'), np.where(t < 0.60, hexlin('#fff4e6'), np.where(t < 0.88, hexlin('#f2f5ff'), hexlin('#cbd9ff'))))
    yy, xx = np.mgrid[0:H, 0:W]
    crowd = smooth(-0.16, 0.26, nz.fbm2(xx / 460.0 + 3.1, yy / 460.0 + 9.2, 4))      # where far stars crowd (star clouds)
    keep = r.rand(n) < 0.30 + 0.70 * crowd[np.clip(sy.astype(int), 0, H - 1), np.clip(sx.astype(int), 0, W - 1)]
    sx, sy, flux, cols = sx[keep], sy[keep], flux[keep], cols[keep]
    sky = np.zeros((H, W, 3))
    splat(sky, sx, sy, flux[:, None] * cols, 0.60)
    glow = (0.35 + 1.0 * crowd) * (0.6 + 0.55 * (nz.fbm2(xx / 110.0, yy / 110.0, 4) + 0.5))
    sky += glow[..., None] * np.array(o.get('sky_glow', [0.0066, 0.0074, 0.0108])) * o.get('sky_glow_gain', 1.0)
    return sky, (sx, sy, flux, cols)

def splat(img, sx, sy, rgb, sigma):
    """Small round points of light added to the picture (each the lens's image of a far star)."""
    H, W = img.shape[:2]; R = max(2, int(math.ceil(sigma * 3)))
    ix = np.floor(sx).astype(int); iy = np.floor(sy).astype(int)
    norm = 1.0 / (2 * np.pi * sigma * sigma)
    for oy in range(-R, R + 1):
        for ox in range(-R, R + 1):
            px = ix + ox; py = iy + oy
            ok = (px >= 0) & (px < W) & (py >= 0) & (py < H)
            w = np.exp(-((px + 0.5 - sx) ** 2 + (py + 0.5 - sy) ** 2) / (2 * sigma * sigma)) * norm
            np.add.at(img, (py[ok], px[ok]), rgb[ok] * w[ok, None])

# ------------------------------------------------------------------ the stars of the map

def star_image(img, sx, sy, col, flux, o, spikes=True):
    """One star as a telescope shows a point of light: a hot core, a wide soft halo, and fine rays on the brightest."""
    H, W = img.shape[:2]
    reach = int(min(260, 10 + 46 * flux ** 0.5))
    x0, x1 = max(0, int(sx) - reach), min(W, int(sx) + reach + 1); y0, y1 = max(0, int(sy) - reach), min(H, int(sy) + reach + 1)
    if x0 >= x1 or y0 >= y1: return
    yy, xx = np.mgrid[y0:y1, x0:x1]; dx = xx + 0.5 - sx; dy = yy + 0.5 - sy; r2 = dx * dx + dy * dy
    core_s = o.get('star_core', 0.85)
    core = np.exp(-r2 / (2 * core_s ** 2)) / (2 * np.pi * core_s ** 2)
    a = o.get('star_halo', 2.6)
    halo = (1 + r2 / (a * a)) ** -1.55 * 0.030 * o.get('halo', 1.0)
    wide = (1 + r2 / (26.0 ** 2)) ** -1.5 * 0.00022 * o.get('halo', 1.0)
    v = core + halo + wide
    hot = np.minimum(1.0, core * 6)[..., None]            # the core burns towards white
    c = col * (1 - hot * 0.55) + hot * 0.55
    add = (flux * v)[..., None] * c
    if spikes and flux > o.get('spike_from', 9.0):
        k = (flux - o.get('spike_from', 9.0)) * 0.0042 * o.get('spikes', 1.0)
        ang = o.get('spike_turn', 0.0)
        ca, sa = math.cos(ang), math.sin(ang); u = dx * ca + dy * sa; w = -dx * sa + dy * ca
        L = 7 + 9.5 * flux ** 0.5
        for (al, ac) in ((u, w), (w, u)):
            sp = np.exp(-(ac / 0.72) ** 2) * np.exp(-np.abs(al) / L) / (1 + np.abs(al) / 6.0)
            add += (k * sp)[..., None] * (col * 0.7 + 0.3)
    img[y0:y1, x0:x1] += add

# ------------------------------------------------------------------ lens and film

def bloom(hdr, o):
    b = np.zeros_like(hdr)
    for sig, w in ((2.5, 0.10), (7, 0.07), (20, 0.05), (60, 0.035)):
        b += w * blur_pad(hdr, sig * o.get('bloom_size', 1.0))
    return hdr + b * o.get('bloom', 1.0)

def film(hdr, o):
    x = hdr * o.get('exposure', 1.0)
    # a film-like curve: deep blacks kept, highlights roll off softly to white instead of clipping
    lum = x @ np.array([0.2126, 0.7152, 0.0722])
    sat = o.get('saturation', 1.08)
    x = lum[..., None] + (x - lum[..., None]) * sat
    x = np.maximum(x, 0)
    y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    return np.clip(y, 0, 1)

def finish(ldr_lin, o, seed=11):
    H, W = ldr_lin.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    r2 = ((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2
    v = 1 - o.get('vignette', 0.22) * smooth(0.35, 1.9, r2)
    out = lin_to_srgb(ldr_lin * v[..., None])
    g = np.random.RandomState(seed).randn(H, W) * o.get('grain', 0.006)
    return np.clip(out + g[..., None], 0, 1)


def sample(img, px, py):
    """The picture's value at places between its points."""
    H, W = img.shape[:2]
    px = np.clip(px, 0, W - 1.001); py = np.clip(py, 0, H - 1.001)
    x0 = px.astype(np.int32); y0 = py.astype(np.int32); fx = px - x0; fy = py - y0
    a = img[y0, x0]; b = img[y0, x0 + 1]; c = img[y0 + 1, x0]; d = img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def lit_by(stars, dens, px_per_ly, o, top=12, steps=14):
    """The star light reaching each place of the dust. The brightest stars cast shadows: their light is dimmed by the
    dust it crosses on the way. Each star has 'sx','sy' (where it is on the picture), 'h', 'lum_d', 'col'."""
    H, W = dens.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float64); xx += 0.5; yy += 0.5
    I = np.zeros((H, W, 3)); Fx = np.zeros((H, W)); Fy = np.zeros((H, W))
    r0 = (o.get('light_soft', 1.25) * px_per_ly) ** 2
    k = o.get('shadow', 1.0); half = o.get('slab_half', 5.0)
    soft = blur_pad(dens, 1.2)
    order = sorted(stars, key=lambda q: -q['lum_d'])
    rs = np.random.RandomState(3); jit = rs.rand(H, W)
    for n, s in enumerate(order):
        dx = xx - s['sx']; dy = yy - s['sy']
        hp = 0.45 * s['h'] * px_per_ly
        d2 = dx * dx + dy * dy + hp * hp + r0
        e = s['lum_d'] * px_per_ly ** 2 * (d2 - 0.72 * r0) / (d2 * d2)   # light per place; little right beside the star, which clears its own surroundings
        if n < top and k > 0:
            tau = np.zeros((H, W))
            for i in range(steps):
                t = (i + jit) / steps
                tau += sample(soft, s['sx'] + dx * t - 0.5, s['sy'] + dy * t - 0.5)
            dist = np.sqrt(dx * dx + dy * dy) / px_per_ly
            inside = min(1.0, half / (abs(s['h']) + 1e-3))
            e = e * np.exp(-k * 0.16 * tau / steps * dist * inside)
        I += e[..., None] * s['col']
        inv = e / np.sqrt(d2); Fx += inv * dx; Fy += inv * dy
    return I, Fx, Fy

def over(pic, layer):
    """A layer with clear parts laid over a picture (the ordinary way, as in a video editor)."""
    a = layer[..., 3:4]
    return pic * (1 - a) + layer[..., :3] * a

def as_layer(before, after):
    """The layer that, laid over `before` the ordinary way, gives exactly `after`: how light is handed to an export as a layer."""
    e = 1e-6
    up = (after - before) / np.maximum(1 - before, e); dn = (before - after) / np.maximum(before, e)
    a = np.clip(np.maximum(up, dn).max(-1, keepdims=True), 0, 1)
    c = np.clip((after - before * (1 - a)) / np.maximum(a, e), 0, 1)
    return np.concatenate([c, a], -1)
