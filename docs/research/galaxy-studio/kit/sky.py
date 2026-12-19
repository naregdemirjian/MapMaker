# The judging kit's sky measures (step 5b, D906): a picture's sky as the camera leaves it, photographs and renders
# alike, on their display values at their own size: the sky's level (each colour, the median of the faintest fifth of
# the smoothed light), its grain (the robust spread of what a 1.5-px blur leaves there, the light's and each colour's),
# how much neighbouring pixels share of it (the grain's correlation one pixel across), and the point sources in the sky
# a million pixels of it (peaks above the sky by 12, 30, 60 and 120 levels in 255).
#   python3 -I sky.py name=path ...    one JSON line each
import json, os, sys
import numpy as np
from PIL import Image
from numpy.lib.stride_tricks import sliding_window_view

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from measure import gblur

LUM = np.array([0.2126, 0.7152, 0.0722])


def spread(x):
    return float(1.4826 * np.median(np.abs(x - np.median(x))))


def measure(path):
    a = np.asarray(Image.open(path).convert('RGB'), np.float64)
    L = a @ LUM
    smooth = gblur(L, 4.0)
    sky = smooth <= np.percentile(smooth, 20)
    res = [a[..., c] - gblur(a[..., c], 1.5) for c in range(3)]
    resL = res[0] * LUM[0] + res[1] * LUM[1] + res[2] * LUM[2]
    both = sky[:, 1:] & sky[:, :-1]
    corr = float((resL[:, 1:] * resL[:, :-1])[both].mean() / max((resL[:, 1:][both] ** 2).mean(), 1e-9))
    level = float(np.median(L[L < np.percentile(L, 20)]))
    away = gblur(L, 12) < level + 6
    peaks = (L == sliding_window_view(np.pad(L, 3, mode='edge'), (7, 7)).max(axis=(2, 3))) & away
    mpx = max(away.sum(), 1) / 1e6
    return {'skyLevel': [round(float(np.median(a[..., c][sky])), 1) for c in range(3)], 'skyGrain': round(spread(resL[sky]), 2),
            'skyGrainColour': [round(spread(res[c][sky]), 2) for c in range(3)], 'grainShared': round(corr, 2),
            'pointsPerMpx': {str(t): int(round((peaks & (L > level + t)).sum() / mpx)) for t in (12, 30, 60, 120)}}


if __name__ == '__main__':
    for spec in sys.argv[1:]:
        name, path = spec.split('=', 1)
        print(json.dumps({'name': name, **measure(path)}))
