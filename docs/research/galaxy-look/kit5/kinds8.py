# Round 7, step 5: one maker for every kind of galaxy. The studio's own design (its dials, as src/space/galaxy-starts.ts gives them and
# galaxy-links.ts works them out from the kind) becomes the maker's settings by rule; nothing is set for one galaxy alone.
#   python3 kinds8.py <start> <name> [key=value ...]        start: milky-way, m51, fleecy, lens, ragged ... -> G3_<name>.pkl
# Lengths of the plan are in units of the galaxy's own size (18.4 units to its radius); what has a size of its own in space (clusters, glowing
# clouds, sheets of gas) is as much larger against a small galaxy as the galaxy is smaller: 'unit' is how many true kpc a unit is.
import sys, math, time, pickle, numpy as np
import make8, make7, make6, make5
from make5 import found, sm, OUT

STARTS = {'milky-way': dict(kind=3.25, bar=1, arms=4, size=50000, seed=41), 'm51': dict(kind=4, bar=0, arms=2, size=38000, seed=7), 'm101': dict(kind=6, bar=0, arms=5, size=85000, seed=23), 'ngc1300': dict(kind=4, bar=1, arms=2, size=55000, seed=3),
          'm81': dict(kind=2, bar=0, arms=2, size=45000, seed=11), 'fleecy': dict(kind=5, bar=0, arms=3, size=28000, seed=9, fleece=0.95, birth=0.5), 'lens': dict(kind=-2, bar=0, arms=2, size=30000, seed=17), 'ragged': dict(kind=10, bar=1, arms=2, size=10000, seed=31)}


def along(t, pts, log=False):
    x, y = zip(*pts); return float(np.exp(np.interp(t, x, np.log(y))) if log else np.interp(t, x, y))
def share(t): return along(t, [(-5, .58), (-2, .45), (0, .33), (1, .25), (2, .2), (3, .15), (4, .11), (5, .07), (6, .05), (7, .03), (9, .024), (10, .021)], True)          # the middle's part of the light (galaxy-links.ts)
def birth(t): return along(t, [(-5, .01), (-2, .04), (1, .12), (2, .3), (3, .65), (4, 1.0), (5, 1.25), (6, 1.35), (7, 1.45), (9, 1.7), (10, 1.85)]) / 0.7375


def settings(d):
    """The studio's dials as the maker's settings."""
    t = d['kind']; u = d['size'] * 0.000306601 / 18.396; bar = d['bar']; f = d.get('fleece', 0.0); rag = float(sm(np.array((t - 7) / 3.0))); m = share(t) / share(3.25); b = d.get('birth', birth(t)); w = max(4.0, 1 + 4 * t); q = min(1 / u, 2.2); old = t < -0.5
    r0 = 5.0 if bar else 0.4 + 2.76 * math.sqrt(m); K = dict(design=dict(d), unit=u, seed=d['seed'], arms_n=0 if old or rag > 0.5 else d['arms'], fleece=f, bar_n=bar, b_r0=r0, b_r1=19.0, b_pitch=0.8 * w)
    # the bar and what goes with it; without one the arms and their births begin just outside the middle
    if not bar: K.update(bar_light=0.0, bar2=0.0, bay=0.0, bar_gas=0.0, bar_pull=0.0, bar_clear=0.0, bay_gas=0.0, bar_half=0.8 * r0, sf_in=0.9 * r0, sf_in_w=0.8 * r0, arm_from=0.6 * r0, arm_rise=0.5 * r0, strong_from=0.6 * r0, strong_rise=0.5 * r0, fl_in_r=(0.8 * r0, r0))
    # light: the middle by its share; young stars and those of middle age by star birth; the old disc
    K.update(ball_n=along(t, [(-5, 4), (-2, 3.5), (0, 3), (2, 2.5), (3.25, 2), (5, 1.4), (7, 1), (10, 1)]), bulge=0.12 * m, ncl=int(min(1.4e6 * u * u * b, 2.6e6)), haze_k8=min(max(b ** 0.6, 0.1), 1.6), disc_arm=0.7 * (1 - 0.8 * f), sig_sun=8.0 * b ** 0.3, cx_most=max(120.0 * min(1.0, (u * u * b) ** 0.5), 12.0))          # where fewer are born the heaviest is lighter
    # many short pieces where the arms are fleecy
    K.update(sf_uneven=1.2 * (1 - 0.55 * f), complexes=0.8 * (1 - 0.45 * f), arm_gain=5.0 * (1 + 0.4 * f), swirl=6.0 + 8.0 * f, haze_mot=1.1 + 0.5 * f, bits=int(46 + 230 * f), bit_r=(min(5.0, r0), 17.0), bit_len=(1.0, 4.5 - 1.2 * f), bit_pitch=(0.5 * w, 0.19 * w), pieces=int(14 + 20 * f), spurs=0 if f > 0.5 or old or rag > 0.5 else 16, floor=0.75 + 0.1 * f)
    # what has a true size of its own
    K.update(cx_size=0.07 / u, cx_sub=0.013 / u, pk_reach=0.006 / u, pk_rag_L=0.14 / u, pk_warp=0.05 / u, hole_r=0.012 / u, cl_v=0.007 / u, scat_L=(0.03 / u, 0.11 / u), rip=0.030 * min(q, 1.2), rip_cold=0.018 * min(q, 1.2), rip_warm=0.045 * min(q, 1.8), tall=2.0 * min(q / 1.2, 1.3))          # a small galaxy's gas is deeper for its size, not steeper: heaving more, its sheet stood in little arches aslant
    if old:                  # lens-shaped: old stars; its little gas has settled into a smooth, tightly wound ring
        K.update(bits=0, pieces=0, swirl=0.0, floor=0.3, sig_sun=0.25, ring=11.0, ring_r=5.0, ring_w=0.9, in_dust=0.0, act=0.6, act_arm=0.0, act_wand=0.2, fl_strain=6.0, fl_wind=2.0, fl_life=150.0,          # nothing stirs it anew: every swirl is old and long wound (wound 14 times they were too fine to be seen, and the unwound clouds alone showed)
                 rip=0.010 * q, rip_cold=0.006 * q, rip_warm=0.015 * q, disc_sun=20.0, sf_in=2.0, sf_in_w=1.0, gas_cloud=0.0, wisp=0.02, disc_rag=0.1, disc_arm=0.0, warp=0.1, fl_warm=0.35, fl_warm_in=0.35, fl_max=1.6, thread=1.1)
    if rag > 0.5:            # ragged: no arms, little turning to draw things out, the bar off its middle, births in clumps anywhere, little dust (few metals)
        K.update(bits=44, bit_r=(0.5, 13.0), bit_len=(1.5, 7.0), bit_pitch=(5.0, 9.0), bit_wide=2.2, pieces=0, swirl=0.0, sf_in=-4.0, sf_uneven=1.9, sf_out=17.0, lop=0.35, rim_rag=0.45, disc_rag=1.0, heart_lum=0.0, fl_strain=0.3, kappa=0.15 * u ** 0.6, disc_sun=8.0, bar_sb=45.0, bar_w=0.36, dip=0.3, middle_off=(1.6, -0.9), bay_gas=0.0, bar_clear=0.0, bar_gas=0.6, fl_in_r=(1.0, 1.0), wisp=0.14)
    return K


