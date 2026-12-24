"""A part of the sky worked out by ../../round2/kit/patch.ts beside the same part of the sky before, in numbers (step 4,
round 3): python3 pcmp.py <patch prefix> [<patch prefix> ...]   (BEFORE=<folder of the sky before>)
Both are brought to 6 dots a degree (the sky before holds 5.7). Printed for each: the mean light over the sky
before's; the light's unevenness at 1/3, 2/3 and 4/3 of a degree (log2 light between two blurs, half a size and a
size wide) as its spread, as the width of its middle half (which a few strong edges do not carry), and its dark tail
(the 5th part of a hundred); and the share of the part darker than half the level about it (within 3 degrees)."""
import sys, os, json, math, numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import marks as M
PPD = 6.0

def patch(prefix):
    j = json.load(open(prefix + '.json')); a = np.fromfile(prefix + '.f32', np.float32).reshape(j['H'], j['W'], 3) * 3.6e-4
    return a, j

def onto(a, j):
    """The patch at 6 dots a degree: each new dot the mean of the patch's dots it covers."""
    f = j['ppd'] / PPD; w, h = int((j['l1'] - j['l0']) * PPD), int((j['b1'] - j['b0']) * PPD)
    sm = ndi.uniform_filter(a, (f, f, 1), mode='nearest') if f > 1.2 else a
    y = (np.arange(h) + 0.5) * f - 0.5; x = (np.arange(w) + 0.5) * f - 0.5
    Y, X = np.meshgrid(y, x, indexing='ij')
    return np.stack([ndi.map_coordinates(sm[..., c], [Y, X], order=1, mode='nearest') for c in range(3)], -1)

def before_on(bef, j):
    w, h = int((j['l1'] - j['l0']) * PPD), int((j['b1'] - j['b0']) * PPD)
    l = j['l1'] - (np.arange(w) + 0.5) / PPD; b = j['b1'] - (np.arange(h) + 0.5) / PPD
    Lg, Bg = np.meshgrid(np.radians(l), np.radians(b))
    P = np.stack([np.cos(Bg) * np.cos(Lg), np.cos(Bg) * np.sin(Lg), np.sin(Bg)], -1)
    v = lambda a_, bb: np.array([math.cos(math.radians(bb)) * math.cos(math.radians(a_)), math.cos(math.radians(bb)) * math.sin(math.radians(a_)), math.sin(math.radians(bb))])
    gx, gz = v(266.40499, -28.93617), v(192.85948, 27.12825); gz = gz - gx * (gx @ gz); gz /= np.linalg.norm(gz); gy = np.cross(gz, gx)
    E = P[..., 0:1] * gx + P[..., 1:2] * gy + P[..., 2:3] * gz
    ra = np.arctan2(E[..., 1], E[..., 0]); dec = np.arcsin(np.clip(E[..., 2], -1, 1))
    px = ((0.5 - ra / (2 * math.pi)) % 1) * M.W - 0.5; py = (0.5 - dec / math.pi) * M.H - 0.5
    return np.stack([ndi.map_coordinates(bef[..., c], [py, px], order=1, mode='grid-wrap') for c in range(3)], -1)

def stats(a):
    y = a @ M.LUM; g = np.log2(np.maximum(y, 1e-7)); out = []
    for sz in M.SIZES:
        d = ndi.gaussian_filter(g, 0.5 * sz * PPD, mode='nearest') - ndi.gaussian_filter(g, sz * PPD, mode='nearest')
        q = np.percentile(d, [5, 25, 75, 95]); out.append((d.std(), q[2] - q[1], q[0], q[3]))
    soft = ndi.gaussian_filter(g, 0.3 * PPD, mode='nearest'); top = ndi.gaussian_filter(ndi.percentile_filter(soft[::2, ::2], 85, size=int(3 * PPD)), 2).repeat(2, 0).repeat(2, 1)[:g.shape[0], :g.shape[1]]
    return y.mean(), out, float((soft < top - 1).mean()), (a.reshape(-1, 3).sum(0))

if __name__ == '__main__':
    bef = M.load(os.environ['BEFORE'])
    for k, prefix in enumerate(sys.argv[1:]):
        a, j = patch(prefix); mine = onto(a, j); theirs = before_on(bef, j)
        rows = ([('the sky before', theirs)] if k == 0 else []) + [(os.path.basename(prefix), mine)]
        if k == 0: print('                     light   | 1/3 deg: spread, middle half, dark tail, bright tail | 2/3 deg | 4/3 deg | darker than half | red/green blue/green')
        m0 = (theirs @ M.LUM).mean()
        for name, x in rows:
            mean, st, dark, c = stats(x)
            print(f'  {name:18s} {mean / m0:5.2f}   | ' + ' | '.join(f'{s:.3f} {iq:.3f} {lo:+.3f} {hi:+.3f}' for s, iq, lo, hi in st) + f' | {dark:.3f} | {c[0] / c[1]:.2f} {c[2] / c[1]:.2f}')
