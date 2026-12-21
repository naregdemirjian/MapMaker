# The workflow plan's picture (D655): draws the pointer's path for one job on a picture of the screen, numbered; steps
# at the same place share one label; the colour says where the step is: red on the page itself, blue in a window,
# purple on the Looks page, green on the Timeline page. Prints the pointer's travel.
#   python3 docs/research/workflow/path.py <journey.json> <screen.png at 2x> <out.png>
# journey.json is journey.mjs's output (or a list of {n, x, y, where} drawn by hand for a design).
import json, math, sys
from PIL import Image, ImageDraw, ImageFont

steps = json.load(open(sys.argv[1]))
im = Image.open(sys.argv[2]).convert('RGB')
d = ImageDraw.Draw(im, 'RGBA')
d.rectangle((0, 0, im.width, im.height), fill=(0, 0, 0, 90))
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30)
except Exception: font = ImageFont.load_default()
COL = {'': (255, 64, 64), 'window': (80, 160, 255), 'looks': (190, 90, 255), 'timeline': (40, 200, 120)}
pts = [(s['x'] * 2, s['y'] * 2) for s in steps]
travel = sum(math.dist((steps[i]['x'], steps[i]['y']), (steps[i + 1]['x'], steps[i + 1]['y'])) for i in range(len(steps) - 1))
for i in range(len(pts) - 1):
    d.line((pts[i], pts[i + 1]), fill=(255, 210, 60, 200), width=5)
groups = []
for s, (x, y) in zip(steps, pts):
    for g in groups:
        if abs(g['x'] - x) < 12 and abs(g['y'] - y) < 12:
            g['n'].append(s['n']); break
    else:
        groups.append({'x': x, 'y': y, 'n': [s['n']], 'where': s.get('where', '')})
for g in groups:
    x, y = g['x'], g['y']
    c = COL.get(g['where'], COL[''])
    t = ' · '.join(str(n) for n in g['n']); tw = d.textlength(t, font=font)
    r = 26; half = max(r, tw / 2 + 14)
    d.rounded_rectangle((x - half, y - r, x + half, y + r), radius=r, fill=c + (255,), outline=(255, 255, 255, 255), width=4)
    d.text((x - tw / 2, y - 18), t, font=font, fill=(255, 255, 255, 255))
im.save(sys.argv[3])
print(f'steps {len(steps)}, travel {travel:.0f} px ({travel / 1916:.1f} screen widths)')
