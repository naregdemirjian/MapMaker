# The plan's pictures (D1000): today's globe (cut from the app's window) beside the first trials, with captions.
#   python3 sheets.py <folder of today's shots> <folder of the trial's shots> <out folder>
import os, sys
from PIL import Image, ImageDraw, ImageFont
T, A, OUT = (p.rstrip('/') + '/' for p in sys.argv[1:4])
for d in ('today', 'aim', 'sheets'): os.makedirs(OUT + d, exist_ok=True)
BOX = (282, 68, 1562, 1004)          # the globe's own picture inside the app's window (1916 x 1118)
def font(size, bold=False):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
def whole(path): return Image.open(path).convert('RGB')
def globe(path): im = whole(path); return im.crop(BOX) if im.size == (1916, 1118) else im
pics = {
  'today/earthlike-whole.jpg': globe(T + 'earthlike-6-go-photo.png'), 'aim/earthlike-whole.jpg': globe(A + 'earthlike-whole.png'),
  'today/earthlike-low-orbit.jpg': globe(T + 'earthlike-6-go-station.png'), 'aim/earthlike-low-orbit.jpg': globe(A + 'earthlike-low-orbit.png'),
  'today/giantstar-sunrise.jpg': globe(T + 'giantstar-6-go-sun.png'), 'aim/giantstar-star.jpg': globe(A + 'giantstar-star.png'),
  'today/giantstar-whole.jpg': globe(T + 'giantstar-6-go-photo.png'), 'aim/giantstar-transit.jpg': globe(A + 'giantstar-transit.png'),
  'aim/giantstar-sunrise.jpg': globe(A + 'giantstar-sunrise.png'), 'aim/giantstar-white-hot.jpg': globe(A + 'giantstar-white-hot.png'),
  'today/lava-whole.jpg': globe(T + 'lava-6-go-photo.png'), 'aim/lava-whole.jpg': globe(A + 'lava-whole.png'),
  'today/scorched-whole.jpg': globe(T + 'scorched-6-go-photo.png'),
  'today/sky-behind-planet.jpg': globe(A + 'sky-today.png'), 'aim/sky-behind-planet.jpg': globe(A + 'sky-ours.png'),
  'aim/sky-whole.jpg': whole(A + 'sky-whole.jpg'),
  'today/lava-in-the-planet-studio.jpg': whole(T + 'lava-1-studio.png'), 'today/giantstar-in-the-planet-studio.jpg': whole(T + 'giantstar-1-studio.png'),
  'today/own-system.jpg': whole(T + 'own-4b-system-home.png'), 'today/own-system-view-menu.jpg': whole(T + 'own-5-view-menu.png'),
}
for name, im in pics.items():
    w = 1000
    (im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if im.width > w else im).save(OUT + name, quality=82, optimize=True)

def sheet(name, title, rows, heads=('Today', 'First trial (a sketch, not the finished look)')):
    W, pad = 2000, 24
    cw = (W - 3 * pad) // 2
    f1, f2, f3 = font(36, True), font(25, True), font(23)
    def fit(k, w): p = pics[k]; return p.resize((w, round(p.height * w / p.width)), Image.LANCZOS)
    cells = []
    for row in rows:
        a, b, cap = row
        ims = [fit(a, W - 2 * pad)] if b is None else [fit(a, cw), fit(b, cw)]
        cells.append((ims, cap))
    top = 76 + (40 if heads else 0)
    H = top + sum(max(i.height for i in ims) + 30 * len(cap) + 34 for ims, cap in cells) + pad
    im = Image.new('RGB', (W, H), (22, 22, 22)); d = ImageDraw.Draw(im)
    d.text((pad, 20), title, font=f1, fill=(238, 238, 238))
    if heads:
        for i, h in enumerate(heads): d.text((pad + i * (cw + pad), 78), h, font=f2, fill=(165, 165, 165))
    y = top
    for ims, cap in cells:
        for i, p in enumerate(ims): im.paste(p, (pad + i * (cw + pad), y))
        y += max(p.height for p in ims) + 12
        for line in cap: d.text((pad, y), line, font=f3, fill=(218, 218, 218)); y += 30
        y += 22
    im.save(OUT + 'sheets/' + name, quality=86, optimize=True); print(name, im.size)

sheet('1-clouds.jpg', 'Globe view: clouds on an invented planet', [
  ('today/earthlike-whole.jpg', 'aim/earthlike-whole.jpg', ['An Earth-like invented planet. Today it has no clouds at all: a hazy blue ball.', 'Trial: with clouds (the Earth\'s own picture as a stand-in; the built ones come from the planet\'s own weather).']),
  ('today/earthlike-low-orbit.jpg', 'aim/earthlike-low-orbit.jpg', ['The same planet from low orbit.']),
])
sheet('2-the-star.jpg', 'Globe view: a planet close to a big blue-white star (315,000 times the Earth\'s sunlight)', [
  ('today/giantstar-sunrise.jpg', 'aim/giantstar-star.jpg', ['Today: the globe draws the Earth\'s Sun for every planet: a small dull disc.', 'Trial: the star at its true size, colour and light: 69 degrees wide in that planet\'s sky (camera a little further back).']),
  ('today/giantstar-whole.jpg', 'aim/giantstar-transit.jpg', ['Today: the planet itself: a pale ball, not bright, not glowing (its ground is at thousands of degrees).', 'Trial, from further off: the planet a dark disc in front of its star. Still wrong: the star\'s face is flat, without grain or proper glare.']),
])
sheet('3-the-sky.jpg', 'Globe view: the sky behind', [
  ('today/sky-behind-planet.jpg', 'aim/sky-behind-planet.jpg', ['Today: NASA\'s picture made from ESA\'s star data: by the app\'s records not free for an app that is sold.', 'Trial: a sky of our own: a galaxy worked out by a model and 330,000 stars drawn by lot. Nothing taken from any photograph or catalogue.']),
  ('aim/sky-whole.jpg', None, ['Our own sky, the whole of it (trial): the galaxy\'s band with its dust lanes, its bright middle, two small companion galaxies.']),
])
sheet('4-today-other-faults.jpg', 'Globe view today: more that is wrong', [
  ('today/lava-whole.jpg', 'today/lava-in-the-planet-studio.jpg', ['Left: a lava world on the globe: a matte ball, nothing glows. Right: the Planet Studio knows its day side is molten; the globe is not told.']),
  ('today/scorched-whole.jpg', 'today/own-system.jpg', ['Left: a scorched planet: its air is drawn as the Earth\'s blue, whatever it is made of.', 'Right: a solar system of your own: a red giant is a flat orange dot, its planets are dots.']),
  ('today/own-system-view-menu.jpg', 'today/giantstar-in-the-planet-studio.jpg', ['Left: a solar system of your own has no Globe view at all (the View menu offers Orbits and Chart only).', 'Right: the giant-star planet as the Planet Studio describes it.']),
], heads=None)
