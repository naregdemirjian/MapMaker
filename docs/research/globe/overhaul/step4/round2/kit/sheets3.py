# Step 4's second round's pictures: the sky before (left), the app's own sky of D1042 (middle) and the app's own sky
# now (right), with captions.
#   python3 sheets3.py <shots before> <shots of D1042's sky> <shots now> <out folder> [<whole-sky folder> [<photograph's cuts>]]
# The shots: sky-views2.mjs and ../../kit/own-views.mjs run in three copies of the app (README.md); the whole-sky
# pictures and the charts: ../../kit/whole.py run for D1042's sky and for the sky now (the folder holds
# whole-today.jpg, whole-d1042.jpg, whole-now.jpg and the charts); the photograph's cuts: photo.py (middle.jpg,
# wide.jpg, rift.jpg, carina.jpg). Sheets 2,000 dots wide, single pictures 1,000. QUALITY=80: the sheets' JPEG quality.
import os, sys
from PIL import Image, ImageDraw, ImageFont
B, P, N, OUT = (p.rstrip('/') + '/' for p in sys.argv[1:5])
WHOLE = sys.argv[5].rstrip('/') + '/' if len(sys.argv) > 5 else None
REAL = sys.argv[6].rstrip('/') + '/' if len(sys.argv) > 6 else None
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
QUALITY = int(os.environ.get('QUALITY', '80'))
for d in ('before', 'now'): os.makedirs(OUT + d, exist_ok=True)
def font(size, bold=False):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
cache, kept = {}, set()
def pic(key):
    """'b:middle-eye' the shot of the sky before, 'p:…' of D1042's sky, 'n:…' of the sky now, 'w:name' a picture from the
    whole-sky folder, 'r:name' a cut from the photograph. (A shot's top strip, the globe's own buttons, is left on: it
    is what the user sees.)"""
    if key not in cache:
        k, name = key.split(':', 1)
        cache[key] = Image.open((WHOLE + name) if k == 'w' else (REAL + name + '.jpg') if k == 'r' else ({'b': B, 'p': P, 'n': N}[k] + 'sky-' + name + '.png')).convert('RGB')
    return cache[key]
# (The pictures also kept alone, 1,000 dots wide: the sky now, and the sky before for the views that matter most.)
SINGLES = {'n:' + v + '-eye' for v in ('middle', 'middle-wide', 'orbit', 'south', 'above', 'rift', 'cygnus', 'carina', 'large-cloud')} | {'b:' + v + '-eye' for v in ('middle', 'middle-wide', 'orbit', 'carina')}
def single(key):
    k, name = key.split(':', 1)
    if key in kept or k in 'wpr': return
    kept.add(key)
    im = pic(key)
    im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS).save(OUT + ('before/' if k == 'b' else 'now/') + name + '.jpg', quality=78, optimize=True)

