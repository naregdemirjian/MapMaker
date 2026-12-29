# Pieces of the app's own shipped Earth (4096 x 2048, about 10 km) as squares in kilometres round a place.
import os, numpy as np, math
from scipy.ndimage import map_coordinates
_E = None
def earth():
    global _E
    if _E is None:
        h = np.fromfile(os.environ.get('LBE_EARTH', 'earth-4096.i16'), np.int16).reshape(2048, 4096).astype(np.float32)
        _E = np.concatenate([h, h, h], 1)
    return _E
def local(lon, lat, half_km, cell_km=10.0):
    n = int(round(2 * half_km / cell_km)); u = (np.arange(n) + 0.5) * cell_km - half_km
    E, N = np.meshgrid(u, -u); la = lat + N / 111.2; lo = lon + E / (111.2 * np.maximum(0.05, np.cos(np.radians(la))))
    return map_coordinates(earth(), [(90 - la) / 180 * 2048 - 0.5, (lo + 180) / 360 * 4096 - 0.5 + 4096], order=1, mode='nearest').astype(np.float32)
def centres(step=10.0, lat0=-50, lat1=70):
    out = []
    for lat in np.arange(lat0, lat1 + 0.1, step):
        k = max(1, int(round(360 / step * math.cos(math.radians(lat)))))
        for i in range(k): out.append((round(-180 + (i + 0.5 * ((lat / step) % 2)) * 360 / k, 2), float(lat)))
    return out
def far(lon, lat, lon2, lat2):
    a, b = math.radians(lat), math.radians(lat2); d = math.radians(lon2 - lon)
    return 6371 * math.acos(max(-1, min(1, math.sin(a) * math.sin(b) + math.cos(a) * math.cos(b) * math.cos(d))))
