# A sky of our own (a sketch): a galaxy's disc, bulge, arms and dust worked out as seen from inside it, and its
# stars drawn by lot from the same model. Nothing is taken from any photograph or catalogue.
#   python3 make_sky.py <out folder> [seed]
import sys, zlib, struct, numpy as np
from PIL import Image
out = sys.argv[1]; seed = int(sys.argv[2]) if len(sys.argv) > 2 else 7
rng = np.random.default_rng(seed)
W, H = 2048, 1024

# --- a volume of fractal noise (periodic), for the dust's and the arms' clumps
N = 128
k = np.fft.fftfreq(N) * N
kx, ky, kz = np.meshgrid(k, k, k, indexing='ij')
kk = np.sqrt(kx * kx + ky * ky + kz * kz); kk[0, 0, 0] = 1
def volume(power):
    f = np.fft.fftn(rng.standard_normal((N, N, N))) * kk ** (-power); f[0, 0, 0] = 0
    v = np.real(np.fft.ifftn(f)); return (v / v.std()).astype(np.float32)
DUST, KNOT = volume(1.7), volume(1.5)
def noise(vol, p, scale):
    i = np.floor(p * (N / scale)).astype(np.int64) % N
    return vol[i[..., 0], i[..., 1], i[..., 2]]

# --- the galaxy (kiloparsecs; the eye at R0 from its middle, a little above its plane)
R0, Z0 = 8.2, 0.02
ARMS, PITCH = 4, np.tan(np.radians(12.5))
def arms(R, phi, width):
    # (Log spirals: the distance in phase from the nearest arm.)
    ph = ARMS * (phi - np.log(np.maximum(R, 0.3) / 3.0) / PITCH)
    return np.exp(-(1 - np.cos(ph)) / (width * width)) * np.exp(-np.maximum(R - 13, 0) / 1.5)
def model(p, near=None):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    amp = 1.0 if near is None else np.clip(near / 0.45, 0, 1) ** 1.5
    R = np.sqrt(x * x + y * y); phi = np.arctan2(y, x)
    disc = np.exp(-R / 2.6) / np.cosh(z / 0.32) ** 2 * np.exp(-np.maximum(R - 14, 0))
    # (The bulge: a short bar, flattened.)
    c, s = np.cos(0.45), np.sin(0.45); xb, yb = x * c + y * s, -x * s + y * c
    rb = np.sqrt((xb / 1.6) ** 2 + (yb / 0.65) ** 2 + (z / 0.5) ** 2)
    bulge = 9.0 * np.exp(-rb ** 1.3 / 0.42)
    arm = arms(R, phi, 0.62) * np.clip((R - 2.2) / 0.8, 0, 1)
    young = np.exp(-R / 3.4) / np.cosh(z / 0.09) ** 2 * arm * np.exp(0.9 * amp * np.clip(noise(KNOT, p, 3.1), -2, 2.5))
    knots = young * np.clip(amp * noise(KNOT, p, 0.9) - 1.6, 0, 3)
    dn = 0.75 * noise(DUST, p, 6.3) + 0.55 * noise(DUST, p, 1.7) + 0.35 * noise(DUST, p, 0.47)
    dust = 7.5 * np.exp(-R / 4.2) / np.cosh(z / 0.075) ** 2 * (0.35 + 1.5 * arms(R, phi + 0.11, 0.7)) * np.exp(1.25 * amp * np.clip(dn, -3, 2.6)) * np.clip((R - 0.8) / 0.8, 0, 1)
    return disc + bulge, young, knots, dust

# --- the sky's axes: where the galaxy's middle and its pole stand in the picture's own axes
def rot(axis, a):
    c, s = np.cos(a), np.sin(a); x, y, z = axis
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])
SKY = rot((0, 0, 1), np.radians(-94)) @ rot((1, 0, 0), np.radians(61))        # the galaxy's axes to the picture's
def to_galaxy(d): return d @ SKY                                                  # (rows: directions in the picture's axes)

