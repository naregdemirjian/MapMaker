# The judging kit's edge-on measures (step 5b, D906; the plan, section 6, "Per kind: edge on"): a galaxy seen from its
# side, photographs and renders alike, on their display values at their own size (the measures are shares and colours,
# not sizes). Each picture: the sky taken off (each colour its own, the faintest 30 %), the plane found from the moments
# of the light well above the sky and turned level, then, column by column along the disc (strips a quarter of the
# light's half-height wide; the bulge left out where the middle is in view), the light across the plane:
#   depth         the lane's darkest row against the brightest rows on both sides (0 black, 1 no lane), the median;
#   summedDepth   the same of all the columns summed (D487's measure);
#   edgeColour    blue over red where the light first climbs halfway out of the lane, against the light beside it;
#   floorColour   the same at the lane's darkest row;
#   shoulderColour blue over red at the brightest rows on either side of the lane against the disc's two half-heights out
#                 (look 3's lane: orange shoulders, D906);
#   edgeSat       how strongly coloured the edges are ((most - least) / most of the three colours); discSat the disc's;
#   laneWidth     from edge to edge, in the light's half-heights.
#   python3 -I edge.py name=path[@x0,y0,x1,y1] ... [--level <folder>]   one JSON line each; --level saves each turned level
import json, math, os, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
LUM = np.array([0.2126, 0.7152, 0.0722])


def load(spec):
    name, path = spec.split('=', 1)
    crop = None
    if '@' in path:
        path, c = path.split('@', 1)
        crop = [float(v) for v in c.split(',')]
    im = Image.open(path).convert('RGB')
    if crop:
        W, H = im.size
        im = im.crop((int(crop[0] * W), int(crop[1] * H), int(crop[2] * W), int(crop[3] * H)))
    return name, im


