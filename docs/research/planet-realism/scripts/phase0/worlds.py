# Phase 0 of the foundation plan: the whole-world plain views of many planets on one sheet, the Earth first.
#   python worlds.py <scratch> <out.png> <columns> <name>[=<title>] ...
import sys, os
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sheet
from sheet import World, earth_view, planet_view, prepare, font, BG
from planetlib import *
S = sys.argv[1]; cols = int(sys.argv[3]); W, H = 640, 320; ims = []
for arg in sys.argv[4:]:
    name, _, title = arg.partition('=')
    if name == 'earth': im = earth_view(World(W, H), 'world')
    else: pl = Planet(S+'/s2/'+name); prepare(pl); im = planet_view(pl, World(W, H), 'world')
    ims.append((title or name, im))
rows = (len(ims)+cols-1)//cols; out = Image.new('RGB', (cols*(W+6)-6, rows*(H+30)), BG); d = ImageDraw.Draw(out)
for k, (t, im) in enumerate(ims):
    x, y = (k % cols)*(W+6), (k//cols)*(H+30); d.text((x+6, y+5), t, fill=(235, 235, 235), font=font(16)); out.paste(im, (x, y+26))
out.save(sys.argv[2]); print(sys.argv[2], out.size)
