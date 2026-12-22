# Step 1's pictures (D1001 to D1006): the globe before the step (left) and now (right), cut from the app's window,
# with captions. The shots: kit/earth-views.mjs, kit/solar-views.mjs, kit/planet-views.mjs (now) and the same before.
#   python3 step1-sheets.py <folder of the shots before> <folder of the shots now> <out folder> [<folder of the shots as joined before D1006>]
# (D1006: sheets 1 to 3 in three columns, with the invented stars as they were joined before it in the middle. With
# ONLY=1,2,3 only those sheets are made.)
import os, sys
from PIL import Image, ImageDraw, ImageFont
B, N, OUT = (p.rstrip('/') + '/' for p in sys.argv[1:4])
J = sys.argv[4].rstrip('/') + '/' if len(sys.argv) > 4 else N
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
for d in ('today', 'now', 'sheets'): os.makedirs(OUT + d, exist_ok=True)
BOX = (282, 68, 1562, 1004)          # the globe's own picture inside the app's window (1916 x 1118)
CAMERA = (1240, 728, 1556, 994)      # "The camera" in the Globe look panel, in a shot with the panel open
def font(size, bold=False):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
def globe(path):
    im = Image.open(path).convert('RGB')
    return im.crop(BOX) if im.size == (1916, 1118) else im
def whole(path): return Image.open(path).convert('RGB')
cache, kept = {}, set()
def pic(key):
    """'b:earth-go-photo' the shot before, 'n:earth-go-photo-eye' the shot now, 'j:...' the shot as joined before D1006, 'c:...' the camera's part of the Globe look panel in a shot now."""
    if key not in cache:
        k, name = key.split(':', 1)
        cache[key] = whole(N + name + '.png').crop(CAMERA) if k == 'c' else globe({'b': B, 'j': J}.get(k, N) + name + '.png')
    return cache[key]
def single(key):
    """The picture alone, 1,000 dots wide."""
    k, name = key.split(':', 1)
    if key in kept or k == 'j': return
    kept.add(key)
    im = pic(key)
    im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS).save(OUT + ('today/' if k == 'b' else 'now/') + name + '.jpg', quality=78, optimize=True)

def sheet(name, title, heads, rows, keep=(), quality=84):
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

