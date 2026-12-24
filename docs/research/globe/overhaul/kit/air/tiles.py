# The credited photographs for the air's sheets, cut from the step's photograph sheets (and Jupiter's, fetched):
#   python3 -I tiles.py <docs/research/globe/overhaul/step3> <out folder> [<jupiter.jpg>]
# Each is laid on black at three to two, as the stills are, so that a row of a sheet stands level.
# Jupiter: https://images-assets.nasa.gov/image/PIA22946/PIA22946~medium.jpg (NASA/JPL-Caltech/SwRI/MSSS/Kevin M. Gill).
import sys, os
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
AIR = {'edge-bands': (0, 0, 495, 330), 'edge-clouds-dark': (501, 0, 996, 330), 'edge-clouds': (1002, 0, 1497, 330), 'low-light': (1503, 0, 1998, 330),
       'venus': (0, 377, 495, 855), 'mars': (501, 377, 996, 855), 'titan': (1002, 377, 1497, 855), 'pluto-ring': (1503, 377, 1998, 855),
       'mars-sunset': (0, 903, 495, 1232), 'titan-behind': (501, 903, 996, 1232), 'pluto-haze': (1002, 903, 1497, 1232), 'mars-clear': (1503, 903, 1998, 1232)}
CLOUDS = {'earth-africa': (0, 0, 395, 395), 'earth-pacific': (401, 0, 796, 395), 'earth-indian': (1203, 0, 1598, 395)}
def lay(im, name, W=900, H=600):
    k = min(W / im.width, H / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    c = Image.new('RGB', (W, H), (0, 0, 0)); c.paste(im, ((W - im.width) // 2, (H - im.height) // 2)); c.save(os.path.join(out, name + '.png'))
air = Image.open(os.path.join(src, 'photos-air.jpg')).convert('RGB'); clouds = Image.open(os.path.join(src, 'photos-clouds.jpg')).convert('RGB')
for n, b in AIR.items(): lay(air.crop(b), n)
for n, b in CLOUDS.items(): lay(clouds.crop(b), n)
if len(sys.argv) > 3: lay(Image.open(sys.argv[3]).convert('RGB'), 'jupiter')
