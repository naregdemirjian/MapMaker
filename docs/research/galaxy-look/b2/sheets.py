# The sheets of step 2 for the record: ours on the left, the study's on the right.   GLX_OUT=<the folder with the galaxies' folders> python3 sheets.py [1 2 3 4 5]
import os, sys
from PIL import Image, ImageDraw
H_ = os.path.dirname(os.path.abspath(__file__)) + '/../'; O = os.environ['GLX_OUT'].rstrip('/') + '/'; F = H_ + 'full/'
def op(f): return Image.open(f).convert('RGB')
def sheet(name, rows, w, q=88):
    """Rows of (words, picture, box or None), every picture brought to the width w."""
    a = [[(t, (i.crop(b) if b else i)) for t, i, b in r] for r in rows]; a = [[(t, i if i.width == w else i.resize((w, round(i.height * w / i.width)), Image.LANCZOS)) for t, i in r] for r in a]
    S = Image.new('RGB', (max(len(r) for r in a) * (w + 6) - 6, sum(max(i.height for _, i in r) + 22 for r in a)), (30, 30, 34)); d = ImageDraw.Draw(S); y = 0
    for r in a:
        for c, (t, i) in enumerate(r): d.text((c * (w + 6) + 4, y + 5), t, fill=(240, 240, 240)); S.paste(i, (c * (w + 6), y + 20))
        y += max(i.height for _, i in r) + 22
    S.save(H_ + 'b2-%s.jpg' % name, quality=q); print('b2-%s.jpg' % name, S.size, os.path.getsize(H_ + 'b2-%s.jpg' % name) // 1000, 'kB')
def two(v, words, box=None): return [('the app: ' + words, op(O + 'mw/app-%s.png' % v), box), ('the study: ' + words, op(O + 'mw/%s.png' % v), box)]
want = sys.argv[1:] or ['1', '2', '3', '4', '5']
if '1' in want: sheet('1-milky-way', [two('first', 'as a map opens'), two('above', 'from above'), two('side', 'from the side', (300, 330, 1616, 790))], 960)
if '2' in want: sheet('2-close', [two('near8', '8 parsecs a pixel'), two('near2', '2 parsecs a pixel'), two('near2', 'the red cloud, twice as large', (1560, 470, 1910, 720))], 960)
if '3' in want: sheet('3-kinds', [[('the app: ' + n, op(O + n + '/app-first.png'), (358, 224, 1558, 894)), ('the accepted picture', op(F + 'r7-%s.jpg' % k), (358, 224, 1558, 894))] for n, k in (('two', 'two-arms'), ('lens', 'lens'), ('fleecy', 'fleecy'), ('ragged', 'ragged'))], 960)
if '4' in want:
    i = op(O + 'mw/dials-first.jpg'); i.resize((i.width * 5 // 6, i.height * 5 // 6), Image.LANCZOS).save(H_ + 'b2-4-dials.jpg', quality=86); print('b2-4-dials.jpg', os.path.getsize(H_ + 'b2-4-dials.jpg') // 1000, 'kB')
if '5' in want: sheet('5-made-and-photographed', [[('made and photographed by the app: as a map opens', op(O + 'app/made-milky-way-28,-60,0.png'), None)], [('from above', op(O + 'app/made-milky-way-90,-90,0.153.png'), None)]], 1500, 90)
