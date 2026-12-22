# Step 1, round two: the full-size pictures of the improved look and three sheets (before and after; the two
# versions; close in).   python3 -I step1b_sheets.py <scratch folder> <out folder>
# Reads <scratch>/paint (round one, step1_paint.py) and <scratch>/paint2 (round two, step1b_paint.py).
import sys, os, io
from PIL import Image, ImageDraw, ImageFont
S = sys.argv[1].rstrip('/') + '/'; OUT = sys.argv[2].rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True)
def font(sz, bold=False):
    try: return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans' + ('-Bold' if bold else '') + '.ttf', sz)
    except OSError: return ImageFont.load_default()
def save(im, name, limit):
    for q in (90, 86, 82, 78, 74, 70, 66, 62, 58, 54):
        b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
        if b.tell() < limit: break
    open(OUT + name, 'wb').write(b.getvalue()); print(name, im.size, 'quality', q, b.tell() // 1024, 'KB')
def sheet(name, title, cells, cols, cw=900, pad=14, cap=64, head=92):
    ch = round(cw * 1118 / 1916); rows = (len(cells) + cols - 1) // cols
    im = Image.new('RGB', (cols * cw + (cols + 1) * pad, head + rows * (ch + cap) + (rows + 1) * pad), (24, 26, 30)); d = ImageDraw.Draw(im)
    d.text((pad + 4, 24), title, font=font(40, True), fill=(236, 238, 240))
    for i, (path, label, new) in enumerate(cells):
        r, c = divmod(i, cols); x = pad + c * (cw + pad); y = head + pad + r * (ch + cap + pad)
        im.paste(Image.open(S + path).convert('RGB').resize((cw, ch), Image.LANCZOS), (x, y + cap))
        d.rectangle([x, y, x + cw - 1, y + cap - 1], fill=(58, 96, 74) if new else (44, 48, 56)); d.text((x + 14, y + 12), label, font=font(30, new), fill=(240, 242, 244))
    save(im, name, 1_000_000)
PLACES = [('world', 'the world'), ('africa-europe', 'Africa and Europe'), ('asia', 'Asia'), ('north-america', 'North America'), ('south-america', 'South America'),
          ('alps', 'the Alps, 1,100 km across'), ('nile', 'the Nile, 1,600 km across'), ('alps-close', 'the Alps close in, 110 km across')]
for i, (v, _) in enumerate(PLACES): save(Image.open(S + f'paint2/{v}-D.png').convert('RGB'), f'full-{i + 1}-{v}.jpg', 600_000)
old = lambda v, place: (f'paint/{v}-A.png', f'{place}: round one (look A)', False)
new = lambda v, place, p='D': (f'paint2/{v}-{p}.png', f'{place}: ' + ('improved' if p == 'D' else 'improved, richer'), True)
sheet('sheet-1-before-after.jpg', '1 · Round one beside the improved look', sum(([old(v, pl), new(v, pl)] for v, pl in [('africa-europe', 'Africa, Europe'), ('asia', 'Asia'), ('alps', 'The Alps'), ('nile', 'The Nile')]), []), 4)
two = lambda v, pl: [(f'paint2/{v}-D.png', f'{pl}: D  Clear colours', True), (f'paint2/{v}-E.png', f'{pl}: E  Rich colours', True)]
sheet('sheet-2-clear-or-rich.jpg', '2 · Two versions of the improved look: D Clear colours, E Rich colours', two('africa-europe', 'Africa, Europe') + two('asia', 'Asia') + two('north-america', 'North America') + two('alps', 'The Alps'), 4)
sheet('sheet-3-close-in.jpg', '3 · Close in (110 km across), the improved look D',
      [old('brooks', 'Alaska'), new('brooks', 'Alaska'), old('amazon', 'The Amazon'), new('amazon', 'The Amazon'),
       (f'paint2/iowa-D.png', 'Farmland, Iowa', True), (f'paint2/hoggar-D.png', 'Desert, the Hoggar', True), (f'paint2/andes-D.png', 'The Andes at Santiago', True), (f'paint2/everest-D.png', 'Mount Everest', True)], 4)
