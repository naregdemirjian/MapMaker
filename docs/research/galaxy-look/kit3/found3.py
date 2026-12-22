# Round 3: the foundation of the Milky Way in physical units, and the history kept on disc.
#   python3 found3.py <name> <h in kpc> <parcels> [key=value ...]     -> H3_<name>.pkl and gas3_<name>.jpg
import sys, os, time, math, pickle, numpy as np
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'kit')); sys.path.insert(0, os.path.join(HERE, '..', 'kit2'))
import glx2 as glx, found, dyn3
OUT = os.environ.get('GLX_OUT', '/tmp/claude-0/s/133645801675/scratchpad/out/')
EXT = 20.0
# The Milky Way as the user's reference shows it: Scutum-Centaurus and Perseus far stronger, the others weak and patchy.
MW = dict(seed=7, weights=[1.45, 1.45, 0.5, 0.42, 0.3, 0.5, 0.4], vary=0.6, patch=0.9, wscale=1.0, hR=3.3, lop=0.12,
          gas_hole=0.6, hole_r=2.2, gas_lumps=0.25, sig_sun=10.0, sf_base=0.3, sf_hole_r=3.0, sf_out=15.0, sf_fade=8.0, pull_fall=0.6, pull_r0=6.0,
          hist=dict(bar_q=0.25, arm_v=28.0))

def foundation(K, N=2048):
    seed = K['seed']
    strands, bar, rmax = found.mw_strands()
    for i, w in enumerate(K['weights']): strands[i]['weight'] = w
    S, own, X, Y = found.arm_fields(strands, N, seed, rmax, vary=K['vary'], patch=K['patch'], wscale=K['wscale'])
    R = np.hypot(X, Y) + 1e-4; TH = np.arctan2(Y, X); sd = seed * 1000
    hR = K['hR']; rm = rmax * 0.82
    lop = K['lop']; ph0 = 2 * np.pi * np.random.default_rng(sd + 90).random()
    Rw = R / (1 + lop * np.cos(TH - ph0) + 0.05 * glx.grf(N, 12.0, sd + 91))
    gas0 = np.exp(-Rw / (1.8 * hR)) * found.sm((rm * 1.3 - Rw) / (0.45 * rm)) * (1 - K['gas_hole'] * np.exp(-(R / K['hole_r']) ** 2))
    gas0 = gas0 * np.exp(K['gas_lumps'] * glx.grf(N, 4.0, sd + 71))
    sig = gas0 * (K['sig_sun'] / gas0[(R > 7.5) & (R < 8.5)].mean())            # solar masses per square parsec
    sfm = (K['sf_base'] + S) * found.sm((K['sf_out'] - Rw) / K['sf_fade']) * (1 - np.exp(-(R / K['sf_hole_r']) ** 4))     # star birth thins outward
    return dict(S=S, own=own, X=X, Y=Y, R=R, Rw=Rw, TH=TH, sig=sig.astype(np.float32), sfm=sfm.astype(np.float32), bar=bar, rmax=rmax, rm=rm, hR=hR)

def gaspic(P, path, n=1400, half=16.0, sm=0.7, hot=False):
    from PIL import Image
    f = EXT / half; w = np.ones(P['x'].size, np.float32)
    g = glx.splat2d(n, P['x'] * f, P['y'] * f, w); g = ndi.gaussian_filter(g, sm)
    g *= P['mpar'] / (2 * half / n * 1000) ** 2                                   # Msun/pc^2
    im = (np.clip(np.log1p(g / 6.0) / np.log1p(40.0), 0, 1) * 255).astype(np.uint8)[::-1, ::-1]     # the app's view: turned 180 degrees
    Image.fromarray(im).save(path, quality=90); return g

def history(K, name, h, npar, F=None, log=print):
    F = F or foundation(K)
    r0 = K['pull_r0']
    hk = dict(seed=K['seed'], h=h, npar=npar, bar=F['bar'], log=log); hk.update(K.get('hist', {}))
    t = time.time()
    P, C, Sm = dyn3.history(F['S'] * (r0 / np.maximum(F['R'], r0)) ** K['pull_fall'], F['sig'][::2, ::2], F['sfm'][::2, ::2], **hk)
    log('history %.0f s' % (time.time() - t))
    pickle.dump((P, C, Sm, K), open(OUT + 'H3_%s.pkl' % name, 'wb'), protocol=4)
    return P, C, Sm

if __name__ == '__main__':
    name = sys.argv[1]; h = float(sys.argv[2]); npar = int(float(sys.argv[3])); K = dict(MW); K['hist'] = dict(K['hist'])
    for a in sys.argv[4:]:
        k, v = a.split('=', 1)
        if k.startswith('h.'): K['hist'][k[2:]] = eval(v)
        else: K[k] = eval(v)
    P, C, Sm = history(K, name, h, npar, log=lambda *a: print(*a, flush=True))
    gaspic(P, OUT + 'gas3_%s.jpg' % name)
    print(name, 'clusters', C['x'].size, 'members', Sm['x'].size, flush=True)
