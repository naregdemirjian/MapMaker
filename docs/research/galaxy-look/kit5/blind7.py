# Round 6's judging.  python3 blind7.py <our whole picture> [<our picture for the framing test, off-centre frame>] [turn]
#   turn: every picture mirrored or turned by lot, so that a judge knows a famous photograph less easily by heart
#   blind7/o1..o3: ours, today's app, THE REFERENCE and 7 photographs, three orders; key*.txt apart
#   blind7/f1..f3: ours framed as a telescope frames (off centre, cut by the frame, a photograph's sky and grain laid
#                  over it) with the same photographs and nothing else of ours: how much of a judge's sureness is the framing
#   blind7/pr*, pt*: pairs, ours beside the reference and beside today's app, sides swapped
import os, sys, random, warnings, numpy as np
from PIL import Image
from scipy import ndimage as ndi
warnings.simplefilter('ignore'); Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); O = os.environ['GLX_OUT']; PH = os.environ['GLX_PHOTOS']; B = O + 'blind7/'; os.makedirs(B, exist_ok=True)
def sq(im, z=1.0, cx=0.5, cy=0.5, n=800):
    im = im.convert('RGB'); W, H = im.size; s = int(min(W, H) / z); x = int(min(max(cx * W - s / 2, 0), W - s)); y = int(min(max(cy * H - s / 2, 0), H - s))
    return im.crop((x, y, x + s, y + s)).resize((n, n), Image.LANCZOS)
PHOTOS = [('heic0602a', 1.0, 0.5, 0.5), ('potw1535a', 1.0, 0.5, 0.5), ('heic1104a', 1.0, 0.5, 0.5), ('opo0501a', 1.0, 0.45, 0.55), ('eso0525a', 1.0, 0.5, 0.5), ('heic0905a', 1.0, 0.5, 0.5), ('heic1403a', 1.0, 0.5, 0.5)]
photos = [('photo ' + f, sq(Image.open(PH + f + '.jpg'), z, cx, cy)) for f, z, cx, cy in PHOTOS]
ours = sq(Image.open(sys.argv[1])); ref = sq(Image.open(R + '/reference/the-users-reference.jpg')); today = sq(Image.open(R + '/full/today-mw-top.jpg'))
TURN = 'turn' in sys.argv; OPS = (Image.FLIP_LEFT_RIGHT, Image.TRANSPOSE, Image.TRANSVERSE, Image.FLIP_TOP_BOTTOM)          # all four mirror the picture
def sets(items, tag, seeds):
    for n, seed in enumerate(seeds):
        it = list(items); rn = random.Random(seed); rn.shuffle(it)
        if TURN: it = [(k, im.transpose(rn.choice(OPS))) for k, im in it]
        D = B + '%s%d/' % (tag, n + 1); os.makedirs(D, exist_ok=True)
        with open(B + 'key_%s%d.txt' % (tag, n + 1), 'w') as f:
            for i, (k, im) in enumerate(it): im.save(D + '%02d.jpg' % (i + 1), quality=90); f.write('%02d %s\n' % (i + 1, k))
        print(tag, n + 1, ', '.join('%02d %s' % (i + 1, k) for i, (k, _) in enumerate(it) if not k.startswith('photo')))
sets([('OURS', ours), ("today's app", today), ('THE REFERENCE', ref)] + photos, 'o', (3101, 3102, 3103))
if len(sys.argv) > 2 and sys.argv[2] != 'turn':
    a = np.asarray(sq(Image.open(sys.argv[2]), 1.0), np.float32) / 255
    # a photograph's sky: the emptiest patch of a ground telescope's picture (its stars and noise, no galaxy in it), laid over ours
    p = np.asarray(Image.open(PH + 'eso0525a.jpg').convert('RGB'), np.float32) / 255; v = ndi.gaussian_filter(p.mean(2), 25); q = 560
    x, y = min(((x, y) for x in range(0, p.shape[1] - q, 60) for y in range(0, p.shape[0] - q, 60)), key=lambda c: np.ptp(v[c[1]:c[1] + q, c[0]:c[0] + q])); s = np.asarray(Image.fromarray((p[y:y + q, x:x + q] * 255).astype(np.uint8)).resize((800, 800), Image.LANCZOS), np.float32) / 255
    med = np.median(s, (0, 1)); a = 1 - (1 - a * 0.94) * (1 - np.clip(s - med * 0.8, 0, 1)); g = np.random.default_rng(3).normal(0, 1, a.shape); g = ndi.gaussian_filter(g, (0.6, 0.6, 0)); a = a + 0.03 * g / g.std() * np.clip(1.0 - a, 0.15, 1)          # a bright place is cleaner
    fr = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); fr.save(B + 'framed.jpg', quality=90); sets([('OURS, framed as a photograph', fr)] + photos, 'f', (3201, 3202, 3203))
for tag, other in (('pr', ref), ('pt', today)):
    for i in range(5):
        D = B + '%s%d/' % (tag, i + 1); os.makedirs(D, exist_ok=True); left = i % 2 == 0; (ours if left else other).save(D + 'A.jpg', quality=90); (other if left else ours).save(D + 'B.jpg', quality=90); print(tag, i + 1, 'ours is', 'A' if left else 'B')
