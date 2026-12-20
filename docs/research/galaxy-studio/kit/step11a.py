# Step 11a's sheet (D917): ringed galaxies made in the studio beside three Hubble photographs of ringed galaxies, and a
# few more of its rings (a lens-shaped galaxy's, an outer ring alone, the same galaxy without rings, three rings tilted).
# From renders of step11a.json (shoot.mjs) and the photographs fetch11a.sh downloads (for this sheet only).
#   python3 -I step11a.py <renders> <out folder> <photographs folder>
import os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from step9c import PAGE, BG, INK, INK2, font, fit, head  # noqa: E402

CREDITS = ('Photographs for this sheet only (CC BY 4.0): NGC 1512 heic1712a, ESA/Hubble, NASA; NGC 1433 potw1427a, ESA/Hubble & NASA, '
           'acknowledgement D. Calzetti (UMass) and the LEGUS Team; MCG+07-07-072 potw2433a, ESA/Hubble & NASA, I. Chilingarian.')


def tile(sheet, d, im, x, y, s, name, small=''):
    sheet.paste(fit(im.convert('RGB'), s, s), (x, y))
    d.text((x, y + s + 5), name, font=font(13, True), fill=INK)
    if small:
        d.text((x, y + s + 23), small, font=font(11), fill=INK2)


def main(renders, out, photos):
    os.makedirs(out, exist_ok=True)
    R = lambda n: Image.open(os.path.join(renders, n + '.png'))
    P = lambda n: Image.open(os.path.join(photos, n + '.jpg'))
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 11a: rings, made in the Galaxy Studio, beside real ringed galaxies',
         'Extras › Ring: a nuclear ring round the heart, an inner ring round the bar, an outer ring far out, each placed by the bar\'s length (L25). '
         'Ours on the left of each pair (the app\'s own 3D, 10 samples); Hubble\'s on the right.')
    s, y = 300, 70
    n1512 = P('heic1712a').crop((0, 0, 560, 468))
    pairs = [
        (R('a-ngc1512-like'), 'Ours: inner and nuclear ring, tilted', 'a barred spiral (SB(r)ab), two arms', n1512, 'NGC 1512, Hubble', 'inner ring round the bar, nuclear ring'),
        (R('b-ngc1433-like-close'), 'Ours: the same, close in', 'the bar inside its ring, the nuclear ring', P('potw1427a').crop((140, 0, 1233, 1093)), 'NGC 1433, Hubble', 'close in: the nuclear ring, the bar\'s lanes'),
        (R('c-s0a-inner-outer'), 'Ours: inner and outer ring', 'big middle, few new stars ((R)SB(r)0/a)', P('potw2433a').crop((330, 80, 950, 700)), 'MCG+07-07-072, Hubble', 'a bar inside a ring of arms'),
    ]
    x = 16
    for ours, on, os_, ph, pn, ps in pairs:
        tile(sheet, d, ours, x, y, s, on, os_)
        tile(sheet, d, ph, x + s + 8, y, s, pn, ps)
        x += 2 * s + 8 + 26
    y2 = y + s + 64
    d.text((16, y2 - 22), 'More of ours', font=font(15, True), fill=INK)
    more = [
        (R('d-lens-inner-outer'), 'A lens-shaped galaxy (SB0) with two rings', 'its rings old light, a few new stars of their own'),
        (R('e-default-outer'), 'The default spiral with an outer ring', 'far out, about 2.2 times the bar, across it'),
        (R('f-default-none'), 'The same spiral without rings', 'as before: a galaxy without rings is unchanged'),
        (R('g-three-tilted'), 'Three rings, tilted', 'nuclear, inner and outer: (R)SB(r)bc'),
    ]
    x = 16
    for im, n, sm in more:
        tile(sheet, d, im, x, y2, s, n, sm)
        x += s + 26
    d.text((x + 4, y2 + 4), 'Not built in 11a (the user\'s trim):', font=font(13, True), fill=INK)
    for i, t in enumerate(['tilted and polar rings (step 13 left them out),', 'collision rings like the Cartwheel,', 'rings round a smooth core like Hoag\'s Object,', 'suggested cards ("bars often have a ring…").',
                           '', 'Rings carry no star systems yet:', 'adding one moves no star system.', 'Arms still start at the bar\'s ends,', 'not evenly round an inner ring.']):
        d.text((x + 4, y2 + 26 + 18 * i), t, font=font(12), fill=INK2)
    f = font(10)
    d.text((16, PAGE[1] - 20), CREDITS, font=f, fill=INK2)
    sheet.save(os.path.join(out, '1-rings-beside-photographs.jpg'), quality=90)


if __name__ == '__main__':
    main(*sys.argv[1:4])
