# Round 3, second part: the kept galaxy tilted 55 degrees and close (8 parsecs a pixel, with a finer dust cloud of the
# part in view).   python3 shots4.py <galaxy>   -> <galaxy>_55.jpg, <galaxy>_close.jpg in GLX_OUT
import sys, pickle, numpy as np
from scipy import ndimage as ndi
import look4, make4
O = look4.O; name = sys.argv[1]
G = pickle.load(open(O + 'G3_%s.pkl' % name, 'rb'))
look4.expose(name, 55, 180, 36, G=G, suffix='_55'); look4.dev(name, name + '_55', dict(hii=1.6), suffix='_55')
# the close view: where the most stars are being born between 6 and 9 kpc from the middle
C = G['C']; y = C['age'] < 20; h, xe, ye = np.histogram2d(C['x'][y], C['y'][y], bins=80, range=[[-20, 20], [-20, 20]], weights=C['mass'][y])
h = ndi.gaussian_filter(h, 2.0); xc = 0.5 * (xe[1:] + xe[:-1]); X, Y = np.meshgrid(xc, xc, indexing='ij'); R = np.hypot(X, Y); h[(R < 6) | (R > 9)] = 0
i, j = np.unravel_index(h.argmax(), h.shape); tx, ty = float(xc[i]), float(xc[j]); print('close view at', tx, ty, flush=True)
G2 = make4.local(G, tx, ty, 8.0)
look4.expose(name, 0, 180, 9, target=(tx, ty, 0), G=G2, suffix='_close'); look4.dev(name, name + '_close', dict(hii=1.6), suffix='_close')