def layout_d(K, seed):
    """The design's arms, by rule: so many great courses from the bar's tips or the middle, each wandering by itself; with four or more, every other one fainter."""
    _, bar, rmax = MW(); rng = np.random.default_rng(seed + 77); bar = dict(bar, half=bar['half'] if K['bar_n'] else K['bar_half']); n = K['arms_n']; t = math.tan(math.radians(K['b_pitch'])); out = []; W = []; f = K['fleece']; g = max(1.0 - f, 0.0)
    for k in range(n):
        lesser = n >= 4 and k % 2 == 1; ra = K['b_r0'] * (1.25 if lesser else 1.0); rb = K['b_r1'] * (0.68 if lesser else 1.0); m = 700; th0 = bar['angle'] + 2 * math.pi * k / n + 0.12 * rng.standard_normal() * (k > 0); L = math.log(rb / ra) / t
        w = 0.045 * (0.8 * found.noise1(m, 160, rng) + 0.5 * found.noise1(m, 50, rng)); th = th0 + np.linspace(0, L, m); r = ra * np.exp((th - th0) * t + w - w[0])
        out.append(dict(name='arm %d' % k, weight=1.0, width=0.7, pts=np.stack([r * np.cos(th), r * np.sin(th)], 1), fade=(0.06, 0.3))); W.append((0.6 if lesser else 1.25) * g)
    keep = [i for i, w in enumerate(W) if w > 0.15]; W = [W[i] for i in keep]; K.update(weights=W, wold=[1.04 * w for w in W], sigma=[0.8 if w > 0.7 else 0.35 for w in W], sig_old=[0.9 if w > 0.7 else 0.4 for w in W], arm_end=[0] * len(W)); return [out[i] for i in keep], bar, rmax


MW = found.mw_strands
if __name__ == '__main__':
    t = time.time(); start, name = sys.argv[1:3]; K = settings(STARTS[start])
    for a in sys.argv[3:]:
        k, v = a.split('=', 1); K[k] = eval(v)
    if start != 'milky-way': make6.layout_b = layout_d          # the Milky Way's own plan stands (the user's choice)
    print({k: (round(v, 3) if isinstance(v, float) else v) for k, v in K.items()}, flush=True)
    G = make8.build(K, log=lambda *a: print(*a, flush=True)); import cam8; G = cam8.whole(G); print('gas laid fine %.0f s' % (time.time() - t), flush=True); pickle.dump(G, open(OUT + 'G3_%s.pkl' % name, 'wb'), protocol=4); print(name, 'made in %.0f s' % (time.time() - t), flush=True)
