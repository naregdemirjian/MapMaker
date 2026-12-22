"""The sketchbook's try-out page in one file: page.html, sketch.js, the lettering, the coasts, the photos of the rooms.
   python3 build.py <folder> [out.html] [--sharp]
   The folder: data.json (make-data.py), hills.pgm (make-hills.mjs), room-*@1.png or @2 (rooms.mjs) and the lettering
   (npm i @fontsource/klee-one in its fonts/). Then photos.cjs takes the plan's pictures, checks/*.cjs use the page."""
import base64, io, json, sys
from pathlib import Path
from PIL import Image, ImageDraw
HERE, SRC = Path(__file__).parent, Path(sys.argv[1])
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / 'try-it.html'; SHARP = 2 if '--sharp' in sys.argv else 1   # (sharp: for the plan's pictures)
b64 = lambda b: base64.b64encode(b).decode()

def photo(name, dsf=1, q=80):
    im = Image.open(SRC / f'room-{name}@{dsf}.png').convert('RGB'); d = ImageDraw.Draw(im); k = dsf
    bar = im.getpixel((900 * k, 1106 * k)); chip = im.crop((1796 * k, 1096 * k, 1910 * k, 1117 * k))
    d.rectangle((1540 * k, 1096 * k, 1916 * k, 1118 * k), fill=bar); im.paste(chip, (1706 * k, 1096 * k))   # the status line's end makes room for the paper
    top = im.getpixel((1905 * k, 5 * k)); d.rectangle((1877 * k, 6 * k, 1903 * k, 28 * k), fill=top)          # "My film", without the test's "(2)"
    f = io.BytesIO(); im.save(f, 'JPEG', quality=q, optimize=True); return f.getvalue()

if __name__ == '__main__':
    fonts = ''.join(f"@font-face{{font-family:{fam};font-weight:{w};src:url(data:font/woff2;base64,{b64(Path(p).read_bytes())}) format('woff2')}}\n" for fam, w, p in [
        ('Klee', 600, SRC / 'fonts/node_modules/@fontsource/klee-one/files/klee-one-latin-600-normal.woff2'),
        ('Inter', 400, '/home/user/MapMaker/data/fonts/inter-latin-400-normal.woff2'), ('Inter', 600, '/home/user/MapMaker/data/fonts/inter-latin-600-normal.woff2')])
    data = json.loads((SRC / 'data.json').read_text())
    data['photo'] = {n: 'data:image/jpeg;base64,' + b64(photo(n, SHARP, 90 if SHARP > 1 else 80)) for n in ('history', 'timeline', 'present')}
    f = io.BytesIO(); Image.open(SRC / 'hills.pgm').save(f, 'WEBP', quality=36, method=6); data['hills'] = 'data:image/webp;base64,' + b64(f.getvalue())
    page = (HERE / 'page.html').read_text()
    for k, v in (('/*FONTS*/', fonts), ('/*DATA*/', json.dumps(data, separators=(',', ':'), ensure_ascii=False)), ('/*CODE*/', (HERE / 'sketch.js').read_text())): page = page.replace(k, v, 1)
    OUT.write_text(page); print(OUT, round(OUT.stat().st_size / 1e6, 2), 'MB')
