"""The last degrees round the South Pole, finer (D2000): beyond 85.05 degrees the fine height tiles end, and the map's bottom edge had only the
2.5 km cells of poles.py. Here the Reference Elevation Model of Antarctica (REMA mosaic 2.0, 500 m, its holes round the pole filled by its makers
from Copernicus GLO-30), from 84.4 S to the pole, <work>/pole-s-inner.i16: N x N int16 (metres above the sea), laid as poles.py's planes are but
with r = tan((90 - |b|) / 2) / tan(5.6 / 2). REMA's heights are above the ellipsoid: brought to the sea's level by their wide difference to GEBCO's.
usage: python3 -I inner.py <rema_mosaic_500m_v2.0_filled_cop30_dem.tif> <work folder> [N, 2500]"""
import sys, time
import numpy as np, rasterio
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, map_coordinates
tif, w = sys.argv[1], sys.argv[2].rstrip('/'); N = int(sys.argv[3]) if len(sys.argv) > 3 else 2500; t0 = time.time(); R = np.tan(np.radians(5.6 / 2))
with rasterio.open(tif) as r:
    K = 1400; c, l = -r.transform.c / r.transform.a, -r.transform.f / r.transform.e; X, Y = int(c) - K, int(l) - K; a = r.read(1, window=((Y, Y + 2 * K), (X, X + 2 * K))).astype(np.float64); no = r.nodata; cell = r.transform.a
hole = (a == no) | ~np.isfinite(a); print('holes', hole.sum(), 'of', a.size)
if hole.any(): k = gaussian_filter(np.where(hole, 0, a), 4) / np.maximum(gaussian_filter((~hole).astype(np.float64), 4), 1e-6); a = np.where(hole, k, a)
q = (np.arange(N) + 0.5) / N * 2 - 1; U, V = np.meshgrid(q, -q); rr = np.hypot(U, V); lat = -90 + 2 * np.degrees(np.arctan(rr * R)); lon = np.degrees(np.arctan2(U, V))
x, y = Transformer.from_crs(4326, 3031, always_xy=True).transform(lon, np.maximum(lat, -89.9999)); h = map_coordinates(a, [l - Y - y / cell - 0.5, c - X + x / cell - 0.5], order=1, mode='nearest')
g = np.memmap(w + '/gebco-s.i16', dtype='<i2', mode='r').reshape(-1, 86400); top = -90 + g.shape[0] / 240; gj = np.clip((top - lat) * 240 - 0.5, 0, g.shape[0] - 1).round().astype(int); gi = np.floor((lon + 180) * 240).astype(int) % 86400
b = np.asarray(g[gj.min():gj.max() + 1])[gj - gj.min(), gi].astype(np.float64)
d = h - b; m = np.abs(d - np.median(d)) < 60; s = 60000 / (2 * 6371008.8 * 2 * R / N); wide = gaussian_filter(np.where(m, d, 0), s) / np.maximum(gaussian_filter(m.astype(np.float64), s), 1e-6)
out = h - wide; print('REMA over the sea level, middle and range', np.round(np.percentile(wide, [50, 0, 100]), 1), ' left over (middle, 90 %)', np.round(np.percentile(np.abs(out - b), [50, 90]), 1), ' heights', out.min().round(), out.max().round())
np.round(out).astype('<i2').tofile(w + '/pole-s-inner.i16'); print('done', round(time.time() - t0), 's')
