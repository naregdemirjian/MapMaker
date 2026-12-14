# Rivers as lines in the plain view's colours, panels 1,000 km (or KM) across, side by side: planets' lines over
# their own land (heights.i16), the real Earth's rivers (HydroRIVERS, from 150 m3/s) over its land.
#   BENCH=<bench folder> python river-view.py <out.png> "title=heights.i16:lines.json:lon,lat" ... "Earth title=earth:lon,lat" [KM=1000]
# A place given as 'auto' is where the lines' rivers are densest in such a window (within 55 degrees of the equator).
import numpy as np, sys, json, os
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, sys.path[0])
src = open(sys.path[0] + '/river-shape.py').read().split("print(f\"{'':28s}")[0]; ns = {}; exec(src, ns)
S = os.environ['BENCH']    # the bench folder (kit/setup.sh, kit/fetch-earth.sh): its ref/rivers10.npz and bp/earth-4096.f32
KM = float(os.environ.get('KM', '1000')); PX = int(os.environ.get('PX', '640')); SS = 3; R = 6371.0; W, H = 4096, 2048
OCEAN = (20, 50, 74); LAND = (56, 68, 58); RIVER = (110, 170, 215)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
_earth = {}
def earth_lines():
    if 'l' not in _earth: _earth['l'] = [l.tolist() for l in ns['earth'](S + '/ref/rivers10.npz')]
    return _earth['l']
def panel(hfile, lines, lon0, lat0):
    half = KM / 2 / 111.19; kx = 1 / np.cos(np.radians(lat0)); n = PX * SS
    m = np.fromfile(hfile, np.float32).reshape(H, W) if hfile.endswith('.f32') else np.fromfile(hfile, np.int16).reshape(H, W).astype(np.float32)
    lat = lat0 + half - (np.arange(n) + 0.5) / n * 2 * half; lon = lon0 - half * kx + (np.arange(n) + 0.5) / n * 2 * half * kx
    y = np.clip((90 - lat) / 180 * H - 0.5, 0, H - 1.001); x = ((lon + 180) / 360 * W - 0.5) % W
    y0 = np.floor(y).astype(int); x0 = np.floor(x).astype(int); fy = (y - y0)[:, None]; fx = (x - x0)[None, :]; x1 = (x0 + 1) % W; y1 = np.minimum(y0 + 1, H - 1)
    hh = (m[y0][:, x0] * (1 - fx) + m[y0][:, x1] * fx) * (1 - fy) + (m[y1][:, x0] * (1 - fx) + m[y1][:, x1] * fx) * fy
    img = Image.fromarray(np.where((hh > 0)[..., None], LAND, OCEAN).astype(np.uint8)); dr = ImageDraw.Draw(img)
    for line in lines:
        a = np.asarray(line, float); lo = a[:, 0].copy(); d = ((lo - lon0 + 180) % 360) - 180
        if (np.abs(d) > half * kx * 1.3).all() or (np.abs(a[:, 1] - lat0) > half * 1.3).all(): continue
        px = (d + half * kx) / (2 * half * kx) * n; py = (lat0 + half - a[:, 1]) / (2 * half) * n
        ok = np.abs(np.diff(d)) < 90
        for k in np.flatnonzero(ok): dr.line([(px[k], py[k]), (px[k + 1], py[k + 1])], fill=RIVER, width=SS + 1)
    return img.resize((PX, PX), Image.LANCZOS)
def densest(lines):
    g = np.zeros((36, 72))
    for line in lines:
        a = np.asarray(line, float); la = a[:, 1]; lo = ((a[:, 0] + 180) % 360) - 180
        np.add.at(g, (np.clip(((90 - la) / 5).astype(int), 0, 35), np.clip(((lo + 180) / 5).astype(int), 0, 71)), 1)
    g[:7] = 0; g[-7:] = 0; s = g + np.roll(g, 1, 1) + np.roll(g, 1, 0) + np.roll(np.roll(g, 1, 0), 1, 1); j, i = np.unravel_index(np.argmax(s), s.shape)
    return -180 + i * 5, 90 - j * 5
out = sys.argv[1]; panels = []; auto = {}
for a in sys.argv[2:]:
    title, rest = a.split('=', 1); parts = rest.split(':')
    if parts[0] == 'earth': hf, lines, place = S + '/bp/earth-4096.f32', earth_lines(), parts[1]
    else: hf, lines, place = parts[0], json.load(open(parts[1]))['lines'], parts[2]
    if place == 'auto': lon0, lat0 = auto.setdefault(hf, densest(lines))
    else: lon0, lat0 = map(float, place.split(','))
    panels.append((title, panel(hf, lines, lon0, lat0)))
cols = int(os.environ.get('COLS', '3')); rows = (len(panels) + cols - 1) // cols
img = Image.new('RGB', (cols * (PX + 8) + 8, rows * (PX + 30) + 8), (255, 255, 255)); dr = ImageDraw.Draw(img)
for k, (t, p) in enumerate(panels):
    x = 8 + (k % cols) * (PX + 8); y = 8 + (k // cols) * (PX + 30); dr.text((x, y), t, fill=(0, 0, 0), font=F); img.paste(p, (x, y + 22))
img.save(out); print(out, img.size)
