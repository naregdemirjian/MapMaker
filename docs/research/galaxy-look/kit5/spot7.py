# Where to look closely: the richest young stretch of an arm, 6 to 9 kpc out (as shots6 chose).  python3 spot7.py <galaxy>
import sys, os, pickle, numpy as np
from scipy import ndimage as ndi
C = pickle.load(open(os.environ['GLX_OUT'] + 'G3_%s.pkl' % sys.argv[1], 'rb'))['C']; y = C['age'] < 20
h, xe, ye = np.histogram2d(C['x'][y], C['y'][y], bins=80, range=[[-20, 20], [-20, 20]], weights=C['mass'][y]); h = ndi.gaussian_filter(h, 2.0)
c = 0.5 * (xe[1:] + xe[:-1]); X, Y = np.meshgrid(c, c, indexing='ij'); R = np.hypot(X, Y); h[(R < 6) | (R > 9)] = 0; i, j = np.unravel_index(h.argmax(), h.shape); print('tx=%.2f ty=%.2f' % (c[i], c[j]))
