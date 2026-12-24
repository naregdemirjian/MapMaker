# Round 8 of the judging (BLIND.md): sets of ten pictures, two of ours among eight little-known photographs, three orders each.
#   python3 -I judges.py <folder of the photographs> <folder of ours> <empty folder for the sets> <another for the keys>
# Every picture, theirs and ours, is reduced by about the same (theirs 1,280 across, ours 1,800), turned or mirrored by lot, and cut to 800 by 540 off its middle.
# The photographs are NASA's and ESA's little-known ones (images.nasa.gov, GSFC_20171208_Archive_e000NNN); they stay in the scratch folder.
import os, sys, random
from PIL import Image
PH, US, OUT, KEY = (os.path.join(a, '') for a in sys.argv[1:5]); W, H = 800, 540
SETS = {                                    # ours: name, turned by (degrees), how large; theirs: the last three figures of the name
    'a': ([('j-mw', 13, 0.62), ('j-ragged', -13, 0.60)], ['020', '233', '539', '687', '877', '368', '158', '253']),
    'b': ([('j-m51', 12, 0.60), ('j-lens', -14, 0.64)], ['017', '150', '253', '059', '956', '070', '114', '506']),
    'c': ([('j-fleecy', 11, 0.60), ('n6', 0, 0.68)], ['539', '687', '956', '877', '059', '020', '013', '114']),
}
def cut(im, rn, a=0, k=1.0):
    im = im.convert('RGB'); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    if a: im = im.rotate(a, Image.BICUBIC)
    if a: x, y = (im.width - W) // 2, (im.height - H) // 2; return im.crop((x, y, x + W, y + H))        # (turned so little that none of its own corners shows)
    x, y = (im.width - W) * rn.uniform(0.35, 0.65), (im.height - H) * rn.uniform(0.35, 0.65); return im.crop((int(x), int(y), int(x) + W, int(y) + H))
for name, (ours, theirs) in SETS.items():
    for n in range(3):
        rn = random.Random(f'{name}{n}'); it = [('OURS ' + f, cut(Image.open(US + f + '.png'), random.Random(f), a, k)) for f, a, k in ours]
        for e in theirs:
            f = [x for x in os.listdir(PH) if x.endswith(e + '.jpg')]; assert len(f) == 1, (e, f); im = Image.open(PH + f[0]); k = max(880 / im.width, 594 / im.height); it.append((e, cut(im, random.Random(e), 0, min(k, 1))))
        rn.shuffle(it); d = OUT + f'{name}{n + 1}/'; os.makedirs(d)
        with open(KEY + f'{name}{n + 1}.txt', 'w') as key:
            for i, (k, im) in enumerate(it):
                if rn.random() < 0.5: im = im.transpose(Image.FLIP_LEFT_RIGHT)
                im.save(d + '%02d.jpg' % (i + 1), quality=91); key.write('%02d %s\n' % (i + 1, k))
        print(name, n + 1, [f'{i + 1:02d} {k}' for i, (k, _) in enumerate(it) if k[:4] == 'OURS'])
