"""Save the plain RGB bytes of build-mapcolour-earth.ts as the picture the app ships.
usage: python3 -I to_webp.py <in.rgb> <width> <height> <out.webp>"""
import sys
import numpy as np
from PIL import Image
src, w, h, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
a = np.fromfile(src, dtype=np.uint8).reshape(h, w, 3)
Image.fromarray(a).save(out, 'WEBP', quality=92, method=6)
print(out, w, h)
