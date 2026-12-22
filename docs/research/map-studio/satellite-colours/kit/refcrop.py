# Crops of the reference maps (NASA's Blue Marble, Natural Earth II) over the same boxes as the app's pictures
# (the flat map is equirectangular), at the app's picture size.
#   WORK=<scratch folder> python3 -I refcrop.py <out folder> <view> [<view> ...]
import sys, os
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
REF = os.environ['WORK'].rstrip('/') + '/ref'
W, H = 1916, 1118
def box_of(lon, lat, zoom):
    k = 0.96 * W / 360 * 2 ** zoom
    return (lon - W / 2 / k, lat - H / 2 / k, lon + W / 2 / k, lat + H / 2 / k)
VIEWS = {'world': (10, 15, 0), 'africa-europe': (15, 22, 1.6), 'asia': (90, 35, 2), 'south-america': (-62, -18, 2), 'nile': (31.5, 27.5, 4.5), 'alps': (10.5, 46.3, 5), 'himalaya': (85, 28.5, 5), 'alps-close': (7.9, 46.0, 8)}
def bmng(level, box):
    span = 288 / 2 ** level
    w, s, e, n = box
    c0, c1 = int((w + 180) // span), int((e + 180) // span)
    r0, r1 = int((90 - n) // span), int((90 - s) // span)
    im = Image.new('RGB', ((c1 - c0 + 1) * 512, (r1 - r0 + 1) * 512), (0, 0, 0))
    d = 'bmng' if level == 3 else f'bmng{level}'
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1):
            f = f'{REF}/{d}/{level}-{r}-{c}.jpg'
            if os.path.exists(f) and os.path.getsize(f) > 0:
                try: im.paste(Image.open(f).convert('RGB'), ((c - c0) * 512, (r - r0) * 512))
                except Exception as ex: print('bad', f, ex)
    k = 512 / span
    x0, y0 = (w + 180) * k - c0 * 512, (90 - n) * k - r0 * 512
    x1, y1 = (e + 180) * k - c0 * 512, (90 - s) * k - r0 * 512
    return im.transform((W, H), Image.EXTENT, (x0, y0, x1, y1), Image.BICUBIC)
_ne2 = None
def ne2(box):
    global _ne2
    if _ne2 is None: _ne2 = Image.open(f'{REF}/ne2/NE2_LR_LC.tif').convert('RGB')
    k = _ne2.width / 360
    w, s, e, n = box
    return _ne2.transform((W, H), Image.EXTENT, ((w + 180) * k, (90 - n) * k, (e + 180) * k, (90 - s) * k), Image.BICUBIC)
if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:]:
        b = box_of(*VIEWS[name])
        lv = 3 if VIEWS[name][2] < 3 else 6
        if name == 'world': b = (-180 - 7.4, -90 - 19.4, 180 + 7.4, 90 + 34.4)
        bmng(lv, b).save(f'{out}/bmng-{name}.png')
        ne2(b).save(f'{out}/ne2-{name}.png')
        print(name, [round(x, 2) for x in b])
