# From the photograph of the stage "flat" to the picture that comes with the software (D3015): the developing's dark sky taken off
# (an empty place is black: the map lays the picture's light over its own sky).   python3 flat.py <folder>/flat-4096.bin <repository>/data/galaxies/milky-way.webp
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]
a = np.fromfile(src, np.uint8); n = int(round((a.size / 3) ** 0.5)); a = a.reshape(n, n, 3)[::-1].astype(np.float32) / 255  # (bottom row first)
dark = np.concatenate([a[:60, :60], a[-60:, -60:], a[:60, -60:]]).reshape(-1, 3).mean(0)
Image.fromarray((np.clip((a - dark) / (1 - dark), 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=86, method=6)
