# Round 3, second part (kit4): dyn3 with a cloud's ripening (ripen > 0): gas must have been dense for some
# 10 to 40 Myr before it bears stars, so stars are born behind the dust front, across the arm's bank.
# Round 3. The history, finer and in physical units (round 2's dyn.py is its parent; what changed is said here).
#  - Densities are solar masses per square parsec; every law (pressure floor, gravity, star birth, spent clouds) is
#    written in them and in parsecs, so the mesh is only how finely the same laws are followed. The "level" is the
#    softening h (kpc): the mesh has cells of h/2, the step is h * 12.5 Myr/kpc.
#  - Random fields (stirring, fertility, tearing) are made on fixed meshes whatever the level: the same galaxy.
#  - A cloud's life: gas near a newborn cluster is "torn" for some 25 Myr: it bears no stars, hardly pulls on its
#    neighbours, and gets ragged kicks that neighbours share (many sizes), not a round push from the cluster.
#  - Star members: every cluster's stars are born as free bodies with small speeds of their own, in groups within
#    groups, and move in the galaxy's field: they come apart, shear into streaks, drift off the lane.
# Units: kpc, Myr (1 km/s = 0.001023 kpc/Myr).
import math, sys, os, numpy as np, numba as nb
from scipy import ndimage as ndi, fft as sfft
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit2'))
def grf(N, L, seed, width=0.45):
    """As kit/glx.grf (a random field with structure near the size L kpc, unit spread), quicker."""
    rng = np.random.default_rng(seed)
    f = sfft.rfft2(rng.standard_normal((N, N), dtype=np.float32), workers=4)
    ky = np.fft.fftfreq(N)[:, None].astype(np.float32) * N; kx = np.fft.rfftfreq(N)[None, :].astype(np.float32) * N
    k = np.sqrt(kx * kx + ky * ky) + 1e-6
    f *= np.exp(-0.5 * (np.log(k / (2 * EXT / L)) / width) ** 2)
    g = sfft.irfft2(f, s=(N, N), workers=4).astype(np.float32)
    return g / g.std()
from dyn import bil, stars_step, splatvol
EXT = 20.0
KMS = 0.001023

@nb.njit(parallel=True, fastmath=True)
def splat4(M, x, y, vx, vy, w, nt):
    """Mass, momentum and cold mass on the mesh (cloud in cell)."""
    out = np.zeros((nt, 4, M, M), np.float32)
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
            a = w[k]; o[3, j, i] += w00 * a; o[3, j, i + 1] += w01 * a; o[3, j + 1, i] += w10 * a; o[3, j + 1, i + 1] += w11 * a
    s = out[0]
    for t in range(1, nt): s += out[t]
    return s

