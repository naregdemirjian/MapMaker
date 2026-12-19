# The judging kit's measures of a galaxy picture (D903; the plan, section 6). Every picture is brought to the judging
# scale first: its half-light radius resampled to 220 px, then saved once as a JPEG at quality 85 and read back, so
# photographs and renders are measured alike; a crop is recorded with it. The measures act on display values, as seen.
#   python3 -I measure.py name=path[@x0,y0,x1,y1] ...    one JSON line each (crop as shares of the picture)
# The planning's measures (tools/measlib.py) that its bands use are kept, knots counted from 3 px; then step 4a's.
import io, json, math, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
RH = 220.0        # the judging scale: the half-light radius, px
JPEG_Q = 85       # one JPEG at this quality
KNOT_MIN = 3      # knots (and dust features) count from this many pixels
EPS = 0.02        # added to colours before a ratio (the planning's measures)
EPS_SKY = 0.004   # the same for colours above the sky (the new measures): about a level in 255, so faint places keep their colour


def gblur(a, s):
    """A Gaussian blur of `s` px (reflecting at the edges), by the Fourier transform."""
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


def label(mask):
    """4-connected parts of a mask, by runs along the rows: a label for each pixel (0 outside) and each part's size."""
    H, W = mask.shape
    m = np.zeros((H, W + 2), np.int8)
    m[:, 1:-1] = mask
    d = np.diff(m, axis=1)
    ys, x0 = np.nonzero(d == 1)
    _, x1 = np.nonzero(d == -1)
    n = len(ys)
    labels = np.zeros((H, W), np.int32)
    if n == 0:
        return labels, np.zeros(0, np.int64)
    parent = np.arange(n)

    def find(i):
        r = i
        while parent[r] != r:
            r = parent[r]
        while parent[i] != r:
            parent[i], i = r, parent[i]
        return r

    first = np.searchsorted(ys, np.arange(H + 1))
    for y in range(1, H):
        i, i1, j, j1 = first[y - 1], first[y], first[y], first[y + 1]
        while i < i1 and j < j1:
            if x0[i] < x1[j] and x0[j] < x1[i]:
                a, b = find(i), find(j)
                if a != b:
                    parent[max(a, b)] = min(a, b)
            if x1[i] < x1[j]:
                i += 1
            else:
                j += 1
    roots = np.array([find(i) for i in range(n)])
    uniq, comp = np.unique(roots, return_inverse=True)
    sizes = np.bincount(comp, weights=(x1 - x0)).astype(np.int64)
    for k in range(n):
        labels[ys[k], x0[k]:x1[k]] = comp[k] + 1
    return labels, sizes


def parts(mask, least=None):
    """The parts of a mask of `least` px or more (KNOT_MIN unless given): their labels (0 for the rest) and sizes
    (index = label - 1)."""
    least = KNOT_MIN if least is None else least
    lab, sizes = label(mask)
    keep = sizes >= least
    remap = np.zeros(len(sizes) + 1, np.int32)
    remap[1:][keep] = np.arange(1, keep.sum() + 1)
    return remap[lab], sizes[keep]


