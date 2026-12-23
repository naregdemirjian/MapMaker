# Round 7's judging.  python3 blind8.py <our tilted picture> <ours from above> <the one it is held against>
#   blind8/t1..t3: our first view among photographs of galaxies at a like tilt, three orders, each picture mirrored by lot
#   blind8/p1..p4: two pictures of ours from above side by side, each on either side equally often
import os, sys, random
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; O = os.environ['GLX_OUT']; PH = os.environ['GLX_PHOTOS']; B = O + 'blind8/'; os.makedirs(B, exist_ok=True); W, H = 1060, 560
def cut(f, w, x, y):
    i = Image.open(PH + f + '.jpg'); i.draft('RGB', (2 * w, 2 * w)); i = i.convert('RGB'); i = i.resize((w, int(i.height * w / i.width)), Image.LANCZOS); return i.crop((x, y, x + W, y + H))
# little-known galaxies, whole in the picture and tilted alike (ESA/Hubble's picture of the week): the famous ones of the first sets were known by name
photos = [('potw2015a', cut('s_potw2015a', 1280, 110, 120)), ('potw2017a', cut('s_potw2017a', 1280, 60, 24)), ('potw2109a', cut('s_potw2109a', 1417, 170, 0)), ('potw2203a', cut('s_potw2203a', 1150, 60, 90)), ('potw2245a', cut('s_potw2245a', 1100, 20, 270)), ('potw1949a', cut('s_potw1949a', 1150, 45, 230)), ('potw2006a', cut('s_potw2006a', 1700, 330, 240))]
v = Image.open(O + sys.argv[1] + '.jpg').convert('RGB'); ours = v.crop((430, 279, 1490, 839))
for n, seed in enumerate((3401, 3402, 3403)):
    it = [('OURS', ours)] + photos; rn = random.Random(seed); rn.shuffle(it); D = B + 't%d/' % (n + 1); os.makedirs(D, exist_ok=True)
    with open(B + 'key_t%d.txt' % (n + 1), 'w') as f:
        for i, (k, im) in enumerate(it): (im.transpose(Image.FLIP_LEFT_RIGHT) if rn.random() < 0.5 else im).save(D + '%02d.jpg' % (i + 1), quality=91); f.write('%02d %s\n' % (i + 1, k))
    print('t', n + 1, [('%02d' % (i + 1)) for i, (k, _) in enumerate(it) if k == 'OURS'])
if len(sys.argv) > 3:
    a, b = (Image.open(O + s + '.jpg').convert('RGB').crop((400, 0, 1518, 1118)).resize((1000, 1000), Image.LANCZOS) for s in sys.argv[2:4])
    for i in range(4): D = B + 'p%d/' % (i + 1); os.makedirs(D, exist_ok=True); left = i % 2 == 0; (a if left else b).save(D + 'A.jpg', quality=91); (b if left else a).save(D + 'B.jpg', quality=91); print('p', i + 1, sys.argv[2], 'is', 'A' if left else 'B')
s = Image.new('RGB', (3 * 540, 3 * 290)); [s.paste(im.resize((530, 280), Image.LANCZOS), ((i % 3) * 540, (i // 3) * 290)) for i, (k, im) in enumerate([('OURS', ours)] + photos)]; s.save(B + 'sheet.jpg', quality=88)