@nb.njit(parallel=True, fastmath=True)
def kickdrift3(x, y, z, vx, vy, vz, qx, qy, stx, sty, tex, tey, hot, dt, ax, ay, ux, uy, q, Sx, Sy, phi, v0, rc, barA, rb, thb, q0, nu, zdamp, lift, tear):
    n = x.shape[0]; M = ax.shape[0]; sc = M / (2 * EXT); Ms = Sx.shape[0]; scs = Ms / (2 * EXT)
    Mq = stx.shape[0]; scq = Mq / (2 * EXT); Mt = tex.shape[0]; sct = Mt / (2 * EXT)
    cp = math.cos(phi); sp = math.sin(phi)
    for k in nb.prange(n):
        X = x[k]; Y = y[k]
        r2 = X * X + Y * Y
        g = -v0 * v0 / (r2 + rc * rc)
        fx = g * X; fy = g * Y
        if barA > 0:
            c = math.cos(thb); s = math.sin(thb)
            xb = c * X + s * Y; yb = -s * X + c * Y
            den = (1 + r2 / (rb * rb)) ** 2.5
            pot = (xb * xb - yb * yb) / (rb * rb)
            dd = -2.5 * pot / (1 + r2 / (rb * rb)) * 2 / (rb * rb)
            gxb = barA * (2 * xb / (rb * rb) + dd * xb) / den; gyb = barA * (-2 * yb / (rb * rb) + dd * yb) / den
            fx += c * gxb - s * gyb; fy += s * gxb + c * gyb
        xp = cp * X + sp * Y; yp = -sp * X + cp * Y
        u = (xp + EXT) * scs - 0.5; v = (yp + EXT) * scs - 0.5
        if u >= 0 and v >= 0 and u < Ms - 1 and v < Ms - 1:
            gx = bil(Sx, u, v); gy = bil(Sy, u, v)
            fx += cp * gx - sp * gy; fy += sp * gx + cp * gy
        u = (X + EXT) * sc - 0.5; v = (Y + EXT) * sc - 0.5
        VX = vx[k]; VY = vy[k]
        if u >= 0 and v >= 0 and u < M - 1 and v < M - 1:
            fx += bil(ax, u, v); fy += bil(ay, u, v)
            ua = (qx[k] + EXT) * scq - 0.5; va = (qy[k] + EXT) * scq - 0.5      # stirring: a push that neighbours share, carried with the gas
            if ua >= 0 and va >= 0 and ua < Mq - 1 and va < Mq - 1:
                fx += bil(stx, ua, va); fy += bil(sty, ua, va)
            h = hot[k]
            if h > 0:                                                         # a torn cloud: ragged kicks its neighbours share
                ua = (qx[k] + EXT) * sct - 0.5; va = (qy[k] + EXT) * sct - 0.5
                if ua >= 0 and va >= 0 and ua < Mt - 1 and va < Mt - 1:
                    fx += tear * h * bil(tex, ua, va); fy += tear * h * bil(tey, ua, va)
            VX += fx * dt; VY += fy * dt
            qq = bil(q, u, v) + q0
            e = math.exp(-qq * dt)
            UX = bil(ux, u, v); UY = bil(uy, u, v)
            VX = UX + (VX - UX) * e; VY = UY + (VY - UY) * e
            sgn = 1.0 if z[k] >= 0 else -1.0
            vz[k] += (lift * h * sgn - nu * nu * z[k]) * dt
            vz[k] *= math.exp(-dt * (0.003 + zdamp * (qq - q0)))
        else:
            VX += fx * dt; VY += fy * dt
        vx[k] = VX; vy[k] = VY
        x[k] = X + VX * dt; y[k] = Y + VY * dt; z[k] += vz[k] * dt

