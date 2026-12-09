# The finer pattern's data for the app (D369): data/terrain/earth-finer.bin ("MMF1", then zlib). See the head of
# src/planet/detail/finer.ts for the layout.
#   python -I encode.py <out folder> <file>
import sys, json, zlib, struct, numpy as np
OUT, FILE = sys.argv[1:3]
P, K, S, OV, GAIN, CAP = 64, 12, 48, 16, 1.5, 12.0
SC = [1 / 12, 1 / 12, 1 / 12, 1 / 6, 1.0, 10.0]
lib = np.load(f'{OUT}/lib-pieces.npy').astype(np.float32); feats = np.load(f'{OUT}/lib-feats.npy').astype(np.float32)
rule = json.load(open(f'{OUT}/rule.json'))
allp = np.load(f'{OUT}/pieces.npy').astype(np.float32); allf = np.load(f'{OUT}/feats.npy')
def SX(f):
    return np.stack([np.ones(len(f)), f[:, 0] / 64, f[:, 1] / 64, f[:, 2] / 64, f[:, 3] / 30, f[:, 4], f[:, 5], (f[:, 0] / 64) ** 2, (f[:, 1] / 64) ** 2, (f[:, 2] / 64) ** 2, f[:, 4] ** 2, f[:, 4] * f[:, 3] / 30, (f[:, 0] - f[:, 2]) / 64], 1)
SB = np.linalg.lstsq(SX(allf), np.log(np.sqrt((allp ** 2).mean((1, 2, 3)))), rcond=None)[0].astype(np.float32)
n = len(lib)
R, G, B = lib[..., 0], lib[..., 1], lib[..., 2]
Y = np.clip(np.round((R + G + B) / 3), -127, 127).astype(np.int16)
Co = np.clip(np.round((R - B).reshape(n, P // 2, 2, P // 2, 2).mean((2, 4))), -127, 127).astype(np.int16)
Cg = np.clip(np.round((G - (R + B) / 2).reshape(n, P // 2, 2, P // 2, 2).mean((2, 4))), -127, 127).astype(np.int16)
def paeth_res(a):  # a: (n, h, w) int16 within int8; residual bytes mod 256, the prediction from the decoded neighbours
    A = np.zeros_like(a); A[:, :, 1:] = a[:, :, :-1]; Bb = np.zeros_like(a); Bb[:, 1:, :] = a[:, :-1, :]; C = np.zeros_like(a); C[:, 1:, 1:] = a[:, :-1, :-1]
    p = A + Bb - C; pa = np.abs(p - A); pb = np.abs(p - Bb); pc = np.abs(p - C)
    pr = np.where((pa <= pb) & (pa <= pc), A, np.where(pb <= pc, Bb, C))
    return ((a - pr) & 0xFF).astype(np.uint8)
def paeth_dec(r):
    n_, h, w = r.shape; out = np.zeros((n_, h, w), np.int16)
    for y in range(h):
        for x in range(w):
            A = out[:, y, x - 1] if x else 0; Bb = out[:, y - 1, x] if y else 0; C = out[:, y - 1, x - 1] if x and y else 0
            p = A + Bb - C; pa = np.abs(p - A); pb = np.abs(p - Bb); pc = np.abs(p - C)
            pr = np.where((pa <= pb) & (pa <= pc), A, np.where(pb <= pc, Bb, C))
            v = (r[:, y, x].astype(np.int16) + pr) & 0xFF; out[:, y, x] = np.where(v >= 128, v - 256, v)
    return out
head = struct.pack('<4sIIIIIIffIII', b'MMF1', 1, n, P, 6, 13, 18, GAIN, CAP, K, S, OV)
body = (np.array(SC, np.float32).tobytes() + SB.tobytes() + np.array(rule['L2'], np.float32).ravel().tobytes() + np.array(rule['L4'], np.float32).ravel().tobytes()
        + feats.ravel().tobytes() + paeth_res(Y).tobytes() + paeth_res(Co).tobytes() + paeth_res(Cg).tobytes())
raw = head + body
packed = zlib.compress(raw, 9)
open(FILE, 'wb').write(packed)
# check: the planes decode back
assert (paeth_dec(paeth_res(Y[:20])) == Y[:20]).all() and (paeth_dec(paeth_res(Co[:20])) == Co[:20]).all()
s = 2 * Y.astype(np.float32) - (2 / 3) * np.repeat(np.repeat(Cg, 2, 1), 2, 2)
print(f'{n} pieces; {len(packed) / 1e6:.2f} MB ({len(raw) / 1e6:.1f} before packing); strength terms {SB.round(3).tolist()}')
print('reconstruction error rms (of 255):', float(np.sqrt(((np.stack([(s + np.repeat(np.repeat(Co, 2, 1), 2, 2)) / 2, Y + (2 / 3) * np.repeat(np.repeat(Cg, 2, 1), 2, 2), (s - np.repeat(np.repeat(Co, 2, 1), 2, 2)) / 2], -1) - lib) ** 2).mean())))
