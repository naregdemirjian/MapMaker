# What every sketch shares: the window, the galaxy's layers in it, the powers' grounds (made as the star maps make them:
# every held system spreads a soft blob to its reach, blobs of one power merge), where things stand, and which names show.
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, zoom
import scene as SC
from scene import F, EXT, CAPITALS
from kit import *

SHOWN = {'Sagittarius A*': 'Sagittarius A*', 'Sun': 'Sol', 'Sagittarius Dwarf Galaxy': 'Sagittarius Dwarf', 'Omega Centauri': 'Omega Centauri', 'Cassiopeia A': 'Cassiopeia A', 'Carina Nebula': 'Carina Nebula'}

class Stage:
    def __init__(s, w=1500, h=1060, span=150000.0, cx=0.0, cy=0.0, ss=2, follow=0.6, reach=3300.0, sc=None, seed=5, sectors=False, all_names=False):
        s.v = v = SC.View(w, h, span, cx, cy, ss); s.ss = ss; s.sc = sc or SC.build()
        s.S = v.field(SC.density()); s.S4 = v.field(F['s4'] / 0.45); s.S30 = v.field(F['s30'] / 0.45); s.dust = v.field(F['dust']); s.young = v.field(F['young'] / 0.15); s.pink = v.field(F['pink'] / 0.05); s.old = v.field(F['old'] / 0.3)
        s.rgb = np.stack([v.field(F['rgb'][..., c]) for c in range(3)], -1)
        yy, xx = np.mgrid[0:v.H, 0:v.W].astype(np.float32); s.X, s.Y = v.ly(xx, yy); s.R = np.hypot(s.X, s.Y); s.xx, s.yy = xx, yy
        for st in s.sc['stars']: st['px'] = tuple(float(q) for q in v.px(st['x'], st['y']))
        s.masks = s.realms(reach, follow, sectors=sectors); s.rng = np.random.default_rng(seed); s.occ = np.zeros((v.H // 4 + 2, v.W // 4 + 2), bool); s.all_names = all_names
    def realms(s, reach, follow, q=4, sectors=False):
        from scipy.ndimage import binary_fill_holes
        v = s.v; sig = reach * v.k / q / 1.6; pad = int(min(2.5 * sig + 2, 700)); h, w = v.H // q + 2 * pad, v.W // q + 2 * pad; fs = []
        for k in range(len(CAPITALS)):
            imp = np.zeros((h, w), np.float32)
            for st in s.sc['stars']:
                if st['power'] == k:
                    x, y = st['px'][0] / q + pad, st['px'][1] / q + pad
                    if 0 <= x < w - 1 and 0 <= y < h - 1: imp[int(y), int(x)] += 2.2 if 'capital' in st else 1.0
            fs.append(G(imp, sig)[pad:h - pad, pad:w - pad] * (2 * math.pi * sig * sig))
        f = np.stack(fs); top = f.max(0); who = f.argmax(0); second = np.sort(f, 0)[-2]
        dens = G(s.S[::q, ::q], 3)[:who.shape[0], :who.shape[1]]; thr = 0.34 / (1 - follow + follow * (0.25 + 1.6 * dens)); raw = [(who == k) & (top > thr) & (top > 1.25 * second + 0.02) for k in range(len(CAPITALS))]
        if sectors:   # whole sectors (rings of 10,000 light-years, twelfths of the round) go to who holds most systems in them
            ring = np.minimum((s.R[::q, ::q] // 10000).astype(int), 6)[:who.shape[0], :who.shape[1]]; wedge = ((np.degrees(np.arctan2(s.Y[::q, ::q], s.X[::q, ::q])) % 360) // 30).astype(int)[:who.shape[0], :who.shape[1]]; cell = np.where(ring == 0, 0, ring * 12 + wedge); count = {}
            for st in s.sc['stars']:
                if st['power'] >= 0:
                    r_ = int(min(math.hypot(st['x'], st['y']) // 10000, 6)); c_ = 0 if r_ == 0 else r_ * 12 + int((math.degrees(math.atan2(st['y'], st['x'])) % 360) // 30); count.setdefault(c_, [0] * len(CAPITALS))[st['power']] += 1
            raw = [np.isin(cell, [c_ for c_, n in count.items() if max(n) >= 2 and int(np.argmax(n)) == k and c_ < 72]) for k in range(len(CAPITALS))]
        out = []
        for k in range(len(CAPITALS)):
            m = raw[k] if sectors else (G(raw[k].astype(np.float32), 2.4) > 0.5); full = binary_fill_holes(m); others = np.any([raw[j] for j in range(len(CAPITALS)) if j != k], 0)
            if not (full & ~m & others).any(): m = full
            m = G(m.astype(np.float32), 0.8 if sectors else 1.6); m = zoom(m, q, order=1)[:v.H, :v.W]
            if m.shape != (v.H, v.W): m = np.pad(m, ((0, v.H - m.shape[0]), (0, v.W - m.shape[1])))
            out.append(G(m, q * (0.5 if sectors else 1.2)))
        return out
    def P(s, x, y): return tuple(float(q) for q in s.v.px(x, y))
    def arm_paths(s):
        out = []
        for a in s.sc['arms']:
            out.append((a['name'].replace('–', '-'), np.array([s.P(p[0], p[1]) for p in a['path']])))
        return out
    def route_lines(s, every=1):
        out = []
        for r in s.sc['routes']:
            pts = [s.sc['stars'][i]['px'] for i in r['stops']]; out.append((r, spline(pts, 10), pts))
        return out
    def realm_axis(s, k, shift=0.0):
        """A line for a power's name: an arc round the galaxy's middle through the middle of its ground, as long as the ground is wide there."""
        m = s.masks[k] > 0.5; ys, xs = np.nonzero(m[::4, ::4]); xs = xs * 4; ys = ys * 4
        if not len(xs): return None
        X, Y = s.v.ly(xs.astype(float), ys.astype(float)); r = np.hypot(X, Y); th = np.arctan2(Y, X); r0 = float(np.median(r)) + shift
        if r0 < 9000:   # round the middle: a straight line through it
            cx, cy = s.P(float(X.mean()), float(Y.mean())); w = (xs.max() - xs.min()) * 0.36; return np.array([[cx - w, cy], [cx + w, cy]])
        c = math.atan2(np.sin(th).mean(), np.cos(th).mean()); d = np.angle(np.exp(1j * (th - c))); near = np.abs(r - r0) < 2500; lo, hi = (np.percentile(d[near], 12), np.percentile(d[near], 88)) if near.sum() > 20 else (-0.3, 0.3)
        a = np.linspace(c + hi, c + lo, 60); return np.array([s.P(r0 * math.cos(t), r0 * math.sin(t)) for t in a])
    def names(s, d, f, fill, halo=None, hw=2, gap=None, upper=False, cap_font=None, cap_fill=None):
        """The names that show at this size: capitals, some stops of the routes, a few of the galaxy's own places; close in, every system. Each keeps clear of the others."""
        ss = s.ss; gap = gap or 7 * ss; lab = []; occ = s.occ
        for st in s.sc['stars']:
            if 'capital' in st: lab.append((0, st, st['name']))
            elif st['name'] in SHOWN: lab.append((1, st, SHOWN[st['name']]))
            elif s.all_names and st['kind'] == 'star system': lab.append((3, st, st['name']))
        for r in s.sc['routes']:
            for n, i in enumerate(r['stops']):
                st = s.sc['stars'][i]
                if 'capital' not in st and (n % 4 == 2) and st['kind'] == 'star system': lab.append((2, st, st['name']))
        seen = set(); placed = []
        for rank, st, name in sorted(lab, key=lambda t: t[0]):
            if st['id'] in seen: continue
            seen.add(st['id']); ff = cap_font if rank == 0 and cap_font else f; t = name.upper() if upper else name; w = d.textlength(t, font=ff); hgt = ff.size; x, y = st['px']
            if not (0 < x < s.v.W and 0 < y < s.v.H): continue
            for ax, ay in ((gap, 0), (-gap - w, 0), (-w / 2, -gap - hgt * 0.7), (-w / 2, gap + hgt * 0.7), (gap, -hgt), (gap, hgt)):
                b = (x + ax - 3, y + ay - hgt * 0.6, x + ax + w + 3, y + ay + hgt * 0.6)
                if b[0] < 8 or b[2] > s.v.W - 8 or b[1] < 8 or b[3] > s.v.H - 8: continue
                if occ[int(b[1] / 4):int(b[3] / 4) + 1, int(b[0] / 4):int(b[2] / 4) + 1].any(): continue
                occ[int(b[1] / 4):int(b[3] / 4) + 1, int(b[0] / 4):int(b[2] / 4) + 1] = True; placed.append((rank, st, t, (x + ax, y + ay), ff)); break
        for rank, st, t, at, ff in placed:
            col = cap_fill if rank == 0 and cap_fill else fill
            if halo is not None: d.text(at, t, font=ff, fill=halo, anchor='lm', stroke_width=hw, stroke_fill=halo)
            d.text(at, t, font=ff, fill=col, anchor='lm')
        return placed
    def take(s, box): s.occ[int(box[1] / 4):int(box[3] / 4) + 1, int(box[0] / 4):int(box[2] / 4) + 1] = True
    def finish(s, img): return img.convert('RGB').resize((s.v.w, s.v.h), Image.LANCZOS)
