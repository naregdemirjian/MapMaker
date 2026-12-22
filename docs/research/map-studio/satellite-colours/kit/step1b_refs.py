# Step 1, round two: NASA's Blue Marble (July) and Natural Earth II cut to a view's box, to lay beside our picture.
#   python3 -I step1b_refs.py <scratch folder> step1-views.json <out folder> <view> ...
import sys, json, os
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
Image.MAX_IMAGE_PIXELS = None
W = sys.argv[1].rstrip('/'); VIEWS = {v[0]: v for v in json.load(open(sys.argv[2]))}; OUT = sys.argv[3].rstrip('/'); os.makedirs(OUT, exist_ok=True)
srcs = {'bm': np.asarray(Image.open(W + '/ref/bmng12/07.jpg').convert('RGB')), 'ne2': np.asarray(Image.open(W + '/ref/ne2/NE2_LR_LC.tif').convert('RGB'))}
for view in sys.argv[4:]:
    name, lon0, lat0, zoom = VIEWS[view]; k = 0.96 * 1916 / 360 * 2 ** zoom
    LON, LAT = np.meshgrid(lon0 + (np.arange(1916) + 0.5 - 958) / k, lat0 - (np.arange(1118) + 0.5 - 559) / k)
    for key, a in srcs.items():
        ppd = a.shape[1] / 360; rows = np.clip((90 - LAT) * ppd - 0.5, 0, a.shape[0] - 1); cols = ((LON + 180) * ppd - 0.5) % a.shape[1]
        out = np.stack([map_coordinates(a[..., c], [rows, cols], order=1, mode='grid-wrap') for c in range(3)], axis=-1)
        out[(np.abs(LAT) > 90) | (np.abs(LON - lon0) > 180)] = 20
        Image.fromarray(out).save(f'{OUT}/{key}-{view}.png')
    print('ok', view)
