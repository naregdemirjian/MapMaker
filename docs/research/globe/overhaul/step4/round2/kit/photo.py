"""A view cut from a photograph of the whole real night sky, at the globe's lens (step 4, round 2): to judge the app's
own sky by, never for the app. The photograph: the whole sky unrolled by the galaxy's own longitude and latitude,
the galaxy's middle in the middle, longitude rising leftward (the European Southern Observatory's Milky Way
panorama, eso0932a, is one: credit ESO/S. Brunier, Creative Commons Attribution 4.0; README.md).
   python3 photo.py <out.jpg> <panorama> <l> <b> <lens>
SIZE=1250x681 (the globe's picture at the user's window)."""
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kit'))
import applook as A
from PIL import Image
from scipy import ndimage as ndi
A.W, A.H = (int(v) for v in os.environ.get('SIZE', '1250x681').split('x'))
out, pano, l, b, fov = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
Image.MAX_IMAGE_PIXELS = None
p = np.asarray(Image.open(pano).convert('RGB')).astype(np.float32); H, W = p.shape[:2]
g = A.rays(l, b, fov) @ A.AX                                     # (the view's directions in the galaxy's axes)
lon = np.degrees(np.arctan2(g[..., 1], g[..., 0])); lat = np.degrees(np.arcsin(np.clip(g[..., 2], -1, 1)))
x = ((180 - lon) / 360 * W - 0.5) % W; y = np.clip((90 - lat) / 180 * H - 0.5, 0, H - 1)
img = np.stack([ndi.map_coordinates(p[..., c], [y, x], order=1, mode='grid-wrap') for c in range(3)], -1)
Image.fromarray(np.clip(img + 0.5, 0, 255).astype(np.uint8)).save(out, quality=92)
