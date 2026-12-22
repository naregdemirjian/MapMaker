# The sheets for the user (D8000): each one picture that tells its story at a glance.
#   python3 sheets.py <scratch folder with t2 t3 t4 t5 mock refs> <out folder> [numbers]
import sys, os
from PIL import Image, ImageDraw, ImageFont

S, OUT = sys.argv[1], sys.argv[2]
WHICH = sys.argv[3].split(',') if len(sys.argv) > 3 else list('123456')
INTER = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
F = lambda style, size: ImageFont.truetype(INTER % style, size)
W, PAD, GAP = 2400, 48, 28
INK, GREY, RED, GREEN, BLUE = '#1c1e21', '#5c6168', '#c0392b', '#1e7d46', '#1f5fa8'


def wrap(d, s, font, width):
    out = []
    for para in s.split('\n'):
        line = ''
        for word in para.split(' '):
            t = (line + ' ' + word).strip()
            if d.textlength(t, font=font) <= width: line = t
            else: out.append(line); line = word
        out.append(line)
    return out


def fit(im, w, h=None, crop=None):
    if crop: im = im.crop(crop)
    if h is None: h = round(im.height * w / im.width)
    # (Cut to the shape asked, from the middle, then made the size.)
    r = w / h
    if im.width / im.height > r: nw = round(im.height * r); x = (im.width - nw) // 2; im = im.crop((x, 0, x + nw, im.height))
    else: nh = round(im.width / r); y = (im.height - nh) // 2; im = im.crop((0, y, im.width, y + nh))
    return im.resize((w, h), Image.LANCZOS)


class Sheet:
    def __init__(self, title, sub):
        self.im = Image.new('RGB', (W, 6000), '#ffffff'); self.d = ImageDraw.Draw(self.im); self.y = PAD
        self.d.text((PAD, self.y), title, font=F('Bold', 54), fill=INK); self.y += 74
        for l in wrap(self.d, sub, F('Regular', 30), W - 2 * PAD): self.d.text((PAD, self.y), l, font=F('Regular', 30), fill=GREY); self.y += 42
        self.y += 18

    def heading(self, s, colour=INK):
        self.d.text((PAD, self.y), s, font=F('SemiBold', 34), fill=colour); self.y += 54

    def row(self, panels, h=None, tag_colour=INK):
        """panels: (picture, label, caption[, colour[, marks]]) side by side; marks: (x, y, r) rings in the picture's own 0..1."""
        n = len(panels); w = (W - 2 * PAD - (n - 1) * GAP) // n; y0 = self.y; bottom = y0
        for i, p in enumerate(panels):
            im, label, cap = p[0], p[1], p[2]; col = p[3] if len(p) > 3 and p[3] else tag_colour; marks = p[4] if len(p) > 4 else []
            x = PAD + i * (w + GAP); y = y0
            for l in wrap(self.d, label, F('SemiBold', 28), w): self.d.text((x, y), l, font=F('SemiBold', 28), fill=col); y += 38
            y += 6
            pic = fit(im, w, h)
            self.im.paste(pic, (x, y)); self.d.rectangle([x, y, x + w - 1, y + pic.height - 1], outline='#c9ccd1', width=2)
            for mx, my, mr in marks:
                cx, cy, rr = x + mx * w, y + my * pic.height, mr * w
                self.d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=RED, width=5)
            y += pic.height + 10
            for l in wrap(self.d, cap, F('Regular', 24), w): self.d.text((x, y), l, font=F('Regular', 24), fill=GREY); y += 33
            bottom = max(bottom, y)
        self.y = bottom + 26

    def note(self, s, colour=GREY, size=26):
        for l in wrap(self.d, s, F('Regular', size), W - 2 * PAD): self.d.text((PAD, self.y), l, font=F('Regular', size), fill=colour); self.y += size + 12
        self.y += 10

    def save(self, name):
        self.im.crop((0, 0, W, self.y + PAD - 20)).save(os.path.join(OUT, name), quality=88, optimize=True)
        print(name, self.y)


o = lambda p: Image.open(os.path.join(S, p)).convert('RGB')
MAPBOX = (114, 115, 1168, 853)       # the map's own rectangle in a picture of the whole map canvas (tour5's framing)

