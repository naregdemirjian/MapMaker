# Step 2's pictures (D1007, D1008): the globe before the step (left) and now, cut from the app's window, with
# captions. The shots: kit/heat-views.mjs (the hot planets, now and from a copy of the app before the step),
# kit/earth-views.mjs, kit/solar-views.mjs, kit/planet-views.mjs (the proof that nothing else moved).
#   python3 step2-sheets.py <hot planets before> <hot planets now> <real worlds before> <real worlds now> <ordinary planet before> <ordinary planet now> <the Look panel's shots> <a trial's shots> <out folder>
# (After step1-sheets.py. ONLY=1,3 makes those sheets alone. The trial's shots: the same planets from a build in
# which molten rock still reflected as matt dark rock; shown once, as what was tried and not kept.)
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFont
HB, HN, RB, RN, OB, ON, PN, TR, OUT = (p.rstrip('/') + '/' for p in sys.argv[1:10])
FOLDER = {'b': HB, 'n': HN, 'rb': RB, 'rn': RN, 'ob': OB, 'on': ON, 'p': PN, 'x': TR}
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
for d in ('today', 'now', 'sheets'): os.makedirs(OUT + d, exist_ok=True)
BOX = (352, 68, 1562, 1004)          # the globe's own picture inside the app's window (1916 x 1118; the window's layout since 22 December)
GROUND = (1242, 270, 1562, 468)      # "The ground" in the Globe look panel, in a shot with the panel open
def font(size, bold=False):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
def whole(path): return Image.open(path).convert('RGB')
cache, kept = {}, set()
def pic(key):
    """'b:lava-whole-eye' a hot planet before, 'n:lava-whole-eye-glow1' now; 'rb:', 'rn:' the Earth and the real planets; 'ob:', 'on:' the ordinary planet; 'p:lava-look-panel-glow1' the ground's part of the Globe look panel; 'x:' a trial's shot."""
    if key not in cache:
        k, name = key.split(':', 1)
        im = whole(FOLDER[k] + name + '.png')
        cache[key] = im.crop(GROUND) if k == 'p' else im.crop(BOX) if im.size == (1916, 1118) else im
    return cache[key]
def single(key):
    """The picture alone, 1,000 dots wide."""
    k, name = key.split(':', 1)
    if key in kept or k in ('p', 'x'): return
    kept.add(key)
    im = pic(key)
    im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS).save(OUT + ('today/' if k in ('b', 'rb', 'ob') else 'now/') + name + '.jpg', quality=74, optimize=True)
def same(a, b):
    """Whether two shots are the same dot for dot (the whole window)."""
    A, B = whole(FOLDER[a.split(':', 1)[0]] + a.split(':', 1)[1] + '.png'), whole(FOLDER[b.split(':', 1)[0]] + b.split(':', 1)[1] + '.png')
    return A.size == B.size and ImageChops.difference(A, B).getbbox() is None

