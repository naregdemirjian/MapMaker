"""Does the app's composer (src/terrain/edge-tiles.ts) say what the reference says (compose_tiles.py)? Some ninety tiles of zooms 6 to 12, each chosen
for a rule: the blends at 60 N, 40 S and 60 S, the date line and the columns beside it, small islands, dry basins, low lands, land below the sea from Mapterhorn, the cracks at 90 E and W, the poles; false land of the finer zooms, water standing over the sea, the seam along Alaska's border.
usage: python3 -I check_tiles.py <repository> <a folder for tiles> [<place> ...]     (the network for tiles not there yet; about a minute)
Writes the reference's tiles and the raw ones they are made of (as float32: Node reads no WebP) into <a folder for tiles>/check, then runs check_tiles.mts.
With FIXTURES=<folder>: two of the tiles as test/fixtures keeps them (edge-tile-<place>.bin, the app's own format, 256 wide, whole metres): under each other
the old tile, the coarser ones it reads (0 where it does not reach), Mapterhorn's quarter, and the reference's answer to exactly these.
Antarctica twice: `outline` = its raster made exact (each cell by its middle, as the app does it); Pillow's cuts the corners down to whole cells."""
import sys, os, json, math, subprocess, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import compose_tiles as ct
PLACES = [('greenland', 6, -40, 72), ('blend60', 6, 20, 60), ('oslo', 9, 10.6, 59.6), ('helsinki', 11, 24.9, 60.15), ('scoresby', 8, -25, 70.5), ('svalbard', 9, 15, 78), ('iceland', 10, -22, 64.1), ('last-row-n', 7, 60, 84.8), ('bering', 8, -169, 65.7),
          ('wrangel-e', 8, 179.9, 71), ('wrangel-w', 9, -179.9, 71), ('bergen', 10, 5.3, 60.4), ('fiji-255', 8, 179.9, -16.8), ('fiji-0', 10, -179.9, -16.8), ('beside-1', 9, -178.2, -14.3), ('beside-254', 10, 177.9, -17.9), ('beside-254b', 8, 178, -17.9), ('marquesas', 9, -140.1, -8.9),
          ('marquesas', 11, -140.1, -8.9), ('south-georgia', 9, -36.5, -54.4), ('kerguelen', 9, 69.3, -49.4), ('macquarie', 10, 158.9, -54.6), ('dead-sea', 9, 35.5, 31.5), ('caspian', 9, 51.5, 45), ('qattara', 8, 27.5, 30), ('netherlands', 9, 4.9, 52.4), ('netherlands', 11, 4.9, 52.45),
          ('kanto', 10, 139.9, 35.5), ('bengal', 9, 90.0, 22.2), ('louisiana', 9, -90.05, 29.3), ('louisiana', 11, -90.05, 29.2), ('crack-deep', 10, 90.02, 5), ('ocean', 9, -150, 10), ('alps', 9, 8, 46.5), ('milford', 12, 167.9, -44.6), ('hormuz', 10, 56.4, 26.6),
          ('shore-7', 7, 139, 35), ('shore-6', 6, 172, -41), ('south-orkney', 6, -45, -60.6), ('south-orkney', 9, -45.5, -60.6), ('larsen', 7, -61, -67), ('ross', 6, 179, -78), ('ross-line', 8, -179.9, -77.5), ('mcmurdo', 9, 166.7, -77.8), ('inner', 7, 90, -84.9), ('queen-maud', 8, -170, -84.9),
          ('shetland', 10, -60.5, -62.6), ('drake', 8, -65, -58), ('bouvet', 10, 3.4, -54.4), ('visokoi', 8, -27.2, -56.71), ('visokoi', 10, -27.2, -56.71), ('heard', 9, 73.5, -53.1), ('faroe', 9, -6.9, 62), ('hawaii', 9, -155.9, 19.9),
          ('row-159', 8, -72.5, -40.2), ('row-159', 10, 175.3, -39.95), ('row-158', 9, 175.5, -39.85), ('patagonia-7', 7, -73, -42), ('magellan', 9, -72.6, -53.3), ('julian', 8, -68.35, -49.58), ('julian', 10, -68, -49.4), ('valdes', 9, -63.95, -42.65), ('gualicho', 10, -65.25, -40.4), ('turpan', 10, 89.3, 42.7), ('danakil', 10, 40.4, 14.1), ('danakil', 8, 40.4, 14.1), ('steppe', 9, 49, 47.6), ('steppe-n', 8, 49.9, 49.4), ('steppe-n', 9, 50.4, 49.4), ('eyre', 9, 137.2, -28.6), ('kutch', 9, 69.7, 23.9), ('yemen', 8, 50.4, 15.0), ('arabia', 8, 36.4, 29.03),
          ('gulf', 10, -65.4, 49.4), ('kamchatka', 10, 162.4, 56.2), ('puget', 11, -122.6, 47.9), ('bella-bella', 9, -128.1, 52.2), ('estuary', 8, -69.6, 47.9), ('estuary', 10, -69.6, 47.9), ('estuary', 11, -69.6, 47.9), ('saint-pierre', 10, -72.8, 46.2), ('columbia', 10, -123.7, 46.2),
          ('lanzarote', 8, -13.65, 29.04), ('lanzarote', 10, -13.5, 29.25), ('san-juan', 10, -122.87, 48.49), ('haida', 9, -131.5, 52.6), ('mersey', 10, -2.95, 53.35), ('kamouraska', 10, -69.93, 47.57), ('anadyr', 9, 177.2, 64.95), ('monterey', 10, -121.85, 36.75),
          ('elias', 8, -141.0, 60.42), ('elias', 9, -141.0, 60.42), ('elias', 11, -141.0, 60.42), ('hubbard', 9, -139.9, 60.23), ('hubbard', 10, -139.9, 60.23), ('stikine', 10, -132.36, 57.33), ('stikine', 12, -132.36, 57.33)]
