# Round 5's blind test: F in layout (a), F in layout (b), A (the history) and today's app among seven photographs of
# spirals seen from above; unlabelled pictures of one size; three orders by lot (blind/o1, o2, o3), the keys apart.
#   python3 blind6.py <F layout a's picture> <F layout b's picture>
import os, sys, random, warnings
from PIL import Image
warnings.simplefilter('ignore'); Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..')
O = os.environ['GLX_OUT']; PH = os.environ.get('GLX_PHOTOS', O + '../photos/'); B = O + 'blind/'; os.makedirs(B, exist_ok=True)
def sq(im, z=1.0, cx=0.5, cy=0.5, n=800):
    im = im.convert('RGB'); W, H = im.size; s = int(min(W, H) / z); x = int(min(max(cx * W - s / 2, 0), W - s)); y = int(min(max(cy * H - s / 2, 0), H - s))
    return im.crop((x, y, x + s, y + s)).resize((n, n), Image.LANCZOS)
items = [('ours A (the history)', sq(Image.open(R + '/full/r3b-mw-top.jpg'))), ('ours F layout a', sq(Image.open(sys.argv[1]))), ('ours F layout b', sq(Image.open(sys.argv[2]))), ("today's app", sq(Image.open(R + '/full/today-mw-top.jpg')))]
items += [('photo ' + f, sq(Image.open(PH + f + '.jpg'), z, cx, cy)) for f, z, cx, cy in [('heic0602a', 1.0, 0.5, 0.5), ('potw1535a', 1.0, 0.5, 0.5), ('heic1104a', 1.0, 0.5, 0.5),
          ('opo0501a', 1.0, 0.45, 0.55), ('eso0525a', 1.0, 0.5, 0.5), ('heic0905a', 1.0, 0.5, 0.5), ('heic1403a', 1.0, 0.5, 0.5)]]
for n, seed in enumerate((2501, 2502, 2503)):
    it = list(items); random.Random(seed).shuffle(it); D = B + 'o%d/' % (n + 1); os.makedirs(D, exist_ok=True)
    with open(B + 'key%d.txt' % (n + 1), 'w') as f:
        for i, (k, im) in enumerate(it):
            im.save(D + '%02d.jpg' % (i + 1), quality=90); f.write('%02d %s\n' % (i + 1, k))
    print(open(B + 'key%d.txt' % (n + 1)).read())
