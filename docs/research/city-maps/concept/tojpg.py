"""Turns the captured scenes (concept/out/f0.png ... f14.png) into the figures: 1,800 pixels wide, JPEG quality 84.

python3 tojpg.py [out folder] [figures folder] [scenes, e.g. f0,f10: all of them if left out]
"""
import sys
from pathlib import Path
from PIL import Image

here = Path(__file__).parent
src = Path(sys.argv[1]) if len(sys.argv) > 1 else here / 'out'
dst = Path(sys.argv[2]) if len(sys.argv) > 2 else here.parent / 'figures'
NAMES = {'f0': '0-you-invent-the-app-builds', 'f1': '1-city-workspace', 'f2': '2-how-a-city-is-made', 'f3': '3-every-scale',
         'f4': '4-tools', 'f5': '5-looks', 'f6': '6-through-time', 'f7': '7-your-own-kinds', 'f8': '8-works-with-everything',
         'f9': '9-the-steps', 'f10': '10-what-can-go-here', 'f11': '17-a-layout-for-the-whole-city', 'f12': '18-heights',
         'f13': '19-detail-close-in', 'f14': '20-any-era'}
only = sys.argv[3].split(',') if len(sys.argv) > 3 else list(NAMES)
dst.mkdir(parents=True, exist_ok=True)
for key, name in NAMES.items():
    if key not in only:
        continue
    im = Image.open(src / f'{key}.png').convert('RGB')
    w, h = im.size
    im = im.resize((1800, round(h * 1800 / w)), Image.LANCZOS)
    im.save(dst / f'{name}.jpg', quality=84, optimize=True, progressive=True)
    print(name, im.size)