def where(z, lon, lat): n = 2 ** z; p = math.radians(lat); return int((lon + 180) / 360 * n), min(n - 1, max(0, int((1 - math.asinh(math.tan(p)) / math.pi) / 2 * n)))
def fixture(name, z, x, y, out):                       # (made of the raw tiles in whole metres, and answered anew from those)
    plain, theirs, pil, used, N = ct.aws, ct.mapterhorn, ct.antarctic, set(), 256; whole = lambda a: None if a is None else np.floor(a + 0.5); k = z - 8; ct.antarctic = exact
    def old(*t):
        used.add(t); a = whole(plain(*t))
        if t[0] < z:                                     # (of a coarser tile only what the finer one's window reaches)
            e = 2 ** (z - t[0]); I = [np.arange(N) + N * v for v in t[1:]]; near = [(i >= u * N / e - 3) & (i <= (u + 1) * N / e + 2) for i, u in zip(I, (x, y))]; a = np.where(near[1][:, None] & near[0][None, :], a, 0)
        return a
    ct.aws, ct.mapterhorn = old, lambda *t: whole(theirs(*t)); own = ct.true_land(z, x, y); h = ct.tile(z, x, y); p = ct.mapterhorn(z - 1, x >> 1, y >> 1) if own else None
    first = [t for t in sorted(used) if t[0] == z]; rest = [t for t in sorted(used) if t[0] < z]; parts = [ct.aws(*t) for t in first + rest] + ([p[(y & 1) * N:(y & 1) * N + N, (x & 1) * N:(x & 1) * N + N]] if own else []) + [h]
    ct.aws, ct.mapterhorn, ct.antarctic = plain, theirs, pil; f = f'{out}/edge-tile-{name}'; np.concatenate(parts).astype('<i2').tofile(f + '.i16')
    subprocess.check_call(['node', '--disable-warning=ExperimentalWarning', os.path.dirname(os.path.abspath(__file__)) + '/mmt1.mts', f + '.i16', '256', str(256 * len(parts)), '1', f + '.bin']); os.remove(f + '.i16'); print(name, (z, x, y), 'in this order:', first + rest, 'Mapterhorn' if own else '', 'the answer', flush=True)
def exact(z, x, y):                                      # the outline, each cell by its middle: how many edges its row crosses to the left of it
    n, N = 2 ** z, 256; out = np.zeros((N, N + 1), dtype=np.int64); row = lambda a: (1 - np.log(np.tan(np.radians(a)) + 1 / np.cos(np.radians(a))) / np.pi) / 2 * n
    for p in ct.outline()[0]:
        for r in p:
            X, Y = ((r[:, 0] + 180) / 360 * n - x) * N - 0.5, (row(np.clip(r[:, 1], -85.3, 85.3)) - y) * N - 0.5; X2, Y2 = np.roll(X, -1), np.roll(Y, -1); lo, hi = np.minimum(Y, Y2), np.maximum(Y, Y2)
            for k in np.nonzero((hi > 0) & (lo <= N - 1) & (lo != hi))[0]:
                j = np.arange(max(0, math.ceil(lo[k])), min(N, math.ceil(hi[k]))); c = np.clip(np.ceil(X[k] + (j - Y[k]) * (X2[k] - X[k]) / (Y2[k] - Y[k])), 0, N).astype(int); np.add.at(out, (j, c), 1)
    return out.cumsum(axis=1)[:, :N] % 2 == 1
