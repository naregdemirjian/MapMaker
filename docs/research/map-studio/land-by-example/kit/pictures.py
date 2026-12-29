# The plan's pictures, made smaller for the PDF:  python3 -I kit/pictures.py <trial out folder> <app shots folder> <pictures folder>
import sys, os
from PIL import Image
O, G, P = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/', sys.argv[3].rstrip('/') + '/'
def save(im, name, w, q=86):
    im = im.convert('RGB'); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if im.width != w else im
    im.save(P + name, quality=q, optimize=True, progressive=True); print(name, im.size, os.path.getsize(P + name) // 1024, 'KB')
for i, n in enumerate(('continent', 'range', 'close'), 1): save(Image.open(G + f'earth/natural-{n}.png'), f'gap-earth-{i}.jpg', 1100, 84)
for i, n in enumerate(('continent', 'range', 'close2'), 1): save(Image.open(G + f'shots/natural-{n}.png'), f'gap-planet-{i}.jpg', 1100, 84)
for n, f in (('real', 'e1-today'), ('known', 'e1-guide'), ('rebuilt', 'e1-dressed')): save(Image.open(O + f + '.png'), f'continent-{n}.jpg', 992)
for n, f in (('real', 'eb-today'), ('shape', 'ea-dressed'), ('kind', 'eb-dressed')): save(Image.open(O + f + '.png'), f'range-{n}.jpg', 760)
save(Image.open(O + 'b1-today.png'), 'planet-continent-today.jpg', 900); save(Image.open(O + 'b1-dressed.png'), 'planet-continent-trial.jpg', 900)
save(Image.open(O + 't1c-today.png'), 'planet-range-today.jpg', 1000); save(Image.open(O + 't1c-dressed.png'), 'planet-range-trial.jpg', 1000)
L = Image.open(O + 'fig-layers.png')
for i in range(4): save(L.crop((i * 568, 0, i * 568 + 560, 560)), f'layers-{i + 1}.jpg', 560)
T = Image.open(O + 'fig-page.png')
for i in range(10): save(T.crop(((i % 5) * 416, (i // 5) * 416, (i % 5) * 416 + 400, (i // 5) * 416 + 400)), f'piece-{i + 1:02d}.jpg', 400)
