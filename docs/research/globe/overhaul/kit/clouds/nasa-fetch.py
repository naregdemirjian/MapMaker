# NASA's satellite mosaic of a box of latitudes and longitudes on a day (Worldview's snapshots), for nasa-view.py:
#   python3 -I nasa-fetch.py <out.jpg> <lat0,lon0,lat1,lon1> <day, 2016-10-22> [degrees a dot, 0.01] [layer]
# The service answers some requests with a black picture (at random, more often for wide boxes): the box is fetched
# in tiles of at most 12 degrees, each asked again until it holds a picture, and laid together. Into a scratch
# folder, never into the repository. Layers: VIIRS_SNPP_CorrectedReflectance_TrueColor (from November 2015, no gaps
# between its swaths), MODIS_Aqua_CorrectedReflectance_TrueColor, MODIS_Terra_CorrectedReflectance_TrueColor.
import io, sys, time, urllib.request
import numpy as np
from PIL import Image
out, box, day = sys.argv[1], [float(v) for v in sys.argv[2].split(',')], sys.argv[3]
step = float(sys.argv[4]) if len(sys.argv) > 4 else 0.01
layer = sys.argv[5] if len(sys.argv) > 5 else 'VIIRS_SNPP_CorrectedReflectance_TrueColor'
lat0, lon0, lat1, lon1 = box
TILE = 12.0
def cuts(a, b):
    n = max(1, int(np.ceil((b - a) / TILE - 1e-9))); return [a + (b - a) * i / n for i in range(n + 1)]
lats, lons = cuts(lat0, lat1), cuts(lon0, lon1)
W, H = round((lon1 - lon0) / step), round((lat1 - lat0) / step)
sheet = Image.new('RGB', (W, H))
for j in range(len(lats) - 1):
    for i in range(len(lons) - 1):
        a, b, c, d = lats[j], lons[i], lats[j + 1], lons[i + 1]
        x0, x1 = round((b - lon0) / step), round((d - lon0) / step); y0, y1 = round((lat1 - c) / step), round((lat1 - a) / step)
        url = ('https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&TIME=%s&BBOX=%s,%s,%s,%s&CRS=EPSG:4326&LAYERS=%s&WRAP=day&FORMAT=image/jpeg&WIDTH=%d&HEIGHT=%d'
               % (day, a, b, c, d, layer, x1 - x0, y1 - y0))
        for attempt in range(8):
            try:
                im = Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=180).read())).convert('RGB')
                if np.asarray(im.convert('L')).mean() > 2: break
            except Exception as e: print('  ', type(e).__name__, str(e)[:120])
            im = None; time.sleep(4 + 4 * attempt)
        if im is None: print('no picture for the tile', a, b, c, d); continue
        sheet.paste(im.resize((x1 - x0, y1 - y0)), (x0, y0)); print('tile', a, b, c, d, 'after', attempt + 1, 'tries')
sheet.save(out, quality=92)
print(out, sheet.size, layer, day)
