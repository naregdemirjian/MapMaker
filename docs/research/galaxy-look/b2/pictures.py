# The app's whole photographs (stages/whole.js) as files, and beside the kit's own of the same view.
#   python3 pictures.py <folder> <view> [tag] [kit's picture: a file, else the folder's own <view>.png]      -> app-<view><tag>.png and .jpg (quality 92, as the kit's), side-<view><tag>.jpg
#   python3 pictures.py <folder> made-<name>-<view>.bin ...      (stages/made.js; 1,916 x 1,118)      -> the same names, .png and .jpg
import sys, os, json, numpy as np
from PIL import Image, ImageDraw
if sys.argv[2].endswith('.bin'):
    for n in sys.argv[2:]: f = os.path.join(sys.argv[1], n); q = Image.fromarray(np.fromfile(f, np.uint8).reshape(1118, 1916, 3)); q.save(f[:-4] + '.png'); q.save(f[:-4] + '.jpg', quality=92); print('->', f[:-4] + '.jpg')
    sys.exit()
D, view = sys.argv[1].rstrip('/') + '/', sys.argv[2]; tag = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != '-' else ''; V = json.load(open(D + 'meta.json'))['views'][view]; W, H = V['W'], V['H']
a = Image.fromarray(np.fromfile(D + 'my-%s-whole%s.bin' % (view, tag), np.uint8).reshape(H, W, 3)); a.save(D + 'app-%s%s.png' % (view, tag)); a.save(D + 'app-%s%s.jpg' % (view, tag), quality=92)
b = Image.open(sys.argv[4] if len(sys.argv) > 4 else D + view + '.jpg').convert('RGB'); S = Image.new('RGB', (W, 2 * H + 6), (30, 30, 34)); S.paste(Image.open(D + 'app-%s%s.jpg' % (view, tag)), (0, 0)); S.paste(b, (0, H + 6)); S.save(D + 'side-%s%s.jpg' % (view, tag), quality=92)
x, y = (np.asarray(q, float) for q in (a, b)); print('%s%s: light %.2f against %.2f; red over blue %.3f against %.3f' % (view, tag, x.mean(), y.mean(), x[..., 0].mean() / x[..., 2].mean(), y[..., 0].mean() / y[..., 2].mean()))
