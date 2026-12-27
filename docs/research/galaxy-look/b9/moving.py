"""(D3031) The frames of moving.ts beside the finished picture of the same camera: numbers, and sheets to look at.
   python3 docs/research/galaxy-look/b9/moving.py <folder> [<folder>, another state of the code] [names begin so]
Of each frame:
  place   how far (pixels) what is seen lies from where it is: squares of 64 pixels looked for in the finished picture; the middle one, nine in ten; how many of a hundred are not found again at all
  light   how much the broad light differs (means of 8 by 8 pixels, of 255): the mean, one square in a hundred
  fine    how much fine structure (under some 3 pixels) there is, of the finished picture's; how alike it is, where it lies (1: the same)
  empty   squares of 8 by 8 pixels left dark that are not (of a hundred)"""
import glob, json, os, sys
import numpy as np
from PIL import Image, ImageDraw


def read(path, W, H):
    return np.frombuffer(open(path, 'rb').read(), np.uint8).reshape(H, W, 3).astype(np.float32)


def bell(a, s):
    r = int(3 * s + 0.5); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim; p[ax] = (r, r); b = np.pad(a, p, mode='edge'); c = np.cumsum(np.concatenate([np.zeros_like(np.take(b, [0], ax)), b], ax), ax) if False else None
        a = sum(k[i] * np.take(b, np.arange(i, i + a.shape[ax]), ax) for i in range(2 * r + 1))
    return a


def means(a, n):
    h, w = a.shape[0] // n, a.shape[1] // n
    return a[:h * n, :w * n].reshape(h, n, w, n, -1).mean((1, 3))


def places(seen, true, size=64, far=96, step=64):
    """Each square of the frame looked for in the finished picture, up to `far` pixels off: how far it is found, how like it is."""
    s, t = bell(seen, 1.0) - bell(seen, 8.0), bell(true, 1.0) - bell(true, 8.0); H, W = s.shape; out = []
    n = size + 2 * far; N = 256 if n <= 256 else 320 if n <= 320 else 512
    one = np.zeros((N, N), np.float32); one[:size, :size] = 1; F1 = np.conj(np.fft.rfft2(one))
    for y in range(0, H - size + 1, step):
        for x in range(0, W - size + 1, step):
            a = s[y:y + size, x:x + size]; a = a - a.mean(); e = (a * a).sum()
            if e < size * size * 2.0: continue
            y0, x0 = y - far, x - far; b = np.zeros((N, N), np.float32); ya, yb, xa, xb = max(y0, 0), min(y0 + n, H), max(x0, 0), min(x0 + n, W); b[ya - y0:yb - y0, xa - x0:xb - x0] = t[ya:yb, xa:xb]
            A = np.zeros((N, N), np.float32); A[:size, :size] = a; Fb = np.fft.rfft2(b)
            c = np.fft.irfft2(Fb * np.conj(np.fft.rfft2(A)), (N, N)); m = np.fft.irfft2(Fb * F1, (N, N)); q = np.fft.irfft2(np.fft.rfft2(b * b) * F1, (N, N)); v = np.maximum(q - m * m / (size * size), 1e-3)
            r = (c / np.sqrt(v * e))[:2 * far + 1, :2 * far + 1]
            k = np.unravel_index(np.argmax(r), r.shape); out.append((x, y, k[1] - far, k[0] - far, float(r[k])))
    return np.array(out, np.float32).reshape(-1, 5)


def fine(seen, true):
    s, t = seen - bell(seen, 1.5), true - bell(true, 1.5); on = bell(true, 8.0) > 16
    if on.sum() < 1000: return 0, 0
    a, b = s[on], t[on]; return float(a.std() / b.std()), float((a * b).mean() / (a.std() * b.std()))


def numbers(seen, true):
    y = np.array([0.299, 0.587, 0.114], np.float32); s, t = seen @ y, true @ y; p = places(s, t); far = np.hypot(p[:, 2], p[:, 3]); good = p[:, 4] > 0.45
    d = np.abs(means(seen, 8) - means(true, 8)).mean(-1); ms, mt = means(s[..., None], 8)[..., 0], means(t[..., None], 8)[..., 0]; much, like = fine(s, t); on = mt > 6
    return dict(place=float(np.median(far[good])) if good.any() else -1, place9=float(np.quantile(far[good], 0.9)) if good.any() else -1, lost=float(100 * (1 - good.mean())) if len(p) else 0, light=float(d[on].mean()), light99=float(np.quantile(d[on], 0.99)), fine=much, like=like, empty=float(100 * ((mt > 12) & (ms < 0.25 * mt)).mean()), at=p)


LINE = '{:30s} {:6.1f} {:6.1f} {:5.0f}   {:6.2f} {:6.1f}   {:5.2f} {:5.2f}   {:5.1f}'
if __name__ == '__main__':
    folders = [a for a in sys.argv[1:] if os.path.isdir(a)]; begins = [a for a in sys.argv[1:] if not os.path.isdir(a)]; first = folders[0]
    print('{:30s} {:>6s} {:>6s} {:>5s}   {:>6s} {:>6s}   {:>5s} {:>5s}   {:>5s}'.format('', 'place', '9of10', 'lost', 'light', '1/100', 'fine', 'like', 'empty'))
    for j in sorted(glob.glob(os.path.join(first, '*.json')), key=lambda f: (os.path.basename(f).rsplit('-', 1)[0], int(f.rsplit('-', 1)[1][:-5]))):
        name = os.path.basename(j)[:-5]
        if begins and not any(name.startswith(x) for x in begins): continue
        o = json.load(open(j)); W, H = o['W'], o['H']; true = read(os.path.join(first, name + '-true.rgb'), W, H) if os.path.exists(os.path.join(first, name + '-true.rgb')) else None; row = []
        for f in folders:
            p = os.path.join(f, name + '-seen.rgb')
            if not os.path.exists(p) or true is None: continue
            s = read(p, W, H); n = numbers(s, true); row.append(s); print(LINE.format((name if f == first else '  ' + os.path.basename(f.rstrip('/')))[:30], n['place'], n['place9'], n['lost'], n['light'], n['light99'], n['fine'], n['like'], n['empty']), flush=True)
        if true is None: continue
        both = [x for s in row for x in (s, np.clip(np.abs(s - true) * 4, 0, 255))] + [true]; sheet = np.concatenate(both[:-1:2] + [true] + both[1:-1:2], 1) if len(row) > 1 else np.concatenate([row[0], true, both[1]], 1)
        Image.fromarray(sheet.astype(np.uint8)).save(os.path.join(first, name + '-sheet.png'))