if '1' in WHICH:
    s = Sheet('1 · Flat landscape maps today: what is wrong', 'The app as it is on 22 December 2026, a Region map of 500 × 350 km at your map size. Every picture is the app itself.')
    s.row([
        (o('t2/a03-first-stroke-defaults.png').crop((290, 60, 1560, 1000)), 'A · The first brush stroke does nothing', 'The brush starts 150 m wide and 10 m strong on a map 500 km wide. Three faint dots are all that shows.', RED, [(0.47, 0.30, 0.09)]),
        (o('t2/a13-near-mountains.png'), 'B · Brushes leave sausages and beads', 'A raised range is a smooth tube with a chain of rings along the stroke. No ridges, no valleys: nothing like a mountain.', RED, [(0.42, 0.17, 0.12)]),
        (o('t2/a10-near-lake.png'), 'C · A lake has straight sides', 'Lakes, woods and every area are clicked corner by corner and joined by straight lines. No free hand, no curves.', RED),
    ], 560)
    s.row([
        (o('t2/a09-whole-map.png').crop(MAPBOX), 'D · Everything is by hand, and looks it', 'Dug sea = the brush\'s own shape. Rivers = straight pieces that run on into the sea. The "filled" lake is a brush mark.', RED, [(0.80, 0.80, 0.10), (0.44, 0.54, 0.06)]),
        (o('t4/c-topographic-near.png'), 'E · The land made for you is blurred lumps', 'One height every 500 m, enlarged soft. Hill shading is too weak to see. Few height lines.', RED),
        (o('t2/a14-view-menu.png').crop((1100, 0, 1916, 600)), 'F · There is no terrain view at all', 'The View button offers a flat map one view: "Plain map". The Earth and planets have a terrain view; flat maps have none.', RED, [(0.50, 0.105, 0.13)]),
    ], 560)
    s.note('Also seen: rivers found "downhill" take odd detours along the map\'s edge · a wood is almost invisible on coloured land · no names or symbols for mountains by default · five themes change colours only (the same blur in each).')
    s.save('1-today-faults.jpg')

if '2' in WHICH:
    s = Sheet('2 · The quality drop when land is changed', 'The same island, the same views. One mountain was raised far away in the east; then a hill, a dip and a smoothing near the middle.')
    s.row([
        (o('t3/b1-before-whole.png'), 'Before', 'The island as the app made it: heights coloured from low green to pale tops.', GREEN),
        (o('t3/b2-far-mountain-whole.png'), 'After ONE stroke in the east', 'The whole island turned flat green. Its hills are still there: only their colours and lines went.', RED),
        (o('t3/b3-changed-here-whole.png'), 'After three more strokes', 'Each change is a smooth sausage. A dip is a bathtub with beads of water.', RED),
    ], 600)
    s.row([
        (o('t3/b1-before-near.png'), 'Near, before', '', GREEN),
        (o('t3/b2-far-mountain-near.png'), 'Near, after the far mountain (nothing was changed here)', '', RED),
        (o('t3/b3-changed-here-near.png'), 'Near, after changes here', '', RED),
    ], 600)
    s.heading('Why it happens (found in the code)')
    s.note('1.  Colours are stretched between the map\'s lowest and highest point. One new peak of 1,860 m squeezes every hill of 400 m into the lowest green.\n'
           '2.  The height lines\' spacing follows the same range: it jumped from every 25 m to every 100 m, so most lines vanished, everywhere.\n'
           '3.  The spot heights are chosen the same way: the island\'s own tops lost theirs.\n'
           '4.  A brush stroke replaces the land\'s fine shape with its own smooth shape (a tube), and nothing puts detail back.\n'
           '5.  Hill shading is true to scale, so on a map this large it is almost invisible; colour was the only thing showing relief.', INK, 27)
    s.note('The mend, in short: colours, lines and spot heights tied to real heights (not to the map\'s range); strong, readable shading; brushes that keep and rebuild the land\'s fine shape. Sheets 3 to 6.', BLUE, 27)
    s.save('2-quality-drop.jpg')


