# Heights of the real Earth for a box, from the Terrain Tiles ("terrarium" PNGs) the app's Earth map uses.
# get(lon0, lon1, lat0, lat1, z) -> (heights in metres as float32 [rows from the north], lon axis, lat axis) on the
# tiles' own Web Mercator grid; local(lon, lat, half_km, cell_km, z) -> a square piece in kilometres round a place.
import os, subprocess, math, numpy as np
from PIL import Image
CACHE = os.environ.get('LBE_TILES', 'tiles')
OLD = os.environ.get('LBE_TILES_OLD', '')          # tiles the app's test browser fetched before, if any
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png'

def tile_xy(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def fetch(need):
    todo = []
    for z, x, y in need:
        p = f'{CACHE}/{z}/{x}/{y}.png'
        if os.path.exists(p) and os.path.getsize(p) > 0: continue
        o = f'{OLD}/{z}/{x}/{y}.png'
        os.makedirs(os.path.dirname(p), exist_ok=True)
        if OLD and os.path.exists(o): os.link(o, p) if not os.path.exists(p) else None
        else: todo.append((URL % (z, x, y), p))
    if todo:
        cfg = ''.join(f'url = "{u}"\noutput = "{p}"\n' for u, p in todo)
        subprocess.run(['curl', '-s', '--fail', '--retry', '3', '--parallel', '--parallel-max', '12', '-K', '-'], input=cfg.encode(), check=False)
    return len(todo)

def get(lon0, lon1, lat0, lat1, z):
    n = 2 ** z
    x0, y0 = tile_xy(lon0, lat1, z); x1, y1 = tile_xy(lon1, lat0, z)
    xs, ys = range(int(math.floor(x0)), int(math.floor(x1)) + 1), range(max(0, int(math.floor(y0))), min(n - 1, int(math.floor(y1))) + 1)
    fetch([(z, x % n, y) for x in xs for y in ys])
    H = np.zeros((len(ys) * 256, len(xs) * 256), np.float32)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            p = f'{CACHE}/{z}/{x % n}/{y}.png'
            try: a = np.asarray(Image.open(p).convert('RGB'), np.float32)
            except Exception: continue
            H[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    px = (np.arange(H.shape[1]) + 0.5) / 256 + xs[0]; py = (np.arange(H.shape[0]) + 0.5) / 256 + ys[0]
    lon = px / n * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * py / n))))
    return H, lon, lat

def local(lon, lat, half_km, cell_km, z, turn=0.0):
    """A square piece round (lon, lat): (2*half_km/cell_km)^2 cells of cell_km, north up (or turned by `turn` degrees)."""
    from scipy.ndimage import map_coordinates
    dlat = half_km * 1.45 / 111.2; dlon = dlat / max(0.05, math.cos(math.radians(lat)))
    H, lo, la = get(lon - dlon, lon + dlon, lat - dlat, lat + dlat, z)
    m = int(round(2 * half_km / cell_km)); u = (np.arange(m) + 0.5) * cell_km - half_km
    E, N = np.meshgrid(u, -u); t = math.radians(turn)
    e, nn = E * math.cos(t) - N * math.sin(t), E * math.sin(t) + N * math.cos(t)
    plat = lat + nn / 111.2; plon = lon + e / (111.2 * np.cos(np.radians(plat)))
    n = 2 ** z
    fx = ((plon + 180) / 360 * n - (lo[0] + 180) / 360 * n) * 256 - 0.0
    ty = (1 - np.arcsinh(np.tan(np.radians(plat))) / np.pi) / 2 * n
    ty0 = (1 - math.asinh(math.tan(math.radians(la[0]))) / math.pi) / 2 * n
    fy = (ty - ty0) * 256
    # (smooth first when the piece's cells are coarser than the tiles', so nothing aliases)
    native = 40075.0 * math.cos(math.radians(lat)) / n / 256
    if cell_km > 1.5 * native:
        from scipy.ndimage import gaussian_filter
        H = gaussian_filter(H, 0.5 * cell_km / native)
    return map_coordinates(H, [fy, fx], order=1, mode='nearest').astype(np.float32)
