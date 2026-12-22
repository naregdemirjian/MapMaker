# Round 5 (make6): way F tilted 55 degrees and close (8 parsecs a pixel; nearer still on demand), by kit4's camera.
#   python3 shots5.py <galaxy> [nearer]   -> <galaxy>_55.jpg, <galaxy>_close.jpg (, <galaxy>_near.jpg) in GLX_OUT
import sys, os, pickle, numpy as np
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'kit4'))
import look4, make6, make5
O = look4.O; name = sys.argv[1]
G = pickle.load(open(O + 'G3_%s.pkl' % name, 'rb'))
C = G['C']; y = C['age'] < 20; h, xe, ye = np.histogram2d(C['x'][y], C['y'][y], bins=80, range=[[-20, 20], [-20, 20]], weights=C['mass'][y])
h = ndi.gaussian_filter(h, 2.0); xc = 0.5 * (xe[1:] + xe[:-1]); X, Y = np.meshgrid(xc, xc, indexing='ij'); R = np.hypot(X, Y); h[(R < 6) | (R > 9)] = 0
i, j = np.unravel_index(h.argmax(), h.shape); tx, ty = float(xc[i]), float(xc[j]); print('close view at', tx, ty, flush=True)
if len(sys.argv) > 2:
    G2 = make5.local(G, tx, ty, 2.6); look4.CAM4['soft_kpc'] = 0.04 * 3 / 36       # the camera's soft mottle follows the view's nearness
    look4.expose(name, 0, 180, 3, target=(tx, ty, 0), G=G2, suffix='_near'); look4.dev(name, name + '_near', dict(hii=1.6), suffix='_near')
else:
    look4.expose(name, 55, 180, 36, G=G, suffix='_55'); look4.dev(name, name + '_55', dict(hii=1.6), suffix='_55')
    G2 = make5.local(G, tx, ty, 8.0); look4.CAM4['soft_kpc'] = 0.04 * 9 / 36       # the camera's soft mottle follows the view's nearness
    look4.expose(name, 0, 180, 9, target=(tx, ty, 0), G=G2, suffix='_close'); look4.dev(name, name + '_close', dict(hii=1.6), suffix='_close')
