# Picture boards for the plan: today's views, the references and the rough sketches of the aim, side by side.
#   WORK=<scratch folder> python3 -I boards.py <out folder>/
import sys, os
from PIL import Image, ImageDraw, ImageFont
S = os.environ['WORK'].rstrip('/') + '/'
OUT = sys.argv[1]
def font(sz, bold=False):
    for p in (['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if bold else []) + ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf']:
        try: return ImageFont.truetype(p, sz)
        except OSError: pass
    return ImageFont.load_default()
def board(name, title, cells, cols, cw=958, pad=14, cap=58, head=84):
    ch = round(cw * 1118 / 1916)
    rows = (len(cells) + cols - 1) // cols
    Wd = cols * cw + (cols + 1) * pad
    Hd = head + rows * (ch + cap) + (rows + 1) * pad
    im = Image.new('RGB', (Wd, Hd), (24, 26, 30))
    d = ImageDraw.Draw(im)
    d.text((pad + 4, 22), title, font=font(36, True), fill=(236, 238, 240))
    for i, (path, label, mark) in enumerate(cells):
        r, c = divmod(i, cols)
        x = pad + c * (cw + pad); y = head + pad + r * (ch + cap + pad)
        pic = Image.open(S + path).convert('RGB').resize((cw, ch), Image.LANCZOS)
        im.paste(pic, (x, y + cap))
        d.rectangle([x, y, x + cw - 1, y + cap - 1], fill=(58, 96, 74) if mark == 'aim' else (44, 48, 56) if mark == 'now' else (70, 62, 46))
        d.text((x + 14, y + 13), label, font=font(26, mark == 'aim'), fill=(240, 242, 244))
    im.save(OUT + name, quality=88, optimize=True)
    print(name, im.size)
board('board-1-far.jpg', 'From afar: Africa and Europe',
      [('now/terrain-africa-europe.png', '1  Today: the terrain view', 'now'),
       ('now/cover-africa-europe.png', '2  Today: the older colour choice (in the Colours list)', 'now'),
       ('now/photo-africa-europe.png', '3  Today: photographs from space', 'now'),
       ('work/refs/bmng-africa-europe.png', '4  For reference: a real satellite picture (NASA)', 'ref'),
       ('work/refs/ne2-africa-europe.png', '5  For reference: a hand-made colour map (Natural Earth)', 'ref'),
       ('sketch/far-b.png', '6  The aim: a rough sketch, made outside the app', 'aim')], 3)
board('board-2-middle.jpg', 'Middle distance: the Nile (about 1,600 km across)',
      [('now/terrain-nile.png', '1  Today: the terrain view', 'now'),
       ('now/cover-nile.png', '2  Today: the older colour choice', 'now'),
       ('now/photo-nile.png', '3  Today: photographs from space', 'now'),
       ('sketch/mid-nile.png', '4  The aim: a rough sketch, made outside the app', 'aim')], 2)
board('board-3-close.jpg', 'Close in: the Alps (about 110 km across)',
      [('now/terrain-alps-close.png', '1  Today: the terrain view', 'now'),
       ('now/cover-alps-close.png', '2  Today: the older colour choice', 'now'),
       ('now/photo-alps-close.png', '3  Today: photographs from space', 'now'),
       ('sketch/close-a.png', '4  The aim: a rough sketch, made outside the app', 'aim')], 2)
