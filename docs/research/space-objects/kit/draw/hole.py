# A black hole as it would look: true light paths round a hole that does not turn (Schwarzschild), a thin disc of hot gas
# (its heat by distance, its light shifted by its speed and by the climb out), the app's own sky bent behind it.
# Lengths in horizon radii. Prints how long it took.
import numpy as np, sys, time
from PIL import Image
import sky
PI = np.pi
class Paths:
    def __init__(s, D, phimax=3 * PI + 1.2, dphi=.004):
        s.D = D; bc = 1.5 * np.sqrt(3); s.tc = np.arcsin(bc / D * np.sqrt(1 - 1 / D))   # the edge of the dark
        e = np.exp(np.linspace(np.log(1e-7), np.log(1.), 1500))
        s.th = np.unique(np.concatenate([s.tc - e[e < s.tc * .999], s.tc + e * (PI - .002 - s.tc)])); n = len(s.th)
        u = np.full(n, 1 / D); v = (1 / D) * np.sqrt(1 - 1 / D) / np.tan(s.th); m = int(phimax / dphi) + 1; s.dphi = dphi
        U = np.empty((m, n), np.float32); U[0] = u; esc = np.full(n, np.nan); f = lambda u: 1.5 * u * u - u
        for i in range(1, m):
            h = dphi; k1u, k1v = v, f(u); k2u, k2v = v + .5 * h * k1v, f(u + .5 * h * k1u); k3u, k3v = v + .5 * h * k2v, f(u + .5 * h * k2u); k4u, k4v = v + h * k3v, f(u + h * k3u)
            un = u + h / 6 * (k1u + 2 * k2u + 2 * k3u + k4u); v = v + h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v)
            cross = np.isnan(esc) & (u > 0) & (un <= 0); esc[cross] = ((i - 1) + (u / np.where(cross, u - un, 1))[cross]) * dphi
            gone = ~np.isnan(esc); un = np.where(gone, -.01, np.minimum(un, 2.)); v = np.where(gone | (un >= 2), 0, v); u = un; U[i] = u
        s.U = U; s.esc = esc; s.inside = s.th < s.tc   # (never escapes: swallowed)
        ok = ~s.inside & ~np.isnan(esc); s.t_out = s.th[ok]; s.f_out = esc[ok]      # falling with th
    def u_at(s, th, phi):
        j = np.interp(th, s.th, np.arange(len(s.th))); j0 = np.minimum(j.astype(int), len(s.th) - 2); fj = j - j0
        i = np.clip(phi / s.dphi, 0, len(s.U) - 1.001); i0 = i.astype(int); fi = i - i0; U = s.U
        return (U[i0, j0] * (1 - fj) + U[i0, j0 + 1] * fj) * (1 - fi) + (U[i0 + 1, j0] * (1 - fj) + U[i0 + 1, j0 + 1] * fj) * fi
    def angle_out(s, th): return np.interp(th, s.t_out, s.f_out)
    def seen_at(s, phi): return np.interp(phi, s.f_out[::-1], s.t_out[::-1], left=np.nan, right=np.nan)
def unit(v): return v / np.linalg.norm(v, axis=-1, keepdims=True)
def camera(D, elev, roll=0., fov=58., shift=(0., 0.)):
    """the eye `elev` degrees over the disc, the hole at `shift` (shares of half the picture's width) from the middle"""
    e = np.radians(elev); pos = D * np.array([np.cos(e), 0, np.sin(e)]); f = -pos / D; r = unit(np.cross(f, [0, 0, 1.])); u = np.cross(r, f)
    a = np.radians(roll); r, u = np.cos(a) * r + np.sin(a) * u, -np.sin(a) * r + np.cos(a) * u; t = np.tan(np.radians(fov / 2))
    f2 = unit(f - r * shift[0] * t - u * shift[1] * t); r2 = unit(np.cross(f2, u)); return dict(pos=pos, f=f2, r=r2, u=np.cross(r2, f2), t=t, D=D)