def sheet(name, title, heads, rows, quality=None):
    """A row: its pictures' keys, its caption's lines and, where its columns are not the sheet's, its own headings."""
    if ONLY and name.split('-')[0] not in ONLY: return
    W, pad = 2000, 20
    f1, f2, f3 = font(36, True), font(24, True), font(23)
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
    for keys, *_ in rows:
        for k in keys:
            if k in SINGLES: single(k)
    im.save(OUT + name + '.jpg', quality=quality or QUALITY, optimize=True)
    print(name, im.size, os.path.getsize(OUT + name + '.jpg') // 1024, 'KB')

BEFORE, D1042, NOW = "The sky before (NASA's star map, from ESA's Gaia data)", "The app's own sky, first round (D1042)", "The app's own sky now"
HEADS = [BEFORE, D1042, NOW]
def three(view): return ['b:' + view, 'p:' + view, 'n:' + view]

sheet('1-the-middle', "The Milky Way's middle, as the globe shows it (the eye's camera, in the dark)", HEADS, [
    (three('middle-eye'), ["The globe's usual lens, looking at the galaxy's middle from behind the Earth. Now: a ragged lane, dark clouds rising above it where the real sky's",
                           'catalogued clouds stand, rose and orange where the bulge shows through the dust. The real clouds are finer (threads); ours are billows.']),
    (three('middle-wide-eye'), ['A wide lens: the band from side to side, broken by clouds all the way along. Between its clouds the real glow is mottled; ours is smooth.']),
])
if WHOLE:
    sheet('2-the-whole-sky', "The whole sky unrolled (the band along the middle, the galaxy's middle in the middle)", [], [
        (['w:whole-today.jpg'], [BEFORE + '.']),
        (['w:whole-d1042.jpg'], [D1042 + ': one lane, an even band with separate dark flecks.']),
        (['w:whole-now.jpg'], [NOW + ': a net of dark clouds, those about the Sun where the real ones are catalogued; the two Magellanic Clouds at the lower right.',
                               'No seam at the sides (they meet behind the viewer) and no pinch at the poles (top and bottom).']),
    ])
sheet('3-around-the-sky', 'Around the sky', HEADS, [
    (three('dim-eye'), ['A dim stretch of the band, far from the middle (toward Cassiopeia).']),
    (three('pole-north-eye'), ["Straight up out of the galaxy's disc: few stars, a dark sky."]),
    (three('clouds-eye'), ['The two Magellanic Clouds, where the real ones stand (drawn by the app, from no photograph).']),
])
sheet('4-behind-the-globe', 'Behind the globe', HEADS, [
    (three('open-eye'), ['The Earth as the globe opens: beside the sunlit Earth the eye sees the bright stars only, as before. (The Earth itself differs between the copies: other work.)']),
    (three('orbit-eye'), ['From low orbit over the night side: the band rising from the dark Earth, the Large Magellanic Cloud at the left. Now warmer and broken by clouds;',
                          'still fainter here than the real band (this is the stretch toward Carina: sheet 9).']),
])
sheet('5-a-long-lens', 'Through a long lens (the picture must not turn to blocks or blur)', HEADS, [
    (three('lens-eye'), ['A lens five times longer than the usual one, at the edge of the dark lane.']),
    (three('lens-far-eye'), ['Fifteen times longer.']),
])
if WHOLE:
    sheet('6-constellations', "The real Earth's sky: the real bright stars at their true places", ['The sky before', 'First round (D1042)', 'Now', 'A chart drawn from the list (Wikidata)'], [
        (three('orion-eye') + ['w:chart-orion.png'], ['Orion.']),
        (three('bear-eye') + ['w:chart-bear.png'], ['The Great Bear (the Plough).']),
        (three('cross-eye') + ['w:chart-cross.png'], ['The Southern Cross and the Pointers, on the band. The Coalsack, the dark cloud beside the Cross, is there but fainter than the real one', '(a quarter darker than the band beside it; the real one two fifths), and the band about it has two thirds of the real light.']),
    ])
sheet('7-the-cameras', "The camera's other two ways (the eye's is on the other sheets)", HEADS, [
    (three('open-true'), ['True brightness, set for the sunlit Earth: no stars beside it, as before.']),
    (three('middle-true'), ['True brightness, looking at the sky alone.']),
    (three('middle-visible'), ['Everything visible.']),
    (three('orbit-visible'), ['Everything visible, from low orbit.']),
])
if os.path.exists(N + 'sky-own-middle-eye.png'):
    sheet('8-an-invented-planet', 'Behind an invented planet: the same band, bright stars of its own', HEADS, [
        (three('own-whole-eye'), ['The planet as its globe opens (the planet is made anew in each copy).']),
        (three('own-middle-eye'), ["Its sky alone: the band's middle."]),
        (three('own-orion-eye'), ["Where the Earth's sky has Orion: before, Orion stood in every invented sky; since D1042 it has stars of its own."]),
    ])
sheet('9-round-the-band', "Round the band, away from the middle (the globe's usual lens)", HEADS, [
    (three('rift-eye'), ['The great rift (toward Aquila): the dark clouds that split the band.']),
    (three('cygnus-eye'), ['Toward Cygnus. The real band has bright clouds of stars between its dark ones; ours is right in its light on the whole, but evener: no bright star clouds.']),
    (three('far-eye'), ['The far side, straight away from the middle.']),
    (three('vela-eye'), ['Toward Vela.']),
    (three('carina-eye'), ['Toward Carina: here ours falls short. The real band is bright with star clouds; ours has about half its light just south of the plane.']),
])
sheet('10-wide-and-close', 'Wide, and close', HEADS, [
    (three('rift-wide-eye'), ['A wide lens on the rift: from the middle (right) to Cygnus (left).']),
    (three('carina-wide-eye'), ['A wide lens toward Carina and the Southern Cross.']),
    (three('south-eye'), ["South of the lane through a lens twice as long: the real glow is rose and mottled all over; ours is rose with clouds, and smooth between them."]),
    (three('above-eye'), ['Above the middle: the clouds of Ophiuchus and Scorpius, which rise far off the band. The real ones are fine threads; ours are billows at the same places.']),
])
sheet('11-the-magellanic-clouds', 'The Magellanic Clouds, each alone', HEADS, [
    (three('large-cloud-eye'), ['The Large Cloud through a lens of 16 degrees: before, a bar in a haze (the star map was coarse); now a ragged body with a bar, blue patches and pink knots.']),
    (three('small-cloud-eye'), ['The Small Cloud through a lens of 12 degrees: a wedge.']),
])
if REAL:
    PHOTO = 'A photograph of the real night sky. Credit: ESO/S. Brunier'
    sheet('12-beside-a-photograph', "Beside a photograph of the real night sky (to judge by only: nothing of it is in the app)", [PHOTO, NOW], [
        (['r:middle', 'n:middle-eye'], ["The middle at the globe's usual lens."]),
        (['r:wide', 'n:middle-wide-eye'], ['A wide lens. (The bright dot below the band in the photograph is a planet.)']),
        (['r:rift', 'n:rift-eye'], ['The great rift.']),
        (['r:carina', 'n:carina-eye'], ['Toward Carina.',
                                       "The photograph: the European Southern Observatory's panorama of the Milky Way (eso0932a, www.eso.org/public/images/eso0932a), credit ESO/S. Brunier,",
                                       "under the Creative Commons Attribution 4.0 International licence; here cut to these views, brought to the globe's lens and reduced."]),
    ])