def measure(im, save=None):
    a = np.asarray(im, np.float64) / 255.0
    L = a @ LUM
    faint = L <= np.percentile(L, 30)
    sky = np.array([np.median(a[..., c][faint]) for c in range(3)])
    a = a - sky
    L = a @ LUM
    # The plane: moments of the light well above the sky.
    top = np.percentile(L, 99.7)
    w = np.clip(L - 0.12 * top, 0, None)
    H, W = L.shape
    ys, xs = np.mgrid[0:H, 0:W]
    s = w.sum()
    cx, cy = (w * xs).sum() / s, (w * ys).sum() / s
    cxx, cyy, cxy = (w * (xs - cx) ** 2).sum() / s, (w * (ys - cy) ** 2).sum() / s, (w * (xs - cx) * (ys - cy)).sum() / s
    ang = 0.5 * math.atan2(2 * cxy, cxx - cyy)
    # Turned level about its middle (PIL turns anticlockwise by degrees; the picture's rows run down).
    r = np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32), mode='F').rotate(math.degrees(ang), resample=Image.BICUBIC, center=(cx, cy)), np.float64) for c in range(3)], -1)
    Lr = r @ LUM
    # The plane's row (the light-weighted mean row near the middle) and the light's half-height about it.
    yc = int(round(cy))
    lo, hi = max(0, yc - H // 3), min(H, yc + H // 3)
    prof = np.clip(Lr[lo:hi], 0, None).sum(1)
    y = np.arange(lo, hi)
    y0 = (prof * y).sum() / prof.sum()
    d = np.abs(y - y0)
    order = np.argsort(d)
    cum = np.cumsum(prof[order])
    hh = max(float(d[order][np.searchsorted(cum, cum[-1] * 0.5)]), 2.0)
    # The disc's columns: the light within two half-heights above a sixth of its most; the bulge left out.
    r0, r1 = int(max(0, y0 - 4 * hh)), int(min(H, y0 + 4 * hh + 1))
    stripe = np.clip(Lr[int(max(0, y0 - 2 * hh)):int(min(H, y0 + 2 * hh + 1))], 0, None).sum(0)
    on = stripe > stripe.max() / 6
    xsOn = np.nonzero(on)[0]
    x0, x1 = xsOn.min(), xsOn.max()
    half = (x1 - x0) / 2
    keep = on.copy()
    if x0 + 0.2 * half < cx < x1 - 0.2 * half:
        keep[int(cx - 0.3 * half):int(cx + 0.3 * half) + 1] = False
    if save:
        v = r[r0:r1, x0:x1 + 1]
        v = np.clip(v / max(np.percentile(v @ LUM, 99.5), 1e-3), 0, 1)
        Image.fromarray((v * 255).astype(np.uint8)).save(save)
    step = max(3, int(round(hh / 4)))
    br = lambda q: (max(q[2], 0) + 0.004) / (max(q[0], 0) + 0.004)
    sat = lambda q: (max(q) - min(q)) / max(max(q), 1e-4)
    rows = []
    for x in range(x0, x1 - step + 1, step):
        if not keep[x:x + step].all():
            continue
        p = r[r0:r1, x:x + step].mean(1)
        pl = p @ LUM
        near = np.abs(np.arange(r0, r1) - y0) <= 1.2 * hh
        if near.sum() < 2:
            continue
        iMin = np.nonzero(near)[0][np.argmin(pl[near])]
        if iMin < 2 or iMin > len(pl) - 3:
            continue
        iUp, iDn = int(np.argmax(pl[:iMin])), iMin + 1 + int(np.argmax(pl[iMin + 1:]))
        pk = 0.5 * (pl[iUp] + pl[iDn])
        if pk <= 1e-4:
            continue
        lvl = 0.5 * (pl[iMin] + pk)
        eu = iMin - 1
        while eu > iUp and pl[eu] < lvl:
            eu -= 1
        ed = iMin + 1
        while ed < iDn and pl[ed] < lvl:
            ed += 1
        disc = 0.5 * (br(p[iUp]) + br(p[iDn]))
        ou, od = int(round(y0 - 2 * hh)) - r0, int(round(y0 + 2 * hh)) - r0
        out = 0.5 * (br(p[max(0, ou)]) + br(p[min(len(p) - 1, od)]))
        rows.append({'depth': max(0.0, pl[iMin]) / pk, 'edge': 0.5 * (br(p[eu]) + br(p[ed])) / disc, 'floor': br(p[iMin]) / disc, 'shoulder': disc / out,
                     'edgeSat': 0.5 * (sat(p[eu]) + sat(p[ed])), 'discSat': 0.5 * (sat(p[iUp]) + sat(p[iDn])), 'width': (ed - eu) / hh})
    if not rows:
        return {'error': 'no disc found'}
    md = lambda k: round(float(np.median([q[k] for q in rows])), 3)
    p = r[r0:r1][:, keep].mean(1) @ LUM
    near = np.abs(np.arange(r0, r1) - y0) <= 1.2 * hh
    iMin = np.nonzero(near)[0][np.argmin(p[near])]
    summed = float(p[iMin] / (0.5 * (p[:iMin].max() + p[iMin + 1:].max()))) if 0 < iMin < len(p) - 1 else 1.0
    return {'angle': round(math.degrees(ang), 2), 'halfHeight': round(hh, 1), 'columns': len(rows), 'depth': md('depth'),
            'summedDepth': round(summed, 3), 'edgeColour': md('edge'), 'floorColour': md('floor'), 'shoulderColour': md('shoulder'), 'edgeSat': md('edgeSat'),
            'discSat': md('discSat'), 'laneWidth': md('width')}


if __name__ == '__main__':
    args, level = sys.argv[1:], None
    if '--level' in args:
        i = args.index('--level')
        level = args[i + 1]
        args = args[:i] + args[i + 2:]
        os.makedirs(level, exist_ok=True)
    for spec in args:
        name, im = load(spec)
        print(json.dumps({'name': name, **measure(im, os.path.join(level, f'{name}.png') if level else None)}))
