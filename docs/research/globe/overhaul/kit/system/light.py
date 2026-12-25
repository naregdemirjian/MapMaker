# The light about the picture's middle through a film (does the world's point go out as its ball comes?): light.py <film> <body> <first> <last>
import json, sys
import numpy as np
from PIL import Image
f, b, a, z = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
rows = json.load(open(f + '.json'))['rows']
for i in range(a, z):
    import os; p = f'{f}-{i:03d}'; im = np.asarray(Image.open(p + ('.jpg' if os.path.exists(p + '.jpg') else '.png')).convert('RGB'), float) / 255; H, W, _ = im.shape
    lin = np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]
    y, x = np.mgrid[:H, :W]; d = np.hypot(x - W / 2 + .5, y - H / 2 + .5); r = rows[i]['dots'][b]
    near = lin[d < 2.5].mean(); ball = lin[d < max(2.5, r)].mean(); allof = (lin * (d < max(12, 1.5 * r))).sum()
    print(f'{i:3d} share {rows[i]["share"]:.3f} radius {r:7.2f} middle {near:.3f} disc {ball:.3f} light in all {allof:8.1f}')