TN = ('Before this step', 'Now (the camera as the eye, the default)')
T3 = ('Before this step', 'As joined this morning (D1005)', 'Now (D1006)')
sheet('1-giant-star.jpg', 'A planet close to a giant blue-white star: 315,000 times the Earth\'s sunlight (the camera as the eye)', T3, [
  (['b:giantstar-6-go-station', 'j:giantstar-low-orbit-eye', 'n:giantstar-low-orbit-eye'], ['Low orbit. Before: the Earth\'s Sun as a dull disc. This morning: its own star, held where its grain showed: a pale grey wall, no brighter than the planet under it.', 'Now: burnt out to clean white, its light falling over the sky and the horizon; the sky\'s stars are lost beside it.']),
  (['b:giantstar-6-go-sun', 'j:giantstar-sunrise-eye', 'n:giantstar-sunrise-eye'], ['Sunrise from low orbit. Before: the camera closed for the dull disc and the planet went dark. Now the star, 74 degrees wide, is a wall of light over the horizon.']),
  (['j:giantstar-before-star-eye', 'n:giantstar-before-star-eye', 'n:giantstar-star-face-true'], ['New: the planet before its star\'s face (a wide lens, the star whole). Now the star is white, its glow in the sky, and the planet sits in its glare, ringed by its lit air.', 'Right: the camera set for the star\'s face (19.5 stops less than for the Earth by day). All else is black;', 'the face shows what it has: smooth (a hot star has no cells to see), darker toward its edge.'],
   ('The eye, this morning', 'The eye, now', 'Now: True brightness, set for the star\'s face')),
  (['j:giantstar-star-edge-eye', 'n:giantstar-star-edge-eye', 'n:giantstar-star-edge-visible'], ['New: the star\'s edge beside the whole planet. With everything visible the star is burnt out too, and the sky\'s stars fade toward it.'],
   ('The eye, this morning', 'The eye, now', 'Now: everything visible')),
], keep=['n:giantstar-sunrise-eye', 'n:giantstar-low-orbit-eye', 'n:giantstar-before-star-eye', 'n:giantstar-star-edge-eye', 'n:giantstar-star-face-true', 'b:giantstar-6-go-sun'])
sheet('2-three-cameras.jpg', 'The camera, three ways: the same planet beside the giant star (now)', ('As the eye', 'True brightness (set for the Earth by day)', 'Everything visible'), [
  (['n:giantstar-whole-eye', 'n:giantstar-whole-true', 'n:giantstar-whole-visible'], ['The star behind the camera. The eye gets used to most of the light: dazzling, but a picture. True brightness: the blank truth, all white. Everything visible: for reading the map.']),
  (['n:giantstar-low-orbit-eye', 'n:giantstar-low-orbit-true', 'n:giantstar-low-orbit-visible'], ['Low orbit, the star in the picture.']),
  (['n:giantstar-before-star-eye', 'n:giantstar-before-star-true', 'n:giantstar-before-star-visible'], ['The planet before its star. At the setting for the Earth by day, 315,000 times too much light: white.']),
  (['j:giantstar-low-orbit-visible', 'n:giantstar-low-orbit-visible', 'n:giantfar-low-orbit-eye'], ['Left and middle: everything visible, low orbit: the star was held pale there too. Right: the same star from a planet far out (1.3 times the Earth\'s sunlight),', 'as the eye sees it: a small brilliant point with its glare, as it was this morning (a small star is not changed).'],
   ('Everything visible, this morning', 'Everything visible, now', 'The same star from far out, the eye')),
], keep=['n:giantstar-whole-eye', 'n:giantstar-whole-true', 'n:giantstar-low-orbit-true', 'n:giantstar-whole-visible', 'n:giantfar-low-orbit-eye'])
sheet('3-red-dwarf.jpg', 'A planet of a red dwarf (0.85 times the Earth\'s sunlight; its sun three times as wide as ours)', T3, [
  (['b:reddwarf-6-go-sun', 'j:reddwarf-sunrise-eye', 'n:reddwarf-sunrise-eye'], ['Sunrise. Before: the camera closed for the wide Sun and the planet went black. Since this morning: its own star, warm in colour, with its glare; the planet lit.', 'A star small in the picture is as it was this morning.']),
  (['b:reddwarf-6-go-station', 'j:reddwarf-low-orbit-eye', 'n:reddwarf-low-orbit-eye'], ['Low orbit.']),
  (['b:reddwarf-6-go-photo', 'j:reddwarf-whole-eye', 'n:reddwarf-whole-eye'], ['The whole planet: lit in its star\'s own colour, half taken away as an eye used to it would.']),
  (['j:reddwarf-star-face-eye', 'n:reddwarf-star-face-eye', 'n:reddwarf-star-face-true'], ['Its face where the camera is set for it. This morning its grain was by lot. Now by cause: a dwarf\'s cells are some 1,400 across its face, far too fine to see,', 'so it is smooth, darker and redder toward its edge; its spots stay (red dwarfs have large ones). True brightness (12 stops less than for the Earth by day) shows its own colour.'],
   ('A long lens (the eye closes), this morning', 'A long lens, now', 'Now: True brightness, set for its face')),
], keep=['n:reddwarf-sunrise-eye', 'n:reddwarf-low-orbit-eye', 'n:reddwarf-whole-eye', 'n:reddwarf-star-face-eye', 'b:reddwarf-6-go-sun'])
sheet('4-earth.jpg', 'The Earth: no worse', TN, [
  (['b:earth-go-photo', 'n:earth-go-photo-eye'], ['The whole Earth: the same.']),
  (['b:earth-go-station', 'n:earth-go-station-eye'], ['Low orbit.']),
  (['b:earth-go-sun', 'n:earth-go-sun-eye'], ['Sunrise: the Sun\'s white blob is now a burst with streaks and a soft veil, as bright as the Sun truly is.']),
  (['b:earth-go-night', 'n:earth-go-night-eye'], ['The night side.']),
  (['b:earth-go-moon', 'n:earth-go-moon-eye'], ['From the Moon.']),
  (['b:earth-go-down', 'n:earth-go-down-eye'], ['Looking down.']),
], keep=['n:earth-go-photo-eye', 'n:earth-go-station-eye', 'n:earth-go-sun-eye', 'n:earth-go-night-eye', 'b:earth-go-sun'])
sheet('5-earth-eclipses-and-night.jpg', 'The Earth: eclipses and the night', TN, [
  (['b:earth-eclipse-sun-space', 'n:earth-eclipse-sun-space-eye'], ['An eclipse of the Sun from space: the Moon\'s shadow on the Earth.']),
  (['b:earth-eclipse-sun-ground', 'n:earth-eclipse-sun-ground-eye'], ['The same from the ground, at totality.']),
  (['b:earth-eclipse-sun-partial', 'n:earth-eclipse-sun-partial-eye'], ['Before totality, through a long lens.']),
  (['b:earth-eclipse-moon-space', 'n:earth-eclipse-moon-space-eye'], ['An eclipse of the Moon from space.']),
  (['b:earth-eclipse-moon-ground', 'n:earth-eclipse-moon-ground-eye'], ['The same from the ground.']),
  (['b:earth-night-cities', 'n:earth-night-cities-eye'], ['City lights at night.']),
], keep=['n:earth-eclipse-sun-ground-eye', 'n:earth-eclipse-sun-partial-eye', 'n:earth-night-cities-eye'])
sheet('6-planets-and-far-out.jpg', 'The real planets, and far out', TN, [
  (['b:mars-whole', 'n:mars-whole-eye'], ['Mars (0.4 times the Earth\'s sunlight): a little dimmer, as it is.']),
  (['b:mars-sunrise', 'n:mars-sunrise-eye'], ['Sunrise on Mars.']),
  (['b:saturn-whole', 'n:saturn-whole-eye'], ['Saturn (a hundredth of the Earth\'s sunlight).']),
  (['b:neptune-whole', 'n:neptune-whole-eye'], ['Neptune (a nine-hundredth): half as bright as the Earth by day to the eye, and the stars come out.']),
  (['b:neptune-sunrise', 'n:neptune-sunrise-eye'], ['Sunrise on Neptune: the Sun a brilliant point.']),
  (['b:far-2-inner-planets', 'n:far-2-inner-planets-eye'], ['Far out: the inner planets.']),
], keep=['n:mars-whole-eye', 'n:saturn-whole-eye', 'n:neptune-whole-eye', 'n:neptune-sunrise-eye'])
sheet('7-true-brightness.jpg', 'True brightness: one fixed setting, here "The Earth by day"', None, [
  (['n:earth-go-photo-true', 'n:neptune-whole-true', 'n:giantstar-whole-true'], ['The Earth, Neptune, the giant star\'s planet: one camera setting for all three, as a camera on the Earth at noon.', 'The Earth right, Neptune dark (a nine-hundredth of the light), the giant\'s planet blinding. Beside a sunlit world no stars show.']),
  (['n:earth-go-night-true', 'n:neptune-sunrise-true', 'n:reddwarf-whole-true'], ['The Earth\'s night side at the same setting (city lights need 15 stops more); sunrise on Neptune; the red dwarf\'s planet.']),
], keep=['n:earth-go-photo-true', 'n:neptune-whole-true'])
sheet('8-the-panel.jpg', 'Globe look: the camera', ('As the eye', 'True brightness'), [
  (['c:giantstar-look-eye', 'c:giantstar-look-true'], ['Left: the line that tells how bright it truly is there, the sky\'s true faintness, the glare\'s strength, the star\'s grain and spots.', 'Right: the fixed setting on its scale from a star\'s face to starlight, with its named marks.']),
], keep=[])
print('singles', len(kept), 'in all', sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs) // 1024, 'KB')
