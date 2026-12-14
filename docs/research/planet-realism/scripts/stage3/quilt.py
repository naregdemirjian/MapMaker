# (D351) # Proof for the learned fine pattern (blueprint 4.5, layer 3): the fine pattern of the Earth's photograph that our
# colour rules lack, laid on a planet's picture by example. For each patch of the planet the Earth's patches most
# like it are looked up (by our own colours there, height, roughness, the shape of the land within the patch, the
# share of land, latitude), one is chosen by lot among those that fit what is already laid, and its fine pattern is
# added. Coarse means are kept: the pattern is only what lies under about 90 km.
#   quilt.py <bench> <earth dump> <planet folder> <out folder> [seed]
import numpy as np, sys, os, json
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
ROOT = os.environ.get('MM_ROOT', '/home/user/MapMaker')
B, D, PL, OUT = sys.argv[1:5]; seed = int(sys.argv[5]) if len(sys.argv) > 5 else 1
W, H = 4096, 2048; P = int(os.environ.get('PATCH', 24)); OV = int(os.environ.get('OVERLAP', 8)); ST = P - OV; K = int(os.environ.get('K', 8)); R = int(os.environ.get('FINE', 4))
os.makedirs(OUT, exist_ok=True)
def box(a, r): return nd.uniform_filter(a, size=(2 * r + 1, 2 * r + 1), mode=('nearest', 'wrap'))
def fine(a, land, lw):
    if a.ndim == 3: return np.stack([fine(a[..., c], land, lw) for c in range(a.shape[2])], -1)
    return np.where(land, a - box(np.where(land, a, 0), R) / np.maximum(lw, 1e-3), 0)