def kgrid(M):
    k = 2 * np.pi * np.fft.fftfreq(M, 2 * EXT / M)
    kx = k[None, :M // 2 + 1].astype(np.float32); ky = k[:, None].astype(np.float32)
    return kx, ky, np.sqrt(kx * kx + ky * ky) + 1e-9

def grad(a, cell):
    return (np.roll(a, -1, 1) - np.roll(a, 1, 1)) / (2 * cell), (np.roll(a, -1, 0) - np.roll(a, 1, 0)) / (2 * cell)

def history(S, sigma0, sfmask, seed=1, h=0.04, npar=8_000_000, T=300.0, spin=-1, v0=220 * KMS, rc=0.5,
            corot=11.0, arm_v=28.0, ramp=60.0, bar=None, bar_q=0.0, bar_corot=None,
            cs=8.0, gamma=1.0, sig_cs=10.0, stir_fine=0.0, stir=0.3, stir_every=20.0, visc=1.5, q0=0.004, grav=0.4, gcap=300.0, glen=3.0, floor=0.2,
            nclusters=240000, sf_from=0.1, sfpow=0.6, sf_sig0=10.0, sf_thresh=1.0, sf_size=0.04, fertile=1.0,
            spent=25.0, spent_r=0.04, tear_least=2.0, cold=0.15, tear=1.0, tear_every=5.0, lift=0.00025, zh=0.07, zdamp=0.05, v_init=6.0,
            ripen=0.0, ripe_low=0.4, forget=30.0, members=6.0, v_sub=4.0, v_own=3.0, star_pull=1.0, M=None, dt=None, snap=None, log=print):
    """S: arm field (pattern frame at the end); sigma0: the gas sheet at the start, solar masses per square parsec (map);
    sfmask: where stars may form (map). Returns parcels, clusters and star members at the end."""
    rng = np.random.default_rng(seed * 7919 + 13)
    M = M or int(round(2 * EXT / (h / 2) / 256)) * 256; dt = dt or h * 12.5
    cell = 2 * EXT / M; pxk = 1 / cell
    Ns = sigma0.shape[0]; cs0 = 2 * EXT / Ns
    mtot = float(sigma0.sum()) * (cs0 * 1000) ** 2                 # solar masses
    mpar = mtot / npar; dens = mpar / (cell * 1000) ** 2           # one parcel in one cell, Msun/pc^2
    log(f'mesh {M}, cell {cell * 1000:.0f} pc, step {dt} Myr, gas {mtot:.2e} Msun, a parcel {mpar:.0f} Msun')
    p = sigma0.ravel().astype(np.float64); p /= p.sum()
    idx = rng.choice(p.size, npar, p=p)
    x = (((idx % Ns) + rng.random(npar)) / Ns * 2 * EXT - EXT).astype(np.float32)
    y = (((idx // Ns) + rng.random(npar)) / Ns * 2 * EXT - EXT).astype(np.float32)
    del idx, p
    r = np.hypot(x, y)
    om = spin * v0 / np.sqrt(r * r + rc * rc)
    vi = v_init * KMS
    vx = (-om * y + vi * rng.standard_normal(npar)).astype(np.float32); vy = (om * x + vi * rng.standard_normal(npar)).astype(np.float32)
    from glx import sample
    def zfield(sd): return 0.75 * sample(grf(1024, 0.5, sd, 0.5), x, y) + 0.5 * sample(grf(1024, 0.15, sd + 1, 0.5), x, y) + 0.45 * rng.standard_normal(npar).astype(np.float32)
    z = (zh * zfield(seed * 1000 + 300)).astype(np.float32); vz = (zh * 2 * math.pi / 70.0 * zfield(seed * 1000 + 310)).astype(np.float32)
    omp = spin * v0 / corot
    Ss = ndi.gaussian_filter(S, S.shape[0] / (2 * EXT) * 0.12)
    gy_, gx_ = np.gradient(Ss, 2 * EXT / S.shape[0])
    A = (arm_v * KMS) ** 2
    Sx0 = (A * gx_).astype(np.float32); Sy0 = (A * gy_).astype(np.float32)
    barA = 0.0; rb = 1.0; omb = 0.0; th_end = 0.0
    if bar is not None and bar_q > 0:
        rb = bar['half'] * 0.75; th_end = bar['angle']
        omb = spin * v0 / (bar_corot or 1.2 * bar['half'])
        barA = bar_q * v0 * v0 * 0.9
    kx, ky, kk = kgrid(M)
    Gc = 4.30e-6 * KMS * KMS                      # kpc^3 / Msun / Myr^2
    kern = (-2 * np.pi * Gc * 1e6 * grav / kk * np.exp(-kk * h) * (1 - np.exp(-(kk * glen / (2 * np.pi)) ** 2))).astype(np.float32)   # for Sigma in Msun/pc^2
    ssm = np.exp(-0.5 * (kk * h / 2) ** 2).astype(np.float32)        # every mesh field is smoothed over half the softening
    ssf = np.exp(-0.5 * (kk * max(sf_size, h / 2)) ** 2).astype(np.float32) / ssm
    nsteps = int(round(T / dt)); per = max(1, int(round(nclusters * dt / (T * (1 - sf_from)))))
    cap = nclusters + per * 4
    cx = np.zeros(cap, np.float32); cy = cx.copy(); cvx = cx.copy(); cvy = cx.copy(); cm = cx.copy(); cb = cx.copy(); cz = cx.copy(); nc = 0
    mcap = int(nclusters * members * 6.5) + 100000
    sx = np.zeros(mcap, np.float32); sy = sx.copy(); svx = sx.copy(); svy = sx.copy(); sci = np.zeros(mcap, np.int32); ns = 0
    cs2 = (cs * KMS) ** 2
    nt = nb.get_num_threads()
    Mq = 2048 if stir_fine > 0 else 1024; Mt = 2048; cq = 2 * EXT / Mq; ct = 2 * EXT / Mt
    qx = x.copy(); qy = y.copy(); stx = np.zeros((Mq, Mq), np.float32); sty = stx; tex = np.zeros((Mt, Mt), np.float32); tey = tex
    fert = np.ones((Mq, Mq), np.float32); tsp = np.full(npar, -1e9, np.float32); hot = np.zeros(npar, np.float32); cw = np.ones(npar, np.float32)
    dn = np.zeros(npar, np.float32); mine = (0.4 + 1.2 * rng.random(npar)).astype(np.float32)      # time spent dense; each parcel's own ripening time
    every = max(1, int(round(stir_every / dt))); tevery = max(1, int(round(tear_every / dt)))
    import time; tm = dict(a=0.0, b=0.0, c=0.0, d=0.0)
    for it in range(nsteps):
        t = it * dt
        if it % every == 0:
            ph = np.zeros((Mq, Mq), np.float32)
            for i, (L, v) in enumerate(((2.0, 7.0), (0.8, 5.0), (0.3, 3.5), (0.12, 2.5))):
                ph += v * KMS * L / (2 * np.pi) * grf(Mq, L, seed * 1000 + 500 + 10 * int(round(t)) + i, 0.5)
            if stir_fine > 0:                      # round 3: stirring at cloud sizes too
                from scipy.ndimage import zoom
                ph += 2.2 * KMS * 0.05 / (2 * np.pi) * stir_fine / stir * grf(Mq, 0.05, seed * 1000 + 520 + 10 * int(round(t)), 0.5)
            ph *= stir / stir_every
            gx, gy = grad(ph, cq); stx = (-gx).astype(np.float32); sty = (-gy).astype(np.float32)
            qx[:] = x; qy[:] = y
            fert = np.exp(fertile * (0.8 * grf(Mq, 1.6, seed * 1000 + 900 + int(round(t)), 0.5) + 0.7 * grf(Mq, 0.5, seed * 1000 + 901 + int(round(t)), 0.5))).astype(np.float32)
        if tear > 0 and it % tevery == 0:
            # the tearing of a cloud by its newborn: speeds of about 10, 8, 6 km/s at sizes 0.3, 0.1, 0.04 kpc, gained over one renewal
            ph = np.zeros((Mt, Mt), np.float32)
            for i, (L, v) in enumerate(((0.3, 10.0), (0.1, 8.0), (0.04, 6.0))):
                ph += v * KMS * L / (2 * np.pi) * grf(Mt, L, seed * 1000 + 7000 + 10 * int(round(t)) + i, 0.5)
            ph /= tear_every
            gx, gy = grad(ph, ct); tex = (-gx).astype(np.float32); tey = (-gy).astype(np.float32)
        phi = omp * (t - T); thb = th_end + omb * (t - T)
        # a torn cloud's state: 1 at the birth, fading over its spent time; cold share for gravity
        if nc:
            np.clip((tsp - t) / spent, 0, 1, out=hot); np.subtract(1.0, (1 - cold) * (hot > 0), out=cw)
        t0 = time.time(); g4 = splat4(M, x, y, vx, vy, cw, nt); t1 = time.time(); tm['a'] += t1 - t0
        fr = sfft.rfft2(g4[0], workers=nt) * ssm
        rho = sfft.irfft2(fr, s=(M, M), workers=nt) * dens                       # Msun/pc^2
        mx = sfft.irfft2(sfft.rfft2(g4[1], workers=nt) * ssm, s=(M, M), workers=nt) * dens
        my = sfft.irfft2(sfft.rfft2(g4[2], workers=nt) * ssm, s=(M, M), workers=nt) * dens
        np.maximum(rho, 0, out=rho)
        ux = (mx / (rho + 1e-3)).astype(np.float32); uy = (my / (rho + 1e-3)).astype(np.float32)
        div = (np.roll(ux, -1, 1) - np.roll(ux, 1, 1) + np.roll(uy, -1, 0) - np.roll(uy, 1, 0)) / (2 * cell)
        q = np.clip(-visc * div, 0, 2.0).astype(np.float32)
        lg = np.log(rho + floor)
        ax, ay = grad(lg, cell)
        if gamma == 1.0: ax *= -cs2; ay *= -cs2
        else:                                   # dense gas is colder: pressure rises more slowly than density (sheets break into threads)
            ce = (-cs2 * gamma) * ((rho + floor) / sig_cs) ** (gamma - 1.0); ax *= ce; ay *= ce
        if grav > 0:
            fc = sfft.rfft2(np.minimum(g4[3] * dens, gcap * 3), workers=nt) * ssm
            sig = np.minimum(sfft.irfft2(fc, s=(M, M), workers=nt), gcap)
            fk = sfft.rfft2(sig, workers=nt) * kern
            ax -= sfft.irfft2(1j * kx * fk, s=(M, M), workers=nt); ay -= sfft.irfft2(1j * ky * fk, s=(M, M), workers=nt)
        ramp_f = min(1.0, (t + dt) / ramp); t2 = time.time(); tm['b'] += t2 - t1
        kickdrift3(x, y, z, vx, vy, vz, qx, qy, stx, sty, tex, tey, hot, dt, ax.astype(np.float32), ay.astype(np.float32), ux, uy, q, Sx0 * ramp_f, Sy0 * ramp_f, phi,
                   v0, rc, barA * ramp_f, rb, thb, q0, 2 * math.pi / 70.0, zdamp, lift, tear)
        if nc: stars_step(cx[:nc], cy[:nc], cvx[:nc], cvy[:nc], dt, Sx0, Sy0, phi, v0, rc, barA, rb, thb, star_pull)
        if ns: stars_step(sx[:ns], sy[:ns], svx[:ns], svy[:ns], dt, Sx0, Sy0, phi, v0, rc, barA, rb, thb, star_pull)
        t3 = time.time(); tm['c'] += t3 - t2
        # star birth: in dense gas (measured at a fixed size, whatever the mesh), the likelier the denser
        if t >= sf_from * T:
            rsf = sfft.irfft2(fr * ssf, s=(M, M), workers=nt) * dens if sf_size > h / 2 else rho
            if ripen > 0:
                iu = np.clip(((x + EXT) * pxk).astype(np.int32), 0, M - 1); iv = np.clip(((y + EXT) * pxk).astype(np.int32), 0, M - 1)
                dense = (rsf[iv, iu] > sf_sig0 * sf_thresh) & (tsp <= t)
                dn[:] = np.where(dense, dn + dt, dn * math.exp(-dt / forget)); dn[tsp > t] = 0
            cand = rng.integers(0, npar, per * 30)
            u = np.clip(((x[cand] + EXT) * pxk).astype(int), 0, M - 1); v = np.clip(((y[cand] + EXT) * pxk).astype(int), 0, M - 1)
            cp, sp = math.cos(phi), math.sin(phi)
            xp = cp * x[cand] + sp * y[cand]; yp = -sp * x[cand] + cp * y[cand]
            Nm = sfmask.shape[0]
            um = np.clip(((xp + EXT) / (2 * EXT) * Nm).astype(int), 0, Nm - 1); vm = np.clip(((yp + EXT) / (2 * EXT) * Nm).astype(int), 0, Nm - 1)
            ua = np.clip(((qx[cand] + EXT) / cq).astype(int), 0, Mq - 1); va = np.clip(((qy[cand] + EXT) / cq).astype(int), 0, Mq - 1)
            if ripen > 0:
                rp = np.clip((dn[cand] / (ripen * mine[cand]) - 0.8) / 0.4, 0, 1)
                w = (tsp[cand] <= t) * rp * np.clip(rsf[v, u] / sf_sig0 - ripe_low * sf_thresh, 0, 40.0) ** sfpow * sfmask[vm, um] * fert[va, ua]
            else:
                w = (tsp[cand] <= t) * np.clip(rsf[v, u] / sf_sig0 - sf_thresh, 0, 40.0) ** sfpow * sfmask[vm, um] * fert[va, ua]
            w = w.astype(np.float64)
            if w.sum() > 0:
                pc = cand[rng.choice(cand.size, per, p=w / w.sum())]
                m = ((1 - rng.random(per) * (1 - 300.0 ** -1.0)) ** (-1.0)).astype(np.float32)     # ten times the mass, ten times fewer
                sl = slice(nc, nc + per)
                cx[sl] = x[pc]; cy[sl] = y[pc]; cvx[sl] = vx[pc]; cvy[sl] = vy[pc]; cz[sl] = z[pc]; cm[sl] = m; cb[sl] = t
                # its stars: groups within groups, each with a small speed of its own
                nm = np.maximum(1, rng.poisson(m * members)); tot = int(nm.sum()); ci = np.repeat(np.arange(per), nm)
                nsub = np.maximum(1, np.ceil(m ** 0.6)).astype(int); off = np.r_[0, np.cumsum(nsub)]
                sub = off[ci] + (rng.random(tot) * nsub[ci]).astype(int)
                sp_ = 0.02 * m[ci] ** 0.33
                sox = rng.standard_normal(off[-1]).astype(np.float32); soy = rng.standard_normal(off[-1]).astype(np.float32)
                svx_ = rng.standard_normal(off[-1]).astype(np.float32); svy_ = rng.standard_normal(off[-1]).astype(np.float32)
                s2 = slice(ns, ns + tot)
                sx[s2] = x[pc][ci] + sp_ * (sox[sub] + 0.5 * rng.standard_normal(tot)); sy[s2] = y[pc][ci] + sp_ * (soy[sub] + 0.5 * rng.standard_normal(tot))
                svx[s2] = vx[pc][ci] + KMS * (v_sub * svx_[sub] + v_own * rng.standard_normal(tot)); svy[s2] = vy[pc][ci] + KMS * (v_sub * svy_[sub] + v_own * rng.standard_normal(tot))
                sci[s2] = nc + ci; ns += tot; nc += per
                # the cloud that bore it is torn: within a reach that grows with the cluster's mass
                mk = np.zeros((M, M), np.float32)
                np.add.at(mk, (np.clip(((y[pc] + EXT) * pxk).astype(int), 0, M - 1), np.clip(((x[pc] + EXT) * pxk).astype(int), 0, M - 1)), m ** 0.8)
                sg = spent_r * pxk                  # reach: none for the least clusters, 25 pc at mass 3, 60 at 10, 110 at 300 (for spent_r 0.04)
                mk = ndi.gaussian_filter(mk, sg, truncate=3.2) * (2 * np.pi * sg * sg) > tear_least
                hit = mk[np.clip(((y + EXT) * pxk).astype(int), 0, M - 1), np.clip(((x + EXT) * pxk).astype(int), 0, M - 1)]
                tsp[hit] = t + spent * (0.6 + 0.8 * rng.random(int(hit.sum())))
        tm['d'] += time.time() - t3
        if snap and (it + 1) % snap[0] == 0: snap[1](it + 1, t + dt, rho, x, y)
        if it % max(1, nsteps // 12) == 0: log(f'  t {t:.0f} Myr  densest {rho.max():.0f} Msun/pc2, clusters {nc}, members {ns}, torn {float((hot > 0).mean()):.2f}, times {tm}')
    return (dict(x=x, y=y, z=z, vx=vx, vy=vy, hot=hot, mpar=mpar, M=M, h=h),
            dict(x=cx[:nc], y=cy[:nc], z=cz[:nc], vx=cvx[:nc], vy=cvy[:nc], mass=cm[:nc], age=(T - cb[:nc]).astype(np.float32)),
            dict(x=sx[:ns], y=sy[:ns], vx=svx[:ns], vy=svy[:ns], ci=sci[:ns]))