# --- the glow: the light along each pixel's line of sight, dimmed by the dust before it
u = (np.arange(W) + 0.5) / W; v = (np.arange(H) + 0.5) / H
ra = 2 * np.pi * (0.5 - u); dec = np.pi * (0.5 - v)
S = 72; s_edges = np.concatenate([[0], np.geomspace(0.03, 30, S)]); s_mid = (s_edges[1:] + s_edges[:-1]) / 2; ds = np.diff(s_edges)
EXT = np.array([0.78, 1.0, 1.32]) * 0.95                                           # (the dust dims blue most)
OLD, YOUNG, KNOTC = np.array([1.0, 0.80, 0.55]), np.array([0.55, 0.75, 1.0]), np.array([1.0, 0.38, 0.5])
glow = np.zeros((H, W, 3), np.float32)
eye = np.array([-R0, 0, Z0])
for r0 in range(0, H, 32):
    rows = slice(r0, min(H, r0 + 32))
    cd = np.cos(dec[rows])[:, None]
    d = np.stack([cd * np.cos(ra)[None, :], cd * np.sin(ra)[None, :], np.sin(dec[rows])[:, None] * np.ones((1, W))], -1)
    g = to_galaxy(d.reshape(-1, 3))                                                # towards +x: the galaxy's middle
    p = eye[None, None, :] + g[:, None, :] * s_mid[None, :, None]
    old, young, knots, dust = model(p, np.broadcast_to(s_mid[None, :], p.shape[:2]))
    tau = np.cumsum(dust * ds[None, :], 1) - 0.5 * dust * ds[None, :]
    col = np.zeros((g.shape[0], 3), np.float32)
    far = np.clip((s_mid - 0.25) / 1.2, 0.08, 1)[None, :]
    for c in range(3):
        t = np.exp(-EXT[c] * tau) * far
        col[:, c] = ((old * OLD[c] * 1.0 + young * YOUNG[c] * 24.0 + knots * KNOTC[c] * 60.0) * t * ds[None, :]).sum(1)
    glow[rows] = col.reshape(-1, W, 3)
# (Two small companion galaxies, off the plane; and the faint light of everything too far to tell apart.)
def blob(lon, lat, size, light, tint):
    c = np.array([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)])
    cd = np.cos(dec)[:, None]
    d = np.stack([cd * np.cos(ra)[None, :], cd * np.sin(ra)[None, :], np.sin(dec)[:, None] * np.ones((1, W))], -1)
    ang = np.arccos(np.clip(d @ c, -1, 1))
    n = noise(KNOT, d * 3.0 + 5.0, 1.0 * size * 9)
    return (light * np.exp(-(ang / size) ** 1.3) * np.exp(0.5 * np.clip(n, -2, 2)))[..., None] * np.array(tint)[None, None, :]
glow += blob(1.1, -0.95, 0.045, 0.9, (0.8, 0.86, 1.0)) + blob(0.45, -0.72, 0.022, 0.7, (0.85, 0.88, 1.0))
lumg = glow @ np.array([0.2126, 0.7152, 0.0722], np.float32)
glow = glow * (0.2 / np.percentile(lumg, 99.6)) + 0.0007
np.save(f'{out}/glow.npy', glow)
byte = np.clip(np.round(255 * (np.log2(np.maximum(glow, 2.0 ** -16)) + 16) / 16), 0, 255).astype(np.uint8)
Image.fromarray(byte, 'RGB').save(f'{out}/stars-glow-2k.webp', lossless=True)