# The Earth: photograph, our colours for it, heights, wild land.
ph = np.asarray(Image.open(ROOT + '/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
gE = np.fromfile(D + '/ground.rgb', dtype=np.uint8).reshape(H, W, 3).astype(np.float32)
hE = np.fromfile(B + '/bp/earth-4096.f32', dtype=np.float32).reshape(H, W); landE = hE > 0
wild = np.fromfile(D + '/wild.u8', dtype=np.uint8).reshape(H, W) > 0
lwE = box(landE.astype(np.float32), R)
resE = np.where(wild[..., None], fine(ph, landE, lwE) - fine(gE, landE, lwE), 0).astype(np.float32)   # what our rules lack
# (Specks far from their surroundings are snow, salt, water or cloud in the photograph, not the land's own pattern:
# held to three times the pattern's usual strength.)
CL = float(os.environ.get('CLAMP', 3)) * float(np.sqrt((resE[wild & landE] ** 2).mean()))
lum = resE.mean(-1, keepdims=True); resE = (resE * np.minimum(1, CL / np.maximum(np.abs(lum), 1e-6))).astype(np.float32)
# The planet.
cp = np.fromfile(PL + '/planet-base-colour.rgba', dtype=np.uint8).reshape(H, W, 4)[..., :3].astype(np.float32)
hP = np.fromfile(PL + '/planet-base-heights.i16', dtype='<i2').reshape(H, W).astype(np.float32); landP = hP > 0
def feats(col, h, land, ok, step):
    """Patch features on a grid of the given step: (rows, cols, features), and which patches may be used."""
    hh = np.maximum(h, 0); lw = box(land.astype(np.float32), R); hf = fine(np.sign(hh) * np.sqrt(hh), land, lw)
    js = np.arange(0, H - P + 1, step); is_ = np.arange(0, W - P + 1, step)
    F = []; use = []
    lat = 90 - (js + P / 2) / H * 180
    for j in js:
        row = []
        for i in is_:
            m = land[j:j + P, i:i + P]; lf = m.mean()
            if lf < 0.15: row.append(None); continue
            c = col[j:j + P, i:i + P][m].mean(0); hm = np.sqrt(hh[j:j + P, i:i + P][m].mean()); rough = hf[j:j + P, i:i + P][m].std()
            shape = hf[j:j + P, i:i + P].reshape(4, P // 4, 4, P // 4).mean((1, 3)).ravel()
            row.append(np.concatenate([c / 12, [hm / 6, rough / 1.5, lf * 6, np.cos(np.radians(90 - (j + P / 2) / H * 180)) * 10], shape / 2.5]))
        F.append(row)
    return js, is_, F
print('features of the Earth...'); jsE, isE, FE = feats(gE, hE, landE, wild, 6)
E = []; Epos = []
for a, j in enumerate(jsE):
    for b, i in enumerate(isE):
        f = FE[a][b]
        if f is None: continue
        m = landE[j:j + P, i:i + P]
        if wild[j:j + P, i:i + P][m].mean() < 0.9 or j + P / 2 > H * 150 / 180: continue   # farmland and towns left out; Antarctica too
        E.append(f); Epos.append((j, i))
E = np.array(E, np.float32); Epos = np.array(Epos); print(len(E), 'patches of wild land')
tree = cKDTree(E)
print('features of the planet...'); jsP, isP, FP = feats(cp, hP, landP, None, ST)
rng = np.random.default_rng(seed)
acc = np.zeros((H, W, 3), np.float32); wsum = np.zeros((H, W), np.float32)
ramp = np.minimum(1, (np.arange(P) + 0.5) / OV); ramp = np.minimum(ramp, ramp[::-1]); win = np.outer(ramp, ramp).astype(np.float32)
used = {}
for a, j in enumerate(jsP):
    for b, i in enumerate(isP):
        f = FP[a][b]
        if f is None: continue
        d, idx = tree.query(f, k=K)
        # Of the K nearest, the one whose pattern agrees best with what is already laid here (with a little lot).
        have = wsum[j:j + P, i:i + P] > 0; cur = acc[j:j + P, i:i + P] / np.maximum(wsum[j:j + P, i:i + P], 1e-6)[..., None]
        best, bc = None, 1e30
        for q in idx:
            ej, ei = Epos[q]; r = resE[ej:ej + P, ei:ei + P]
            flip = rng.random() < 0.5
            if flip: r = r[:, ::-1]
            cost = (((r - cur) ** 2).sum(-1)[have]).mean() if have.any() else 0
            cost = cost * (0.8 + 0.4 * rng.random()) + 30 * used.get(int(q), 0)
            if cost < bc: bc, best = cost, (q, flip, r)
        q, flip, r = best; used[int(q)] = used.get(int(q), 0) + 1
        acc[j:j + P, i:i + P] += r * win[..., None]; wsum[j:j + P, i:i + P] += win
res = np.where(landP[..., None], acc / np.maximum(wsum, 1e-6)[..., None], 0)
# (The rule of the blueprint's layer 3: no coarser pixel's mean is changed. What is laid is made fine once more.)
res = fine(res, landP, box(landP.astype(np.float32), R))
# (Blending halves the pattern's strength where patches overlap: brought back to the Earth's own, kind for kind is not
# known here, so by the whole land's.)
sE = float(np.sqrt((resE[wild & landE] ** 2).mean())); sP = float(np.sqrt((res[landP & (wsum > 0)] ** 2).mean()))
print('fine pattern, rms of 255: the Earth\'s', round(sE, 1), 'laid', round(sP, 1), '; patches used', len(used), 'most often', max(used.values()))
if os.environ.get('GAIN', '1') == '1': res *= min(1.6, sE / max(sP, 1e-6))
out = np.clip(cp + res, 0, 255).astype(np.uint8)
rgba = np.dstack([out, np.full((H, W), 255, np.uint8)]); rgba.tofile(OUT + '/planet-base-colour.rgba')
hP.astype('<i2').tofile(OUT + '/planet-base-heights.i16')
Image.fromarray(out).save(OUT + '/world.png')
