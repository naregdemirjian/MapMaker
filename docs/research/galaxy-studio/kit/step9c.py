# Step 9c's pictures (D916): older galaxies before and after their new look (look 5 on their own shapes), beside
# photographs; the small faults of 9a mended; start-92 (names near the Sun on the Milky Way's first view). Pages at the
# user's screen size, from renders of the code before and after (shoot.mjs, the same jobs) and two screenshots.
#   python3 -I step9c.py <before renders> <after renders> <out folder> [<first view before.png> <first view after.png>]
import os, sys
from PIL import Image, ImageDraw, ImageFont

KIT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(KIT, '..', '..', '..', '..'))
PAGE = (1916, 1118)
BG, INK, INK2, OK, WARN = (11, 11, 11), (239, 239, 239), (156, 156, 156), (140, 210, 150), (230, 190, 120)
PHOTOS = {
    'm51': ('docs/research/galaxy-studio/kit/refs/heic0506a.jpg', 'M51, Hubble', 'heic0506a · NASA, ESA, S. Beckwith, Hubble Heritage'),
    'm101': ('docs/research/galaxy-studio/kit/refs/heic0602a.jpg', 'M101, Hubble', 'heic0602a · ESA & NASA, K.D. Kuntz et al.'),
    'ngc1300': ('docs/research/galaxy-studio/kit/refs/opo0501a.jpg', 'NGC 1300, Hubble', 'opo0501a · NASA, ESA, Hubble Heritage'),
    'ngc4414': ('docs/research/galaxy-studio/kit/refs/opo9925a.jpg', 'NGC 4414, Hubble', 'opo9925a · Hubble Heritage Team'),
    'm81': ('data/galaxies/m81.jpg', 'M81 (Sab), Hubble', 'heic0710a · NASA, ESA, Hubble Heritage'),
}
CREDITS = ('Photographs for this sheet only: M51 heic0506a, NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA) (CC BY 4.0); '
           'M101 heic0602a, European Space Agency & NASA, acknowledgements K.D. Kuntz, F. Bresolin, J. Trauger, J. Mould, Y.-H. Chu, D. De Martin, CFHT, NOAO (CC BY 4.0); '
           'NGC 1300 opo0501a and NGC 4414 opo9925a, Hubble Heritage (NASA/STScI); M81 heic0710a, NASA, ESA and the Hubble Heritage Team (CC BY 4.0).')


def font(size, bold=False):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            pass
    return ImageFont.load_default()


def fit(im, w, h):
    """A picture made to fill w by h, cut from its middle."""
    s = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * s)), max(h, round(im.height * s))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def tile(sheet, d, im, x, y, w, h, name, small='', mark=None):
    sheet.paste(fit(im.convert('RGB'), w, h), (x, y))
    d.text((x, y + h + 4), name, font=font(13, True), fill=mark or INK)
    if small:
        d.text((x, y + h + 21), small, font=font(11), fill=INK2)


def head(d, title, line):
    d.text((16, 10), title, font=font(19, True), fill=INK)
    d.text((16, 36), line, font=font(13), fill=INK2)


def credits(d):
    # (Two lines: cut where the first would run past the page.)
    f, words, line, lines = font(10), CREDITS.split(' '), '', []
    for w in words:
        if d.textlength(line + ' ' + w, font=f) > PAGE[0] - 32 and line:
            lines.append(line)
            line = w
        else:
            line = (line + ' ' + w).strip()
    lines.append(line)
    for i, t in enumerate(lines):
        d.text((16, PAGE[1] - 14 * (len(lines) - i) - 6), t, font=f, fill=INK2)


def photo(key):
    f, name, small = PHOTOS[key]
    return Image.open(os.path.join(ROOT, f)), name, small


