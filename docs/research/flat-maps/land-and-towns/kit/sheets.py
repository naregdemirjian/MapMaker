# The plan's sheets for the user (D8021), made from the trials' pictures.
#   python3 -I kit/sheets.py <scratch folder with tour/, coast/, town/, erosion/> <out folder> [sheet numbers]
# The pictures are the helpers' (the app's own drawing, or the trial programs' drawing over it); this only lays
# them out with plain captions. Nothing here draws a map.
import sys, os, textwrap
from PIL import Image, ImageDraw, ImageFont

FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold = lambda s: ImageFont.truetype(FB, s)
plain = lambda s: ImageFont.truetype(FR, s)
INK, SOFT, PAPER = (28, 30, 34), (70, 74, 82), (255, 255, 255)


def fit(path, w, h=None, crop=None):
    """A picture scaled to a width (and cut to a height from its middle, or to a box given in shares 0..1)."""
    im = Image.open(path).convert('RGB')
    if crop:
        x0, y0, x1, y1 = crop
        im = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
    im = im.resize((w, max(1, round(w * im.height / im.width))), Image.LANCZOS)
    if h and im.height > h:
        t = (im.height - h) // 2
        im = im.crop((0, t, w, t + h))
    return im


def lines(text, font, width, draw):
    """Text broken to a width in pixels."""
    out = []
    for para in text.split('\n'):
        words, cur = para.split(), ''
        for wd in words:
            t = (cur + ' ' + wd).strip()
            if draw.textlength(t, font=font) <= width:
                cur = t
            else:
                out.append(cur)
                cur = wd
        out.append(cur)
    return out


