# Step 13a's sheets (D919): the side view before and after, beside Hubble's NGC 891 and NGC 4013 (refs/edge/, kept for
# the kit), and the starts and kinds seen from the side. From renders of step13a.json by the code before step 13a and
# after it (shoot.mjs; `step13a-after.json` adds the new starts, the Sombrero at 6° and NGC 4013's start tilted).
#   python3 -I step13a.py <before renders> <after renders> <out folder>
import os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from step9c import PAGE, BG, INK, INK2, font, fit, head  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
CREDITS = ('Photographs: NGC 891 potw1220a, ESA/Hubble & NASA, ack. Nick Rose (CC BY 4.0); NGC 4013 opo0107a, NASA/ESA and The Hubble Heritage '
           'Team (STScI/AURA); NGC 5866 opo0624a, NASA, ESA, Hubble Heritage Team; M104 opo0328a, NASA/ESA, Hubble Heritage Team. Turned level and cut.')


def level(name, angle, dy, w=1.0):
    """A Hubble photograph seen edge on, turned so that its disc lies level, cut to its middle (dy: up or down, a share of the cut)."""
    im = Image.open(os.path.join(HERE, 'refs', 'edge', name + '.jpg')).convert('RGB').rotate(angle, resample=Image.BICUBIC)
    W, H = im.size
    cw = int(W * 0.72 * w); ch = int(cw * 0.36); y0 = (H - ch) // 2 + int(dy * ch)
    return im.crop(((W - cw) // 2, y0, (W - cw) // 2 + cw, y0 + ch))


def tile(sheet, d, im, x, y, w, h, name, small=''):
    sheet.paste(fit(im.convert('RGB'), w, h), (x, y))
    d.text((x, y + h + 4), name, font=font(13, True), fill=INK)
    if small:
        d.text((x, y + h + 21), small, font=font(11), fill=INK2)


def main(before, after, out):
    os.makedirs(out, exist_ok=True)
    B = lambda n: Image.open(os.path.join(before, n + '.png'))
    A = lambda n: Image.open(os.path.join(after, n + '.png'))
    G = lambda n: Image.open(os.path.join(HERE, '..', '..', '..', '..', 'data', 'galaxies', n + '.jpg'))
    n891, n4013 = level('potw1220a', -44, -0.33), level('opo0107a', 38, -0.2)
    # Page 1: before and after, beside the two photographs.
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 13a: galaxies seen from the side, before and after, beside Hubble\'s NGC 891 and NGC 4013',
         'Our default spiral from the side (the app\'s own 3D, 12 and 24 samples). New for every spiral: threads of dust rising from the lane. '
         'Studio settings for warps, flares, thick discs and peanut middles; nothing changes in a galaxy until they are set.')
    w, h, x0, x1 = 934, 300, 16, 16 + 934 + 16
    y = 64
    tile(sheet, d, n891, x0, y, w, h, 'NGC 891, Hubble (part of the disc)', 'threads of dust rise from the lane; a thick soft disc round it')
    tile(sheet, d, n4013, x1, y, w, h, 'NGC 4013, Hubble (part of the disc)', 'its middle a peanut; its edges bend (seen in deep pictures)')
    y += h + 46
    tile(sheet, d, B('a-default-side'), x0, y, w, h, 'Before: the default spiral from the side', 'a smooth slab with a straight lane')
    tile(sheet, d, A('a-default-side'), x1, y, w, h, 'Now: the same galaxy', 'threads of dust above and below the lane (Dust above the plane: 0.35)')
    y += h + 46
    tile(sheet, d, B('b-default-close'), x0, y, w, h, 'Before: closer in', 'the lane\'s edges straight')
    tile(sheet, d, A('b-default-close'), x1, y, w, h, 'Now: closer in', 'dark threads leaning up from the lane, as in NGC 891 (smoother than Hubble\'s)')
    d.text((16, PAGE[1] - 20), CREDITS, font=font(10), fill=INK2)
    sheet.save(os.path.join(out, '1-side-view-before-and-after-beside-photographs.jpg'), quality=90)
    # Page 2: the new starts and the kinds seen from the side.
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 13a: the new starts seen from the side, and the faults of step 8a mended',
         'Dusty, from the side (like NGC 891) and Peanut middle, bent edges (like NGC 4013); the lens-shaped galaxy\'s lane; the Sombrero seen 6° above its plane; the Milky Way.')
    w, h = 620, 210
    cols = [16, 16 + w + 16, 16 + 2 * (w + 16)]
    y = 64
    tile(sheet, d, A('d-ngc891-side'), cols[0], y, w, h, 'Ours: Dusty, from the side', 'Dust above the plane 1, thick disc 30 %, star birth 1.3')
    tile(sheet, d, A('d2-ngc891-close'), cols[1], y, w, h, 'The same, closer in', 'threads up to a few thousand light-years')
    tile(sheet, d, G('ngc891'), cols[2], y, w, h, 'NGC 891, Hubble (its twin in What it is)', '')
    y += h + 44
    tile(sheet, d, A('e-ngc4013-side'), cols[0], y, w, h, 'Ours: Peanut middle, bent edges', 'Boxy 1 (a peanut), Bent edges 4°: an S')
    tile(sheet, d, A('e2-ngc4013-close'), cols[1], y, w, h, 'The same, closer in', 'the bar puffed into two lobes above and below')
    tile(sheet, d, A('i-warp-tilted'), cols[2], y, w, h, 'The same, tilted 18°', 'the bent edges seen at a slant; star systems ride them')
    y += h + 44
    half = (w - 8) // 2
    tile(sheet, d, B('g-lens-side'), cols[0], y, half, h, 'Lens-shaped before', 'lane faint (a fault)')
    tile(sheet, d, A('g-lens-side'), cols[0] + half + 8, y, half, h, 'Now', 'lane as dark as NGC 5866\'s')
    tile(sheet, d, G('ngc5866'), cols[1], y, half, h, 'NGC 5866, Hubble', '')
    tile(sheet, d, B('h-sombrero'), cols[1] + half + 8, y, half, h, 'Sombrero before', 'exactly edge on (a fault)')
    tile(sheet, d, A('h2-sombrero-6'), cols[2], y, half, h, 'Now: 6° above its plane', 'as M104; its middle too small (a fault)')
    tile(sheet, d, G('m104'), cols[2] + half + 8, y, half, h, 'M104, Hubble', '')
    y += h + 44
    tile(sheet, d, B('c-milkyway-side'), cols[0], y, w, h - 30, 'The Milky Way from the side, before', '')
    tile(sheet, d, A('c-milkyway-side'), cols[1], y, w, h - 30, 'Now: threads of dust above the lane', 'its shape, star systems and names unchanged')
    tile(sheet, d, A('j-default-tilted'), cols[2], y, w, h - 30, 'The default spiral tilted 28°, now', 'tilted views hardly change')
    d.text((16, PAGE[1] - 20), CREDITS, font=font(10), fill=INK2)
    sheet.save(os.path.join(out, '2-starts-and-kinds-from-the-side.jpg'), quality=90)


if __name__ == '__main__':
    main(*sys.argv[1:4])
