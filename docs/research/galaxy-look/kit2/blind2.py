# Round 2's blind test: ours and photographs as unlabelled pictures A, B, C… of one size, order by lot; the key apart.
import os, random, warnings
from PIL import Image
warnings.simplefilter('ignore'); Image.MAX_IMAGE_PIXELS = None
import proof2 as p   # (drawing the sheets again on the way does no harm)
B = p.S + 'blind/'; os.makedirs(B, exist_ok=True); w, h = 1100, 640
items = [('ours', p.fit(p.o(f), w, h, z)) for f, z in [('b_mw30.jpg', 1.2), ('b_grand50.jpg', 1.3), ('b_barred0.jpg', 1.4), ('b_fleecy20.jpg', 1.3), ('b_lens60.jpg', 1.4), ('b_grand87.jpg', 1.3), ('b_mwclose.jpg', 1.0)]]
items += [('photo ' + f, p.fit(p.p(f), w, h, z, cx, cy)) for f, z, cx, cy in [('heic0602a', 1.0, 0.5, 0.5), ('potw1535a', 1.0, 0.5, 0.5), ('heic1104a', 1.0, 0.5, 0.5), ('opo0501a', 1.0, 0.5, 0.5),
                                                                            ('eso0525a', 1.0, 0.5, 0.5), ('heic0905a', 1.0, 0.5, 0.5), ('heic1403a', 3.0, 0.35, 0.6)]]
random.Random(2302).shuffle(items)
with open(B + 'key.txt', 'w') as f:
    for i, (k, im) in enumerate(items):
        im.save(B + chr(65 + i) + '.jpg', quality=90); f.write('%s %s\n' % (chr(65 + i), k))
print(open(B + 'key.txt').read())
