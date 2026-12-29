# A terrain picture in the manner of the app's terrain view (height tints, light from the north-west), drawn outside the app.
import numpy as np
from PIL import Image
LAND = [(-1, (60, 92, 66)), (0, (70, 104, 72)), (200, (104, 128, 84)), (600, (150, 150, 100)), (1200, (172, 150, 108)), (2000, (160, 128, 100)), (3000, (150, 136, 128)), (4200, (205, 205, 210)), (6000, (245, 245, 250))]
SEA = [(-8000, (10, 22, 48)), (-4000, (16, 36, 74)), (-2000, (24, 52, 98)), (-200, (40, 84, 132)), (-1, (62, 112, 156))]
def ramp(h, stops):
    xs = np.array([s[0] for s in stops], np.float32); out = np.zeros(h.shape + (3,), np.float32)
    for c in range(3): out[..., c] = np.interp(h, xs, np.array([s[1][c] for s in stops], np.float32))
    return out
def shade(h, cell_km, strength=1.0, az=315.0, alt=35.0, sea=True):
    """h in metres, cells of cell_km. Exaggeration as the app's rule: 6 x at 20 km cells, true slopes near half a km."""
    ex = 6.0 * strength * max(1 / 6, (cell_km / 20.0) ** 0.5)
    gy, gx = np.gradient(h.astype(np.float32), cell_km * 1000.0)
    gx *= ex; gy *= ex
    a, e = np.radians(az), np.radians(alt)
    lx, ly, lz = np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)
    nx, ny, nz = -gx, gy, np.ones_like(gx)
    nrm = np.sqrt(nx * nx + ny * ny + nz * nz)
    lit = (nx * lx + ny * ly + nz * lz) / nrm
    flat = lz
    k = np.clip(lit / flat, 0.0, 2.2)
    k = np.where(k < 1, 0.28 + 0.72 * k, 1 + 0.38 * (k - 1))
    col = np.where((h >= 0)[..., None], ramp(h, LAND), ramp(h, SEA)) if sea else ramp(np.maximum(h, 0), LAND)
    w = np.where(h >= 0, 1.0, 0.45)[..., None] if sea else 1.0
    out = col * (1 + (k[..., None] - 1) * w)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
