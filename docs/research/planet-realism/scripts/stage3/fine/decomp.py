# Trial 2 (D369 study): the tie as a rule learned from the Earth: how the finer band follows the land's own fine shape
# (fine height, slope, curvature), the rule's strength depending on what the land is like (its 10 km colour, height,
# latitude); learned on nine regions, applied to the tenth, with the rest laid untied by example.
#   python -I decomp.py <regions folder> <earth dump> <photo> <out folder>
import sys, json, os, numpy as np
from PIL import Image
sys.argv = sys.argv  # (synth.py's machinery)
R, DUMP, PH, OUT = sys.argv[1:5]
os.makedirs(OUT, exist_ok=True)
exec(open(os.path.join(os.path.dirname(__file__), 'synth.py')).read().split('res = {}')[0])  # load regions and helpers
def fields(r):
    h = np.maximum(np.fromfile(f"{R}/{[k for k, v in regs.items() if v is r][0]}/heights.f32", np.float32).reshape(r['land'].shape), 0)
    gy, gx = np.gradient(h, 2443.0); gx = gx / np.cos(np.radians(r['lat']))[:, None]; sl = np.sqrt(np.hypot(gx, gy))
    slf = sl - coarse_up(sl[..., None])[..., 0]
    lap = np.zeros_like(h); lap[1:-1, 1:-1] = (h[:-2, 1:-1] + h[2:, 1:-1] + h[1:-1, :-2] + h[1:-1, 2:] - 4 * h[1:-1, 1:-1]) / 1000
    lapf = lap - coarse_up(lap[..., None])[..., 0]
    return np.stack([r['hf'], slf * 10, np.sign(lapf) * np.sqrt(np.abs(lapf))], -1)
def context(r):
    lat = np.repeat(r['lat'][:, None], r['land'].shape[1], 1)
    return np.concatenate([np.ones(r['land'].shape + (1,), np.float32), r['up'] / 64, (r['hs'] / 30)[..., None], np.cos(np.radians(lat))[..., None]], -1)
def design(r):
    f = fields(r); c = context(r)
    return (f[..., :, None] * c[..., None, :]).reshape(f.shape[0], f.shape[1], -1)  # fields x context
for name, r in regs.items(): r['X'] = design(r)
res = {}
for target in regs:
    # Learn the rule on the other nine (wild land), by least squares with a little ridge.
    Xs, Ys = [], []
    for name, r in regs.items():
        if name == target: continue
        m = r['wild']; idx = np.flatnonzero(m.ravel()); idx = idx[::3]
        Xs.append(r['X'].reshape(-1, r['X'].shape[-1])[idx]); Ys.append(r['band'].reshape(-1, 3)[idx])
    X = np.concatenate(Xs).astype(np.float64); Y = np.concatenate(Ys).astype(np.float64)
    B = np.linalg.solve(X.T @ X + 1e3 * np.eye(X.shape[1]), X.T @ Y)
    # The library's pieces with the rule's part taken out; the target's rule part from its own shape.
    saved = {}
    for name, r in regs.items():
        if name == target: continue
        pred = (r['X'].reshape(-1, X.shape[1]) @ B).reshape(r['band'].shape).astype(np.float32)
        saved[name] = r['band']; r['band'] = np.where(r['land'][..., None], r['band'] - pred, 0)
    feats, refs = library(target)
    rest = lay(target, feats, refs, False, 0)
    for name in saved: regs[name]['band'] = saved[name]
    rt = regs[target]; tie = (rt['X'].reshape(-1, X.shape[1]) @ B).reshape(rt['band'].shape).astype(np.float32)
    tie = np.where(rt['land'][..., None], tie - coarse_up(tie), 0)
    s = rest + tie
    mk = marks(rt, s); mt = marks(rt, tie); res[target] = {'decomp': mk, 'tie_only': mt}
    Image.fromarray(np.clip(rt['up'] + s, 0, 255).astype(np.uint8)).save(f'{OUT}/{target}-decomp.png')
    print(f'{target:9s} decomp: r(L) {mk["rL"]:+.3f} r(G) {mk["rG"]:+.3f} rms {mk["rms_s"]:5.1f}/{mk["rms_t"]:5.1f} | r(hf,L) {mk["r_hf_s"]:+.3f} (true {mk["r_hf_t"]:+.3f}) | the rule alone: r(L) {mt["rL"]:+.3f} r(G) {mt["rG"]:+.3f} rms {mt["rms_s"]:4.1f}', flush=True)
json.dump(res, open(f'{OUT}/marks.json', 'w'), indent=1)
