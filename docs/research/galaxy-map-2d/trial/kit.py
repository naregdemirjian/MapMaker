# Drawing helpers for the sketches: letters (also along a line), smooth lines, layers of numbers laid over a picture.
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import gaussian_filter as G
FD = '/home/user/MapMaker/dist/ui/data/fonts/'
_f = {}
def font(family, size, weight=400, italic=False):
    weight = 400 if weight < 550 else 600 if weight < 650 or italic else 700; key = (family, round(size), weight, italic)
    if key not in _f: _f[key] = ImageFont.truetype(f"{FD}{family}-latin-{weight}-{'italic' if italic else 'normal'}.woff2", round(size))
    return _f[key]

def over(base, col, a):
    """Lay a colour over a picture (floats 0..255, HxWx3) by an alpha layer (HxW, 0..1)."""
    a = a[..., None]; base *= (1 - a); base += np.asarray(col, np.float32) * a; return base
def mult(base, col, a):
    a = a[..., None]; base *= (1 - a) + a * (np.asarray(col, np.float32) / 255.0); return base
def add(base, col, a):
    base += np.asarray(col, np.float32) * a[..., None]; return base
def grad(f):
    gy, gx = np.gradient(f); return np.hypot(gx, gy) + 1e-6
def iso(f, level, width, g=None):
    """A line where a layer passes a level, `width` pixels wide, smooth-edged."""
    g = grad(f) if g is None else g; return np.clip(width / 2 + 0.5 - np.abs(f - level) / g, 0, 1)
def step(f, level, g=None, soft=1.0):
    g = grad(f) if g is None else g; return np.clip((f - level) / (g * soft) + 0.5, 0, 1)
def to_img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGB')
def noise(shape, scale, seed=1, octaves=4):
    r = np.random.default_rng(seed); out = np.zeros(shape, np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        n = G(r.standard_normal(shape).astype(np.float32), scale / (2 ** o)); n /= n.std() + 1e-6; out += amp * n; tot += amp; amp *= 0.5
    return out / tot

def spaced(d, xy, s, f, fill, spacing=0.0, anchor='l', halo=None, hw=2):
    """Letters with space between them; anchor l, m or r (the middle of their height at xy)."""
    ws = [d.textlength(c, font=f) for c in s]; total = sum(ws) + spacing * (len(s) - 1); x = xy[0] - (0 if anchor == 'l' else total / 2 if anchor == 'm' else total); y = xy[1]
    for c, w in zip(s, ws):
        if halo is not None: d.text((x, y), c, font=f, fill=halo, anchor='lm', stroke_width=hw, stroke_fill=halo)
        x += w + spacing
    x = xy[0] - (0 if anchor == 'l' else total / 2 if anchor == 'm' else total)
    for c, w in zip(s, ws): d.text((x, y), c, font=f, fill=fill, anchor='lm'); x += w + spacing
    return total
def width_of(d, s, f, spacing=0.0): return sum(d.textlength(c, font=f) for c in s) + spacing * (len(s) - 1)

def along(img, pts, s, f, fill, spacing=0.0, halo=None, hw=2, at=0.5, flip=True, occ=None, q=4, tries=(0.5, 0.36, 0.64, 0.24, 0.76, 0.14, 0.86), force=False):
    """Letters along a line (pts: pixels), never on their heads; with `occ` (what is taken already) they look for a free stretch."""
    p = np.asarray(pts, float)
    if flip and p[-1, 0] < p[0, 0]: p = p[::-1]
    seg = np.hypot(*np.diff(p, axis=0).T); L = np.concatenate([[0], np.cumsum(seg)]); d0 = ImageDraw.Draw(img)
    ws = [d0.textlength(c, font=f) for c in s]; total = sum(ws) + spacing * (len(s) - 1); size = f.size
    if total > L[-1]: return False
    def lay(at):
        t = min(max(at * L[-1] - total / 2, 0), L[-1] - total); out = []
        for c, w in zip(s, ws):
            m = t + w / 2; i = max(min(int(np.searchsorted(L, m)) - 1, len(seg) - 1), 0); u = (m - L[i]) / max(seg[i], 1e-6); x, y = p[i] + u * (p[i + 1] - p[i])
            j0, j1 = max(i - 2, 0), min(i + 3, len(p) - 1); out.append((c, x, y, math.degrees(math.atan2(-(p[j1, 1] - p[j0, 1]), p[j1, 0] - p[j0, 0])))); t += w + spacing
        return out
    r = max(int(size * 0.55 / q), 1)
    def free(g): return all(not occ[max(int(y / q) - r, 0):int(y / q) + r + 1, max(int(x / q) - r, 0):int(x / q) + r + 1].any() for c, x, y, a in g if x > 0 and y > 0)
    g = None
    for a in ((at,) if occ is None else tries):
        g = lay(a)
        if occ is None or free(g): break
    else:
        if not force: return False
        g = lay(at)
    for c, x, y, ang in g:
        if c == ' ': continue
        b = int(size * 2.2) + 2 * hw + 4; tile = Image.new('RGBA', (b, b), (0, 0, 0, 0)); td = ImageDraw.Draw(tile)
        if halo is not None: td.text((b / 2, b / 2), c, font=f, fill=halo, anchor='mm', stroke_width=hw, stroke_fill=halo)
        td.text((b / 2, b / 2), c, font=f, fill=fill, anchor='mm'); tile = tile.rotate(ang, resample=Image.BICUBIC)
        if 0 <= x - b / 2 and 0 <= y - b / 2 and x + b / 2 < img.width and y + b / 2 < img.height: img.alpha_composite(tile, (int(round(x - b / 2)), int(round(y - b / 2))))
        if occ is not None and x > 0 and y > 0: occ[max(int(y / q) - r, 0):int(y / q) + r + 1, max(int(x / q) - r, 0):int(x / q) + r + 1] = True
    return True

def spline(pts, n=12):
    """A smooth line through points (Catmull and Rom)."""
    p = np.asarray(pts, float)
    if len(p) < 3: return p
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * ((2 * q[i]) + (-q[i - 1] + q[i + 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t * t + (-q[i - 1] + 3 * q[i] - 3 * q[i + 1] + q[i + 2]) * t ** 3))
    out.append(p[-1]); return np.array(out)
def arc(cx, cy, r, a0, a1, n=80):
    a = np.radians(np.linspace(a0, a1, n)); return np.stack([cx + r * np.cos(a), cy - r * np.sin(a)], 1)
def dashed(d, pts, fill, width, on, off):
    p = np.asarray(pts, float); seg = np.hypot(*np.diff(p, axis=0).T); L = np.concatenate([[0], np.cumsum(seg)]); t = 0.0
    def at(m): i = min(max(np.searchsorted(L, m) - 1, 0), len(seg) - 1); u = (m - L[i]) / max(seg[i], 1e-6); return tuple(p[i] + u * (p[i + 1] - p[i]))
    while t < L[-1]:
        e = min(t + on, L[-1]); ms = [t] + [float(v) for v in L[(L > t) & (L < e)]] + [e]; d.line([at(m) for m in ms], fill=fill, width=width); t += on + off
def star_sign(d, x, y, r, fill, points=6, inner=0.42):
    pts = []
    for k in range(points * 2):
        a = math.pi * k / points - math.pi / 2; rr = r if k % 2 == 0 else r * inner; pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(pts, fill=fill)