def luminance(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def geometry(a):
    """The planning's view of a picture (measlib.py): the sky from the border, the light above it, the middle, the
    galaxy's outline, its axis ratio and long axis, each pixel's radius in the galaxy's plane, the half-light radius."""
    L0 = luminance(a)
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
    qq = max(q, 0.2)
    re = np.sqrt(u * u + (v / qq) ** 2)
    order = np.argsort(re[mask])
    cum = np.cumsum(L[mask][order])
    rh = float(re[mask][order][np.searchsorted(cum, cum[-1] / 2)])
    return dict(L=L, sky=sky, cx=int(cx), cy=int(cy), mask=mask, q=q, qq=qq, major=major, re=re, rh=rh, bw=bw)


def judging(im, crop=None, jpeg=True):
    """A picture brought to the judging scale: cropped (shares x0, y0, x1, y1), its half-light radius resampled to RH px
    (Lanczos), then once through a JPEG at JPEG_Q (`jpeg` false: not, as the planning measured). Returns the picture
    read back, the JPEG's bytes (a PNG's without) and what was done."""
    im = im.convert('RGB')
    if crop:
        x0, y0, x1, y1 = crop
        im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
    # (Very large pictures: the half-light radius is found on a copy 2,560 px across.)
    pre = 2560 / max(im.size) if max(im.size) > 2600 else 1.0
    probe = im.resize((round(im.width * pre), round(im.height * pre)), Image.LANCZOS) if pre < 1 else im
    # (Rounded to a tenth of a pixel, as the planning's figures were: its bands come back to the digit.)
    rh0 = round(geometry(np.asarray(probe).astype(np.float64) / 255.0)['rh'] / pre, 1)
    f = RH / rh0
    sm = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
    buf = io.BytesIO()
    sm.save(buf, 'JPEG', quality=JPEG_Q) if jpeg else sm.save(buf, 'PNG')
    jpg = buf.getvalue()
    back = Image.open(io.BytesIO(jpg)).convert('RGB')
    return back, jpg, {'source_px': [im.width, im.height], 'crop': list(crop) if crop else None, 'r_half_source_px': round(rh0, 1), 'scale': round(f, 4), 'judged_px': [back.width, back.height]}


def bilinear(img, x, y):
    H, W = img.shape
    x = np.clip(x, 0, W - 1.001)
    y = np.clip(y, 0, H - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


def measure(a):
    """Every measure of a picture at the judging scale (`a`: H × W × 3, display values 0 to 1)."""
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    g = geometry(a)
    L, mask, re, rh, q = g['L'], g['mask'], g['re'], g['rh'], g['q']
    H, W = L.shape
    cx, cy, major = g['cx'], g['cy'], g['major']
    out = {'px': [W, H], 'sky': round(g['sky'], 3), 'q': round(q, 2), 'r_half_px': round(rh, 1)}
    ann = mask & (re > 0.4 * rh) & (re < 1.6 * rh)
    core = re < 0.12 * rh
    outer = mask & (re > 1.2 * rh) & (re < 2.0 * rh)
    zone = mask & (re > 0.15 * rh) & (re < 2.0 * rh)
    area = float((mask & (re < 2.0 * rh)).sum())
    per_rh2 = lambda n: round(n / (area / (rh * rh)), 2) if area > 0 else 0.0

    # --- The planning's measures (measlib.py), knots from 3 px.
    meanA = L[ann].mean()
    for s in (0.02, 0.05, 0.15):
        res = L - gblur(L, s * rh)
        out[f'fine{s}'] = round(float(res[ann].std() / meanA), 3)

    def col(m):
        if m.sum() < 5:
            return None
        return [round(float(R[m].mean()), 3), round(float(G[m].mean()), 3), round(float(B[m].mean()), 3)]
    for k, m in (('core', core), ('arm', ann), ('outer', outer)):
        c = col(m)
        out[k + '_rgb'] = c
        out[k + '_b/r'] = round(c[2] / max(c[0], 1e-3), 2) if c else None
    lit = ann & (L > 0.08)
    out['b/r_spread'] = round(float(np.std((B[lit] + EPS) / (R[lit] + EPS))), 3)
    loc = gblur(L, 0.05 * rh)
    pink_abs = (R - G > 0.07) & (R > B * 1.02) & (L > loc * 1.05) & zone
    _, ks = parts(pink_abs)
    out['knots'] = int(len(ks))
    out['knots_per_rh2'] = per_rh2(len(ks))
    if len(ks):
        d = np.sqrt(ks / np.pi) * 2 / rh
        out['knot_diam_med_rh'] = round(float(np.median(d)), 4)
        out['knot_diam_max_over_med'] = round(float(d.max() / np.median(d)), 1)
    loc2 = gblur(L, 0.1 * rh)
    darker = ann & (L < 0.85 * loc2)
    out['dark_frac'] = round(float(darker.sum() / max(1, ann.sum())), 3)
    out['ps_slope'] = ps_slope(L, mask, re, rh)

    # --- New (step 4a). Colours above the sky (each less its own, from the border: the sky's colour is not the
    # galaxy's), lightly smoothed (0.7 px), against their surroundings (0.05 of the radius).
    bw = g['bw']
    edge = lambda c: np.concatenate([c[:bw].ravel(), c[-bw:].ravel(), c[:, :bw].ravel(), c[:, -bw:].ravel()])
    Ra, Ga, Ba = (np.clip(a[..., c] - float(np.median(edge(a[..., c]))), 0, None) for c in range(3))
    Rs, Gs, Bs = gblur(Ra, 0.7), gblur(Ga, 0.7), gblur(Ba, 0.7)
    Ls = luminance(np.dstack([Rs, Gs, Bs]))
    Rl, Gl, Bl = gblur(Ra, 0.05 * rh), gblur(Ga, 0.05 * rh), gblur(Ba, 0.05 * rh)
    Ll = luminance(np.dstack([Rl, Gl, Bl]))

    # Small-scale colour variety: how much the colour (log blue over red, smoothed over 1.5 px: a knot's size, not a
    # pixel's) varies from place to place within 0.1 of the radius, over the lit arm region.
    c_small = np.log((gblur(Ba, 1.5) + EPS_SKY) / (gblur(Ra, 1.5) + EPS_SKY))
    c_large = np.log((gblur(Ba, 0.1 * rh) + EPS_SKY) / (gblur(Ra, 0.1 * rh) + EPS_SKY))
    out['colour_fine'] = round(float(np.std((c_small - c_large)[lit])), 4)

    # Pink and blue knots by hue contrast: pinker (red over green) or bluer (blue over red) than their surroundings by
    # a tenth, and brighter than them; counted from 3 px over the disc, per half-light radius squared.
    brighter = Ls > 1.03 * Ll
    pinker = ((Rs + EPS_SKY) / (Gs + EPS_SKY)) / ((Rl + EPS_SKY) / (Gl + EPS_SKY)) > 1.10
    bluer = ((Bs + EPS_SKY) / (Rs + EPS_SKY)) / ((Bl + EPS_SKY) / (Rl + EPS_SKY)) > 1.10
    _, pk = parts(pinker & brighter & zone)
    _, bk = parts(bluer & brighter & zone)
    out['pink_knots_per_rh2'] = per_rh2(len(pk))
    out['blue_knots_per_rh2'] = per_rh2(len(bk))
    # The slope of knot sizes: N(larger than d) as d to this power, for every pink or blue knot (diameter from its
    # area; the most likely power for areas from 3 px, with the half-pixel step of whole areas).
    _, ak = parts((pinker | bluer) & brighter & zone)
    out['knots_hue'] = int(len(ak))
    if len(ak) >= 20:
        alpha = 1 + len(ak) / float(np.sum(np.log(ak / (KNOT_MIN - 0.5))))
        out['knot_size_slope'] = round(-2 * (alpha - 1), 2)
        out['knot_hue_max_over_med'] = round(float(np.sqrt(ak.max() / np.median(ak))), 1)

    # Dust: features darker (0.85) and redder (0.97 of blue over red, the colours smoothed over 2.5 px: past the JPEG's
    # colour blocks, which alone make dark-red specks of plain noise) than the light round them (0.1 of the radius),
    # from 3 px, on the arms (where the light, smoothed over 0.08 of the radius, is above its ring's median, 0.3 to
    # 1.8 radii); and how many of the long ones (twice as long as wide, 5 px or more) lie along the arms (within 30°).
    S = gblur(L, 0.08 * rh)
    arms = np.zeros_like(mask)
    band = mask & (re > 0.3 * rh) & (re < 1.8 * rh)
    edges = np.arange(0.3, 1.8001, 0.05) * rh
    idx = np.digitize(re, edges)
    for i in range(1, len(edges)):
        m = band & (idx == i)
        if m.sum() > 20:
            arms |= m & (S > np.median(S[m]))
    redder = (gblur(Ba, 2.5) + EPS_SKY) / (gblur(Ra, 2.5) + EPS_SKY) < 0.97 * (gblur(Ba, 0.1 * rh) + EPS_SKY) / (gblur(Ra, 0.1 * rh) + EPS_SKY)
    dk_lab, dk = parts((Ls < 0.85 * loc2) & (Ls > 0.02) & redder & band)
    on_arms = (dk_lab > 0) & arms
    out['dust_arm_frac'] = round(float(on_arms.sum() / max(1, arms.sum())), 3)
    # (The arms' way at each place: across the smoothed light's steepest change, from its structure.)
    gy, gx = np.gradient(S)
    s2 = 0.05 * rh
    jxx, jyy, jxy = gblur(gx * gx, s2), gblur(gy * gy, s2), gblur(gx * gy, s2)
    grad_angle = 0.5 * np.arctan2(2 * jxy, jxx - jyy)   # the way the light changes most
    along_angle = grad_angle + np.pi / 2                # the way of the arm
    aligned = long_ = 0
    if len(dk):
        ys, xs = np.nonzero(dk_lab)
        lab = dk_lab[ys, xs] - 1
        n = np.bincount(lab, minlength=len(dk)).astype(float)
        mx, my = np.bincount(lab, xs, len(dk)) / n, np.bincount(lab, ys, len(dk)) / n
        ddx, ddy = xs - mx[lab], ys - my[lab]
        cxx, cyy, cxy = np.bincount(lab, ddx * ddx, len(dk)) / n, np.bincount(lab, ddy * ddy, len(dk)) / n, np.bincount(lab, ddx * ddy, len(dk)) / n
        tr, det = cxx + cyy, cxx * cyy - cxy * cxy
        l1 = tr / 2 + np.sqrt(np.maximum(tr * tr / 4 - det, 0))
        l2 = np.maximum(tr - l1, 1e-6)
        theta = 0.5 * np.arctan2(2 * cxy, cxx - cyy)
        on = arms[np.clip(np.round(my).astype(int), 0, H - 1), np.clip(np.round(mx).astype(int), 0, W - 1)]
        is_long = (n >= 5) & (np.sqrt(l1 / l2) >= 2) & on
        arm_dir = along_angle[np.clip(np.round(my).astype(int), 0, H - 1), np.clip(np.round(mx).astype(int), 0, W - 1)]
        diff = np.abs(((theta - arm_dir) + np.pi / 2) % np.pi - np.pi / 2)
        long_ = float(n[is_long].sum())
        aligned = float(n[is_long & (diff < np.radians(30))].sum())
    out['dust_long_px'] = int(long_)
    out['dust_aligned'] = round(aligned / long_, 3) if long_ >= 50 else None
    # The long ones' width and length (px at the judging scale: a bar's length from its second moment, its width its area
    # over that), medians.
    if len(dk):
        length = np.sqrt(12 * l1)
        keep = (n >= 8) & (length / np.maximum(n / np.maximum(length, 1e-6), 1e-6) > 3)
        if keep.sum() >= 10:
            out['dust_width_px'] = round(float(np.median(n[keep] / length[keep])), 2)
            out['dust_length_px'] = round(float(np.median(length[keep])), 1)

    # Dust as dark places redder than the light round them (step 5a, D905): on the arms, the places darker by a twentieth
    # at a knot's size (1.5 px) than the light within 0.05 of the radius, their colour (log blue over red, at 1.5 px)
    # against that light's with its brighter places (the knots) left out; the mean, signed. Plain noise, grey or in the
    # twins' colours, has none on average (its dark places are as often bluer), nor a JPEG's colour blocks.
    Lk = luminance(np.dstack([gblur(Ra, 1.5), gblur(Ga, 1.5), gblur(Ba, 1.5)]))
    Lr = luminance(np.dstack([gblur(Ra, 0.05 * rh), gblur(Ga, 0.05 * rh), gblur(Ba, 0.05 * rh)]))
    dlk = np.log((Lk + EPS_SKY) / (Lr + EPS_SKY))
    Bk, Rk = gblur(Ba, 1.5), gblur(Ra, 1.5)
    wk = (dlk < 0.05).astype(np.float64)
    around = lambda v: gblur(v * wk, 0.05 * rh) / np.maximum(gblur(wk, 0.05 * rh), 1e-6)
    dck = np.log((Bk + EPS_SKY) / (Rk + EPS_SKY)) - np.log((around(Bk) + EPS_SKY) / (around(Rk) + EPS_SKY))
    darkk = arms & (dlk < -0.05) & (Lk > 0.02)
    out['dust_red'] = round(float(dck[darkk].mean()), 4) if darkk.sum() > 100 else None

    # Arm contrast: round each ring of the galaxy's plane (0.4 to 1.6 radii), the light smoothed over 0.03 of the radius,
    # its brightest tenth over its faintest (90th over 10th percentile), the median over the rings. And the share of each
    # ring's changes made by one to four arms (its first four turns round, of the first 40).
    S3 = gblur(L, 0.03 * rh)
    phis = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    contrasts, m14 = [], []
    for r in np.linspace(0.4, 1.6, 25) * rh:
        u, v = r * np.cos(phis), r * np.sin(phis) * g['qq']
        x = cx + u * major[0] - v * major[1]
        y = cy + u * major[1] + v * major[0]
        inside = (x > g['bw']) & (x < W - 1 - g['bw']) & (y > g['bw']) & (y < H - 1 - g['bw'])
        if inside.mean() < 0.999:
            continue
        ring = bilinear(S3, x, y)
        lo, hi = np.percentile(ring, [10, 90])
        if lo > 1e-3:
            contrasts.append(hi / lo)
        F = np.abs(np.fft.rfft(ring - ring.mean())) ** 2
        m14.append(F[1:5].sum() / max(F[1:41].sum(), 1e-12))
    out['arm_contrast'] = round(float(np.median(contrasts)), 2) if contrasts else None
    out['arm_m14'] = round(float(np.median(m14)), 3) if m14 else None
    out['arm_rings'] = len(contrasts)

    # The outskirts, 1.6 to 2.6 radii (the part inside the picture, clear of its border). Point sources apart: the light
    # smoothed over 0.8 px above that smoothed over 4 px by half of it and by 0.03 at least, 40 px at most, each left
    # out with a ring of 2 px. Then the light left: how bright beside the arm region's; how clumpy round each
    # ring (smoothed over 0.05 of the radius: its brightest tenth less its faintest, over their sum); its colour (each
    # colour less its own sky); and the point sources per half-light radius squared.
    inner_frame = np.zeros_like(mask)
    inner_frame[bw:H - bw, bw:W - bw] = True
    oz = (re >= 1.6 * rh) & (re <= 2.6 * rh) & inner_frame
    full = math.pi * ((2.6 * rh) ** 2 - (1.6 * rh) ** 2) * g['qq']
    out['outskirts_seen'] = round(float(oz.sum() / full), 2)
    if oz.sum() > 500:
        bg = gblur(L, 4.0)
        pts_lab, pts = parts((gblur(L, 0.8) - bg > np.maximum(0.03, 0.5 * bg)) & oz, least=1)
        small = np.zeros(len(pts) + 1, bool)
        small[1:] = pts <= 40
        point = small[pts_lab] & (pts_lab > 0)
        grown = gblur(point.astype(float), 1.5) > 0.02
        diffuse = oz & ~grown
        out['outskirts_points_per_rh2'] = round(float(small[1:].sum()) / (oz.sum() / (rh * rh)), 2)
        out['outskirts_light'] = round(float(L[diffuse].mean() / max(L[ann].mean(), 1e-6)), 3)
        filled = np.where(grown, gblur(L, 3.0), L)
        So = gblur(filled, 0.05 * rh)
        clump = []
        for r in np.linspace(1.6, 2.6, 11) * rh:
            u, v = r * np.cos(phis), r * np.sin(phis) * g['qq']
            x = cx + u * major[0] - v * major[1]
            y = cy + u * major[1] + v * major[0]
            inside = (x > bw) & (x < W - 1 - bw) & (y > bw) & (y < H - 1 - bw)
            if inside.mean() < 0.25:
                continue
            ring = bilinear(So, x[inside], y[inside])
            lo, hi = np.percentile(ring, [10, 90])
            if hi > 0.004:
                clump.append((hi - lo) / (hi + lo))
        out['outskirts_clumps'] = round(float(np.median(clump)), 3) if clump else None
        sr = float(R[diffuse].mean() - np.median(edge(R)))
        sb = float(B[diffuse].mean() - np.median(edge(B)))
        out['outskirts_b/r'] = round(sb / sr, 2) if sr > 0.004 and sb > 0 else None
    return out


def ps_slope(L, mask, re, rh):
    """The planning's power spectrum slope of the disc's light (scales 0.02 to 0.3 of the half-light radius)."""
    H, W = L.shape
    win = np.where(mask & (re < 1.8 * rh), L, 0.0)
    F = np.abs(np.fft.fftshift(np.fft.fft2(win - win[mask].mean() * mask))) ** 2
    fyy = np.fft.fftshift(np.fft.fftfreq(H))[:, None]
    fxx = np.fft.fftshift(np.fft.fftfreq(W))[None, :]
    k = np.sqrt(fxx ** 2 + fyy ** 2) * np.ones((H, W))
    lam = 1 / np.maximum(k, 1e-9)
    sel = (lam > 0.02 * rh) & (lam < 0.3 * rh) & (lam > 2.5)
    if sel.sum() <= 20:
        return None
    bins = np.logspace(np.log10(lam[sel].min()), np.log10(lam[sel].max()), 14)
    xs, ys = [], []
    for i in range(len(bins) - 1):
        m = sel & (lam >= bins[i]) & (lam < bins[i + 1])
        if m.sum() > 3:
            xs.append(np.log10(1 / np.sqrt(bins[i] * bins[i + 1])))
            ys.append(np.log10(F[m].mean()))
    return round(float(np.polyfit(xs, ys, 1)[0]), 2) if len(xs) > 3 else None


def judge(path, crop=None, keep=None, jpeg=True):
    """A picture file measured at the judging scale (its JPEG kept at `keep`, if given)."""
    back, jpg, info = judging(Image.open(path), crop, jpeg)
    if keep:
        with open(keep, 'wb') as f:
            f.write(jpg)
    return {**info, **measure(np.asarray(back).astype(np.float64) / 255.0)}


if __name__ == '__main__':
    for arg in sys.argv[1:]:
        name, _, rest = arg.partition('=')
        path, _, c = rest.partition('@')
        crop = tuple(float(x) for x in c.split(',')) if c else None
        print(json.dumps({'name': name, **judge(path, crop)}))
        sys.stdout.flush()