def film(x, k=1.8, n=2.4, p=.7): y = k * np.maximum(x, 0); return (y / (1 + y ** n) ** (1 / n)) ** p
def blur(a, s):
    for ax in (0, 1):
        r = int(3 * s) + 1; q = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); q /= q.sum(); n = a.shape[ax]; m = 1
        while m < n + 2 * r: m *= 2
        Q = np.fft.rfft(np.roll(np.pad(q, (0, m - len(q))), -r)); sh = [1, 1, 1]; sh[ax] = -1
        a = np.take(np.fft.irfft(np.fft.rfft(a, m, axis=ax) * Q.reshape(sh), m, axis=ax), np.arange(n), axis=ax)
    return a.astype(np.float32)
def draw(W, H, cam, disc=None, ss=3, turn=np.eye(3), glow_gain=.12, star_gain=1., stars=True, sigma=.62, glare=1., paths=None, sky_fn=None, tint=None, alpha=False):
    """disc: dict(T (peak heat, K), rin, rout, way 'all'|'eye', gain). Returns linear light (H, W, 3)."""
    P = paths or Paths(cam['D']); D = cam['D']; e1 = cam['pos'] / D; out = np.zeros((H, W, 3), np.float32); hit = np.zeros((H, W), np.float32)
    for y0 in range(0, H, 64):
        y1 = min(H, y0 + 64); ys = (np.arange(y0 * ss, y1 * ss) + .5) / ss; xs = (np.arange(W * ss) + .5) / ss
        nx = (xs - W / 2) / (W / 2) * cam['t']; ny = (H / 2 - ys) / (W / 2) * cam['t']
        n = unit(cam['f'] + nx[None, :, None] * cam['r'] + ny[:, None, None] * cam['u'])
        c = -(n @ e1); th = np.arccos(np.clip(c, -1, 1)); e2 = n + c[..., None] * e1; e2 /= np.maximum(np.linalg.norm(e2, axis=-1, keepdims=True), 1e-9)
        dark = th < P.tc; col = np.zeros(n.shape, np.float32); done = np.zeros(th.shape, bool)
        if disc:
            pc = np.arctan2(-e1[2], e2[..., 2]) % PI; b = D * np.sin(th) / np.sqrt(1 - 1 / D)
            lz = -b * (e1[0] * e2[..., 1] - e1[1] * e2[..., 0])          # the light's own turning about the disc's axis (it comes the other way)
            for k in range(3):
                u = P.u_at(th, pc + k * PI); r = np.where((u > 1e-4) & (u < 1.), 1 / np.maximum(u, 1e-4), 0); on = ~done & (r > disc['rin']) & (r < disc['rout'])
                if not on.any(): continue
                rr = r[on]; om = np.sqrt(.5 / rr ** 3); g = np.sqrt(1 - 1.5 / rr) / (1 - disc.get('way_round', 1) * om * lz[on]) / np.sqrt(1 - 1 / D)
                x = disc['rin'] / rr; shape = (x ** 3 * (1 - np.sqrt(x))) ** .25 / .4880; T = disc['T'] * shape
                if disc.get('way', 'all') == 'eye': light = sky.heat(g * T) / sky.heat(np.array(disc['T'])).max()
                else:
                    h = sky.heat(g * np.maximum(T, 900)); light = h / np.maximum((h @ np.array([.2126, .7152, .0722]))[:, None], 1e-9) * ((g * shape) ** disc.get('power', 4))[:, None]
                if tint is not None: light = tint(g * shape)
                fade = np.clip((disc['rout'] - rr) / (disc['rout'] * disc.get('soft', .25)), 0, 1); fade = fade * fade * (3 - 2 * fade)
                a = fade[:, None]; back = np.zeros_like(light)
                if (fade < 1).any() and sky_fn is None:
                    q = th[on]; fo = P.angle_out(q); d = np.cos(fo)[:, None] * e1 + np.sin(fo)[:, None] * e2[on]; back = np.where((q > P.tc)[:, None], sky.glow(d @ turn) * glow_gain, 0)
                col[on] = light * disc['gain'] * a + back * (1 - a); done |= on
        free = ~done & ~dark
        if free.any():
            fo = P.angle_out(th[free]); d = np.cos(fo)[:, None] * e1 + np.sin(fo)[:, None] * e2[free]
            col[free] = (sky_fn(d) if sky_fn else sky.glow(d @ turn) * glow_gain)
        sh = (y1 - y0, ss, W, ss); out[y0:y1] = col.reshape(*sh, 3).mean((1, 3)); hit[y0:y1] = (done | dark).reshape(sh).mean((1, 3))
    if stars:
        for f, gain in (('sky-stars.bin', 1.), ('sky-stars-own.bin', 1.)):
            d, L = sky.points(f); d = d @ turn.T
            lum = L @ np.array([.2126, .7152, .0722], np.float32); chi = np.arccos(np.clip(d @ e1, -1, 1)); e2 = d - (d @ e1)[:, None] * e1; e2 /= np.maximum(np.linalg.norm(e2, axis=1, keepdims=True), 1e-9)
            for phi, sgn in ((chi, 1.), (2 * PI - chi, -1.), (2 * PI + chi, 1.)):
                th = P.seen_at(phi); dt = (P.seen_at(phi + 1e-3) - P.seen_at(phi - 1e-3)) / 2e-3; mu = np.abs(np.sin(th) * dt / np.maximum(np.sin(chi), 1e-6))
                n = -np.cos(th)[:, None] * e1 + sgn * np.sin(th)[:, None] * e2; z = n @ cam['f']; ok = np.isfinite(th) & np.isfinite(mu) & (z > .05)
                x = (n[ok] @ cam['r']) / z[ok] / cam['t'] * W / 2 + W / 2; y = H / 2 - (n[ok] @ cam['u']) / z[ok] / cam['t'] * W / 2
                # the app's law: a star's light on the map, the faint held up against the bright
                w = L[ok] * (np.minimum(mu[ok], 30.) * star_gain * gain * (np.maximum(lum[ok], 1e-6) ** -.42))[:, None]
                keep = (x > 2) & (x < W - 3) & (y > 2) & (y < H - 3) & (w.max(1) > 2e-3); x, y, w = x[keep], y[keep], w[keep]
                xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); seen = hit[yi, xi] < .5; x, y, w, xi, yi = x[seen], y[seen], w[seen], xi[seen], yi[seen]
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        q = np.exp(-((xi + dx + .5 - x) ** 2 + (yi + dy + .5 - y) ** 2) / (2 * sigma ** 2)); np.add.at(out, (yi + dy, xi + dx), (w * q[:, None]).astype(np.float32))
    if alpha: return out, hit
    if glare and disc:
        s = np.minimum(out, 12.); S = W / 930.
        out = out + glare * (.055 * blur(s, 5 * S) + .035 * blur(s, 18 * S) + .022 * blur(s, 60 * S))
    return out
def save(a, name, **o): Image.fromarray((sky_out(a, **o) * 255 + .5).astype(np.uint8)).save(name, quality=94)
def sky_out(a, k=1.8, n=2.4, p=.7): return film(a, k, n, p)
if __name__ == '__main__':
    t = time.time(); W, H = 930, 714; cam = camera(30, 9, roll=-14); P = Paths(30); print('paths', round(time.time() - t, 1)); 
    for name, disc in (('t-quiet', None), ('t-all', dict(T=1e7, rin=3, rout=16, gain=1.6, soft=.5)), ('t-eye', dict(T=1e7, rin=3, rout=13, gain=1.2, way='eye', soft=.3))):
        a = draw(W, H, cam, disc, ss=2, paths=P); save(a, name + '.jpg'); print(name, round(time.time() - t, 1))
