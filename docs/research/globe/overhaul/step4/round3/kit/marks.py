"""The third round's marks, taken the same way for any whole sky's glow (step 4, round 3): the sky before beside ours.
   python3 marks.py <folder of the sky before> <a sky> [<a sky> ...]
A sky: a folder with sky-glow.webp (the app's file) or glow.f32 (the build's --raw). Every sky is brought to the sky
before's own dots (2,048 by 1,024: ours has four times as many) before anything is measured.
  1 the band's light in 90 boxes (20 degrees of longitude by 5 bands of latitude to 12 degrees), ours over the sky
    before's: how many lie within 0.75 to 1.33; Carina's plane (l -60..-80, b -1.5..-5); north of the rift (l 20..40,
    b 1.5..5).
  2 the Coalsack: the light at l -59..-55, b -2..1 over the band beside it (l -66..-62 and -52..-48).
  3 the middle's colour, region by region: red over green and blue over green of each region's summed light.
  4 how uneven the light between the clouds is: the spread of log2 light between two blurs (half a size and a size
    wide), at 1/3, 2/3 and 4/3 of a degree, over the places that are no dark cloud (the light, blurred 0.3 of a degree,
    no less than 0.6 of the bright level about it: the 85th part of a hundred within 3 degrees), within 10 degrees of
    the plane; for the whole band, the middle (within 40 degrees of it) and the rest.
  5 the glow's mean over the whole sky."""
import sys, os, math, numpy as np
from PIL import Image
from scipy import ndimage as ndi
LUM = np.array([0.2126, 0.7152, 0.0722])
W, H = 2048, 1024