def page1(B, A, out):
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, 'Step 9c: the Milky Way before and after its new look, beside real spirals',
         "Its own arms (Reid's), bar, middle, places and star systems kept; only the drawing changes: the new way of drawing arms (look 5): star clouds along its arms, the dust they place, colours from star ages, the Hubble-like camera.")
    w, h, pw, y = 720, 390, 420, 64
    for view, said, key in (('above', 'From above', 'ngc1300'), ('tilted', 'Tilted, as the map first shows it', 'm101')):
        d.text((16, y), said, font=font(15, True), fill=INK)
        y += 22
        tile(sheet, d, B(f'older-milkyway-{view}'), 16, y, w, h, 'Before (look 1)', 'as the app drew it until now')
        tile(sheet, d, A(f'older-milkyway-{view}'), 16 + w + 12, y, w, h, 'After (look 5)', 'star clouds in chains on its arms, dust lanes, the far side\'s painted arms too', OK)
        im, name, small = photo(key)
        tile(sheet, d, im, 16 + 2 * (w + 12), y, pw, h, name, small)
        y += h + 48
    credits(d)
    sheet.save(os.path.join(out, '1-older-milky-way.jpg'), quality=92, subsampling=0)


CUSTOM = [('own-default', 'The default: 4 arms, winding 14°, a bar'), ('own-two-arms', '2 arms, winding 14°, no bar'),
          ('own-two-tight-bar', '2 arms wound tight (8°), a bar'), ('own-two-open', '2 arms, open (26°)'),
          ('own-six-arms', '6 arms, winding 16°'), ('own-one-arm', 'One arm, winding 18°'),
          ('own-eight-open-bar', '8 arms, open (30°), a bar'), ('own-four-round', '4 arms nearly round (5°)')]


def page2(B, A, out):
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, "Step 9c: galaxies of one's own made before the studio, tilted: before and after their new look, beside photographs",
         'Each keeps its arms, bar, middle, star systems and names; drawn as look 5 on its own shape. Kept photograph-like renders are not redrawn.')
    w, h, gap, cg = 343, 200, 6, 30
    for i, (name, said) in enumerate(CUSTOM):
        col, row = i % 2, i // 2
        x, y = 16 + col * (2 * w + gap + cg), 62 + row * (h + 46)
        d.text((x, y), said, font=font(13, True), fill=INK)
        tile(sheet, d, B(f'older-{name}-tilted'), x, y + 20, w, h, 'Before (look 1)')
        tile(sheet, d, A(f'older-{name}-tilted'), x + w + gap, y + 20, w, h, 'After (look 5)', mark=OK)
    x0 = 16 + 2 * (2 * w + gap + cg)
    for i, key in enumerate(('m51', 'm101', 'ngc1300', 'ngc4414')):
        im, name, small = photo(key)
        tile(sheet, d, im, x0, 82 + i * (h + 46), PAGE[0] - x0 - 16, h, name)
    credits(d)
    sheet.save(os.path.join(out, '2-older-custom.jpg'), quality=92, subsampling=0)


