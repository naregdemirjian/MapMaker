# Appearance measures of a galaxy picture (display values, as seen): fine structure at three scales, colour by
# region, red knots (star-forming regions) and dark detail (dust). Usage: python3 -I measure.py name=path[@crop] ...
# crop is x0,y0,x1,y1 as fractions. Prints one JSON line per picture.
import sys, json
import numpy as np
from PIL import Image

def gblur(a, s):
    if s < 0.3:
        return a.copy()
    p = int(3 * s) + 2
    b = np.pad(a, p, mode='reflect')
    H, W = b.shape
    fy = np.fft.fftfreq(H)[:, None]
    fx = np.fft.rfftfreq(W)[None, :]
    k = np.exp(-2 * np.pi ** 2 * s * s * (fx * fx + fy * fy))
    out = np.fft.irfft2(np.fft.rfft2(b) * k, s=b.shape)
    return out[p:-p, p:-p]

def components(mask):
    # 4-connected components, sizes only (iterative flood fill on a label array).
    H, W = mask.shape
    lab = np.zeros(mask.shape, np.int32)
    sizes = []
    ys, xs = np.nonzero(mask)
    cur = 0
    for y0, x0 in zip(ys, xs):
        if lab[y0, x0]:
            continue
        cur += 1
        stack = [(y0, x0)]
        lab[y0, x0] = cur
        n = 0
        while stack:
            y, x = stack.pop()
            n += 1
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = cur
                    stack.append((yy, xx))
        sizes.append(n)
    return np.array(sizes)

