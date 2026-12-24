# Step 6 (D13010): the before-and-after sheet from before-after.mjs's photographs.
#   python3 before-after.py <folder of the photographs> <out.jpg>
import sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
ROWS = [('nuclear-play', 'Nuclear strike, 1 Mt: as it goes off'), ('nuclear', 'Nuclear strike, 1 Mt: a day after'), ('earthquake', 'Earthquake, 7.5: as it strikes'), ('volcano', 'Eruption, VEI 5: a day after'), ('flood', 'Flood, 8 m: day 6'),
        ('wildfire', 'Wildfire, 120 km: day 10'), ('meteor', 'Impact, 500 m: a day after'), ('drought', 'Drought, 500 km: a year in'), ('accident', 'Nuclear accident: a month after'),
        ('1000-hour-europe', '1,000 strikes by the brush on three continents: an hour in, Europe'), ('1000-day-close', '1,000 strikes: a day after, 900 km wide'), ('5000-day-europe', '5,000 strikes: a day after, Europe'),
        ('5000-day-world', '5,000 strikes: a day after, the world'), ('1000-day-map', '1,000 strikes: a day after, the plain map view'), ('1000-day-globe', '1,000 strikes: a day after, the globe')]
COLS = [('before', 'BEFORE the overhaul'), ('symbol', 'NOW: Symbol (the usual look)'), ('realistic', 'NOW: Realistic (as seen from above)')]
W, TW, TH, PAD, CAP, HEAD = 1916, 628, 366, 8, 24, 62
def font(size, bold=False):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default()
sheet = Image.new('RGB', (W, HEAD + len(ROWS) * (TH + CAP + PAD) + PAD), (24, 25, 29)); d = ImageDraw.Draw(sheet)
d.text((PAD, 8), 'Disasters before and after the overhaul: the same scenes, photographed in the app (terrain view unless said; shrunk to a third: signs and names are three times this size on the screen)', font=font(15, True), fill=(240, 240, 240))
for c, (_, title) in enumerate(COLS): d.text((PAD + c * (TW + PAD), 38), title, font=font(15, True), fill=(255, 205, 120) if c else (170, 175, 185))
for r, (name, cap) in enumerate(ROWS):
    y = HEAD + r * (TH + CAP + PAD)
    for c, (v, _) in enumerate(COLS):
        im = Image.open(f'{src}/ba-{name}-{v}.png').convert('RGB')
        k = max(TW / im.width, TH / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x0, y0 = (im.width - TW) // 2, (im.height - TH) // 2
        sheet.paste(im.crop((x0, y0, x0 + TW, y0 + TH)), (PAD + c * (TW + PAD), y))
    d.text((PAD + 2, y + TH + 3), cap, font=font(14), fill=(215, 215, 215))
sheet.save(out, quality=88); print(sheet.size)
