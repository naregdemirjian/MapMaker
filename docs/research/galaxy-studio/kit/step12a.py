# Step 12a's sheet (D918): ragged galaxies and starbursts made in the Galaxy Studio beside three Hubble photographs (a
# ragged dwarf, a starburst, a blue compact dwarf), a few more of ours (tilted, Sm's one main arm, a spiral with a
# starburst, a lopsided spiral), and the exposure with an outer ring before and after (D917's fault).
# From renders of step12a.json (shoot.mjs; the ring's "before" rendered by the code before step 12a) and the photographs
# fetch12a.sh downloads (for this sheet only).
#   python3 -I step12a.py <renders> <before render> <out folder> <photographs folder>
import os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from step9c import PAGE, BG, INK, INK2, font, fit, head  # noqa: E402

CREDITS = ('Photographs for this sheet only (CC BY 4.0): NGC 4449 heic0711a, NASA, ESA, A. Aloisi (STScI/ESA), Hubble Heritage (STScI/AURA)-ESA/Hubble '
           'Collaboration; M82 heic0604a, NASA, ESA, Hubble Heritage Team (STScI/AURA), ack. J. Gallagher, M. Mountain, P. Puxley; I Zwicky 18 heic0716a, '
           'NASA, ESA, A. Aloisi.')


def tile(sheet, d, im, x, y, w, h, name, small=''):
    sheet.paste(fit(im.convert('RGB'), w, h), (x, y))
    d.text((x, y + h + 5), name, font=font(13, True), fill=INK)
    if small:
        d.text((x, y + h + 23), small, font=font(11), fill=INK2)


def main(renders, before, out, photos):
    os.makedirs(out, exist_ok=True)
    R = lambda n: Image.open(os.path.join(renders, n + '.png'))
    P = lambda n: Image.open(os.path.join(photos, n + '.jpg'))
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 12a: ragged galaxies and starbursts, made in the Galaxy Studio, beside real ones',
         'The Lively starts: Kind of galaxy past Sd (Sm, Im), Where stars are born, Lopsided. Ours on the left of each pair (the app\'s own 3D, '
         '10 samples); Hubble\'s on the right.')
    s, y = 290, 70
    izw = P('heic0716a').crop((300, 330, 1000, 710))
    pairs = [
        (R('a-ragged-face'), 'Ours: Ragged dwarf', 'IBm: bar off centre, new stars scattered', P('heic0711a').crop((180, 0, 1180, 825)), 'NGC 4449, Hubble', 'a ragged dwarf (IBm)'),
        (R('c-starburst-side'), 'Ours: Starburst, nearly edge on', 'as M82 is seen: burst and dust in the middle', P('heic0604a').crop((140, 120, 1140, 830)), 'M82, Hubble', 'a starburst (its red wind not built: step 14)'),
        (R('d-bcd-face'), 'Ours: Blue compact dwarf', 'a burst in a small faint body', izw, 'I Zwicky 18, Hubble', 'a blue compact dwarf'),
    ]
    x = 16
    for ours, on, os_, ph, pn, ps in pairs:
        tile(sheet, d, ours, x, y, s, s, on, os_)
        tile(sheet, d, ph, x + s + 8, y, s, s, pn, ps)
        x += 2 * s + 8 + 22
    y2 = y + s + 66
    d.text((16, y2 - 22), 'More of ours', font=font(15, True), fill=INK)
    more = [
        (R('b-ragged-tilted'), 'The ragged dwarf, tilted', 'thick, uneven, lopsided'),
        (R('i-sm'), 'The ragged dwarf at Sm', 'its one main arm hardly shows (a fault)'),
        (R('e-starburst-face'), 'The starburst from above', 'its burst and the dust round it'),
        (R('f-spiral-where0'), 'A spiral with a starburst', 'Where stars are born: the middle'),
        (R('g-spiral-lop'), 'A lopsided spiral', 'Lopsided 0.45: old light apart'),
    ]
    w2 = 262
    x = 16
    for im, n, sm in more:
        tile(sheet, d, im, x, y2, w2, w2, n, sm)
        x += w2 + 14
    # The ring's exposure, before and after (D917's fault).
    d.text((x + 6, y2 - 22), 'An outer ring: before and after', font=font(15, True), fill=INK)
    bw = (PAGE[0] - x - 16 - 8) // 2
    tile(sheet, d, Image.open(before), x + 6, y2, bw, bw, 'Before: darker', 'exposure 5.0 (without the ring 7.7)')
    tile(sheet, d, R('h-default-outer-ring'), x + 6 + bw + 8, y2, bw, bw, 'Now: as bright as without it', 'exposure 7.7')
    d.text((16, PAGE[1] - 20), CREDITS, font=font(10), fill=INK2)
    sheet.save(os.path.join(out, '1-ragged-and-starbursts-beside-photographs.jpg'), quality=90)


if __name__ == '__main__':
    main(*sys.argv[1:5])
