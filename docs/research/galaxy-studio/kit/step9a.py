# Step 9a's pictures (D915): the new way of drawing arms, before and after, beside photographs. Two pages at the user's
# screen size: the faults it mends (dashed blue clouds, Sa's rings of knots, straight dust strokes close in) and the new
# arms (fleecy, branching, angular). Renders by shoot.mjs from the code before and after (the same jobs).
#   python3 -I step9a.py <before renders> <after renders> <out folder>
import os, sys
from PIL import Image, ImageDraw, ImageFont

KIT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(KIT, '..', '..', '..', '..'))
PAGE = (1916, 1118)
BG, INK, INK2, OK = (11, 11, 11), (239, 239, 239), (156, 156, 156), (140, 210, 150)


def font(size, bold=False):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default()


def fit(im, w, h):
    """A picture made to fill w by h, cut from its middle (never made larger than needed)."""
    s = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * s)), max(h, round(im.height * s))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def tile(sheet, d, im, x, y, w, h, name, small, mark=None):
    sheet.paste(fit(im.convert('RGB'), w, h), (x, y))
    d.text((x, y + h + 5), name, font=font(14, True), fill=mark or INK)
    if small:
        d.text((x, y + h + 23), small, font=font(11), fill=INK2)


def page1(before, after, out):
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    d.text((16, 10), 'Step 9a: the new way of drawing arms, before and after, beside real photographs', font=font(19, True), fill=INK)
    d.text((16, 36), 'Drawn by the app from straight above (800 px, 8 samples), the same galaxy before and after. Each row one fault the part mends.', font=font(13), fill=INK2)
    B = lambda n: Image.open(os.path.join(before, n + '.png'))
    A = lambda n: Image.open(os.path.join(after, n + '.png'))
    ref = lambda f: Image.open(os.path.join(ROOT, f))
    S, y = 300, 64
    # Row 1: blue clouds as dashes.
    d.text((16, y), '1. Blue star clouds that read as dashes, between the arms and along them', font=font(15, True), fill=INK)
    y += 24
    row = [(B('default'), 'Before: the default spiral', 'clouds and strings drawn out like dashes'), (A('default'), 'After', 'round, ragged clouds; loose patches between the arms', OK),
           (B('m51'), 'Before: Two bold arms', 'dashes strewn between the arms'), (A('m51'), 'After', 'patches, fewer; the arms clearer', OK),
           (ref('docs/research/galaxy-studio/kit/refs/heic0506a.jpg'), 'M51, Hubble', 'heic0506a · NASA, ESA, S. Beckwith, Hubble Heritage')]
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (S + 80), y, S + 60, S, t[1], t[2], t[3] if len(t) > 3 else None)
    y += S + 52
    # Row 2: Sa and Sab.
    d.text((16, y), '2. Big-middled spirals (Sa, Sab): rings of blue knots where real ones have smooth, faint arms', font=font(15, True), fill=INK)
    y += 24
    row = [(B('sa'), 'Before: kind Sa', 'rings of knots and blue dashes'), (A('sa'), 'After', 'smooth faint arms in old light, few knots', OK),
           (B('sab'), 'Before: kind Sab', ''), (A('sab'), 'After', 'fewer, fainter knots; the arms smooth', OK),
           (ref('data/galaxies/m81.jpg'), 'M81 (Sab), Hubble', 'heic0710a · NASA, ESA, Hubble Heritage')]
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (S + 80), y, S + 60, S, t[1], t[2], t[3] if len(t) > 3 else None)
    y += S + 52
    # Row 3: close in.
    d.text((16, y), '3. Close in, 6 light-years a pixel: dust drawn as straight strokes', font=font(15, True), fill=INK)
    y += 24
    one = Image.open(os.path.join(ROOT, 'docs/research/galaxy-studio/step-5c/4-one-to-one-M51.jpg')).crop((966, 86, 1900, 386))
    W3, H3 = 600, 190
    for i, (im, name, small, mark) in enumerate([(B('onetoone-M51-arm'), 'Before: an arm, one pixel to one', 'long straight strokes of even width', None),
                                                (A('onetoone-M51-arm'), 'After', 'the thin filaments wander and break into patches', OK),
                                                (one, 'M51, Hubble, one pixel to one', 'heic0506a at full size (as in step 5c\'s sheet)', None)]):
        tile(sheet, d, im, 16 + i * (W3 + 30), y, W3, H3, name, small, mark)
    d.text((16, PAGE[1] - 22), 'Photographs for this sheet only: M51 heic0506a, NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA) (CC BY 4.0); M81 heic0710a, NASA, ESA and the Hubble Heritage Team (STScI/AURA), acknowledgment A. Zezas and J. Huchra (CfA) (CC BY 4.0).', font=font(11), fill=INK2)
    sheet.save(os.path.join(out, '1-faults-before-after-beside-photographs.jpg'), quality=90)


def page2(before, after, out):
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    d.text((16, 10), 'Step 9a: fleecy, branching and angular arms, beside real photographs', font=font(19, True), fill=INK)
    d.text((16, 36), 'New in the studio\'s Arms step: Tidy or fleecy; in More settings Branching, and under Odd shapes Arm shape and Corners per turn. Two new starts: Fleecy and Square spiral.', font=font(13), fill=INK2)
    B = lambda n: Image.open(os.path.join(before, n + '.png'))
    A = lambda n: Image.open(os.path.join(after, n + '.png'))
    ref = lambda f: Image.open(os.path.join(ROOT, f))
    S, y = 330, 70
    row = [(A('fleecy'), 'Fleecy (the new start)', 'many short pieces of arm, dust in patches'),
           (ref('docs/research/galaxy-studio/kit/refs/opo9925a.jpg'), 'NGC 4414, Hubble', 'opo9925a: Hubble Heritage Team (AURA/STScI/NASA/ESA)'),
           (B('branch'), 'Many arms (M101 start), before 9a', 'the old drawing: dashes between the arms'), (A('branch'), 'The same with Branching', 'branches leave the arms\' outer side, more open'),
           (ref('docs/research/galaxy-studio/kit/refs/heic0602a.jpg'), 'M101, Hubble', 'heic0602a: ESA & NASA; K.D. Kuntz et al. (CC BY 4.0)')]
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (S + 50), y, S + 30, S, t[1], t[2])
    y += S + 60
    row = [(A('square'), 'Square spiral (the new start)', 'four corners a turn: not seen in nature'),
           (A('hex-branch'), 'Six corners, a little angular, branching', 'the default spiral with Arm shape 0.6, Branching 0.6'),
           (B('smooth'), 'Smooth and round, before', ''), (A('smooth'), 'After: the same, pixel for pixel', 'smooth and lens-shaped galaxies do not change'),
           (A('lens'), 'Lens-shaped, after', 'drawn as before: the same, pixel for pixel')]
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (S + 50), y, S + 30, S, t[1], t[2])
    d.text((16, PAGE[1] - 22), 'Photographs for this sheet only: NGC 4414 opo9925a, Hubble Heritage Team (AURA/STScI/NASA/ESA); M101 heic0602a, European Space Agency & NASA, acknowledgements K.D. Kuntz, F. Bresolin, J. Trauger, J. Mould, Y.-H. Chu, D. De Martin, CFHT, NOAO (CC BY 4.0).', font=font(11), fill=INK2)
    sheet.save(os.path.join(out, '2-new-arms-beside-photographs.jpg'), quality=90)


if __name__ == '__main__':
    before, after, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    page1(before, after, out)
    page2(before, after, out)
