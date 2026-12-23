# Step 3's sheet of the globe before it (or after, for the pair): eight worlds, each whole, from low orbit and looking
# down, as the eye sees them. python3 step3-before.py <folder of the kit's pictures> <out.jpg>
# (the pictures: earth-views.mjs, and planet-views.mjs with the names below; the Earth's map has the timeline open under it, so its
# window is smaller)
import sys
from PIL import Image, ImageDraw, ImageFont
F, OUT = sys.argv[1:3]
W = [('earth', 'the real Earth', ('go-photo', 'go-station', 'go-down')), ('earthlike', 'an Earth-like planet', None), ('ocean', 'an ocean world', None), ('desert', 'a desert world', None),
     ('frozen', 'a frozen world', None), ('marslike', "a world with Mars's air (inactive)", None), ('locked', 'one that keeps one face to its star', None), ('hothouse', 'a hothouse (92 bar)', None)]
w, h, cap = 400, 307, 24; S = Image.new('RGB', (6 * (w + 4) + 8, 4 * (h + cap)), (20, 20, 20)); d = ImageDraw.Draw(S)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
except OSError: font = ImageFont.load_default()
for i, (n, name, views) in enumerate(W):
    for k, v in enumerate(views or ('whole', 'low-orbit', 'down')):
        im = Image.open(f'{F}/{n}-{v}-eye.png').convert('RGB').crop((519, 46, 1393, 716) if n == 'earth' else (352, 73, 1560, 1000)).resize((w, h), Image.LANCZOS)
        x, y = ((i // 4) * 3 + k) * (w + 4) + (i // 4) * 8, (i % 4) * (h + cap); S.paste(im, (x, y))
        if k == 0: d.text((x + 4, y + h + 3), name + ': whole, from low orbit, looking down', fill=(230, 230, 230), font=font)
S.save(OUT, quality=88); print(S.size)