def look_sheet(num, key, title, sub, today_whole, today_near, today_caption, ref, ref_label, ref_caption, aim_caption, marks):
    s = Sheet(title, sub)
    w = (W - 2 * PAD - 2 * GAP) // 3
    s.row([
        (today_whole, 'The app today', today_caption, RED),
        (ref, ref_label, ref_caption, GREY),
        (o(f'mock/aim-{key}-whole.png'), 'The aim (a sketch, not the app)', aim_caption, GREEN),
    ], round(w * 0.70))
    s.row([
        (today_near, 'Today, near', '', RED),
        (o(f'mock/aim-{key}-near.png'), 'The aim, near (same place)', '', GREEN),
    ], round(((W - 2 * PAD - GAP) // 2) * 0.62))
    s.heading('The marks it will be judged by')
    s.note(marks, INK, 27)
    s.save(f'{num}-look-{key}.jpg')


today = lambda p: o(p).crop(MAPBOX)
REF = {}
if os.path.exists(os.path.join(S, 'refs/picked.txt')):
    for line in open(os.path.join(S, 'refs/picked.txt')):
        k, path, label, cap = line.rstrip('\n').split('|'); REF[k] = (o(path), label, cap)

if '3' in WHICH:
    r = REF['flat']
    look_sheet(3, 'flat', '3 · The Flat look: calm and minimal', 'The plain map: land, water, coast, rivers, woods and names; no heights shown. Same test landscape in each picture.',
               today('t5/d3-today-bare-whole.png'), o('t5/d3-today-bare-near.png'), 'With the ground\'s colours, shading and lines switched off: bare paper, a six-sided lake, a hair-thin straight river.',
               r[0], r[1], r[2], 'Warm pale land, soft blue water lighter at the shore, one fine coast line, a river that widens to its mouth, woods as a quiet tint, a faint paper grain.',
               '•  Land one calm colour; water one family of blue, a touch lighter along the shore.\n•  A coast line about a pixel wide, smooth at every zoom (no steps, no corners).\n'
               '•  Rivers widen from source to mouth, curve, and end at the shore or the lake.\n•  Woods and other land: a pale tint with a texture you only notice when you look for it (2 to 4 % light and dark).\n'
               '•  Names: land dark grey, water blue italic. Nothing else on the page.')
if '4' in WHICH:
    r = REF['between']
    look_sheet(4, 'between', '4 · The in between: light terrain', 'A minimal map that still shows the shape of the land: gentle grey relief under the Flat look.',
               today('t5/d2-today-plain-whole.png'), o('t5/d2-today-plain-near.png'), 'The nearest today: shading and colours off leaves only brown height lines. With shading on, the relief is too weak to read.',
               r[0], r[1], r[2], 'The Flat look with soft shading: flat land stays pale and even, slopes are lightly modelled, shadows a cool grey. Height lines come in faintly when near.',
               '•  Flat ground is exactly as light as in the Flat look: the relief never dirties the lowland.\n•  Shadows no darker than about a quarter; lit slopes barely lighter than the paper.\n'
               '•  Mountains read at a glance from the whole map; names stay easy to read over them.\n•  Height lines only when near, thin and pale.\n•  The same whatever else is on the map: a new peak far away changes nothing here.')
if '5' in WHICH:
    r = REF['terrain']
    look_sheet(5, 'terrain', '5 · The Terrain view', 'The view you named specially: the land\'s heights in colour and light, as on a good atlas plate or park map.',
               today('t5/d1-today-whole.png'), o('t5/d1-today-near.png'), 'Today\'s only view with its colours on: tints stretched to the map\'s own range, shading too weak to see, a line for a river.',
               r[0], r[1], r[2], 'Colours tied to real heights (green lowland, straw and brown hills, pale tops), light from the upper left with warm lit sides and blue-grey shade, a sea that deepens, woods darker green.',
               '•  Light from the upper left; flat land a calm mid tone; lit slopes warm, shaded slopes cool (the Swiss manner).\n•  Colours follow real heights and never change when another part of the map changes.\n'
               '•  Relief made for the scale: broad forms from far, ridges and valleys when near; never blurred lumps.\n•  Height lines thin brown, every fifth stronger; more of them when near.\n'
               '•  Water: shallow light, deep darker; lakes flat. Woods a darker green with a fine texture; bare rock a little grain high up.')

if '6' in WHICH:
    import numpy as np
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import land as L
    # The strokes themselves, on empty paper.
    w, h = 1054, 738; im = Image.new('RGB', (w * 2, h * 2), '#f3f1ea'); d = ImageDraw.Draw(im)
    P = lambda pts: [(x * 2, y * 2) for x, y in L.to_px(pts, w, h)]
    def stroke(pts, colour, width, label, at):
        d.line(P(pts), fill=colour, width=width, joint='curve')
        for x, y in P(pts): d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=colour)
        d.text((at[0] * 2, at[1] * 2), label, font=F('SemiBold', 52), fill=colour)
    stroke(L.RANGE, '#8a5a2b', 10, '1  a line: the mountain range', (150, 60))
    for sp in L.SPURS: stroke(sp, '#b07a45', 7, '', (0, 0))
    stroke(L.HILLS, '#a08a4a', 7, '2  a line: hills', (60, 560))
    for sp in L.SEA: stroke(sp, '#2f6f9e', 10, '', (0, 0))
    d.text((690 * 2, 640 * 2), '3  a stroke: the sea', font=F('SemiBold', 52), fill='#2f6f9e')
    d.line(P(L.LAKE + L.LAKE[:1]), fill='#2f6f9e', width=7); d.text((640 * 2, 430 * 2), '4  a ring: a lake', font=F('SemiBold', 52), fill='#2f6f9e')
    stroke(L.RIVER, '#3f8fc4', 6, '5  a line: a river', (430, 300)); stroke(L.RIVER2, '#3f8fc4', 6, '', (0, 0))
    d.line(P(L.WOOD + L.WOOD[:1]), fill='#4f7d3a', width=7); d.text((70 * 2, 290 * 2), '6  a ring: a wood', font=F('SemiBold', 52), fill='#4f7d3a')
    strokes = im.resize((w, h), Image.LANCZOS)
    s = Sheet('6 · The drawing tools: the same strokes, today and as proposed', 'You draw the idea; the software builds the land from it. Nothing is added that you did not draw.')
    s.row([
        (strokes, 'What you draw (six strokes)', 'The same strokes were drawn in the app for the middle picture.', BLUE),
        (o('t2/a09-whole-map.png').crop(MAPBOX), 'What the app makes of them today', 'Tubes, straight sides, hair-thin straight rivers that run into the sea. (Brush sizes set by hand first: the defaults do nothing.)', RED),
        (o('mock/aim-terrain-whole.png'), 'What it should make (a sketch, not the app)', 'A range with ridges and valleys along your line, a coast with small bays along your stroke, a curved lake in its own basin, a river that bends, widens and ends at the shore.', GREEN),
    ], round(((W - 2 * PAD - 2 * GAP) // 3) * 0.70))
    s.heading('Tool by tool')
    rows = [('', 'Today', 'Proposed'),
            ('Lake, wood, any area', 'click each corner; straight sides', 'drag free hand, or click for a smooth curve; straight sides still there when wanted'),
            ('Sea and coast', 'dig with a round brush; the shore is the brush\'s shape', 'paint land or sea with one brush; the shore gets small bays and points along your edge (a "roughness" you set; 0 = exactly as drawn)'),
            ('Mountains, hills', 'raise with a round brush: a tube', 'draw the ridge line: the software builds the range along it, with a height and width you set; brushes for the rest keep the land\'s fine shape'),
            ('River', 'straight pieces, a hair wide, runs on into the sea', 'drag free hand: smoothed, widening to its mouth, snapping to shore and lake, its bed cut into the ground if you wish'),
            ('Brush sizes', '150 m on any map', 'start at a size that fits the map; a ring shows the size before you press'),
            ('After a change', 'colours and lines of the whole map shift; detail lost under the stroke', 'nothing elsewhere changes; rivers and lakes you drew stay yours and are flagged if the ground no longer fits them')]
    x0, x1, x2 = PAD, PAD + 420, PAD + 420 + 760
    for k, (a, b, c) in enumerate(rows):
        f = F('SemiBold', 26) if k == 0 else F('Regular', 26); y = s.y
        la = wrap(s.d, a, F('SemiBold', 26), 400); lb = wrap(s.d, b, f, 730); lc = wrap(s.d, c, f, W - PAD - x2)
        for i, l in enumerate(la): s.d.text((x0, y + i * 34), l, font=F('SemiBold', 26), fill=INK)
        for i, l in enumerate(lb): s.d.text((x1, y + i * 34), l, font=f, fill=RED if k else INK)
        for i, l in enumerate(lc): s.d.text((x2, y + i * 34), l, font=f, fill=GREEN if k else INK)
        s.y += max(len(la), len(lb), len(lc)) * 34 + 12
        s.d.line([PAD, s.y - 6, W - PAD, s.y - 6], fill='#e1e3e6', width=1)
    s.y += 10
    s.save('6-drawing-tools.jpg')
