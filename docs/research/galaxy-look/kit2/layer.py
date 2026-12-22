# Round 2: one layer alone (round 1's lesson: draw each layer alone before mending).  python3 layer.py G_name
import sys, pickle, numpy as np
from PIL import Image
import shot2, glx2 as glx
G = pickle.load(open(shot2.OUT + sys.argv[1] + '.pkl', 'rb'))
def one(rk, G2=G, h=14, tg=(5.5, -2.0, 0)):
    return shot2.shot(G2, 0, 180, h, 700, 700, tg, rk=rk, dk=dict(front=False))
Gn = dict(G); Gn['dust'] = G['dust'] * 0
a = one(dict(star_gain=0.0, old_gain=0.0), Gn)            # glowing gas alone
b = one(dict(hii_gain=0.0, old_gain=0.0), Gn)             # stars alone
c = one(dict(hii_gain=0.0, star_gain=0.0))                # dust on the old light
d = one({})
Image.fromarray(np.vstack([np.hstack([a, b]), np.hstack([c, d])])).save(shot2.OUT + 'layers.jpg', quality=90)