# --- the stars seen one by one: drawn by lot in the space round the eye, by the same model; the brightest kept
M = 6_000_000
# (Places: within 3 kpc, thinner off the plane as the disc is; more where the arms' young stars are.)
rr = 2.4 * rng.random(M) ** (1 / 3); costh = rng.uniform(-1, 1, M); ph = rng.uniform(0, 2 * np.pi, M)
sn = np.sqrt(1 - costh * costh); loc = np.stack([rr * sn * np.cos(ph), rr * sn * np.sin(ph), rr * costh], -1)
p = eye[None, :] + loc
old, young, knots, dust = model(p)
kind_young = rng.random(M) < young * 40 / (young * 40 + old + 1e-9)
keep = rng.random(M) < np.clip((old + young * 40) / 0.12, 0, 1)
# (Their own light: most stars faint, a few very bright; the young ones the brightest and blue.)
lum = np.where(kind_young, 40.0 * rng.pareto(1.2, M), rng.pareto(1.5, M))
giant = (~kind_young) & (rng.random(M) < 0.04); lum = np.where(giant, lum * 60, lum)
# (The dust between: from the eye to the star, a few steps.)
tau = np.zeros(M, np.float32)
for f in (0.125, 0.375, 0.625, 0.875): tau += model(eye[None, :] + loc * f)[3] * rr * 0.25
flux = lum / np.maximum(rr, 0.004) ** 2 * np.exp(-0.95 * tau) * keep
top = np.argsort(flux)[-330_000:]
flux, loc, kind_young, giant, tau = flux[top], loc[top], kind_young[top], giant[top], tau[top]
g = loc / np.linalg.norm(loc, axis=1)[:, None]
d = g @ SKY.T                                                                      # the picture's axes
sra = np.arctan2(d[:, 1], d[:, 0]); sdec = np.arcsin(np.clip(d[:, 2], -1, 1))
PW, PH = 4096, 2048
fx = ((0.5 - sra / (2 * np.pi)) % 1.0) * PW; fy = np.clip((0.5 - sdec / np.pi) * PH, 0, PH - 1e-3)
# (Colours by kind and by lot: blue-white young stars, orange giants, the rest from yellow to white; reddened by dust.)
T = np.where(kind_young, rng.uniform(9000, 22000, len(top)), np.where(giant, rng.uniform(3600, 4900, len(top)), rng.uniform(4800, 9000, len(top))))
kT = 1 / T - 1 / 6500
col = np.stack([np.exp(-23587 * kT), np.exp(-26160 * kT), np.exp(-30942 * kT)], -1)
col *= np.exp(-(EXT[None, :] - EXT[1]) * tau[:, None]); col /= (col @ np.array([0.2126, 0.7152, 0.0722]))[:, None]
# (The light's scale: the median star as today's file has it.)
light = flux[:, None] * col; light *= 0.0167 / np.median(flux)
light = np.minimum(light, 400.0 * col)
b = np.clip(np.round((np.log2(np.maximum(light, 2.0 ** -16)) + 16) * 255 / 26), 0, 255).astype(np.uint8)
kcell = np.floor(fy).astype(np.int64) * PW + np.floor(fx).astype(np.int64)
order = np.argsort(kcell, kind='stable'); kcell, fx, fy, b = kcell[order], fx[order], fy[order], b[order]
gaps = np.diff(np.concatenate([[0], kcell])).astype('<u4')
sub = ((np.floor((fx % 1) * 16).astype(np.uint8) << 4) | np.floor((fy % 1) * 16).astype(np.uint8)).astype(np.uint8)
raw = gaps.tobytes() + sub.tobytes() + b.tobytes()
open(f'{out}/stars-points.bin', 'wb').write(b'STP2' + struct.pack('<iii', len(top), PW, PH) + zlib.compress(raw, 9))
print('glow bytes', np.percentile(byte[..., 1], [1, 25, 50, 75, 95, 99, 100]), 'stars', len(top), 'light bytes', np.percentile(b[:, 1], [1, 50, 99, 100]))
# (A picture to look at: the glow with the stars added, as the eye would see the whole sky.)
pv = glow.copy()
ix = np.clip((fx / 2).astype(int), 0, W - 1); iy = np.clip((fy / 2).astype(int), 0, H - 1)
star_lin = 2.0 ** (b.astype(np.float32) / 255 * 26 - 16)
np.add.at(pv, (iy, ix), star_lin * 0.25)
show = 1 - np.exp(-pv * 9.0)
Image.fromarray(np.clip(255 * show ** (1 / 2.2), 0, 255).astype(np.uint8), 'RGB').save(f'{out}/preview.jpg', quality=92)