if __name__ == '__main__':
    repo, work = [a.rstrip('/') for a in sys.argv[1:3]]; only = sys.argv[3:]; out = work + '/check'; ct.sketch.repo, ct.work, ct.sketch.work = repo, work, work; t0 = time.time()
    for d in (out, work + '/aws', work + '/tiles'): os.makedirs(d, exist_ok=True)
    ct.mends(); L = [(f'{a}-{z}', z, *where(z, lon, lat)) for a, z, lon, lat in PLACES if not only or a in only]; plain, used = ct.aws, set(); ct.aws = lambda *t: (used.add(t), plain(*t))[1]
    def get(t):
        _, z, x, y = t; plain(z, x, y); ct.mapterhorn(z - 1, x >> 1, y >> 1) if ct.true_land(z, x, y) else None
        for k in ([z - 8] if z > 8 else []) + ([z - 7] if z >= 8 and (x >> (z - 8)) in (0, 1, 254, 255) else []): plain(z - k, x >> k, y >> k)
    with ThreadPoolExecutor(12) as ex: list(ex.map(get, L))
    raw = lambda a, f: a.astype('<f4').tofile(f'{out}/{f}.f32'); todo = []; done = set(); pil = ct.antarctic
    for name, z, x, y in L:
        used.clear(); ct.antarctic = pil; h = ct.tile(z, x, y); h.astype('<i2').tofile(f'{out}/{name}.i16'); south = pil is not None and ct.true_land(z, x, y) and math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 1 - 0.5 / 256) / 2 ** z)))) < -60
        if south: ct.antarctic = exact; ct.tile(z, x, y).astype('<i2').tofile(f'{out}/{name}.outline.i16')
        for t in used:
            if t not in done and plain(*t) is not None: raw(plain(*t), 'old-%d-%d-%d' % t); done.add(t)
        p = ct.mapterhorn(z - 1, x >> 1, y >> 1) if ct.true_land(z, x, y) else None
        if p is not None: raw(p, f'parent-{z - 1}-{x >> 1}-{y >> 1}')
        todo.append(dict(name=name, z=z, x=x, y=y, own=bool(ct.true_land(z, x, y)), parent=p is not None, used=sorted(used), outline=bool(south)))
    if os.environ.get('FIXTURES'): ct.aws = plain; [fixture(a, z, x, y, os.environ['FIXTURES']) for (a, *_), (_, z, x, y) in zip([p for p in PLACES if not only or p[0] in only], L)]; sys.exit()
    ct.antarctic = pil; lon = (np.arange(720) + 0.5) / 2 - 180; rows = [85.1, 86, 89.9, -85.1, -87, -89.9]; ct.beyond(*np.meshgrid(lon, rows)).astype('<i2').tofile(f'{out}/beyond.i16')
    # (How cells are read between pixels, and the shore: over a real tile with land, low land and sea, at odd places.)
    m = ct.tile(9, *where(9, 4.9, 52.4)); m.astype('<i2').tofile(f'{out}/cells.in.i16'); fy, fx = np.linspace(0, 255, 700), np.linspace(0, 255, 900); c = ct.cells(m, fy, fx); c.tofile(f'{out}/cells.i16'); ct.shoal(c, 100).tofile(f'{out}/shoal.i16')
    m = ct.tile(10, *where(10, -68, -49.4)); m.astype('<i2').tofile(f'{out}/basin.in.i16'); ct.cells(m, fy, fx, True).tofile(f'{out}/basin.i16')          # (and by a dry basin)
    json.dump(dict(tiles=todo, beyond=rows), open(f'{out}/check.json', 'w')); print(len(L), 'tiles of the reference in', round(time.time() - t0), 's', flush=True)
    sys.exit(subprocess.call(['node', '--disable-warning=ExperimentalWarning', os.path.dirname(os.path.abspath(__file__)) + '/check_tiles.mts', repo, out]))
