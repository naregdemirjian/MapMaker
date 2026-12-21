# Step 16a's sheets (D921): strokes painted with the brushes. Page 1: painted arms with knots and lanes on a lens-shaped
# galaxy (no arms of its own), before and after, from above, tilted, close in and from the side. Page 2: strokes stay
# where painted when the galaxy changes, and look the same at every size. From step16a.ts's renders.
#   python3 -I step16a.py <renders> <out folder>
import os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from step9c import PAGE, BG, INK, INK2, font, fit, head  # noqa: E402


def tile(sheet, d, im, x, y, w, h, name, small='', resample=None):
    im = im.convert('RGB')
    sheet.paste(im.resize((w, h), resample) if resample is not None else fit(im, w, h), (x, y))
    d.text((x, y + h + 4), name, font=font(13, True), fill=INK)
    if small:
        d.text((x, y + h + 21), small, font=font(11), fill=INK2)


def main(src, out):
    os.makedirs(out, exist_ok=True)
    R = lambda n: Image.open(os.path.join(src, n + '.png'))
    w, h = 620, 410
    cols, rows = [16, 652, 1288], [66, 66 + h + 52]
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 16a: painted arms with knots and lanes',
         'The app\'s own 3D, 14 samples. A lens-shaped galaxy (no arms of its own); painted: two strokes of Star birth (2,600 light-years across), a lane of Dust along the inner edge of each (900), a pink Tint over part of one.')
    tile(sheet, d, R('lens-bare-above'), cols[0], rows[0], w, h, 'Before: the lens-shaped start, from above')
    tile(sheet, d, R('lens-arms-above'), cols[1], rows[0], w, h, 'Painted: two arms of star birth, lanes, a tint', 'knots of blue groups with pink glowing regions, uneven along the arm')
    tile(sheet, d, R('lens-arms-tilted'), cols[2], rows[0], w, h, 'Painted, tilted')
    tile(sheet, d, R('lens-bare-tilted'), cols[0], rows[1], w, h, 'Before, tilted')
    tile(sheet, d, R('lens-arms-close'), cols[1], rows[1], w, h, 'Painted, close in', 'groups and clusters, pink regions; the lane along the arm\'s inner edge')
    tile(sheet, d, R('lens-arms-side'), cols[2], rows[1], w, h, 'Painted, nearly from the side', 'the strokes lie in the disc\'s plane')
    sheet.save(os.path.join(out, '1-painted-arms-with-knots-and-lanes.jpg'), quality=90)

    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 16a: strokes stay where painted, and look the same at every size',
         'The studio\'s default spiral with one stroke of each kind but Old light and Clear dust (out of view here): star birth, its lane, stars, a teal tint. Then the same strokes with the arms wound open.')
    tile(sheet, d, R('spiral-bare-above'), cols[0], rows[0], w, h, 'The default spiral, no strokes')
    tile(sheet, d, R('spiral-six-above'), cols[1], rows[0], w, h, 'Painted (winding 14°)', 'painted arms blend with its own; the tint stands out')
    tile(sheet, d, R('spiral-six-wound'), cols[2], rows[0], w, h, 'The same strokes, the arms wound open (30°)', 'the strokes and their knots where they were painted')
    tile(sheet, d, R('size-small'), cols[0], rows[1], w, h, 'Drawn 240 × 160, shown enlarged', 'the same strokes, knots and lanes', Image.NEAREST)
    tile(sheet, d, R('size-big'), cols[1], rows[1], w, h, 'Drawn 960 × 640, shown smaller', 'the browser check, where the strokes are: halved, 3.7 levels in 255 from one drawn small; the strokes 32', Image.LANCZOS)
    tile(sheet, d, R('spiral-six-close-birth'), cols[2], rows[1], w, h, 'The painted star birth on the spiral, close in')
    sheet.save(os.path.join(out, '2-strokes-stay-and-same-at-every-size.jpg'), quality=90)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
