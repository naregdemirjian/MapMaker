# The study's trials (D369): the finer band of a held-out region laid from the other regions' pieces, by example,
# without and with the tie (the land's own fine heights among the marks), against the region's true band.
#   python -I synth.py <regions folder> <earth dump> <photo bmng|s2> <out folder> [mode untied|tied|both]
import sys, json, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
R, DUMP, PH, OUT = sys.argv[1:5]; MODE = sys.argv[5] if len(sys.argv) > 5 else 'both'
os.makedirs(OUT, exist_ok=True)
meta = json.load(open(f'{R}/regions.json'))
W4, H4 = 4096, 2048
wild4 = np.fromfile(f'{DUMP}/wild.u8', np.uint8).reshape(H4, W4) > 0
kind4 = np.fromfile(f'{DUMP}/kind.u8', np.uint8).reshape(H4, W4); kinds = json.load(open(f'{DUMP}/kinds.json')); LAKE = kinds.index('lake')
P, OV, STEP_LIB, K = 32, 8, 8, 64
rng = np.random.default_rng(7)
def up4(a, m):
    r0, c0 = m['row4096'], m['col4096']; rows, cols = m['rows'] // 4, m['cols'] // 4
    return np.repeat(np.repeat(a[r0:r0 + rows, c0:c0 + cols], 4, 0), 4, 1)
