# Round 7, step 5: the judging of the kinds.  python3 blind9.py <main> <two arms> <fleecy> <lens> <ragged>   (their first views' names; each turned, shifted and enlarged a little, as photographs are)
#   blind9/k1..k3: our five first views among seven little-known photographs of the same kinds, three orders, each picture mirrored by lot
import os, sys, random
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; O = os.environ['GLX_OUT']; PH = os.environ['GLX_PHOTOS']; B = O + 'blind9/'; os.makedirs(B, exist_ok=True); W, H = 1060, 560
def cut(f, w, x, y):
    i = Image.open(PH + f + '.jpg'); i.draft('RGB', (2 * w, 2 * w)); i = i.convert('RGB'); i = i.resize((w, int(i.height * w / i.width)), Image.LANCZOS); return i.crop((x, y, x + W, y + H))
photos = [('potw2131a two arms', cut('s_potw2131a', 1100, 20, 270)), ('potw2049a fleecy', cut('s_potw2049a', 1080, 10, 250)), ('potw2004a fleecy', cut('s_potw2004a', 1090, 15, 130)), ('potw1921a lens', cut('s_potw1921a', 1240, 120, 230)),
          ('heic0905a lens', cut('heic0905a', 1100, 20, 330)), ('potw1927a ragged', cut('s_potw1927a', 1180, 30, 250)), ('potw2046a ragged', cut('s_potw2046a', 1400, 184, 45))]          # (potw2234a shows the same galaxy as potw1927a)
if __name__ == '__main__':
    def turned(s, a, k, dx, dy):          # as a telescope is turned: the picture rolled by a degrees, k times as large, off the middle
        i = Image.open(O + s + '.jpg').convert('RGB'); i = i.resize((int(i.width * k), int(i.height * k)), Image.LANCZOS).rotate(a, Image.BICUBIC); x, y = i.width // 2 + dx, i.height // 2 + dy; return i.crop((x - W // 2, y - H // 2, x + W // 2, y + H // 2))
    how = [(14, 1.10, 30, -10), (-24, 1.18, -45, 12), (28, 1.06, 25, 15), (-12, 1.30, 40, -14), (33, 1.16, -20, 0)]
    ours = [('OURS ' + s, turned(s, *how[n])) for n, s in enumerate(sys.argv[1:]) if s != '-']
    for n, seed in enumerate((3501, 3502, 3503)):
        it = ours + photos; rn = random.Random(seed); rn.shuffle(it); D = B + 'k%d/' % (n + 1); os.makedirs(D, exist_ok=True)
        with open(B + 'key_k%d.txt' % (n + 1), 'w') as f:
            for i, (k, im) in enumerate(it): (im.transpose(Image.FLIP_LEFT_RIGHT) if rn.random() < 0.5 else im).save(D + '%02d.jpg' % (i + 1), quality=91); f.write('%02d %s\n' % (i + 1, k))
        print('k', n + 1, [('%02d' % (i + 1)) + ' ' + k for i, (k, _) in enumerate(it) if k[:4] == 'OURS'])
    a = ours + photos; s = Image.new('RGB', (3 * 540, ((len(a) + 2) // 3) * 290)); [s.paste(im.resize((530, 280), Image.LANCZOS), ((i % 3) * 540, (i // 3) * 290)) for i, (k, im) in enumerate(a)]; s.save(B + 'sheet.jpg', quality=88)
