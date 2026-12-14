# Phase 0 of the foundation plan, the first experiment: which of the Earth's regional shapes survive when the Earth is
# handed to our relief as a foundation of 240, 120 and 60 km cells (earth-fine.ts, run.sh). A picture: one row for
# the true Earth and one for each foundation; one column for each place. Land and sea only (no rivers or lakes).
#   python survive.py <scratch> <out.png> <name>=<title> ...        (names in <scratch>/s2; 'earth' is the map itself)
# And for each world and place, how much of the true land and sea it has right (the share of the place's area).
import sys, os, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sheet
from sheet import Region, earth_view, planet_view, font, small, BG, LAND
from planetlib import *
S = sys.argv[1]
PLACES = [('Italy', 12.5, 41.5, 1500), ('Japan', 137, 37.5, 2000), ('the Red Sea', 38.5, 20.5, 2500), ('the Aegean', 25, 38.5, 1000),
          ('South-East Asia', 117, 4, 5000), ('the Caribbean', -75, 18, 4000)]
W = 330
if __name__ == '__main__':
    rows = []; truth = None
    for arg in sys.argv[3:]:
        name, _, title = arg.partition('=')
        pl = None if name == 'earth' else Planet(S+'/s2/'+name, water=False)
        ims = []
        for _, lon, lat, km in PLACES:
            key = 1000 if km < 3000 else 5000; pr = Region(lon, lat, km, W, W)
            ims.append(earth_view(pr, key, water=False) if pl is None else planet_view(pl, pr, key, water=False))
        land = [np.abs(np.asarray(im).astype(int)-np.array(LAND)).sum(-1) < 40 for im in ims]
        if truth is None: truth = land
        rows.append((title or name, ims, [100*float((a == b).mean()) for a, b in zip(land, truth)]))
    out = Image.new('RGB', (150+len(PLACES)*(W+6), 34+len(rows)*(W+6)), BG); d = ImageDraw.Draw(out)
    for k, (nm, lon, lat, km) in enumerate(PLACES): d.text((150+k*(W+6)+4, 8), '%s (%s km)' % (nm[0].upper()+nm[1:], format(km, ',')), fill=(235, 235, 235), font=font(15))
    for r, (title, ims, right) in enumerate(rows):
        y = 34+r*(W+6)
        for i, line in enumerate(title.split('|')): d.text((6, y+8+20*i), line, fill=(235, 235, 235), font=font(14))
        for k, im in enumerate(ims):
            out.paste(im, (150+k*(W+6), y))
            if r: d.text((150+k*(W+6)+6, y+W-22), '%.0f %% as the map' % right[k], fill=(235, 235, 235), font=small(13))
        print(title.replace('|', ' '), ' '.join('%s %.1f' % (PLACES[k][0], right[k]) for k in range(len(PLACES))))
    out.save(sys.argv[2]); print(sys.argv[2], out.size)
