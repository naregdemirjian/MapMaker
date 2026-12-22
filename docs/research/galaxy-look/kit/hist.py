# Trial B: the made history. Gas is not painted: millions of gas parcels are moved through a short history of the
# disc (some hundreds of million years in steps): the disc's uneven turning, the slow-down in the arms, stirring,
# star birth where gas is dense, young stars pushing gas away (bubbles, chimneys). Filaments, spurs, foam, the
# places of clusters and their ages all come out of the one history.
import numpy as np, numba as nb, math
from scipy import ndimage as ndi
from glx import grf, powerfield, EXT, sample

VC = 0.225      # kpc per Myr (220 km/s)
NZ = 16; ZH = 0.56   # the dust volume: 16 slices between -0.56 and +0.56 kpc


@nb.njit(inline='always')
def bil(a, x, y, ext):
    N = a.shape[0]
    u = (x + ext) / (2 * ext) * N - 0.5; v = (y + ext) / (2 * ext) * N - 0.5
    if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: return 0.0
    i = int(u); j = int(v); fu = u - i; fv = v - j
    return (a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv


@nb.njit(parallel=True, fastmath=True)
def step(x, y, z, vx, vy, vz, qx, qy, dt, omp, armmap, armc, ax, ay, fx, fy, fz, dens, dens0, tau, nu, rigid, seed, diff):
    ext = 20.0
    n = x.shape[0]
    for k in nb.prange(n):
        X = x[k]; Y = y[k]
        r = math.sqrt(X * X + Y * Y) + 1e-4
        # stirring: a push that neighbours share (looked up where the parcel was when the stirring began)
        axx = bil(ax, qx[k], qy[k], ext); ayy = bil(ay, qx[k], qy[k], ext)
        # young stars push the gas away, and up out of the plane
        px = bil(fx, X, Y, ext); py = bil(fy, X, Y, ext); pz = bil(fz, X, Y, ext)
        vx[k] += (axx + px) * dt; vy[k] += (ayy + py) * dt
        sgn = 1.0 if z[k] >= 0 else -1.0
        vz[k] += (pz * sgn * 1.0 - nu * nu * z[k]) * dt
        # sticky: gas that runs into dense gas loses its own motion
        d = bil(dens, X, Y, ext) / (bil(dens0, X, Y, ext) + 1e-6)
        damp = math.exp(-dt / tau * (0.2 + min(d, 1.5)))
        vx[k] *= damp; vy[k] *= damp; vz[k] *= math.exp(-dt / 25.0)
        # a little random walk (cheap integer hash: the same on every computer)
        h = (k * 2654435761 + seed * 40503) & 0xffffffff
        h ^= h >> 15; h = (h * 2246822519) & 0xffffffff; h ^= h >> 13
        r1 = ((h & 0xffff) / 65536.0 - 0.5); r2 = (((h >> 16) & 0xffff) / 65536.0 - 0.5)
        X += vx[k] * dt + diff * r1; Y += vy[k] * dt + diff * r2
        z[k] += vz[k] * dt
        # the turning, as seen from the arms' pattern; slower inside an arm (so gas piles up there)
        om = VC / max(r, rigid) - omp
        a = bil(armmap, X, Y, ext)
        dth = om * dt / (1.0 + armc * a)
        c = math.cos(dth); s = math.sin(dth)
        x[k] = c * X - s * Y; y[k] = s * X + c * Y
        vx[k], vy[k] = c * vx[k] - s * vy[k], s * vx[k] + c * vy[k]
        qx[k], qy[k] = c * qx[k] - s * qy[k], s * qx[k] + c * qy[k]


@nb.njit(fastmath=True)
def splat(N, x, y, w, ext=20.0):
    out = np.zeros((N, N), np.float32)
    for k in range(x.shape[0]):
        u = (x[k] + ext) / (2 * ext) * N - 0.5; v = (y[k] + ext) / (2 * ext) * N - 0.5
        if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: continue
        i = int(u); j = int(v); fu = u - i; fv = v - j
        out[j, i] += w[k] * (1 - fu) * (1 - fv); out[j, i + 1] += w[k] * fu * (1 - fv)
        out[j + 1, i] += w[k] * (1 - fu) * fv; out[j + 1, i + 1] += w[k] * fu * fv
    return out


@nb.njit(fastmath=True)
def splat3(N, x, y, z, w, ext=20.0):
    out = np.zeros((NZ, N, N), np.float32)
    for k in range(x.shape[0]):
        u = (x[k] + ext) / (2 * ext) * N - 0.5; v = (y[k] + ext) / (2 * ext) * N - 0.5
        t = (z[k] + ZH) / (2 * ZH) * NZ - 0.5
        if u < 0 or v < 0 or u >= N - 1 or v >= N - 1 or t < 0 or t >= NZ - 1: continue
        i = int(u); j = int(v); l = int(t); fu = u - i; fv = v - j; ft = t - l
        for dl in range(2):
            wz = w[k] * (ft if dl else 1 - ft)
            out[l + dl, j, i] += wz * (1 - fu) * (1 - fv); out[l + dl, j, i + 1] += wz * fu * (1 - fv)
            out[l + dl, j + 1, i] += wz * (1 - fu) * fv; out[l + dl, j + 1, i + 1] += wz * fu * fv
    return out


def history(d, env, armmap, sfmask, rng, N=2048, nparc=8_000_000, T=260.0, dt=4.0, log=print, armc=2.0,
            stir=1.5, feedback=0.12, nclusters=60000, rigid=1.0, snapshot=None, press=4.0, diff=0.014, tau=45.0, armpull=0.25, sfpow=1.6, lift=0.6):
    """env: where the gas starts (face-on map, any size); armmap: the arms' slow-down map; sfmask: where stars may form."""
    M = 1024
    sd = d['seed'] * 1000
    # parcels of equal weight, laid out by the starting map
    Ne = env.shape[0]
    p = env.ravel().astype(np.float64); p /= p.sum()
    idx = rng.choice(p.size, nparc, p=p)
    x = ((idx % Ne) + rng.random(nparc)) / Ne * 2 * EXT - EXT
    y = ((idx // Ne) + rng.random(nparc)) / Ne * 2 * EXT - EXT
    x = x.astype(np.float32); y = y.astype(np.float32)
    z = (0.04 * rng.standard_normal(nparc)).astype(np.float32)
    vx = np.zeros(nparc, np.float32); vy = np.zeros(nparc, np.float32); vz = (0.002 * rng.standard_normal(nparc)).astype(np.float32)
    qx = x.copy(); qy = y.copy()
    # how readily each parcel's gas forms stars: great cloud complexes, moving with the gas (heavy-tailed)
    fert = np.exp(1.2 * sample(grf(1024, 1.2, sd + 77), x, y)).astype(np.float32)
    omp = VC / d['corot']
    nsteps = int(T / dt)
    cl = dict(x=[], y=[], mass=[], born=[])
    zero = np.zeros((M, M), np.float32)
    fx = zero; fy = zero; fz = zero
    w1 = np.ones(nparc, np.float32)
    pxk = M / (2 * EXT)
    dens = splat(M, x, y, w1); dens0 = ndi.gaussian_filter(dens, 1.5 * pxk) + 1e-3
    per = nclusters // nsteps
    gy, gx = np.gradient(ndi.gaussian_filter(armmap, armmap.shape[0] / 1024.0), 2 * EXT / armmap.shape[0])
    wellx = (armpull * 0.0005 * gx).astype(np.float32); welly = (armpull * 0.0005 * gy).astype(np.float32)
    if wellx.shape[0] != M: wellx = ndi.zoom(wellx, M / wellx.shape[0], order=1); welly = ndi.zoom(welly, M / welly.shape[0], order=1)
    for it in range(nsteps):
        t = it * dt
        if it % 5 == 0:   # new stirring every 20 Myr: big slow swirls and small quick ones
            c2 = 1 / (2 * math.pi)   # a field of size L and unit spread has slopes near 2 pi / L
            phi = (0.006 * 3.0 * grf(M, 3.0, sd + 500 + it, 0.5) + 0.010 * 1.2 * grf(M, 1.2, sd + 600 + it, 0.5)
                   + 0.007 * 0.45 * grf(M, 0.45, sd + 700 + it, 0.5) + 0.005 * 0.18 * grf(M, 0.18, sd + 800 + it, 0.5)) * stir * c2
            gy, gx = np.gradient(phi, 2 * EXT / M)
            ax = (-gx / 20.0).astype(np.float32); ay = (-gy / 20.0).astype(np.float32)   # speed gained over 20 Myr
            qx[:] = x; qy[:] = y
        step(x, y, z, vx, vy, vz, qx, qy, dt, omp, armmap, armc, ax, ay, fx, fy, fz, dens, dens0, tau, 2 * math.pi / 70.0, rigid,
             it, diff)
        dens = splat(M, x, y, w1)
        dens0 = ndi.gaussian_filter(dens, 1.5 * pxk) + 1e-3
        # star birth: clusters form in parcels, the likelier the denser the gas round them
        ds = ndi.gaussian_filter(dens, 0.8)
        cand = rng.integers(0, nparc, per * 40)
        u = np.clip(((x[cand] + EXT) / (2 * EXT) * M).astype(int), 0, M - 1); v = np.clip(((y[cand] + EXT) / (2 * EXT) * M).astype(int), 0, M - 1)
        wgt = (ds[v, u] / (dens0[v, u] * 0 + ds.mean() * 4)) ** sfpow * sfmask[(v * sfmask.shape[0]) // M, (u * sfmask.shape[0]) // M]
        wgt = (np.minimum(wgt, 6.0) * fert[cand]).astype(np.float64)
        if wgt.sum() > 0:
            pick = rng.choice(cand.size, per, p=wgt / wgt.sum())
            pc = cand[pick]
            cl['x'].append(x[pc].copy()); cl['y'].append(y[pc].copy())
            cl['mass'].append(((1 - rng.random(per) * (1 - 150.0 ** -1.0)) ** (-1.0)).astype(np.float32))
            cl['born'].append(np.full(per, t, np.float32))
        # clusters turn with the disc (they do not feel the gas's slow-down, so they drift out of the lanes)
        for a in range(len(cl['x'])):
            cx, cy = cl['x'][a], cl['y'][a]
            r = np.hypot(cx, cy) + 1e-4
            dth = (VC / np.maximum(r, rigid) - omp) * dt / (1.0 + 0.5 * armc * sample(armmap, cx, cy, mode='nearest'))
            c, s = np.cos(dth), np.sin(dth)
            cl['x'][a], cl['y'][a] = c * cx - s * cy, s * cx + c * cy
        # the push of the young on the gas
        if feedback > 0 and len(cl['x']) > 0:
            pot = np.zeros((M, M), np.float32); up = np.zeros((M, M), np.float32)
            for a in range(max(0, len(cl['x']) - 5), len(cl['x'])):
                age = t - cl['born'][a][0] + dt
                sp = splat(M, cl['x'][a], cl['y'][a], np.minimum(cl['mass'][a], 400.0) ** 0.7)
                sig = (0.03 + 0.0045 * age) * pxk
                g = ndi.gaussian_filter(sp, sig) * (2 * np.pi * sig * sig) ** 0.5
                pot += g * (1.0 if age < 28 else 0.4)
                if age < 16: up += g
            gy, gx = np.gradient(pot, 2 * EXT / M)
            k = 0.00016 * feedback
            fx = (-gx * k).astype(np.float32); fy = (-gy * k).astype(np.float32)
            fx = np.clip(fx, -0.004, 0.004); fy = np.clip(fy, -0.004, 0.004)
            fz = np.clip(up * 0.0006 * lift, 0, 0.006).astype(np.float32)
        # pressure: gas pushes out of its own crowds, so threads keep a width and thin gas stays between them
        lg = np.log(ndi.gaussian_filter(dens, 2.5) + 0.05 * dens0 + 1e-3)
        gy, gx = np.gradient(lg, 2 * EXT / M)
        cs2 = press * 0.008 ** 2
        fx = fx + np.clip(-cs2 * gx, -0.003, 0.003).astype(np.float32) if feedback > 0 else np.clip(-cs2 * gx, -0.003, 0.003).astype(np.float32)
        fy = fy + np.clip(-cs2 * gy, -0.003, 0.003).astype(np.float32) if feedback > 0 else np.clip(-cs2 * gy, -0.003, 0.003).astype(np.float32)
        fx = fx + wellx; fy = fy + welly
        if snapshot and it % 10 == 9: snapshot(it, dens)
        if it % 10 == 0: log(f'  step {it}/{nsteps}  max dens {dens.max():.0f} mean {dens[dens>0].mean():.1f}')
    vol = splat3(N, x, y, z, w1)
    # smooth lightly; more where parcels are few, so the thin gas is not grainy
    fine = ndi.gaussian_filter(vol, (0.6, 0.8, 0.8)); coarse = ndi.gaussian_filter(vol, (1.0, 3.0, 3.0))
    wgt = np.clip(coarse / (coarse.mean() * 0.8), 0, 1)
    vol = wgt * fine + (1 - wgt) * coarse
    clusters = dict(x=np.concatenate(cl['x']), y=np.concatenate(cl['y']), mass=np.concatenate(cl['mass']),
                    age=(T - np.concatenate(cl['born'])).astype(np.float32))
    return vol.astype(np.float32), clusters
