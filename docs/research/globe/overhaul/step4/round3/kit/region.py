"""Light and colour of parts of the sky, box by box, for any sources side by side (step 4, round 3).
   python3 region.py <boxes> source [source ...]
   boxes: middle | band | 'l1,l0,b1,b0;...' (degrees; longitude -180..180)
   source: before | files:<folder with sky-glow.webp or glow.f32> | patch:<prefix of patch.ts>
For each box: the light (x 1,000, the star map's units), red over green and blue over green of its summed light; then
each later source over the first. BEFORE=<folder of the sky before>."""
import sys, os, json, math, numpy as np
from PIL import Image
LUM = np.array([0.2126, 0.7152, 0.0722])
RAD = math.pi / 180
def gal_axes():
    v = lambda a_, bb: np.array([math.cos(bb * RAD) * math.cos(a_ * RAD), math.cos(bb * RAD) * math.sin(a_ * RAD), math.sin(bb * RAD)])
    gx, gz = v(266.40499, -28.93617), v(192.85948, 27.12825); gz = gz - gx * (gx @ gz); gz /= np.linalg.norm(gz); return gx, np.cross(gz, gx), gz
GX, GY, GZ = gal_axes()

class Whole:
    """A whole sky's glow (the star map's units), read box by box in the galaxy's own longitude and latitude."""
    def __init__(self, a):
        self.a = a; H, W = a.shape[:2]
        ra = (0.5 - (np.arange(W) + 0.5) / W) * 2 * np.pi; dec = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
        d = np.stack([np.cos(dec)[:, None] * np.cos(ra)[None, :], np.cos(dec)[:, None] * np.sin(ra)[None, :], np.sin(dec)[:, None] * np.ones((1, W))], -1)
        self.L = np.degrees(np.arctan2(d @ GY, d @ GX)); self.B = np.degrees(np.arcsin(np.clip(d @ GZ, -1, 1))); self.wt = np.cos(dec)[:, None] * np.ones((1, W))
    def box(self, l1, l0, b1, b0):
        m = (self.L <= l1) & (self.L > l0) & (self.B <= b1) & (self.B > b0)
        return (self.a[m] * self.wt[m][:, None]).sum(0) / self.wt[m].sum() if m.any() else None

class Patch:
    def __init__(self, pre):
        j = json.load(open(pre + '.json')); self.j = j
        self.a = np.fromfile(pre + '.f32', np.float32).reshape(j['H'], j['W'], 3) * 3.6e-4
        self.l = j['l1'] - (np.arange(j['W']) + 0.5) / j['ppd']; self.b = j['b1'] - (np.arange(j['H']) + 0.5) / j['ppd']
    def box(self, l1, l0, b1, b0):
        if l1 > self.j['l1'] + 1e-6 or l0 < self.j['l0'] - 1e-6 or b1 > self.j['b1'] + 1e-6 or b0 < self.j['b0'] - 1e-6: return None
        ml = (self.l <= l1) & (self.l > l0); mb = (self.b <= b1) & (self.b > b0); w = np.cos(self.b[mb] * RAD)[:, None, None]
        return (self.a[mb][:, ml] * w).sum((0, 1)) / (w.sum() * ml.sum())

def source(s):
    p = s.split(':', 1)
    if p[0] == 'before': return Whole(2.0 ** (np.asarray(Image.open(os.path.join(os.environ['BEFORE'], 'stars-glow-2k.webp')).convert('RGB')).astype(np.float32) / 255 * 16 - 16))
    if p[0] == 'patch': return Patch(p[1])
    raw = os.path.join(p[1], 'glow.f32')
    if os.path.exists(raw) and os.environ.get('RAW', '1') == '1':
        src = np.fromfile(raw, np.float32); w = int(round(math.sqrt(src.size / 3 * 2))); return Whole(src.reshape(w // 2, w, 3) * 3.6e-4)
    return Whole(2.0 ** (np.asarray(Image.open(os.path.join(p[1], 'sky-glow.webp')).convert('RGB')).astype(np.float32) / 255 * 16 - 16))

SETS = {
    'middle': [('the bulge south  l -8..8 b -8..-2', 8, -8, -2, -8), ('the bulge north  l -8..8 b 2..8', 8, -8, 8, 2), ('the lane         l -8..8 b -2..2', 8, -8, 2, -2),
               ('left of it       l 8..30 b -5..5', 30, 8, 5, -5), ('right of it      l -30..-8 b -5..5', -8, -30, 5, -5), ('high south       l -20..20 b -15..-8', 20, -20, -8, -15),
               ('high north       l -20..20 b 8..15', 20, -20, 15, 8), ('far south        l -20..20 b -20..-15', 20, -20, -15, -20)],
    'band': [(f'l {l1}..{l1 - 20} b {b1}..{b0}', l1, l1 - 20, b1, b0) for l1 in range(180, -180, -20) for b1, b0 in ((12, 5), (5, 1.5), (1.5, -1.5), (-1.5, -5), (-5, -12))],
    'coalsack': [('the Coalsack     l -59..-55 b -2..1', -55, -59, 1, -2), ('beside, east     l -52..-48', -48, -52, 1, -2), ('beside, west     l -66..-62', -62, -66, 1, -2)],
}
if __name__ == '__main__':
    boxes = SETS.get(sys.argv[1]) or [(f'l {a[1]:g}..{a[0]:g} b {a[3]:g}..{a[2]:g}', *a) for a in ([float(v) for v in q.split(',')] for q in sys.argv[1].split(';'))]
    srcs = [source(s) for s in sys.argv[2:]]
    print('light x1000, red/green, blue/green  |  ' + '  |  '.join(s.split('/')[-1] for s in sys.argv[2:]) + '   (later ones: over the first)')
    for name, l1, l0, b1, b0 in boxes:
        vals = [s.box(l1, l0, b1, b0) for s in srcs]
        out = []
        for k, v in enumerate(vals):
            if v is None: out.append('      -      '); continue
            y = v @ LUM; t = f'{1000 * y:6.1f} {v[0] / v[1]:.2f} {v[2] / v[1]:.2f}'
            if k and vals[0] is not None: f = vals[0]; t += f' (x{y / (f @ LUM):.2f} x{(v[0] / v[1]) / (f[0] / f[1]):.2f} x{(v[2] / v[1]) / (f[2] / f[1]):.2f})'
            out.append(t)
        print(f'{name:38s} ' + '  |  '.join(out))