def coarse(img): h, w = img.shape[:2]; return img.reshape(h // 4, 4, w // 4, 4, -1).mean((1, 3))
def coarse_up(img):
    h, w = img.shape[:2]; c = coarse(img)
    y = (np.arange(h) + 0.5) / 4 - 0.5; x = (np.arange(w) + 0.5) / 4 - 0.5
    y0 = np.clip(np.floor(y).astype(int), 0, h // 4 - 2); x0 = np.clip(np.floor(x).astype(int), 0, w // 4 - 2)
    fy = np.clip(y - y0, 0, 1)[:, None, None]; fx = np.clip(x - x0, 0, 1)[None, :, None]
    a = c[y0][:, x0]; b = c[y0][:, x0 + 1]; cc = c[y0 + 1][:, x0]; d = c[y0 + 1][:, x0 + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + cc * (1 - fx) * fy + d * fx * fy
regs = {}
for name, m in meta.items():
    d = f'{R}/{name}'; h = np.fromfile(f'{d}/heights.f32', np.float32).reshape(m['rows'], m['cols'])
    img = np.asarray(Image.open(f'{d}/{PH}.png').convert('RGB')).astype(np.float32)
    up = coarse_up(img); band = img - up; L = img.mean(-1)
    water = ((img[..., 2] > img[..., 0] + 4) & (img[..., 2] >= img[..., 1] - 2) & (L < 110)) | (L < 22)
    water = nd.binary_dilation(water, iterations=1)
    land = (h > 0) & ~water & (up4(kind4, m) != LAKE)
    wild = land & up4(wild4, m)
    hz = np.maximum(h, 0); hs = np.sqrt(hz)
    hf = hs - coarse_up(hs[..., None])[..., 0]            # the fine part of the heights' root (valleys below 0)
    lat = m['north'] - (np.arange(m['rows']) + 0.5) * 360 / 16384
    regs[name] = dict(m=m, img=img, up=up, band=np.where(land[..., None], band, 0), land=land, wild=wild, hf=hf, hs=hs, lat=lat)
def ctx(r, j, i):  # what a piece is like: its 10 km colour, the root of its height, its roughness, its latitude
    up = r['up'][j:j + P, i:i + P]; land = r['land'][j:j + P, i:i + P]
    if land.mean() < 0.9: return None
    c = up[land].mean(0) / 12; hs = r['hs'][j:j + P, i:i + P][land].mean() / 6; rough = r['hf'][j:j + P, i:i + P][land].std() / 1.5
    return np.array([*c, hs, rough, np.cos(np.radians(r['lat'][j + P // 2])) * 10], np.float32)
def library(excl):
    feats, refs = [], []
    for name, r in regs.items():
        if name == excl: continue
        H, W = r['land'].shape
        for j in range(0, H - P + 1, STEP_LIB):
            for i in range(0, W - P + 1, STEP_LIB):
                if r['wild'][j:j + P, i:i + P].mean() < 0.85: continue
                f = ctx(r, j, i)
                if f is None: continue
                feats.append(f); refs.append((name, j, i))
    return np.array(feats), refs
ramp = np.minimum(1, np.minimum((np.arange(P) + 0.5) / OV, (P - np.arange(P) - 0.5) / OV)).astype(np.float32)
W2 = (ramp[:, None] * ramp[None, :])
def lay(target, feats, refs, tied, wguide):
    r = regs[target]; H, W = r['land'].shape
    acc = np.zeros((H, W, 3), np.float32); ws = np.zeros((H, W), np.float32); wq = np.zeros((H, W), np.float32)
    js = list(range(0, H - P + 1, P - OV)); is_ = list(range(0, W - P + 1, P - OV))
    if js[-1] + P < H: js.append(H - P)
    if is_[-1] + P < W: is_.append(W - P)
    for j in js:
        for i in is_:
            f = ctx(r, j, i)
            if f is None:
                land = r['land'][j:j + P, i:i + P]
                if land.mean() == 0: continue
                f = ctx({**r, 'land': np.ones_like(r['land'])}, j, i)
            dd = ((feats - f) ** 2).sum(1); cand = np.argpartition(dd, K)[:K]; cand = cand[np.argsort(dd[cand])]
            if not tied: cand = cand[:12]
            tg = r['hf'][j:j + P, i:i + P]; have = ws[j:j + P, i:i + P] > 0
            best, bc = None, np.inf
            for q in cand:
                nm, a, b = refs[q]; lr = regs[nm]
                band = lr['band'][a:a + P, b:b + P]
                coh = (((band - acc[j:j + P, i:i + P] / np.maximum(ws[j:j + P, i:i + P], 1e-6)[..., None]) ** 2).sum(-1)[have].mean()) if have.any() else 0
                g = ((lr['hf'][a:a + P, b:b + P] - tg) ** 2).mean() if tied else 0
                cost = (coh * (0.8 + 0.4 * rng.random())) + wguide * g * 100 + 0.05 * dd[q]
                if cost < bc: bc, best = cost, q
            nm, a, b = refs[best]; band = regs[nm]['band'][a:a + P, b:b + P]
            acc[j:j + P, i:i + P] += W2[..., None] * band; ws[j:j + P, i:i + P] += W2; wq[j:j + P, i:i + P] += W2 * W2
    out = np.where((ws > 0)[..., None], acc / np.sqrt(np.maximum(wq, 1e-9))[..., None], 0)
    out = out - coarse_up(out)  # nothing over the 10 km pixel changed
    return np.where(r['land'][..., None], out, 0)
def marks(r, s):
    m = r['wild'] & (np.abs(r['hf']) >= 0)
    t = r['band']; tl, sl = t.mean(-1)[m], s.mean(-1)[m]
    tg = (t[..., 1] - (t[..., 0] + t[..., 2]) / 2)[m]; sg = (s[..., 1] - (s[..., 0] + s[..., 2]) / 2)[m]
    hf = r['hf'][m]
    def slope(y): x = hf - hf.mean(); return float((x * (y - y.mean())).sum() / (x * x).sum() * x.std())
    return dict(rL=float(np.corrcoef(tl, sl)[0, 1]), rG=float(np.corrcoef(tg, sg)[0, 1]), rms_t=float(np.sqrt((t[m] ** 2).mean())), rms_s=float(np.sqrt((s[m] ** 2).mean())),
                valley_t=slope(tl), valley_s=slope(sl), r_hf_t=float(np.corrcoef(hf, tl)[0, 1]), r_hf_s=float(np.corrcoef(hf, sl)[0, 1]))
res = {}
for target in regs:
    feats, refs = library(target)
    res[target] = {}
    for mode, tied, wg in (('untied', False, 0), ('tied', True, 1.0)):
        if MODE != 'both' and MODE != mode: continue
        s = lay(target, feats, refs, tied, wg)
        mk = marks(regs[target], s); res[target][mode] = mk
        r = regs[target]
        pic = np.clip(r['up'] + s, 0, 255).astype(np.uint8)
        Image.fromarray(pic).save(f'{OUT}/{target}-{mode}.png')
        print(f'{target:9s} {mode:6s} lib {len(refs):5d}: r(L) {mk["rL"]:+.3f} r(G) {mk["rG"]:+.3f} rms {mk["rms_s"]:5.1f}/{mk["rms_t"]:5.1f} | valley-ridge: L per sd {mk["valley_s"]:+.2f} (true {mk["valley_t"]:+.2f}), r(hf,L) {mk["r_hf_s"]:+.3f} (true {mk["r_hf_t"]:+.3f})', flush=True)
    Image.fromarray(np.clip(regs[target]['img'], 0, 255).astype(np.uint8)).save(f'{OUT}/{target}-true.png')
    Image.fromarray(np.clip(regs[target]['up'], 0, 255).astype(np.uint8)).save(f'{OUT}/{target}-coarse.png')
json.dump(res, open(f'{OUT}/marks.json', 'w'), indent=1)
