# Older galaxies before and after (D907; the plan, section 5, decision 1): today's custom galaxies and the Milky Way as
# the app draws them now (look 1) beside how look 4 would draw them on their own shapes (shoot.mjs's `older4`: their own
# arms, bar and middle; look 4's clouds, dust, colours and camera). Pictures only: no kept galaxy changes. Two pages at
# the user's map size (1,916 × 1,118): the Milky Way from above and tilted; today's eight kinds of custom galaxy tilted.
#   python3 -I older.py <renders folder> <out folder>
# Reads <renders>/older-<name>-<view>-<now|after>.png; writes <out>/older-1-milky-way.jpg and <out>/older-2-custom.jpg.
import os, sys
from PIL import Image, ImageDraw, ImageFont

PAGE = (1916, 1118)
BG, INK, INK2, CHIP = (11, 11, 11), (239, 239, 239), (156, 156, 156), (0, 0, 0)
CUSTOM = [('own-default', 'The default: 4 arms, winding 14°, a bar'), ('own-two-arms', '2 arms, winding 14°, no bar'),
          ('own-two-tight-bar', '2 arms wound tight (8°), a bar'), ('own-two-open', '2 arms, open (26°)'),
          ('own-six-arms', '6 arms, winding 16°'), ('own-one-arm', 'One arm, winding 18°'),
          ('own-eight-open-bar', '8 arms, open (30°), a bar'), ('own-four-round', '4 arms nearly round (5°)')]


def font(size, bold=False):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def tile(sheet, d, path, x, y, w, h, word):
    im = Image.open(path).convert('RGB').resize((w, h), Image.LANCZOS)
    sheet.paste(im, (x, y))
    f = font(13, True)
    tw = d.textlength(word, font=f)
    d.rounded_rectangle((x + 6, y + 6, x + 18 + tw, y + 28), 5, fill=CHIP)
    d.text((x + 12, y + 9), word, font=f, fill=INK)


def main(renders, out):
    os.makedirs(out, exist_ok=True)
    R = lambda n, v, s: os.path.join(renders, f'older-{n}-{v}-{s}.png')
    NOW, AFTER = 'Now (look 1)', 'In look 4'
    # Page 1: the Milky Way.
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    d.text((16, 10), 'The Milky Way: as the app draws it now, and as look 4 would draw it', font=font(19, True), fill=INK)
    d.text((16, 36), "Its own arms (Reid's), bar, middle and places kept; only the drawing changes: look 4's star clouds along its arms, the dust they place, colours from star ages, the Hubble-like camera.", font=font(14), fill=INK2)
    w, h, gap = 924, 500, 16
    for row, (view, said) in enumerate((('above', 'From above'), ('tilted', 'Tilted, as the map first shows it'))):
        y = 64 + row * (h + 30)
        d.text((16, y), said, font=font(14, True), fill=INK)
        tile(sheet, d, R('milkyway', view, 'now'), 16, y + 22, w, h, NOW)
        tile(sheet, d, R('milkyway', view, 'after'), 16 + w + gap, y + 22, w, h, AFTER)
    sheet.save(os.path.join(out, 'older-1-milky-way.jpg'), quality=93, subsampling=0)
    # Page 2: today's custom galaxies.
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    d.text((16, 10), "Today's custom galaxies, tilted: as the app draws them now, and as look 4 would draw them", font=font(19, True), fill=INK)
    w, h, pair_gap, col_gap = 420, 245, 6, 40
    x0 = (PAGE[0] - 2 * (2 * w + pair_gap) - col_gap) // 2
    for i, (name, said) in enumerate(CUSTOM):
        col, row = i % 2, i // 2
        x = x0 + col * (2 * w + pair_gap + col_gap)
        y = 44 + row * (h + 24)
        d.text((x, y), said, font=font(14, True), fill=INK)
        tile(sheet, d, R(name, 'tilted', 'now'), x, y + 20, w, h, NOW)
        tile(sheet, d, R(name, 'tilted', 'after'), x + w + pair_gap, y + 20, w, h, AFTER)
    sheet.save(os.path.join(out, 'older-2-custom.jpg'), quality=93, subsampling=0)
    print(os.path.join(out, 'older-1-milky-way.jpg'), os.path.join(out, 'older-2-custom.jpg'))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
