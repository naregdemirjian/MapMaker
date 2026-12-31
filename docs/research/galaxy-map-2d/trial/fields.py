# The layers a flat drawing of a galaxy needs, taken for these sketches from the app's own picture of the Milky Way from
# straight above (data/galaxies/milky-way.webp, +-64,800 light-years, north up). The app itself would take them from the galaxy's
# own maps (stars, young stars, dust, pink clouds), not from a picture.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
N = 2048; EXT = 64800.0
def lin(c): c = c / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def make(src='/home/user/MapMaker/data/galaxies/milky-way.webp'):
    im = Image.open(src).convert('RGB').resize((N, N), Image.LANCZOS); a = lin(np.asarray(im).astype(np.float32))
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; lum = 0.3 * r + 0.5 * g + 0.2 * b
    s4, s12, s30 = G(lum, 4), G(lum, 12), G(lum, 30)
    dust = np.clip(G(np.clip(s12 - G(lum, 1.5), 0, None) / (s12 + 0.01), 1.2), 0, 1)       # darker than its surroundings
    young = np.clip(G(np.clip(b - r, 0, None), 3), 0, None)                                  # blue beyond red: young stars
    pink = np.clip(G(np.clip(np.minimum(r, b) - g, 0, None), 2), 0, None)                    # red and blue beyond green: glowing gas
    old = np.clip(G(np.clip(r - b, 0, None), 6), 0, None)                                    # red beyond blue: old stars
    return dict(rgb=a, lum=lum, s4=s4, s12=s12, s30=s30, dust=dust, young=young, pink=pink, old=old)
if __name__ == '__main__':
    f = make(); np.savez_compressed('fields.npz', **f)
    for k, v in f.items(): print(k, v.shape, float(v.min()), float(v.max()), float(np.percentile(v, 99)))
    def show(v, hi): return Image.fromarray((np.clip(v / hi, 0, 1) ** 0.5 * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
    sheet = Image.new('L', (4 * 516, 516), 30)
    for i, (k, hi) in enumerate((('s12', 0.5), ('dust', 0.5), ('young', 0.12), ('pink', 0.08))): sheet.paste(show(f[k], hi), (i * 516, 2))
    sheet.save('fields.png')
