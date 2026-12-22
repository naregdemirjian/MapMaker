# Round 2. The history as gas dynamics: gas parcels move under real forces in the galaxy's turning field (the disc's
# pull, the arms' wave and the bar as turning patterns), with pressure, shocks (parcels that run into a crowd take the
# crowd's motion), the gas's own gravity (which gathers the squeezed gas into clouds), star birth in dense gas and the
# push of the newborn. Nothing is placed: lanes, feathers, clouds and bar lanes are where the forces leave the gas.
# Units: kpc, Myr (1 km/s = 0.001023 kpc/Myr).
import math, numpy as np, numba as nb
from scipy import ndimage as ndi
EXT = 20.0
KMS = 0.001023

@nb.njit(inline='always')
def bil(a, u, v):
    i = int(u); j = int(v); fu = u - i; fv = v - j
    return (a[j, i] * (1 - fu) + a[j, i + 1] * fu) * (1 - fv) + (a[j + 1, i] * (1 - fu) + a[j + 1, i + 1] * fu) * fv

@nb.njit(parallel=True, fastmath=True)
def splat3(M, x, y, vx, vy, nt):
    """Mass and momentum on the mesh (cloud in cell), in nt threads' own sheets, summed."""
    out = np.zeros((nt, 3, M, M), np.float32)
    n = x.shape[0]; sc = M / (2 * EXT)
    for t in nb.prange(nt):
        o = out[t]
        for k in range(t * n // nt, (t + 1) * n // nt):
            u = (x[k] + EXT) * sc - 0.5; v = (y[k] + EXT) * sc - 0.5
            if u < 0 or v < 0 or u >= M - 1 or v >= M - 1: continue
            i = int(u); j = int(v); fu = u - i; fv = v - j
            w00 = (1 - fu) * (1 - fv); w01 = fu * (1 - fv); w10 = (1 - fu) * fv; w11 = fu * fv
            o[0, j, i] += w00; o[0, j, i + 1] += w01; o[0, j + 1, i] += w10; o[0, j + 1, i + 1] += w11
            a = vx[k]; o[1, j, i] += w00 * a; o[1, j, i + 1] += w01 * a; o[1, j + 1, i] += w10 * a; o[1, j + 1, i + 1] += w11 * a
            a = vy[k]; o[2, j, i] += w00 * a; o[2, j, i + 1] += w01 * a; o[2, j + 1, i] += w10 * a; o[2, j + 1, i + 1] += w11 * a
    s = out[0]
    for t in range(1, nt): s += out[t]
    return s

@nb.njit(parallel=True, fastmath=True)
def kickdrift(x, y, z, vx, vy, vz, qx, qy, stx, sty, dt, ax, ay, ux, uy, q, fz, Sx, Sy, phi, v0, rc, barA, rb, thb, q0, nu, spin, seed, vrand, zdamp):
    """One step. Mesh fields (inertial frame): ax, ay the gas's forces; ux, uy the crowd's motion; q how fast a parcel
    takes it. Sx, Sy: the arms' pull, a map in the pattern's own frame, which is turned by phi."""
    n = x.shape[0]; M = ax.shape[0]; sc = M / (2 * EXT); Ms = Sx.shape[0]; scs = Ms / (2 * EXT)
    cp = math.cos(phi); sp = math.sin(phi)
    for k in nb.prange(n):
        X = x[k]; Y = y[k]
        r2 = X * X + Y * Y
        g = -v0 * v0 / (r2 + rc * rc)
        fx = g * X; fy = g * Y
        # the bar: a two-fold pull, strongest near its ends
        if barA > 0:
            c = math.cos(thb); s = math.sin(thb)
            xb = c * X + s * Y; yb = -s * X + c * Y
            den = (1 + r2 / (rb * rb)) ** 2.5
            # potential -barA (xb^2 - yb^2)/rb^2 / den
            pot = (xb * xb - yb * yb) / (rb * rb)
            dd = -2.5 * pot / (1 + r2 / (rb * rb)) * 2 / (rb * rb)
            gxb = barA * (2 * xb / (rb * rb) + dd * xb) / den; gyb = barA * (-2 * yb / (rb * rb) + dd * yb) / den
            fx += c * gxb - s * gyb; fy += s * gxb + c * gyb
        # the arms' pull, looked up in the pattern's frame
        xp = cp * X + sp * Y; yp = -sp * X + cp * Y
        u = (xp + EXT) * scs - 0.5; v = (yp + EXT) * scs - 0.5
        if u >= 0 and v >= 0 and u < Ms - 1 and v < Ms - 1:
            gx = bil(Sx, u, v); gy = bil(Sy, u, v)
            fx += cp * gx - sp * gy; fy += sp * gx + cp * gy
        u = (X + EXT) * sc - 0.5; v = (Y + EXT) * sc - 0.5
        VX = vx[k]; VY = vy[k]
        if u >= 0 and v >= 0 and u < M - 1 and v < M - 1:
            fx += bil(ax, u, v); fy += bil(ay, u, v)
            ua = (qx[k] + EXT) * sc - 0.5; va = (qy[k] + EXT) * sc - 0.5      # stirring: a push that neighbours share, carried with the gas
            if ua >= 0 and va >= 0 and ua < M - 1 and va < M - 1:
                fx += bil(stx, ua, va); fy += bil(sty, ua, va)
            VX += fx * dt; VY += fy * dt
            qq = bil(q, u, v) + q0
            e = math.exp(-qq * dt)
            UX = bil(ux, u, v); UY = bil(uy, u, v)
            VX = UX + (VX - UX) * e; VY = UY + (VY - UY) * e
            pz = bil(fz, u, v)
            sgn = 1.0 if z[k] >= 0 else -1.0
            vz[k] += (pz * sgn - nu * nu * z[k]) * dt
            vz[k] *= math.exp(-dt * (0.003 + zdamp * (qq - q0)))
        else:
            VX += fx * dt; VY += fy * dt
        if vrand > 0:
            h = (k * 2654435761 + seed * 40503) & 0xffffffff
            h ^= h >> 15; h = (h * 2246822519) & 0xffffffff; h ^= h >> 13
            VX += vrand * ((h & 0xffff) / 65536.0 - 0.5); VY += vrand * (((h >> 16) & 0xffff) / 65536.0 - 0.5)
        vx[k] = VX; vy[k] = VY
        x[k] = X + VX * dt; y[k] = Y + VY * dt; z[k] += vz[k] * dt

@nb.njit(parallel=True, fastmath=True)
def stars_step(x, y, vx, vy, dt, Sx, Sy, phi, v0, rc, barA, rb, thb, sgain):
    """Clusters move freely in the same field (no gas forces): they leave the lane they were born in."""
    n = x.shape[0]; Ms = Sx.shape[0]; scs = Ms / (2 * EXT); cp = math.cos(phi); sp = math.sin(phi)
    for k in nb.prange(n):
        X = x[k]; Y = y[k]; r2 = X * X + Y * Y
        g = -v0 * v0 / (r2 + rc * rc); fx = g * X; fy = g * Y
        if barA > 0:
            c = math.cos(thb); s = math.sin(thb); xb = c * X + s * Y; yb = -s * X + c * Y
            den = (1 + r2 / (rb * rb)) ** 2.5; pot = (xb * xb - yb * yb) / (rb * rb)
            dd = -2.5 * pot / (1 + r2 / (rb * rb)) * 2 / (rb * rb)
            gxb = barA * (2 * xb / (rb * rb) + dd * xb) / den; gyb = barA * (-2 * yb / (rb * rb) + dd * yb) / den
            fx += c * gxb - s * gyb; fy += s * gxb + c * gyb
        xp = cp * X + sp * Y; yp = -sp * X + cp * Y
        u = (xp + EXT) * scs - 0.5; v = (yp + EXT) * scs - 0.5
        if u >= 0 and v >= 0 and u < Ms - 1 and v < Ms - 1:
            gx = bil(Sx, u, v) * sgain; gy = bil(Sy, u, v) * sgain
            fx += cp * gx - sp * gy; fy += sp * gx + cp * gy
        vx[k] += fx * dt; vy[k] += fy * dt; x[k] += vx[k] * dt; y[k] += vy[k] * dt

@nb.njit(parallel=True, fastmath=True)
def splatvol(N, NZ, ZH, x, y, z, nt):
    """The dust cloud: parcels into NZ slices between -ZH and +ZH."""
    out = np.zeros((NZ, N, N), np.float32)
    n = x.shape[0]; sc = N / (2 * EXT)
    for t in nb.prange(nt):                       # each thread owns the slices l with l % nt == t (no two write one cell)
        for k in range(n):
            w = (z[k] + ZH) / (2 * ZH) * NZ - 0.5
            if w < 0 or w >= NZ - 1: continue
            l = int(w)
            u = (x[k] + EXT) * sc - 0.5; v = (y[k] + EXT) * sc - 0.5
            if u < 0 or v < 0 or u >= N - 1 or v >= N - 1: continue
            i = int(u); j = int(v); fu = u - i; fv = v - j; fw = w - l
            for dl in range(2):
                if (l + dl) % nt != t: continue
                wz = fw if dl else 1 - fw
                o = out[l + dl]
                o[j, i] += wz * (1 - fu) * (1 - fv); o[j, i + 1] += wz * fu * (1 - fv); o[j + 1, i] += wz * (1 - fu) * fv; o[j + 1, i + 1] += wz * fu * fv
    return out

def kgrid(M):
    k = 2 * np.pi * np.fft.fftfreq(M, 2 * EXT / M)
    kx = k[None, :M // 2 + 1]; ky = k[:, None]
    return kx, ky, np.sqrt(kx * kx + ky * ky) + 1e-9

def history(S, gas0, sfmask, seed=1, M=1024, npar=2_000_000, T=300.0, dt=0.5, spin=-1, v0=220 * KMS, rc=0.5,
            corot=11.0, arm_v=20.0, ramp=60.0, bar=None, bar_q=0.0, bar_corot=None,
            cs=8.0, stir=1.0, stir_every=20.0, visc=1.5, q0=0.004, grav=1.0, sigma0=10.0, hsoft=0.08, gmax=3.0,
            nclusters=100000, sf_from=0.4, sfpow=0.6, sf_thresh=1.0, feedback=1.0, fbcap=40.0, fertile=1.3, spent=40.0, spent_r=0.1, zh=0.05, zdamp=0.05, lift=0.6, vrand=0.0, v_init=6.0, snap=None, log=print):
    """S: arm field (pattern frame at the end); gas0: where gas starts (map); sfmask: where stars may form (map).
    Returns the parcels and the clusters (place, speed, mass, age) at the end, in the design's frame."""
    rng = np.random.default_rng(seed * 7919 + 13)
    Ns = gas0.shape[0]
    p = gas0.ravel().astype(np.float64); p /= p.sum()
    idx = rng.choice(p.size, npar, p=p)
    x = (((idx % Ns) + rng.random(npar)) / Ns * 2 * EXT - EXT).astype(np.float32)
    y = (((idx // Ns) + rng.random(npar)) / Ns * 2 * EXT - EXT).astype(np.float32)
    r = np.hypot(x, y)
    om = spin * v0 / np.sqrt(r * r + rc * rc)
    vi = v_init * KMS
    vx = (-om * y + vi * rng.standard_normal(npar)).astype(np.float32); vy = (om * x + vi * rng.standard_normal(npar)).astype(np.float32)
    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
    from glx import grf, sample
    # heights: neighbours share theirs (a thread of gas is a thread, not a curtain), plus a little of each parcel's own
    def zfield(sd): return 0.75 * sample(grf(1024, 0.5, sd, 0.5), x, y) + 0.5 * sample(grf(1024, 0.15, sd + 1, 0.5), x, y) + 0.45 * rng.standard_normal(npar).astype(np.float32)
    z = (zh * zfield(seed * 1000 + 300)).astype(np.float32); vz = (zh * 2 * math.pi / 70.0 * zfield(seed * 1000 + 310)).astype(np.float32)
    omp = spin * v0 / corot
    # the arms' pull: depth arm_v (km/s) squared where S is 1
    Ss = ndi.gaussian_filter(S, S.shape[0] / (2 * EXT) * 0.12)
    gy_, gx_ = np.gradient(Ss, 2 * EXT / S.shape[0])
    A = (arm_v * KMS) ** 2
    Sx0 = (A * gx_).astype(np.float32); Sy0 = (A * gy_).astype(np.float32)
    barA = 0.0; rb = 1.0; omb = 0.0; th_end = 0.0
    if bar is not None and bar_q > 0:
        rb = bar['half'] * 0.75; th_end = bar['angle']
        omb = spin * v0 / (bar_corot or 1.2 * bar['half'])
        barA = bar_q * v0 * v0 * 0.9          # sets the bar's sideways pull to about bar_q of the disc's pull near its ends
    kx, ky, kk = kgrid(M)
    cell = 2 * EXT / M; pxk = 1 / cell
    # the gas's own gravity: a sheet of surface density Sigma, softened by its thickness; only the scales under 3 kpc
    Gc = 4.30e-6 * KMS * KMS                      # kpc^3 / Msun / Myr^2
    mpar = None
    kern = -2 * np.pi * Gc / kk * np.exp(-kk * hsoft) * (1 - np.exp(-(kk * 3.0 / (2 * np.pi)) ** 2))
    nsteps = int(round(T / dt)); per = max(1, int(nclusters * dt / (T * (1 - sf_from))))
    cx = np.zeros(0, np.float32); cy = cx.copy(); cvx = cx.copy(); cvy = cx.copy(); cm = cx.copy(); cb = cx.copy(); cz = cx.copy()
    fz = np.zeros((M, M), np.float32); fbx = fz; fby = fz
    cs2 = (cs * KMS) ** 2
    nt = nb.get_num_threads()
    area = (gas0 > gas0.max() * 0.02).sum() * (2 * EXT / Ns) ** 2
    qx = x.copy(); qy = y.copy(); stx = fz; sty = fz; fert = np.ones((M, M), np.float32); tsp = np.zeros(npar, np.float32); every = max(1, int(round(stir_every / dt)))
    for it in range(nsteps):
        t = it * dt
        if stir > 0 and it % every == 0:
            # random speeds of about 7, 5, 3.5, 2.5 km/s at sizes 2, 0.8, 0.3, 0.12 kpc, gained over one renewal
            ph = np.zeros((M, M), np.float32)
            for i, (L, v) in enumerate(((2.0, 7.0), (0.8, 5.0), (0.3, 3.5), (0.12, 2.5))):
                ph += v * KMS * L / (2 * np.pi) * grf(M, L, seed * 1000 + 500 + 10 * it + i, 0.5)
            ph *= stir / stir_every
            stx = (-(np.roll(ph, -1, 1) - np.roll(ph, 1, 1)) / (2 * cell)).astype(np.float32); sty = (-(np.roll(ph, -1, 0) - np.roll(ph, 1, 0)) / (2 * cell)).astype(np.float32)
            qx[:] = x; qy[:] = y
            # how readily the gas here bears stars: great cloud complexes of every size, carried with the gas
            fert = np.exp(fertile * (0.8 * grf(M, 1.6, seed * 1000 + 900 + it, 0.5) + 0.7 * grf(M, 0.5, seed * 1000 + 901 + it, 0.5))).astype(np.float32)
        phi = omp * (t - T); thb = th_end + omb * (t - T)
        g3 = splat3(M, x, y, vx, vy, nt)
        rho = ndi.gaussian_filter(g3[0], 1.0); mx = ndi.gaussian_filter(g3[1], 1.0); my = ndi.gaussian_filter(g3[2], 1.0)
        if mpar is None:
            mean = npar / (area * pxk * pxk)        # parcels per cell where there is gas
            mpar = sigma0 * 1e6 * cell * cell / mean   # Msun per parcel, so that the mean gas sheet is sigma0 Msun/pc^2
            floor = 0.02 * mean
            log(f'parcels per cell {mean:.1f}')
        ux = mx / (rho + 1e-6); uy = my / (rho + 1e-6)
        div = (np.roll(ux, -1, 1) - np.roll(ux, 1, 1) + np.roll(uy, -1, 0) - np.roll(uy, 1, 0)) / (2 * cell)
        q = np.clip(-visc * div, 0, 2.0).astype(np.float32)
        lg = np.log(rho + floor)
        ax = -cs2 * (np.roll(lg, -1, 1) - np.roll(lg, 1, 1)) / (2 * cell); ay = -cs2 * (np.roll(lg, -1, 0) - np.roll(lg, 1, 0)) / (2 * cell)
        if grav > 0:
            sig = np.minimum(rho, gmax * 8 * mean) * (mpar / (cell * cell)) * grav
            fk = np.fft.rfft2(sig) * kern
            ax -= np.fft.irfft2(1j * kx * fk, s=(M, M)); ay -= np.fft.irfft2(1j * ky * fk, s=(M, M))
        ax = (ax + fbx).astype(np.float32); ay = (ay + fby).astype(np.float32)
        ramp_f = min(1.0, (t + dt) / ramp)
        kickdrift(x, y, z, vx, vy, vz, qx, qy, stx, sty, dt, ax, ay, ux.astype(np.float32), uy.astype(np.float32), q, fz, Sx0 * ramp_f, Sy0 * ramp_f, phi,
                  v0, rc, barA * ramp_f, rb, thb, q0, 2 * math.pi / 70.0, spin, it, vrand * KMS, zdamp)
        if cx.size: stars_step(cx, cy, cvx, cvy, dt, Sx0, Sy0, phi, v0, rc, barA, rb, thb, 0.5)
        # star birth: in dense gas, the likelier the denser; where the design lets stars form
        if t >= sf_from * T:
            cand = rng.integers(0, npar, per * 30)
            u = np.clip(((x[cand] + EXT) * pxk).astype(int), 0, M - 1); v = np.clip(((y[cand] + EXT) * pxk).astype(int), 0, M - 1)
            # the mask is in the pattern's frame
            cp, sp = math.cos(phi), math.sin(phi)
            xp = cp * x[cand] + sp * y[cand]; yp = -sp * x[cand] + cp * y[cand]
            Nm = sfmask.shape[0]
            um = np.clip(((xp + EXT) / (2 * EXT) * Nm).astype(int), 0, Nm - 1); vm = np.clip(((yp + EXT) / (2 * EXT) * Nm).astype(int), 0, Nm - 1)
            ua = np.clip(((qx[cand] + EXT) * pxk).astype(int), 0, M - 1); va = np.clip(((qy[cand] + EXT) * pxk).astype(int), 0, M - 1)
            w = (tsp[cand] <= t) * np.clip(rho[v, u] / mean - sf_thresh, 0, 40.0) ** sfpow * sfmask[vm, um] * fert[va, ua]      # a parcel's chance: with the parcels' own crowding, stars per area rise as density to the 1 + sfpow
            w = w.astype(np.float64)
            if w.sum() > 0:
                pc = cand[rng.choice(cand.size, per, p=w / w.sum())]
                cx = np.r_[cx, x[pc]]; cy = np.r_[cy, y[pc]]; cvx = np.r_[cvx, vx[pc]]; cvy = np.r_[cvy, vy[pc]]; cz = np.r_[cz, z[pc]]
                cm = np.r_[cm, ((1 - rng.random(per) * (1 - 300.0 ** -1.0)) ** (-1.0)).astype(np.float32)]
                cb = np.r_[cb, np.full(per, t, np.float32)]
                # a cloud that has borne a cluster is spent: its gas bears no more for a while (the newborn break it up)
                mk = np.zeros((M, M), np.float32)
                np.add.at(mk, (np.clip(((y[pc] + EXT) * pxk).astype(int), 0, M - 1), np.clip(((x[pc] + EXT) * pxk).astype(int), 0, M - 1)), 1.0)
                mk = ndi.gaussian_filter(mk, spent_r * pxk) * (2 * np.pi * (spent_r * pxk) ** 2) > 0.3
                hit = mk[np.clip(((y + EXT) * pxk).astype(int), 0, M - 1), np.clip(((x + EXT) * pxk).astype(int), 0, M - 1)]
                tsp[hit] = t + spent * (0.5 + rng.random(int(hit.sum())))
        # the push of the newborn on the gas: outward from young clusters, and up out of the plane
        if feedback > 0 and cx.size and it % 2 == 0:
            age = t - cb; sel = age < 12.0
            pot = np.zeros((M, M), np.float32)
            for a0, a1 in ((0, 4), (4, 8), (8, 12)):
                s2 = sel & (age >= a0) & (age < a1)
                if not s2.any(): continue
                o = np.zeros((M, M), np.float32)
                np.add.at(o, (np.clip(((cy[s2] + EXT) * pxk).astype(int), 0, M - 1), np.clip(((cx[s2] + EXT) * pxk).astype(int), 0, M - 1)), np.minimum(cm[s2], fbcap) ** 0.8)
                sg = (0.035 + 0.008 * (a0 + 2)) * pxk
                pot += ndi.gaussian_filter(o, sg) * (2 * np.pi * sg * sg) ** 0.5
            k = feedback * (4.0 * KMS) ** 2
            fbx = -k * (np.roll(pot, -1, 1) - np.roll(pot, 1, 1)) / (2 * cell); fby = -k * (np.roll(pot, -1, 0) - np.roll(pot, 1, 0)) / (2 * cell)
            lim = 0.004
            fbx = np.clip(fbx, -lim, lim); fby = np.clip(fby, -lim, lim)
            fz = np.clip(pot * 0.0005 * lift, 0, 0.006).astype(np.float32)
        if snap and (it + 1) % snap[0] == 0: snap[1](it + 1, t + dt, rho / mean, x, y)
        if it % 50 == 0: log(f'  t {t:.0f} Myr  densest {rho.max() / mean:.0f} x mean, clusters {cx.size}')
    return dict(x=x, y=y, z=z, vx=vx, vy=vy, mean=mean, M=M), dict(x=cx, y=cy, z=cz, vx=cvx, vy=cvy, mass=cm, age=(T - cb).astype(np.float32))
