# From the photograph of the stage "above" of app.ts to the two pictures that come with the software (D3015): the galaxy's light over
# black, whole, and made small for the first moment.   python3 flat.py <above.png> <repository>/data/galaxies
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]
a = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32); c = a[..., :3] * a[..., 3:] / 255
im = Image.fromarray((c + 0.5).astype(np.uint8)); im.save(f'{out}/milky-way.webp', quality=86, method=6)
im.resize((2048, 2048), Image.LANCZOS).save(f'{out}/milky-way-small.webp', quality=86, method=6)
