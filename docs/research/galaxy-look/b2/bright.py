# the two ways of stages/bright.js: how far apart, their grain, and both under each other.   python3 bright.py <folder> [parsecs a pixel ...]
import sys, numpy as np
from PIL import Image
D = sys.argv[1].rstrip('/') + '/'
for pc in sys.argv[2:] or ['6.6', '3.3']:
    a, b = (np.fromfile(D + 'bright-%s-%s.bin' % (pc, n), np.uint8).reshape(466, 800, 3) for n in ('with', 'without')); x, y = a.astype(float), b.astype(float); m = lambda q, k: q[:q.shape[0] // k * k, :q.shape[1] // k * k].reshape(q.shape[0] // k, k, q.shape[1] // k, k, 3).mean((1, 3)); g = lambda q: float((q - np.roll(q, 1, 1)).std())
    d = m(x, 16) - m(y, 16); print('%s pc: light %s against %s; broad light (blocks of 16 pixels) apart by %.2f in the mean, at most %.2f; the middle block %s against %s; grain %.2f against %.2f' % (pc, x.mean((0, 1)).round(2), y.mean((0, 1)).round(2), np.abs(d).mean(), np.abs(d).max(), m(x, 16)[14, 24].round(1), m(y, 16)[14, 24].round(1), g(x), g(y)))
    Image.fromarray(np.concatenate([a, b])).save(D + 'bright-%s.png' % pc)