def sheet(name, title, heads, rows, keep=(), quality=80):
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
        for line in cap: d.text((pad, y), line, font=f3, fill=(218, 218, 218)); y += 30
        y += 22
    im.save(OUT + 'sheets/' + name, quality=quality, optimize=True); print(name, im.size, os.path.getsize(OUT + 'sheets/' + name) // 1024, 'KB')
    for k in keep: single(k)

T3 = ('Before this step', 'Now: Heat glow at True (the default)', 'Now: Heat glow × 8')
sheet('1-lava-world-one-face.jpg', 'A lava world that keeps one face to its star (1,110 times the Earth\'s sunlight, no air; the camera as the eye)', T3, [
  (['b:lava-whole-eye', 'n:lava-whole-eye-glow1', 'n:lava-whole-eye-glow8'], ['The whole planet. Before: its molten ground was bright paint, lit like sand. Now it gives its own light: yellow-white at the middle of its day (1,930 °C),', 'orange and dull red toward the edge, where it is cooler. The dark grey strip at the day\'s edge is solid rock in the last light of its star (18 degrees wide in that sky).']),
  (['b:lava-noon-eye', 'n:lava-noon-eye-glow1', 'n:lava-noon-eye-glow8'], ['The middle of its day, from above the star\'s side. The glow spills over the sky as any bright light does (step 1\'s glare).']),
  (['b:lava-dusk-eye', 'n:lava-dusk-eye-glow1', 'n:lava-dusk-eye-glow8'], ['The edge of its day. The night side never sees the star: cold and black, as the Planet Studio says of it (bare rock 49 %, molten rock 42 %).']),
  (['b:lava-low-noon-eye', 'n:lava-low-noon-eye-glow1', 'x:lava-whole-eye-glow1'], ['Left and middle: low over the molten ground by day. Right, tried and not kept: molten rock that reflects its star as matt dark rock does.', 'At true strength the star\'s light on it then hid most of the glow: a tan ball. Kept: melt takes the light in (a liquid has no matt face).'],
   ('Before this step', 'Now: True', 'Tried, not kept (True)')),
], keep=['b:lava-whole-eye', 'n:lava-whole-eye-glow1', 'n:lava-whole-eye-glow8', 'n:lava-noon-eye-glow1', 'n:lava-dusk-eye-glow1', 'n:lava-low-noon-eye-glow1'])
sheet('2-lava-world-turning.jpg', 'The same lava world, turning (a day of 50 hours)', T3, [
  (['b:turning-whole-eye', 'n:turning-whole-eye-glow1', 'n:turning-whole-eye-glow8'], ['The whole planet. All its ground melts by day (the Planet Studio: molten rock 99 %; days of 1,921 °C).']),
  (['b:turning-dusk-eye', 'n:turning-dusk-eye-glow1', 'n:turning-dusk-eye-glow8'], ['Dusk: the ground still glows red a little way into the night, by the heat it stored.']),
  (['b:turning-dawn-eye', 'n:turning-dawn-eye-glow1', 'n:turning-dawn-eye-glow8'], ['Dawn: the cold side of the day\'s edge.']),
  (['b:turning-midnight-eye', 'n:turning-midnight-eye-glow1', 'n:turning-down-night-eye-glow1'], ['The night side is black: its nights fall to 233 °C (the Planet Studio\'s own figure), and rock glows from about 550 °C only.', 'Right: straight down on the ground just past dusk: the last red at the left edge.'],
   ('Before: the night side', 'Now: the night side, True', 'Now: just past dusk from above, True')),
], keep=['b:turning-whole-eye', 'n:turning-whole-eye-glow1', 'n:turning-whole-eye-glow8', 'n:turning-dusk-eye-glow1', 'n:turning-dawn-eye-glow1'])
sheet('3-giant-star-planet.jpg', 'A planet close to a giant blue-white star (315,000 times the Earth\'s sunlight, no air; the camera as the eye)', T3, [
  (['b:giant-whole-eye', 'n:giant-whole-eye-glow1', 'n:giant-whole-eye-glow8'], ['The whole planet: white-hot by day (some 8,800 °C at the middle of its day). Before, the globe drew air over it that the planet does not have (the lilac rim).']),
  (['b:giant-dusk-eye', 'n:giant-dusk-eye-glow1', 'n:giant-dusk-eye-glow8'], ['The edge of its day: from white through cream and tan to dark. Orange and red ground is thousands of times dimmer than the white-hot day,', 'so beside it the eye sees it as brown and black. It shows where the eye is used to the dark: the rows below.']),
  (['b:giant-low-edge-eye', 'n:giant-low-edge-eye-glow1', 'n:giant-low-edge-eye-glow8'], ['Low over the day\'s edge, looking along it: the day on the left. The glowing ground from white through orange to dark.']),
  (['b:giant-down-night-eye', 'n:giant-down-night-eye-glow1', 'n:giant-down-night-eye-glow8'], ['Straight down on the ground about an hour after its star\'s last rim has set: the last of the day\'s edge on the left, then orange, red, dark.']),
  (['n:giant-low-night-eye-glow1', 'n:giant-low-night-eye-glow8', 'n:giant-low-night-eye-glow64'], ['Low over the ground just after dusk, looking on into the night. At true strength a dull red, as iron just hot enough to glow; stronger settings make it read.', 'Before this step: black. The middle of its night (some 520 °C) is black at True too, a dark red at × 8.'],
   ('Now: True', 'Now: × 8', 'Now: × 64')),
  (['n:giant-dusk-visible-glow1', 'n:giant-low-edge-visible-glow1', 'n:giant-low-night-visible-glow1'], ['The camera set to "Everything visible" (Heat glow at True): all that glows is seen at once, from white-hot through orange to the dull red of its night.'],
   ('Everything visible: the edge of its day', 'The same: low over the day\'s edge', 'The same: low over its night')),
], keep=['b:giant-whole-eye', 'n:giant-whole-eye-glow1', 'n:giant-dusk-eye-glow1', 'n:giant-low-edge-eye-glow1', 'n:giant-down-night-eye-glow1', 'n:giant-low-night-eye-glow1', 'n:giant-low-night-eye-glow8', 'n:giant-low-edge-visible-glow1'])
sheet('4-hot-world-under-thick-air.jpg', 'A hot world under thick air (92 bar; its ground at about 1,750 °C, day and night; the camera as the eye)', T3, [
  (['b:thick-whole-eye', 'n:thick-whole-eye-glow1', 'n:thick-whole-eye-glow8'], ['The whole planet. By day its haze is white in its star\'s light; on the night side the ground\'s glow comes up through the haze, orange.']),
  (['b:thick-dusk-eye', 'n:thick-dusk-eye-glow1', 'n:thick-dusk-eye-glow8'], ['The edge of its day.']),
  (['b:thick-midnight-eye', 'n:thick-midnight-eye-glow1', 'n:thick-midnight-eye-glow8'], ['The night side. The darker patches are cooler ground. True and × 8 look alike here: the eye gets used to either.']),
  (['b:thick-low-midnight-eye', 'n:thick-low-midnight-eye-glow1', 'n:thick-sunrise-eye-glow1'], ['Low over the night side: the air itself is lit from below, brightest along the horizon. Right: sunrise over the glowing ground.'],
   ('Before: low over the night side', 'Now: the same, True', 'Now: sunrise, True')),
], keep=['b:thick-whole-eye', 'n:thick-whole-eye-glow1', 'n:thick-dusk-eye-glow1', 'n:thick-midnight-eye-glow1', 'n:thick-low-midnight-eye-glow1', 'n:thick-sunrise-eye-glow1'])
sheet('5-nearer-its-star.jpg', 'The same world nearer and nearer its star (one face to it, no air; Heat glow at True; the camera as the eye)',
  ('170 × the Earth\'s sunlight', '310 ×', '560 ×', '1,110 × (the Studio\'s Lava)'), [
  (['n:mild170-whole-eye-glow1', 'n:mild310-whole-eye-glow1', 'n:mild560-whole-eye-glow1', 'n:lava-whole-eye-glow1'],
   ['The middle of its day at 1,100, 1,330, 1,580 and 1,930 °C. First a dark red lake under its star, then a sea of glowing rock with solid grey land around it, then nearly all of its day molten.']),
], keep=['n:mild170-whole-eye-glow1', 'n:mild310-whole-eye-glow1', 'n:mild560-whole-eye-glow1'])
sheet('6-three-cameras.jpg', 'The camera, three ways (Heat glow at True)', ('As the eye (the default)', 'True brightness (set for the Earth by day)', 'Everything visible'), [
  (['n:lava-whole-eye-glow1', 'n:lava-whole-true-glow1', 'n:lava-whole-visible-glow1'], ['The lava world. True brightness: a camera set for the Earth by day is flooded, as it would be. Everything visible: all that glows is seen.']),
  (['n:thick-midnight-eye-glow1', 'n:thick-midnight-true-glow1', 'n:thick-midnight-visible-glow1'], ['The night side of the hot world under thick air.']),
  (['n:giant-dusk-eye-glow1', 'n:giant-dusk-true-glow1', 'n:giant-dusk-visible-glow1'], ['The giant star\'s planet at the edge of its day. At the Earth\'s setting, 315,000 times too much light: white.', 'Everything visible: from white through orange to the dark red of its night.']),
  (['n:turning-whole-eye-glow1', 'n:turning-whole-true-glow1', 'n:turning-whole-visible-glow1'], ['The turning lava world.']),
], keep=['n:lava-whole-true-glow1', 'n:lava-whole-visible-glow1', 'n:thick-midnight-true-glow1', 'n:thick-midnight-visible-glow1', 'n:giant-dusk-visible-glow1'])
sheet('7-the-setting.jpg', 'Globe look, "The ground": Heat glow (off, True, stronger)', ('Off', 'True (the default)', '× 8', '× 64 (the most)'), [
  (['n:lava-whole-eye-glow0', 'n:lava-whole-eye-glow1', 'n:lava-whole-eye-glow8', 'n:lava-whole-eye-glow64'], ['The lava world. Off: no glow, and the ground as its map paints it: the picture before this step, dot for dot.']),
  (['n:giant-low-night-eye-glow0', 'n:giant-low-night-eye-glow1', 'n:giant-low-night-eye-glow8', 'n:giant-low-night-eye-glow64'], ['The giant star\'s planet, low over the ground after dusk.']),
  (['n:thick-midnight-eye-glow0', 'n:thick-midnight-eye-glow1', 'n:thick-midnight-eye-glow8', 'p:lava-look-panel-glow8'], ['The night side of the hot world under thick air. Right: the setting in the panel (it shows only where a planet has ground hot enough to glow).'],
   ('Off', 'True', '× 8', 'The setting')),
], keep=['n:lava-whole-eye-glow0', 'n:lava-whole-eye-glow64', 'n:thick-midnight-eye-glow8'])
def told(a, b): return 'the same dot for dot.' if same(a, b) else 'not the same dot for dot (see the entry).'
sheet('8-nothing-else-moved.jpg', 'The Earth, the real planets and an ordinary invented planet: as they were', ('Before this step', 'Now', 'Before this step', 'Now'), [
  (['rb:earth-go-photo-eye', 'rn:earth-go-photo-eye', 'rb:earth-go-night-eye', 'rn:earth-go-night-eye'], ['The Earth: ' + told('rb:earth-go-photo-eye', 'rn:earth-go-photo-eye') + ' Its night side: ' + told('rb:earth-go-night-eye', 'rn:earth-go-night-eye')]),
  (['rb:venus-whole-eye', 'rn:venus-whole-eye', 'rb:mars-whole-eye', 'rn:mars-whole-eye'], ['Venus: ' + told('rb:venus-whole-eye', 'rn:venus-whole-eye') + ' Mars: ' + told('rb:mars-whole-eye', 'rn:mars-whole-eye')]),
  (['ob:ordinary-whole-eye', 'on:ordinary-whole-eye', 'ob:ordinary-low-orbit-eye', 'on:ordinary-low-orbit-eye'], ['An invented planet like the Earth, nothing on it hot enough to glow: ' + told('ob:ordinary-whole-eye', 'on:ordinary-whole-eye') + ' From low orbit: ' + told('ob:ordinary-low-orbit-eye', 'on:ordinary-low-orbit-eye')]),
], keep=['rn:earth-go-photo-eye', 'on:ordinary-whole-eye'])
print('singles', len(kept), 'in all', sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs) // 1024, 'KB')