def page3(B, A, out):
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, "Step 9c: the studio's galaxies made at steps 4b and 5a; two of 9a's faults; smooth and lens-shaped galaxies",
         'Galaxies made in the studio on 18 and 19 December (looks 2 and 3) take the new look too; Fleecy mended beside NGC 4414; Sa looked at again beside M81.')
    W, H, y = 368, 270, 64
    d.text((16, y), "1. The studio's galaxies made at steps 4b and 5a, tilted", font=font(15, True), fill=INK)
    y += 22
    row = [(B('older-studio-default-look2-tilted'), 'Made at 4b: before (look 2)', 'star clouds, no dust lanes'),
           (A('older-studio-default-look2-tilted'), 'After (look 5)', 'its own shape, the new arms', OK),
           (B('older-studio-default-look3-tilted'), 'Made at 5a: before (look 3)', 'dust placed, colours from ages'),
           (A('older-studio-default-look3-tilted'), 'After (look 5)', 'the camera, round clouds, bent dust', OK),
           (*photo('m51'),)]
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (W + 10), y, W, int(H * 0.72), t[1], t[2], t[3] if len(t) > 3 else None)
    y += int(H * 0.72) + 52
    d.text((16, y), "2. 9a's faults: Fleecy bluer and less dusty than NGC 4414 (mended); Sa a little foggy beside M81 (looked at, left)", font=font(15, True), fill=INK)
    y += 22
    row = [(B('trial-fleecy'), 'Fleecy, before', 'blue knots everywhere, little dust'),
           (A('trial-fleecy'), 'Fleecy, after', 'less star birth (0.5), dust deeper', OK),
           (*photo('ngc4414'),),
           (A('trial-sa'), 'Sa, as before', 'four arms wound at 5° overlap into one haze', WARN),
           (*photo('m81'),)]
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (W + 10), y, W, H, t[1], t[2], t[3] if len(t) > 3 else None)
    y += H + 52
    d.text((16, y), '3. Smooth and lens-shaped galaxies (step 8a): drawn as before', font=font(15, True), fill=INK)
    y += 22
    same = lambda n: 'the same, pixel for pixel' if B(n).convert('RGB').tobytes() == A(n).convert('RGB').tobytes() else 'changed'
    row = [(B('smooth-smooth'), 'Smooth and round, before', ''), (A('smooth-smooth'), 'After', same('smooth-smooth'), OK),
           (B('smooth-lens'), 'Lens-shaped, before', ''), (A('smooth-lens'), 'After', same('smooth-lens'), OK)]
    h3 = PAGE[1] - y - 80
    for i, t in enumerate(row):
        tile(sheet, d, t[0], 16 + i * (W + 10), y, W, h3, t[1], t[2], t[3] if len(t) > 3 else None)
    credits(d)
    sheet.save(os.path.join(out, '3-older-studio-and-9a-faults.jpg'), quality=92, subsampling=0)


def page4(before, after, out):
    """start-92: the Milky Way's first view, its names near the Sun, before and after (a piece at one pixel to one, and whole)."""
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    head(d, "start-92: names near the Sun on the Milky Way's first view, before and after",
         "Before: the arms' names ran through the crowd of places round the Sun and the Sun's own name was left out. After: each arm's name slides along its arm clear of the places; the Sun is named.")
    b, a = Image.open(before).convert('RGB'), Image.open(after).convert('RGB')
    box = (520, 330, 1000, 600)
    cw, ch = 940, int(940 * (box[3] - box[1]) / (box[2] - box[0]))
    tile(sheet, d, b.crop(box).resize((cw, ch), Image.LANCZOS), 16, 64, cw, ch, 'Before: near the Sun, twice the size', '')
    tile(sheet, d, a.crop(box).resize((cw, ch), Image.LANCZOS), 16 + cw + 4, 64, cw, ch, 'After', '', OK)
    y = 64 + ch + 30
    # (The map's area of the screen, whole, made smaller to fit.)
    area = (234, 58, 1562, 898)
    hh = PAGE[1] - y - 40
    ww = int(hh * (area[2] - area[0]) / (area[3] - area[1]))
    for k, (im, said, mark) in enumerate(((b, 'Before: the map\'s first view, whole', None), (a, 'After', OK))):
        x = 16 + k * (PAGE[0] - 32) // 2
        sheet.paste(im.crop(area).resize((ww, hh), Image.LANCZOS), (x, y))
        d.text((x, y + hh + 4), said, font=font(13, True), fill=mark or INK)
    sheet.save(os.path.join(out, '4-milky-way-names-near-the-sun.jpg'), quality=92, subsampling=0)


def main(before, after, out, first=None):
    os.makedirs(out, exist_ok=True)
    B = lambda n: Image.open(os.path.join(before, n + '.png'))
    A = lambda n: Image.open(os.path.join(after, n + '.png'))
    page1(B, A, out)
    page2(B, A, out)
    page3(B, A, out)
    if first:
        page4(first[0], first[1], out)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:6] if len(sys.argv) >= 6 else None)
