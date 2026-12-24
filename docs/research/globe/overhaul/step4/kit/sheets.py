# Step 4's pictures: the sky behind the globe as it is today (left) and the app's own (right), with captions.
#   python3 sheets.py <shots of today's sky> <shots of the new sky> <out folder> [<whole-sky pictures' folder>]
# The shots: kit/sky-views.mjs run in the app as it is and in a copy with the new sky's files put in (kit/README.md);
# the whole-sky pictures: kit/whole.py. Sheets 2,000 dots wide, single pictures 1,000.
import os, sys
from PIL import Image, ImageDraw, ImageFont
B, N, OUT = (p.rstrip('/') + '/' for p in sys.argv[1:4])
WHOLE = sys.argv[4].rstrip('/') + '/' if len(sys.argv) > 4 else None
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
for d in ('today', 'now'): os.makedirs(OUT + d, exist_ok=True)
def font(size, bold=False):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
cache, kept = {}, set()
def pic(key):
    """'b:middle-eye' today's shot, 'n:middle-eye' the new sky's, 'w:name' a picture from the whole-sky folder."""
    if key not in cache:
        k, name = key.split(':', 1)
        cache[key] = Image.open((WHOLE + name) if k == 'w' else ({'b': B, 'n': N}[k] + 'sky-' + name + '.png')).convert('RGB')
    return cache[key]
def single(key):
    k, name = key.split(':', 1)
    if key in kept or k == 'w': return
    kept.add(key)
    im = pic(key)
    im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS).save(OUT + ('today/' if k == 'b' else 'now/') + name + '.jpg', quality=80, optimize=True)

def sheet(name, title, heads, rows, quality=86):
    """A row: its pictures' keys, its caption's lines and, where its columns are not the sheet's, its own headings."""
    if ONLY and name.split('-')[0] not in ONLY: return
    W, pad = 2000, 24
    f1, f2, f3 = font(36, True), font(25, True), font(23)
    cells = []
    for keys, cap, *own in rows:
        cw = (W - (len(keys) + 1) * pad) // len(keys)
        ims = [pic(k).resize((cw, round(pic(k).height * cw / pic(k).width)), Image.LANCZOS) for k in keys]
        cells.append((ims, cw, cap, own[0] if own else None))
    top = 76 + (40 if heads else 0)
    H = top + sum(max(i.height for i in ims) + 30 * len(cap) + 34 + (40 if own else 0) for ims, _, cap, own in cells) + pad
    im = Image.new('RGB', (W, H), (22, 22, 22)); d = ImageDraw.Draw(im)
    d.text((pad, 20), title, font=f1, fill=(238, 238, 238))
    if heads:
        cw = (W - (len(heads) + 1) * pad) // len(heads)
        for i, h in enumerate(heads): d.text((pad + i * (cw + pad), 78), h, font=f2, fill=(165, 165, 165))
    y = top
    for ims, cw, cap, own in cells:
        if own:
            for i, h in enumerate(own): d.text((pad + i * (cw + pad), y + 2), h, font=f2, fill=(165, 165, 165))
            y += 40
        for i, p in enumerate(ims): im.paste(p, (pad + i * (cw + pad), y))
        y += max(p.height for p in ims) + 12
        for line in cap: d.text((pad, y), line, font=f3, fill=(205, 205, 205)); y += 30
        y += 22
        for k in [k for row in [cells] for k in []]: pass
    for keys, *_ in rows:
        for k in keys: single(k)
    im.save(OUT + name + '.jpg', quality=quality, optimize=True)
    print(name, im.size, os.path.getsize(OUT + name + '.jpg') // 1024, 'KB')

TODAY, NEW = "Today's sky (NASA's star map, made from ESA's Gaia data)", "The app's own sky"
sheet('1-the-middle', "The Milky Way's middle, as the globe shows it (the eye's camera, in the dark)", [TODAY, NEW], [
    (['b:middle-eye', 'n:middle-eye'], ["The globe's usual lens, looking at the galaxy's middle from behind the Earth."]),
    (['b:middle-wide-eye', 'n:middle-wide-eye'], ['A wide lens: the band from side to side.']),
])
if WHOLE:
    sheet('2-the-whole-sky', 'The whole sky unrolled (the band along the middle, the galaxy\'s middle in the middle)', [], [
        (['w:whole-today.jpg'], [TODAY + '.']),
        (['w:whole-new.jpg'], [NEW + ': a galaxy like ours seen from the Sun\'s place, worked out by the app; the real bright stars over it.']),
    ])
sheet('3-around-the-sky', 'Around the sky', [TODAY, NEW], [
    (['b:dim-eye', 'n:dim-eye'], ['A dim stretch of the band, far from the middle.']),
    (['b:pole-north-eye', 'n:pole-north-eye'], ["Straight up out of the galaxy's disc: few stars, a dark sky."]),
    (['b:clouds-eye', 'n:clouds-eye'], ['The two Magellanic Clouds, where the real ones stand (drawn by the app, from no photograph).']),
])
sheet('4-behind-the-globe', 'Behind the globe', [TODAY, NEW], [
    (['b:open-eye', 'n:open-eye'], ['The Earth as the globe opens: beside the sunlit Earth the eye sees the bright stars only, as now.']),
    (['b:orbit-eye', 'n:orbit-eye'], ['From low orbit over the night side.']),
])
sheet('5-a-long-lens', 'Through a long lens (the picture must not turn to blocks or blur)', [TODAY, NEW], [
    (['b:lens-eye', 'n:lens-eye'], ['A lens five times longer than the usual one, at the edge of the dark lane.']),
    (['b:lens-far-eye', 'n:lens-far-eye'], ['Fifteen times longer: the longest the globe has.']),
])
sheet('6-constellations', "The real Earth's sky: the real bright stars at their true places", [TODAY, NEW, 'A chart of the same stars'], [
    (['b:orion-eye', 'n:orion-eye', 'w:chart-orion.png'], ['Orion.']),
    (['b:bear-eye', 'n:bear-eye', 'w:chart-bear.png'], ['The Great Bear (the Plough).']),
    (['b:cross-eye', 'n:cross-eye', 'w:chart-cross.png'], ['The Southern Cross and the Pointers.']),
]) if WHOLE else None
