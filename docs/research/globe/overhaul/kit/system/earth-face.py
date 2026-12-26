"""(D1187) The Earth as a small ball, for the globe of a solar system of the user's own: its ground and sea with its clouds over
them, 512 x 256, from the globe's own two pictures (earth-day-8k.webp, earth-clouds-8k.webp), as the globe draws them from afar.

    python3 docs/research/globe/overhaul/kit/system/earth-face.py [data/globe]        writes earth-face.webp there; needs numpy and Pillow
"""
import os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D, W, H = sys.argv[1] if len(sys.argv) > 1 else 'data/globe', 512, 256
light = lambda b: np.where(b <= .04045, b / 12.92, ((b + .055) / 1.055) ** 2.4)
sent = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
day = light(np.asarray(Image.open(os.path.join(D, 'earth-day-8k.webp')).convert('RGB'), np.float32) / 255)
c = np.clip((np.asarray(Image.open(os.path.join(D, 'earth-clouds-8k.webp')).convert('L'), np.float32) / 255 - .06) * 1.15, 0, 1)[..., None]
small = lambda a: a.reshape(H, a.shape[0] // H, W, a.shape[1] // W, -1).mean((1, 3))
face = small(day * (1 - c) + .9 * (.75 + .25 * c) * c)
Image.fromarray((np.clip(sent(face), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(D, 'earth-face.webp'), quality=90, method=6)
print(os.path.getsize(os.path.join(D, 'earth-face.webp')), 'bytes; mean light', (face * np.cos((np.arange(H) + .5) / H * np.pi - np.pi / 2)[:, None, None]).sum((0, 1)) / (W * np.cos((np.arange(H) + .5) / H * np.pi - np.pi / 2).sum()))