def load(folder):
    raw = os.path.join(folder, 'glow.f32')
    for name in ('sky-glow.webp', 'stars-glow-2k.webp'):
        p = os.path.join(folder, name)
        if os.path.exists(p) and not (name == 'sky-glow.webp' and os.path.exists(raw) and os.environ.get('RAW') == '1'):
            a = 2.0 ** (np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255 * 16 - 16); break
    else:
        src = np.fromfile(raw, np.float32); w = int(round(math.sqrt(src.size / 3 * 2))); a = src.reshape(w // 2, w, 3) * 3.6e-4
    f = a.shape[1] // W
    return a.reshape(H, f, W, f, 3).mean((1, 3)) if f > 1 else a

def frame():
    ra = (0.5 - (np.arange(W) + 0.5) / W) * 2 * np.pi; dec = (0.5 - (np.arange(H) + 0.5) / H) * np.pi
    d = np.stack([np.cos(dec)[:, None] * np.cos(ra)[None, :], np.cos(dec)[:, None] * np.sin(ra)[None, :], np.sin(dec)[:, None] * np.ones((1, W))], -1)
    v = lambda a_, bb: np.array([math.cos(math.radians(bb)) * math.cos(math.radians(a_)), math.cos(math.radians(bb)) * math.sin(math.radians(a_)), math.sin(math.radians(bb))])
    gx, gz = v(266.40499, -28.93617), v(192.85948, 27.12825); gz = gz - gx * (gx @ gz); gz /= np.linalg.norm(gz); gy = np.cross(gz, gx)
    return np.degrees(np.arctan2(d @ gy, d @ gx)), np.degrees(np.arcsin(np.clip(d @ gz, -1, 1))), np.cos(dec)[:, None] * np.ones((1, W))
L, B, WT = frame()

def box(a, l1, l0, b1, b0):
    """The mean light (or colour) of a box: longitude l0..l1 (degrees, -180 to 180), latitude b0..b1."""
    m = (L <= l1) & (L > l0) & (B <= b1) & (B > b0)
    return (a[m] * (WT[m][:, None] if a.ndim == 3 else WT[m])).sum(0) / WT[m].sum()

ROWS = ((12, 5), (5, 1.5), (1.5, -1.5), (-1.5, -5), (-5, -12))
def boxes(a):
    y = a @ LUM
    return np.array([[box(y, l1, l1 - 20, b1, b0) for b1, b0 in ROWS] for l1 in range(180, -180, -20)])

def strip(a, ppd=6.0, bmax=14.0):
    """The band unrolled by the galaxy's own longitude and latitude (`ppd` dots a degree; the sky before holds 5.7)."""
    l = 180 - (np.arange(int(360 * ppd)) + 0.5) / ppd; b = bmax - (np.arange(int(2 * bmax * ppd)) + 0.5) / ppd
    Lg, Bg = np.meshgrid(np.radians(l), np.radians(b))
    P = np.stack([np.cos(Bg) * np.cos(Lg), np.cos(Bg) * np.sin(Lg), np.sin(Bg)], -1)
    v = lambda a_, bb: np.array([math.cos(math.radians(bb)) * math.cos(math.radians(a_)), math.cos(math.radians(bb)) * math.sin(math.radians(a_)), math.sin(math.radians(bb))])
    gx, gz = v(266.40499, -28.93617), v(192.85948, 27.12825); gz = gz - gx * (gx @ gz); gz /= np.linalg.norm(gz); gy = np.cross(gz, gx)
    E = P[..., 0:1] * gx + P[..., 1:2] * gy + P[..., 2:3] * gz
    ra = np.arctan2(E[..., 1], E[..., 0]); dec = np.arcsin(np.clip(E[..., 2], -1, 1))
    px = ((0.5 - ra / (2 * math.pi)) % 1) * W - 0.5; py = (0.5 - dec / math.pi) * H - 0.5
    return np.stack([ndi.map_coordinates(a[..., c], [py, px], order=1, mode='grid-wrap') for c in range(3)], -1), l, b

SIZES = (1 / 3, 2 / 3, 4 / 3)
def uneven(a, ppd=6.0):
    s, l, b = strip(a, ppd); g = np.log2(np.maximum(s @ LUM, 1e-7))
    wrap = lambda x, sig: ndi.gaussian_filter(x, sig, mode=('nearest', 'wrap'))
    soft = wrap(g, 0.3 * ppd)
    # (The bright level about a place: coarse, for speed.)
    k = int(6 * ppd / 3); small = np.concatenate([soft[::3, ::3][:, -k:], soft[::3, ::3], soft[::3, ::3][:, :k]], 1)
    top = ndi.percentile_filter(small, 85, size=(k, k), mode='nearest')[:, k:-k]
    top = wrap(ndi.zoom(top, 3, order=1)[:g.shape[0], :g.shape[1]], 1.0 * ppd)
    clear = (soft > top + math.log2(0.6)) & (np.abs(b)[:, None] <= 10)
    out = {}
    for name, m in (('band', np.ones_like(l, bool)), ('middle', np.abs(l) < 40), ('rest', np.abs(l) >= 40)):
        mm = clear & m[None, :]
        out[name] = [float((wrap(g, 0.5 * sz * ppd) - wrap(g, sz * ppd))[mm].std()) for sz in SIZES] + [float(mm.sum() / max(((np.abs(b)[:, None] <= 10) & m[None, :]).sum(), 1))]
    return out

REGIONS = (('the bulge south, l -8..8, b -8..-2', 8, -8, -2, -8), ('the bulge north, l -8..8, b 2..8', 8, -8, 8, 2), ('the lane, l -8..8, b -2..2', 8, -8, 2, -2),
           ('left of it, l 8..30, b -5..5', 30, 8, 5, -5), ('right of it, l -30..-8, b -5..5', -8, -30, 5, -5), ('high south, l -20..20, b -15..-8', 20, -20, -8, -15))
def colours(a):
    return [(lambda c: (c[0] / c[1], c[2] / c[1]))(box(a, l1, l0, b1, b0)) for _, l1, l0, b1, b0 in REGIONS]

if __name__ == '__main__':
    bef = load(sys.argv[1]); skies = [(p.rstrip('/').split('/')[-1], load(p)) for p in sys.argv[2:]]
    bb = boxes(bef)
    print('== 1 the band in 90 boxes: ours over the sky before (rows: l 180..160 down to -160..-180; columns: b 12..5, 5..1.5, 1.5..-1.5, -1.5..-5, -5..-12)')
    for name, a in skies:
        r = boxes(a) / bb; ok = ((r >= 0.75) & (r <= 1.33)).sum()
        if os.environ.get('TABLE', '1') == '1':
            for i, row in enumerate(r): print(f'  {180 - 20 * i:>5}..{160 - 20 * i:<5} ' + '  '.join(f'{v:4.2f}{" " if 0.75 <= v <= 1.33 else "*"}' for v in row))
        print(f'  {name}: {ok} of 90 within 0.75 to 1.33; Carina\'s plane {r[12, 3]:.2f}; north of the rift {r[7, 1]:.2f}; the worst {r.min():.2f} and {r.max():.2f}')
    print('== 2 the Coalsack over the band beside it')
    for name, a in [('the sky before', bef)] + skies:
        y = a @ LUM; print(f'  {name}: {box(y, -55, -59, 1, -2) / (0.5 * (box(y, -62, -66, 1, -2) + box(y, -48, -52, 1, -2))):.2f}')
    print('== 3 the middle\'s colour: red over green, blue over green (the sky before; then each sky and its ratio to the sky before)')
    cb = colours(bef)
    for k, reg in enumerate(REGIONS):
        print(f'  {reg[0]:36s} {cb[k][0]:.2f} {cb[k][1]:.2f}   ' + '   '.join((lambda c: f'{n}: {c[k][0]:.2f} {c[k][1]:.2f} (x{c[k][0] / cb[k][0]:.2f}, x{c[k][1] / cb[k][1]:.2f})')(colours(a)) for n, a in skies))
    print('== 4 the unevenness between the clouds at 1/3, 2/3, 4/3 of a degree (spread of log2 light; then the share of the band that is no cloud)')
    ub = uneven(bef)
    for part in ('band', 'middle', 'rest'):
        print(f'  {part:7s} the sky before: ' + ' '.join(f'{v:.3f}' for v in ub[part][:3]) + f' ({ub[part][3]:.2f})')
        for name, a in skies:
            u = uneven(a)[part]; print(f'  {"":7s} {name}: ' + ' '.join(f'{v:.3f}' for v in u[:3]) + f' ({u[3]:.2f});  over the sky before: ' + ' '.join(f'{v / w:.2f}' for v, w in zip(u[:3], ub[part][:3])))
    print('== 5 the glow\'s mean over the whole sky')
    for name, a in [('the sky before', bef)] + skies: print(f'  {name}: {float(((a @ LUM) * WT).sum() / WT.sum()):.5f}')
