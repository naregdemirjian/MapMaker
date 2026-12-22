# Round 3: one made galaxy photographed whole from above, and layer by layer; prints the picture's values.
#   python3 look.py <G3 name> <tag> [layers,comma] [key=value camera settings]
import sys, pickle, numpy as np
from PIL import Image
import shot3
G = pickle.load(open(shot3.OUT + 'G3_%s.pkl' % sys.argv[1], 'rb')); tag = sys.argv[2]
layers = tuple(sys.argv[3].split(',')) if len(sys.argv) > 3 and sys.argv[3] != 'all' else None
cam = {}
for a in sys.argv[4:]:
    k, v = a.split('=', 1); cam[k] = eval(v)
lin, pts = shot3.expose(G, 0, 180, 36, 1916, 1118, cam=cam, layers=layers)
I = (lin + pts).mean(2)
print('linear light: middle %.2f, pct 50/90/99/99.9 of the disc: %s' % (I[559 - 3:559 + 3, 958 - 3:958 + 3].mean(), np.round(np.percentile(I[200:900, 500:1400], [50, 90, 99, 99.9]), 3)))
im = shot3.develop(lin, pts, 7, {**shot3.CAM, **cam})
Image.fromarray(im).save(shot3.OUT + tag + '.jpg', quality=92)
yy, xx = np.mgrid[0:1118, 0:1916]; r = np.hypot(xx - 958, yy - 559) / 440.0
for a, b in ((0, 0.12), (0.25, 0.5), (0.6, 0.85), (1.0, 1.2)):
    m = (r >= a) & (r < b); print('ring %.2f-%.2f: %s' % (a, b, np.round(im[m].mean(0)).astype(int)), end='; ')
print('\nwhite pixels: %.4f' % ((im.min(2) > 250).mean()))