def sheet(out, title, cells, cols, pw, ph, note=None, cap_lines=3, head=None):
    """A grid of pictures with captions under them. cells: (path, caption[, crop]) or None for an empty place."""
    gap, m, cap_size = 26, 44, 23
    lh = cap_size + 7
    rows = (len(cells) + cols - 1) // cols
    top = 104 + (34 if head else 0)
    W = 2 * m + cols * pw + (cols - 1) * gap
    cell_h = ph + 10 + cap_lines * lh + 22
    H = top + rows * cell_h + (56 if note else 16)
    S = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(S)
    d.text((m, 30), title, font=bold(40), fill=INK)
    if head:
        d.text((m, 86), head, font=plain(24), fill=SOFT)
    for i, c in enumerate(cells):
        if not c:
            continue
        x = m + (i % cols) * (pw + gap)
        y = top + (i // cols) * cell_h
        im = fit(c[0], pw, ph, c[2] if len(c) > 2 else None)
        S.paste(im, (x, y))
        d.rectangle((x, y, x + pw - 1, y + im.height - 1), outline=(205, 208, 214))
        for k, ln in enumerate(lines(c[1], plain(cap_size), pw, d)[:cap_lines]):
            d.text((x, y + ph + 10 + k * lh), ln, font=plain(cap_size), fill=INK if k == 0 else SOFT)
    if note:
        d.text((m, H - 46), note, font=plain(21), fill=SOFT)
    S.save(out, quality=88)
    print(out, S.size)


def stack(out, title, rows, W=2400, note=None, head=None):
    """Rows under one another, each a list of (path, caption[, crop]) sharing the sheet's width."""
    gap, m, cap_size = 26, 44, 23
    lh = cap_size + 7
    tmp = Image.new('RGB', (10, 10)); td = ImageDraw.Draw(tmp)
    laid, y = [], 104 + (34 if head else 0)
    for row in rows:
        n = len(row)
        pw = (W - 2 * m - (n - 1) * gap) // n
        ims = [fit(c[0], pw, None, c[2] if len(c) > 2 else None) for c in row]
        ph = max(i.height for i in ims)
        caps = [lines(c[1], plain(cap_size), pw, td) for c in row]
        ch = max(len(c) for c in caps) * lh
        laid.append((y, pw, ims, caps))
        y += ph + 10 + ch + 26
    H = y + (50 if note else 10)
    S = Image.new('RGB', (W, H), PAPER); d = ImageDraw.Draw(S)
    d.text((m, 30), title, font=bold(40), fill=INK)
    if head:
        d.text((m, 86), head, font=plain(24), fill=SOFT)
    for y0, pw, ims, caps in laid:
        ph = max(i.height for i in ims)
        for k, (im, cap) in enumerate(zip(ims, caps)):
            x = m + k * (pw + gap)
            S.paste(im, (x, y0))
            d.rectangle((x, y0, x + pw - 1, y0 + im.height - 1), outline=(205, 208, 214))
            for j, ln in enumerate(cap):
                d.text((x, y0 + ph + 10 + j * lh), ln, font=plain(cap_size), fill=INK if j == 0 else SOFT)
    if note:
        d.text((m, H - 44), note, font=plain(21), fill=SOFT)
    S.save(out, quality=88)
    print(out, S.size)


def main():
    src, out = sys.argv[1], sys.argv[2]
    which = set(sys.argv[3:]) or None
    os.makedirs(out, exist_ok=True)
    T = lambda n: os.path.join(src, 'tour', 'pics', n)
    C = lambda n: os.path.join(src, 'coast', n)
    N = lambda n: os.path.join(src, 'town', n)
    E = lambda n: os.path.join(src, 'erosion', 'app', n)
    want = lambda n: which is None or str(n) in which
    TRIAL = 'A trial outside the app: a throwaway program on the app\'s own heights, drawn over the app\'s own terrain picture. It shows the idea and the direction, not the final pixels.'

    if want(1):
        sheet(os.path.join(out, '1-today.jpg'), 'Today: a village, a town and a coast with the tools as they are', [
            (T('t3-d-village.png'), 'A village by hand: 69 clicks and drags.\nHouses hang in strings on the roads. The slope and the sea are ignored; the wall runs across the streets.'),
            (T('t2-e-close-terrain.png'), 'Close in: every house alike.\nOne drawn by hand near a slanting street came out as a sliver.'),
            (T('t5-walled-fill-close.png'), 'The software\'s own filler, "Old town inside a wall": 12 clicks, 815 buildings.\nLong slabs in one direction, no plots, no road out.'),
            (T('t3-g-flattened.png'), 'Levelling the ground under the village: four strokes of Flatten.\nA round shelf with a steep rim; streets and houses do not follow.'),
            (C('r2/B-today03-bay.png'), 'Paint sea today: a cut into the land.\nA wall stands at the shore.'),
            (T('t4-city-c-water-whole.png'), 'The river that "finds its way downhill".\nStraight diagonals, through the lake, and off the map instead of to the sea.'),
            (T('t6-1-before-close.png'), 'A fault found: changing a map\'s size. Before: a house on its hill.'),
            (T('t6-2-after-close.png'), 'After making the map 1 km taller: the hill has moved 500 m away from under the house.\nUndo brings it back.'),
            (T('t3-f-flatten-default.png'), 'One stroke of Flatten as the brush stood (1,000 m wide on a view of 1.3 km).\nEverything level, and the sea beside the village turned into land.'),
        ], 3, 780, 588, note='All nine are the app itself, photographed in the test browser on 28 December 2026.', cap_lines=4)

    if want(2):
        stack(os.path.join(out, '2-land-that-fits.jpg'), 'Land that fits: today\'s brushes beside the trial', [
            [(C('sheet-C.jpg'), 'One broad stroke of sea down the west side of a land that had no coast. The new shore follows the old hills: headlands where they stood high, coves where the land was low, islets off the ridges. Below, the same coast close in. Nothing outside the stroke\'s band changed.', (0, 0, 0.667, 1))],
            [(C('r4/A-today03-bay.png'), 'A bay painted into a coast, today: a cut, with a wall at the shore.'),
             (C('r4/A-new07-bay.png'), 'The trial: the land sinks under the brush, and its own ridges make the banks. Still an even channel: side arms did not come on this land.'),
             (C('r4/A-new07-bay-flat.png'), 'The same bay in the Flat view.')],
            [(C('r4/A-today03-island.png'), 'An island painted in the sea, today: a smooth dome in the brush\'s shape.'),
             (C('r3/A-new07-island.png'), 'The trial, one way (hills of the brush\'s own size): the outline no longer shows the brush, but the land is lumpy.'),
             (C('r4/A-new07-island.png'), 'The trial, the other way (the map\'s own hills continued): smooth, but bare, with a steep edge. The build has to mix the two.')],
        ], note='The app\'s own pictures of heights worked by a trial program (four rounds). 500 x 350 km maps; the same was tried on 6 x 4 km.')

    if want(3):
        sheet(os.path.join(out, '3-a-town-in-six-moves.jpg'), 'A town in six moves (trial)', [
            (N('2-what-the-user-gives.png'), '1 to 3. You paint where the town is, name its parts, and mark what you care about.\nHere: Harbour, Old town (walled), Hill quarter, Castle, Outskirts; the market; three roads out.'),
            (N('3-main-streets.png'), '4. Preview: the main streets find their way.\nFrom the roads out to the market and the water, slanting up the slope, sharing their way.'),
            (N('4-all-streets.png'), 'Then the side streets, each part in its own way.\nTangled in the Old town, along the slope in the Hill quarter. In the app this stage is a sketch you can still push.'),
            (N('5b-town.png'), 'Build: 2,900 buildings, a wall with 41 towers, a quay with piers, 53 farms outside.\nAbout 2 seconds. Nothing was placed by hand.'),
            (N('7-hill-quarter-as-grid.png'), '5. Change a part: the Hill quarter built again as a grid.\nNothing outside it moved (the trial compared every other street and building).'),
            (N('5c-town-close.png'), '6. Close in. In the app every street, house and wall is an ordinary thing: change it by hand and it stays when its part is built again (designed, not part of this trial).'),
        ], 3, 780, 517, note=TRIAL, cap_lines=4)

    if want(4):
        stack(os.path.join(out, '4-the-built-town.jpg'), 'The town the trial built, at three sizes on screen', [
            [(N('5b-town.png'), 'The town on its land: the old town inside its wall, the harbour on the bay, the Hill quarter along the slope, the castle on its knoll, farms and tracks outside.')],
            [(N('5a-town-whole-map.png'), 'From afar, on the whole 6 x 4 km map.'),
             (N('5c-town-close.png'), 'Close in: roofs lit by the map\'s one light, shadows, yards, garden trees; the church, the hall and the market drawn richer than the houses.')],
        ], note=TRIAL)

    if want(5):
        stack(os.path.join(out, '5-one-with-the-land.jpg'), 'One with the land: the ground under the town (trial, first try)', [
            [(N('6-ground-before-and-after.png'), 'Left: the land as you shaped it. Right: eased by the software under the streets, the quay, the castle and the houses, kept as a layer that can be switched off.\nIt works, but this first try is dimpled: the ground here is too coarse (5 m) for house plots. The build needs the finer ground and terraces by the row, not by the house.')],
        ], note=TRIAL)

    if want(6):
        stack(os.path.join(out, '6-looks.jpg'), 'One town, four looks (trial)', [
            [(N('8-four-looks.png'), 'The same streets and houses drawn four ways: lit roofs on the terrain, a plain plan, figure-ground, night. A look would change how a whole town is drawn; a part can have its own materials.')],
        ], note=TRIAL)

    if want(7):
        sheet(os.path.join(out, '7-valleys-by-water.jpg'), 'Valleys cut by water: the planets\' own engine on a flat map (trial)', [
            (E('s1-before-hills.png'), 'Hills as the software makes them today: soft shapes without valleys.'),
            (E('s1-after-hills.png'), 'The same hills after the water engine: ridges with branching valleys.\n12 seconds for a whole map; under a second for a brush\'s area.'),
            (E('s2-before-coast.png'), 'A coast today.'),
            (E('s2-after-coast.png'), 'After: valleys run down to the sea.\nNot good yet: gullies too even and too many, beads along some valleys, straight grooves on level ground.'),
        ], 2, 1180, 890, note='The app\'s own picture of heights worked by a trial program. Judged on one land only.', cap_lines=3)


    if want(8):
        S = lambda n: os.path.join(src, 'scale', n)
        box = (284 / 1916, 40 / 1118, 1562 / 1916, 1004 / 1118)
        sheet(os.path.join(out, '8-a-city-of-nine-million.jpg'), 'Measured today: the app as it is, holding 9.3 million buildings on 100 x 100 km', [
            (S('d-9.3M-whole.png'), 'The whole 100 km.\nThe city is a brown shade under a grid of main roads: the far view needs the drawing by size of step A4.', box),
            (S('d-9.3M-10km.png'), 'A view 10 km wide.\nRows of houses; 61 frames a second while dragging.', box),
            (S('d-9.3M-500m.png'), 'A view 500 m wide.\nSingle houses; 61 frames a second.', box),
        ], 3, 780, 588, note='A test pattern of the app\'s own bench (even rows of plain houses), not a made city. It measures size and speed only. At 11 million the project is saved and cannot be opened again.', cap_lines=4)


if __name__ == '__main__':
    main()
