# Step 14a's sheets (D920): round the galaxy, before and after, beside photographs (the faint outskirts of a smooth giant,
# NGC 1132; the Sombrero, M104; the faint dwarf, the Fornax dwarf; the faint wide galaxy, NGC 1052-DF2), and the new
# parts on their own (the glow round a spiral, the little galaxies, the star clusters, the ghostly giant). From renders of
# the code before step 14a (D919's commit) and after it (shoot.mjs: step14a.json, step14a-after.json).
#   python3 -I step14a.py <before renders> <after renders> <out folder>
import os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from step9c import PAGE, BG, INK, INK2, font, fit, head  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
CREDITS = ('Photographs: NGC 1132 heic0804a, NASA, ESA, Hubble Heritage (STScI/AURA)-ESA/Hubble, ack. M. West (CC BY 4.0); M104 opo0328a, '
           'NASA/ESA, Hubble Heritage Team (STScI/AURA); the Fornax dwarf eso1007a, ESO/Digitized Sky Survey 2 (CC BY 4.0); NGC 1052-DF2 '
           'heic1806a, NASA, ESA, P. van Dokkum (Yale University) (CC BY 4.0). Cut to the middle.')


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
    w, h = 620, 300
    cols = [16, 16 + w + 16, 16 + 2 * (w + 16)]
    # Page 1: the faint outskirts and the Sombrero, before and after, beside photographs.
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 14a: round the galaxy, before and after, beside photographs',
             'The app\'s own 3D, 10 samples. A smooth galaxy\'s glow now fades out far past its body; the Sombrero\'s middle and halo stand above and below its lane. '
             'A galaxy without the new settings looks as before.')
    y = 64
    tile(sheet, d, B('b-giant'), cols[0], y, w, h, 'Before: Giant with a soft glow', 'its glow ended close round its body (a fault of step 8a)')
    tile(sheet, d, A('b-giant'), cols[1], y, w, h, 'Now: the same start', 'the kind works out a wide glow round smooth galaxies (twice as bright, three radii)')
    tile(sheet, d, G('ngc1132'), cols[2], y, w, h, 'NGC 1132, Hubble', 'a giant smooth galaxy: its glow fades slowly far out')
    y += h + 46
    tile(sheet, d, B('c-sombrero'), cols[0], y, w, h, 'Before: the Sombrero, 6° above its plane', 'its middle too small: the disc covered it (a fault of step 13a)')
    tile(sheet, d, A('c-sombrero'), cols[1], y, w, h, 'Now: the same start', 'its disc dimmer (How faint 23), a bright wide glow round it (4 ×, 2.5 radii)')
    tile(sheet, d, G('m104'), cols[2], y, w, h, 'M104, Hubble', 'a huge bright middle and halo above and below the lane')
    y += h + 46
    tile(sheet, d, A('a-default'), cols[0], y, w, h - 40, 'The default spiral, as before', 'its faint halo hardly seen, as round most spirals')
    tile(sheet, d, A('a2-default-halo'), cols[1], y, w, h - 40, 'With Faint glow round it 4 × and Its size 3 radii', 'a soft glow of old stars round the whole galaxy')
    d.text((cols[2], y + 6), 'Not changed: the 18 kept stills', font=font(13, True), fill=INK)
    d.text((cols[2], y + 26), 'Every galaxy without the new settings is drawn as before:', font=font(12), fill=INK2)
    d.text((cols[2], y + 44), 'the browser check\'s stills are identical.', font=font(12), fill=INK2)
    d.text((16, PAGE[1] - 20), CREDITS, font=font(10), fill=INK2)
    sheet.save(os.path.join(out, '1-before-and-after-beside-photographs.jpg'), quality=90)
    # Page 2: the faint starts and the new parts.
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 14a: the faint starts beside their photographs, and the new parts on their own',
             'Faint dwarf (like the Fornax dwarf), Faint and wide (like NGC 1052-DF2), Ghostly giant (like Malin 1: no photograph free to show); little galaxies; star clusters.')
    y = 64
    tile(sheet, d, A('d-fornax'), cols[0], y, w, h, 'Ours: Faint dwarf', 'How faint 24, a soft smooth body, 6 star clusters')
    tile(sheet, d, G('fornax'), cols[1], y, w, h, 'The Fornax dwarf (from the ground)', 'its stars resolved: a grainy swarm')
    tile(sheet, d, A('f-malin1'), cols[2], y, w, h, 'Ours: Ghostly giant (Malin 1)', 'How faint 25.5: a bright middle in a ghostly disc 650,000 ly across')
    y += h + 46
    tile(sheet, d, A('e-df2'), cols[0], y, w, h, 'Ours: Faint and wide', 'How faint 25, 12 bright star clusters')
    tile(sheet, d, G('df2'), cols[1], y, w, h, 'NGC 1052-DF2, Hubble', 'nearly see-through, its clusters bright')
    tile(sheet, d, A('g-little'), cols[2], y, w, h, 'Little galaxies round the default spiral, from afar', 'the card\'s 8 (some out of the frame): smooth dwarfs and ragged blue ones')
    y += h + 46
    tile(sheet, d, A('h-clusters'), cols[0], y, w, h - 40, 'Star clusters round the giant: its outskirts close in', '6,000: faint points in its glow (from afar lost in it, as in photographs from the ground)')
    d.text((16, PAGE[1] - 20), CREDITS, font=font(10), fill=INK2)
    sheet.save(os.path.join(out, '2-faint-starts-and-new-parts.jpg'), quality=90)


if __name__ == '__main__':
    main(*sys.argv[1:4])
