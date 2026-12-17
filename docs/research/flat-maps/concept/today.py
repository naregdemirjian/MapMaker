# The "flat maps today" picture: three screenshots of the app as it is, side by side, with captions.
import sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
F = '/usr/share/fonts/opentype/inter/'
bold, semi, reg = ImageFont.truetype(F + 'Inter-Bold.otf', 30), ImageFont.truetype(F + 'Inter-SemiBold.otf', 21), ImageFont.truetype(F + 'Inter-Regular.otf', 19)
sub = ImageFont.truetype(F + 'Inter-Regular.otf', 20)
W, pad, gap = 1800, 40, 24
pw = (W - 2 * pad - 2 * gap) // 3
panels = [
    ('1-gallery-city.png', (280, 175, 1010, 870), 'Three empty starts', 'Blank, Region (500 km) and City (20 km). Each makes an empty square to draw on.'),
    ('2-map-studio-city.png', (0, 0, 1010, 700), 'Map Studio: one tool', 'On a flat map Map Studio offers only Select: no ground, no water, no roads or buildings.'),
    ('4-history-city-districts.png', (300, 60, 1610, 1100), 'Districts are "countries"', 'Only History can draw on it: areas as countries, labels on top. No symbols, no streets.'),
]
ims = []
for name, box, t, d in panels:
    im = Image.open(src + '/' + name).convert('RGB').crop(box)
    h = round(im.height * pw / im.width)
    ims.append((im.resize((pw, h), Image.LANCZOS), t, d))
ph = max(i.height for i, _, _ in ims)
H = pad + 44 + 34 + 20 + ph + 110 + pad
img = Image.new('RGB', (W, H), '#f4f2ee')
d = ImageDraw.Draw(img)
d.text((pad, pad), 'Flat maps today', font=bold, fill='#23201d')
d.text((pad, pad + 44), 'A city map made from the gallery, as the app is now (screenshots, 10 December 2026).', font=sub, fill='#6b645c')
y0 = pad + 44 + 34 + 20
def wrap(text, font, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) <= width: cur = t
        else: lines.append(cur); cur = w
    lines.append(cur); return lines
for k, (im, t, desc) in enumerate(ims):
    x = pad + k * (pw + gap)
    d.rectangle((x - 1, y0 - 1, x + pw, y0 + im.height), outline='#cfcac2')
    img.paste(im, (x, y0))
    ty = y0 + ph + 14
    d.text((x, ty), t, font=semi, fill='#1d1a17')
    for i, line in enumerate(wrap(desc, reg, pw)):
        d.text((x, ty + 30 + i * 25), line, font=reg, fill='#3b3631')
img.save(out, quality=86)
print(img.size)
