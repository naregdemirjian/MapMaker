# How strongly a picture's light and dark vary, size by size: the yardstick for the dust (round 6).
#   python3 bands7.py            M51's and M83's pieces at 8 pc a pixel
#   python3 bands7.py a.jpg ...  the same for the first 512 pixels of our pieces
# For each size (pc) of a band pass of the brightness's logarithm: how far the darkest twentieth lies below the middle, and
# the brightest twentieth above it. Dust is the dark side; stars and knots the bright side.
import sys, os, numpy as np
from scipy import ndimage as ndi
from PIL import Image
def bands(rgb):
    v = np.asarray(rgb, np.float32) / 255; v = (v ** 1.7).mean(2); v = np.log(np.maximum(v, 0.004)); r = []
    for s in (1, 2, 4, 8, 16, 32):
        b = ndi.gaussian_filter(v, s) - ndi.gaussian_filter(v, 2 * s); lo, mi, hi = np.percentile(b, [5, 50, 95]); r.append((mi - lo, hi - mi))
    return r
def points(a):
    """Sharp points a thousand pixels, by how far (of 255) they stand above their surroundings: 15, 30, 60, 100."""
    v = np.asarray(a, np.float32).mean(2); d = v - ndi.median_filter(v, 7); m = d == ndi.maximum_filter(d, 5); return ' '.join('%.2f' % (1000 * (m & (d > t)).sum() / v.size) for t in (15, 30, 60, 100))
def show(name, rgb): print('%-26s' % name[-26:], '  '.join('%.2f/%.2f' % p for p in bands(rgb)), ' points', points(rgb))
if __name__ == '__main__':
    print('%-26s' % 'size, pc (dark/bright)', '  '.join('%9d' % (8 * 2.4 * s) for s in (1, 2, 4, 8, 16, 32)))
    if len(sys.argv) == 1:
        a, b = np.load(os.environ['GLX_OUT'] + 'refs7.npy'); show('M51', a); show('M83', b)
        # the smooth inner disc of M51 without its knots: the dust alone
        show('M51, inner disc', a[200:470, 60:300])
    for f in sys.argv[1:]: show(os.path.basename(f), np.asarray(Image.open(f).convert('RGB'))[:512, :512])
