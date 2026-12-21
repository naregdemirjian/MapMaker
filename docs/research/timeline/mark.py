# Numbered red marks on the photos of the four views (the timeline overhaul's analysis).
#   python3 docs/research/timeline/mark.py <photos folder> <out folder>
import sys, os
from PIL import Image, ImageDraw, ImageFont
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 22)
RED = (255, 59, 48)
MARKS = {
    '2-timeline-chosen': ('today-1-timeline', [(655, 238, 1000, 598), (700, 603, 1000, 748), (333, 238, 472, 840), (476, 1078, 1590, 1097), (2, 36, 320, 562)]),
    '7-timeline-zoomed': ('today-2-timeline-zoomed', [(478, 112, 590, 132), (476, 136, 1590, 202)]),
    '3-storyline': ('today-3-storyline', [(440, 440, 1310, 476), (1598, 60, 1914, 792), (333, 100, 370, 290)]),
    '8-storyline-zoomed': ('today-4-storyline-zoomed', [(735, 486, 1445, 516), (1598, 60, 1914, 792)]),
    '4-table': ('today-5-table', [(1598, 36, 1914, 792), (1106, 96, 1182, 1094), (326, 1098, 1700, 1116)]),
    '5-outline': ('today-6-outline', [(340, 174, 760, 266), (326, 1098, 1700, 1116)]),
    '6-history': ('today-7-history', [(2, 1036, 1914, 1098)]),
}
for src, (name, boxes) in MARKS.items():
    im = Image.open(f'{SRC}/{src}.png').convert('RGB'); d = ImageDraw.Draw(im)
    for i, (x0, y0, x1, y1) in enumerate(boxes, 1):
        d.rounded_rectangle((x0, y0, x1, y1), radius=6, outline=RED, width=4)
        cx, cy = x0 + 2 if x0 > 20 else x0 + 18, y0 - 2 if y0 > 20 else y0 + 18
        d.ellipse((cx - 16, cy - 16, cx + 16, cy + 16), fill=RED, outline=(255, 255, 255), width=2)
        tw = d.textlength(str(i), font=F)
        d.text((cx - tw / 2, cy - 14), str(i), font=F, fill=(255, 255, 255))
    im.save(f'{OUT}/{name}.jpg', quality=84, optimize=True)
    print(name)
