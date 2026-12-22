# Round 2: the proof sheets from the final shots.  python3 proof2.py   (shots by shot2.py in GLX_OUT, photographs in GLX_PHOTOS)
import os, sys, warnings
from PIL import Image, ImageDraw, ImageFont
warnings.simplefilter('ignore'); Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(HERE, '..') + '/'
S = os.environ.get('GLX_OUT', '/tmp/claude-0/s/875860600972/scratchpad/out/'); PH = os.environ.get('GLX_PHOTOS', '/tmp/claude-0/s/875860600972/scratchpad/photos/')
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
def fit(im, w, h, zoom=1.0, cx=0.5, cy=0.5):
    """The middle part of a picture with the tile's shape (zoom > 1: closer), at the tile's size."""
    W, H = im.size; s = min(W / w, H / h) / zoom; cw, ch = w * s, h * s
    x = min(max(cx * W - cw / 2, 0), W - cw); y = min(max(cy * H - ch / 2, 0), H - ch)
    return im.crop((int(x), int(y), int(x + cw), int(y + ch))).resize((w, h), Image.LANCZOS)
def scale(im, w, h, pc_photo, pc_tile, cx, cy):
    """A piece of a photograph at a wanted scale (parsecs a pixel)."""
    s = pc_tile / pc_photo; W, H = im.size; x = cx * W - w * s / 2; y = cy * H - h * s / 2
    return im.crop((int(x), int(y), int(x + w * s), int(y + h * s))).resize((w, h), Image.LANCZOS)
def sheet(rows, out, w, h, q=88):
    n = max(len(r) for r in rows); hs = [max(a.size[1] for a, _ in r) for r in rows]
    im = Image.new('RGB', (n * (w + 8) + 8, sum(hs) + 34 * len(rows) + 8), (12, 12, 12)); d = ImageDraw.Draw(im); y = 8
    for j, r in enumerate(rows):
        for i, (a, label) in enumerate(r):
            im.paste(a, (8 + i * (w + 8), y)); d.text((10 + i * (w + 8), y + hs[j] + 6), label, fill=(235, 235, 235), font=F)
        y += hs[j] + 34
    im.save(O + out, quality=q); print(out, im.size, os.path.getsize(O + out) // 1024, 'KB')
o = lambda f: Image.open(S + f).convert('RGB'); p = lambda f: Image.open(PH + f + '.jpg').convert('RGB'); k = lambda f: Image.open(O + f).convert('RGB')
ref = k('reference/the-users-reference.jpg')
# 1. the Milky Way whole: from above and tilted
w, h = 640, 640
sheet([[(fit(o('mw_Q.jpg'), w, h), 'NEW, from above'), (fit(k('full/today-mw-top.jpg'), w, h), "TODAY'S APP"), (fit(ref.crop((150, 150, 1850, 1850)), w, h), 'YOUR REFERENCE')],
       [(fit(o('mw_Q55.jpg'), w, 420, 1.25), 'NEW, tilted 55°'), (fit(k('full/today-mw-55.jpg'), w, 420, 1.25), "TODAY'S APP, tilted 55°"), (fit(o('mw_Q84.jpg'), w, 420, 1.3), 'NEW, tilted 84°')]], 'r2-1-milky-way.jpg', w, h)
# 2. close: 8 parsecs a pixel, beside M51 and M83 at the same scale
w, h = 640, 560; pc = 9000.0 / 1118
sheet([[(fit(o('mw_close.jpg'), w, h), 'NEW, close (8 pc a pixel)'), (scale(p('heic0506a'), w, h, 2.09, pc, 0.42, 0.45), 'M51, same scale (Hubble)'), (scale(p('heic1403a'), w, h, 0.89, pc, 0.5, 0.5), 'M83, same scale (Hubble)')],
       [(fit(o('mw_close55.jpg'), w, h), 'NEW, close, tilted 55°'), (fit(k('full/today-mw-close.jpg'), w, h), "TODAY'S APP, close"), (fit(ref, w, h, 3.0, 0.62, 0.62), 'YOUR REFERENCE, a part')]], 'r2-2-close.jpg', w, h)
# 3. edge on
w, h = 960, 330
sheet([[(fit(o('mw_Q90.jpg'), w, h, 1.15), 'NEW, edge on'), (fit(p('eso0525a'), w, h, 1.0), 'NGC 4565 (ESO)')],
       [(fit(o('k_barred_edge.jpg'), w, h, 1.3), 'NEW, another galaxy at 88°'), (fit(p('opo0107a'), w, h, 1.0), 'NGC 4013 (Hubble)')],
       [(fit(o('mw_Q84.jpg'), w, h, 1.3), 'NEW, 84°'), (fit(k('full/today-mw-edge.jpg'), w, h, 1.15), "TODAY'S APP, edge on")]], 'r2-3-edge-on.jpg', w, h)
# 4. kinds, each over its real twin
w, h = 380, 300
names = [('k_grand.jpg', 'two-armed', 'heic0506a', 'M51', 1.5), ('k_barred.jpg', 'barred', 'opo0501a', 'NGC 1300', 1.5), ('k_fleecy.jpg', 'fleecy', 'heic1104a', 'NGC 2841', 1.4),
         ('k_lens.jpg', 'lens-shaped', 'heic0905a', 'NGC 7049', 1.6), ('k_ragged.jpg', 'ragged', 'heic0711a', 'NGC 4449', 1.5)]
sheet([[(fit(o(a), w, h, z), 'NEW: ' + n) for a, n, _, _, z in names], [(fit(p(b), w, h, 1.0), m + ' (photograph)') for _, _, b, m, _ in names]], 'r2-4-kinds.jpg', w, h)
# the whole pictures at the map's size
for a, b in [('mw_Q.jpg', 'r2-mw-top'), ('mw_Q55.jpg', 'r2-mw-55'), ('mw_Q84.jpg', 'r2-mw-84'), ('mw_Q90.jpg', 'r2-mw-edge'), ('mw_close.jpg', 'r2-mw-close-top'), ('mw_close55.jpg', 'r2-mw-close-55'),
             ('k_grand.jpg', 'r2-grand'), ('k_barred.jpg', 'r2-barred'), ('k_fleecy.jpg', 'r2-fleecy'), ('k_lens.jpg', 'r2-lens'), ('k_ragged.jpg', 'r2-ragged')]:
    o(a).save(O + 'full/' + b + '.jpg', quality=88)