def measure(path, crop=None):
    im = Image.open(path).convert('RGB')
    if crop:
        x0, y0, x1, y1 = crop
        im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
    a = np.asarray(im).astype(np.float64) / 255.0
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    L0 = 0.2126 * R + 0.7152 * G + 0.0722 * B
    H, W = L0.shape
    bw = max(4, int(0.04 * min(H, W)))
    border = np.concatenate([L0[:bw].ravel(), L0[-bw:].ravel(), L0[:, :bw].ravel(), L0[:, -bw:].ravel()])
    sky = float(np.median(border))
    L = np.clip(L0 - sky, 0, None)
    big = gblur(L, 0.02 * min(H, W))
    cy, cx = np.unravel_index(np.argmax(big), big.shape)
    sm = gblur(L, 0.01 * min(H, W))
    mask = sm > 0.06
    yy, xx = np.mgrid[0:H, 0:W]
    w = L * mask
    tot = w.sum()
    dx, dy = xx - cx, yy - cy
    mxx, myy, mxy = (w * dx * dx).sum() / tot, (w * dy * dy).sum() / tot, (w * dx * dy).sum() / tot
    ev, evec = np.linalg.eigh(np.array([[mxx, mxy], [mxy, myy]]))
    q = float(np.sqrt(max(ev[0], 1e-9) / ev[1]))
    major = evec[:, 1]
    u = dx * major[0] + dy * major[1]
    v = -dx * major[1] + dy * major[0]
    re = np.sqrt(u * u + (v / max(q, 0.2)) ** 2)
    order = np.argsort(re[mask])
    cum = np.cumsum(L[mask][order])
    rh = float(re[mask][order][np.searchsorted(cum, cum[-1] / 2)])
    ann = mask & (re > 0.4 * rh) & (re < 1.6 * rh)
    core = (re < 0.12 * rh)
    outer = mask & (re > 1.2 * rh) & (re < 2.0 * rh)
    out = {'px': [W, H], 'sky': round(sky, 3), 'q': round(q, 2), 'r_half_px': round(rh, 1)}
    meanA = L[ann].mean()
    for s in (0.02, 0.05, 0.15):
        res = L - gblur(L, s * rh)
        out[f'fine{s}'] = round(float(res[ann].std() / meanA), 3)
    inner = mask & (re > 0.1 * rh) & (re < 0.4 * rh)
    if inner.sum() > 50:
        res = L - gblur(L, 0.05 * rh)
        out['inner_fine0.05'] = round(float(res[inner].std() / L[inner].mean()), 3)
        lo = gblur(L, 0.1 * rh)
        out['inner_dark_frac'] = round(float((inner & (L < 0.85 * lo)).sum() / inner.sum()), 3)
    def col(m):
        if m.sum() < 5:
            return None
        return [round(float(R[m].mean()), 3), round(float(G[m].mean()), 3), round(float(B[m].mean()), 3)]
    out['core_rgb'], out['arm_rgb'], out['outer_rgb'] = col(core), col(ann), col(outer)
    for k in ('core', 'arm', 'outer'):
        c = out[k + '_rgb']
        out[k + '_b/r'] = round(c[2] / max(c[0], 1e-3), 2) if c else None
    # Colour spread within the arm region: how much the hue varies from place to place (std of b/r over pixels with light).
    lit = ann & (L > 0.08)
    br = (B[lit] + 0.02) / (R[lit] + 0.02)
    out['b/r_spread'] = round(float(np.std(br)), 3)
    # Red knots: pinker than the light around and brighter than it.
    loc = gblur(L, 0.05 * rh)
    pink = (R - G > 0.07) & (R > B * 1.02) & (L > loc * 1.05) & mask & (re > 0.15 * rh) & (re < 2.0 * rh)
    sizes = components(pink)
    sizes = sizes[sizes >= 2]
    area = float((mask & (re < 2.0 * rh)).sum())
    out['knots'] = int(len(sizes))
    out['knots_per_rh2'] = round(len(sizes) / (area / (rh * rh)), 2) if area > 0 else 0
    if len(sizes):
        d = np.sqrt(sizes / np.pi) * 2 / rh
        out['knot_diam_med_rh'] = round(float(np.median(d)), 4)
        out['knot_diam_p90_rh'] = round(float(np.percentile(d, 90)), 4)
        out['knot_diam_max_over_med'] = round(float(d.max() / np.median(d)), 1)
    # Dark detail (dust): darker than the light round it, and redder than it.
    loc2 = gblur(L, 0.1 * rh)
    brs = gblur(B, 0.1 * rh) / np.maximum(gblur(R, 0.1 * rh), 1e-3)
    darker = ann & (L < 0.85 * loc2)
    redder = darker & ((B / np.maximum(R, 1e-3)) < brs * 0.97)
    out['dark_frac'] = round(float(darker.sum() / max(1, ann.sum())), 3)
    out['dark_red_frac'] = round(float(redder.sum() / max(1, ann.sum())), 3)
    # Radially averaged power spectrum slope of the arm region's light (scales 0.02 to 0.3 r_half).
    win = np.where(mask & (re < 1.8 * rh), L, 0.0)
    F = np.abs(np.fft.fftshift(np.fft.fft2(win - win[mask].mean() * mask))) ** 2
    fyy = np.fft.fftshift(np.fft.fftfreq(H))[:, None]
    fxx = np.fft.fftshift(np.fft.fftfreq(W))[None, :]
    k = np.sqrt(fxx ** 2 + fyy ** 2) * np.ones((H, W))
    lam = 1 / np.maximum(k, 1e-9)
    sel = (lam > 0.02 * rh) & (lam < 0.3 * rh) & (lam > 2.5)
    if sel.sum() > 20:
        bins = np.logspace(np.log10(lam[sel].min()), np.log10(lam[sel].max()), 14)
        xs, ys = [], []
        for i in range(len(bins) - 1):
            m = sel & (lam >= bins[i]) & (lam < bins[i + 1])
            if m.sum() > 3:
                xs.append(np.log10(1 / np.sqrt(bins[i] * bins[i + 1])))
                ys.append(np.log10(F[m].mean()))
        if len(xs) > 3:
            out['ps_slope'] = round(float(np.polyfit(xs, ys, 1)[0]), 2)
    return out

