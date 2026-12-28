"""Where the sea floor of the app's Terrain Tiles is plainly wrong (61 N to 61 S), and what is truly there: data/terrain/sea-mends.bin (D2000).
The tiles have, at every zoom: a false flat sea (0 to -8 m where it is hundreds or thousands deep: whole squares of a degree off the Marquesas,
in the Philippines, off Kamchatka; shelves, fjords), and false land: a second copy of an island beside the true one, banks and reefs as land.
Found by laying them beside GEBCO_2026, the shipped coast and Mapterhorn's land, on cells of one minute of arc:
  flat   sea by the coast, over -8 m in the tiles, its colour more than 8 (of 255) off GEBCO's; three cells and more together; grown by up to
         ten cells over sea whose colour is more than 6 off
  false  sea by the coast, no land in Mapterhorn, land in the tiles: a body of its own, a cell and more away from all true land (what touches true
         land stays as the tiles have it: the shores of river deltas move, and a cut along cells would show as steps)
  beside an island (tiles that hold islands only): more than a tenth of the cell false land
But GEBCO's own false holes in shallow seas (pits.py) are left out: there the tiles' floor stays, or the depth about them is carried on.
Each such cell gets GEBCO's depth (the mean of its sea; carried on where GEBCO has none), blended out over five cells.
Also lists of zoom-8 tiles: those whose land is islands only (each under LIMIT km2) and better drawn by Mapterhorn (close in their land is taken
from it), and those where a bay, a fjord or a lagoon is filled with land and Mapterhorn has it right (British Columbia, Lake Chilika), at zoom 8 or in the finer zooms only
(finer.py: the Gulf of Saint Lawrence, Kamchatka, Puget Sound); and those with land lower than -15 m in forty cells and more together, seven and more from any sea (the Dead Sea, Qattara, Turfan, Death Valley, the Caspian's shores: their depths are no sea floor), and those of them that no sea comes near (three cells): there all that lies at 0 m is ground too.
usage: python3 -I sea_mends.py <repository> <work folder: gebco-mid.i16 from gebco.py, z7/ z8/ mh7/ from sea_tiles.py> <out .i16> [LIMIT, 12000]
then:  node mmt1.mts <out .i16> 2000 <the height it names> 1 data/terrain/sea-mends.bin        The layout: README.md."""
import sys, json, math, time, os
import numpy as np
from PIL import Image, ImageDraw
from multiprocessing import Pool
from scipy.ndimage import distance_transform_edt, binary_propagation, binary_dilation, binary_opening, gaussian_filter, map_coordinates, label
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pits, shores
repo, w8, out = [a.rstrip('/') for a in sys.argv[1:4]]; LIMIT = float(sys.argv[4]) if len(sys.argv) > 4 else 12000
FILLED = 3                                             # km2: a patch of land where the coast and Mapterhorn have sea
# Tiles of zoom 8 that the rules below leave out by little, looked at one by one: the dashes along Washington's and California's shores, the
# Amazon's arms and bays, the Dee and the Mersey, the Rufiji's delta, Malpelo at its size.
NEEDLE = [-69.5229, 47.9936, -69.5177, 47.9444, 350]             # a false needle of land off Cacouna in the Saint Lawrence, in Mapterhorn itself: gone straight over like Alaska's seam (longitude, latitude, twice; metres)
LOOKED = ((39, 89), (39, 95), (40, 98), (41, 88), (41, 89), (41, 101), (42, 101), (48, 105), (48, 109), (61, 78), (69, 125), (77, 150), (78, 95), (91, 129), (92, 127), (92, 129), (93, 129), (95, 128), (125, 83), (135, 76), (155, 133), (205, 127))
SALT = ((76, 113), (76, 114))                          # (Haiti's salt flats by Gonaives and Grande Saline: water in Mapterhorn, land to all others)
# Land and sea floor broken along a line one cell wide, the only ones there are (every tile looked through): a wall of 13,824 m by Yemen's coast at 14.985 N, a
# ditch across north-west Arabia at 29.03 N (tiles of zoom 8: their land is Mapterhorn's too, and Monterey Bay's: a square of land in the finer zooms); and cracks of 0 m in the sea (west, south, east, north).
BROKEN = ((163, 117), (164, 117), (153, 106), (154, 106), (41, 99)); CRACKS = ((50.0, 14.985, 51.02, 14.985), (-129.0, 51.99, -129.0, 52.23), (155.0, 55.03, 155.0, 56.02))
# An island the fine heights have a hole for (Visokoi, South Sandwich Islands; bodies.py draws its outline): GEBCO's heights of it (west, south, east, north).
LANDS = ((-27.36, -56.80, -27.04, -56.62),)
# Water in Mapterhorn itself that stands over the sea as level ground, amid low land: tiles of zoom 8, and at which whole metres (where far more false land lies level at that height than true). By steep coasts,
# and where waves lie on it, boxes do better: SEAS in shores.py.
PLATES = ((78, 89, (1, 3)), (78, 88, (1, 3)), (76, 90, (1, 2)), (77, 90, (4,)), (77, 88, (1,)),                                                             # the Saint Lawrence's mouth and Lake Saint-Pierre, the Saguenay
          (81, 76, (1, 2)), (79, 77, (1, 2)), (79, 76, (2, 4)), (85, 83, (1,)),                                                             # the firths of Ungava Bay, Lake Melville
          (40, 90, (1,)), (15, 75, (1,)), (137, 132, (1,)), (218, 98, (1,)), (215, 140, (1,)))                                              # the Columbia, Bristol Bay, the Congo, Korea, King Sound
# Flats at sea level far from it, not low enough to be found by the rule: Lake Eyre's, Sarykamysh. (Not the Rann of Kutch: beside it the marsh reaches the sea, and the list ended on a straight line.)
FLATS = ((225, 148), (226, 148), (225, 149), (226, 149), (227, 149), (225, 150), (227, 150), (172, 94))
W, H, TOP, n8 = 21600, 7320, 61, 256; t0 = time.time(); eight = np.ones((3, 3), dtype=bool); say = lambda *a: print(*a, round(time.time() - t0), 's', flush=True)
dec = lambda f: (lambda a: a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768)(np.asarray(Image.open(f).convert('RGB')).astype(np.float32))
row = lambda lat: (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / np.pi) / 2
P = None
def init():                                            # the shipped land in zoom 8's own columns and rows, and each piece's box
    global P, BX
    P = []; b = []
    for p in json.load(open(repo + '/data/natural-earth/ne-10m.json'))['layers']['land']['items']:
        q = [np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p]; P.append([np.stack([(a[:, 0] + 180) / 360 * n8, row(np.clip(a[:, 1], -85, 85)) * n8], axis=1) for a in q]); b.append((*P[-1][0].min(axis=0), *P[-1][0].max(axis=0)))
    BX = np.array(b)
def pixels(t):                                         # a zoom-8 tile's cells: false land and true land gathered on the one-minute cells; how much each source has wrong
    x, y = t; a = dec(f'{w8}/z8/{x}-{y}.png')
    try: m = dec(f'{w8}/mh7/{x // 2}-{y // 2}.webp')[(y % 2) * 256:(y % 2) * 256 + 256, (x % 2) * 256:(x % 2) * 256 + 256]
    except Exception: m = np.zeros((256, 256))
    im = Image.new('L', (512, 512), 0); d = ImageDraw.Draw(im)
    for i in np.nonzero((BX[:, 0] < x + 1) & (BX[:, 2] > x) & (BX[:, 1] < y + 1) & (BX[:, 3] > y))[0]:
        for k, r in enumerate(P[i]): d.polygon([(u, v) for u, v in ((r - [x, y]) * 512).tolist()], fill=0 if k else 255)
    at = (np.arange(256) + 0.5) / 256; lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + at) / n8)))); m = shores.sunk(m, (x + at) / n8 * 360 - 180, lat)
    c = np.asarray(im).reshape(256, 2, 256, 2).mean(axis=(1, 3)) / 255; false = (a > 0.5) & (m <= 0.5) & (c == 0); i = np.floor((x + at) / n8 * W).astype(int) % W; j = np.clip(np.floor((TOP - lat) * 60).astype(int), 0, H - 1)
    u, inv = np.unique((j[:, None] * W + i[None, :]).ravel(), return_inverse=True); km2 = (40075 / n8 / 256 * math.cos(math.radians(lat[128]))) ** 2; C = c > 0.5
    # (Filled: the largest patch of land there, a kilometre and more wide, where the coast and the other source have sea.)
    def patch(q): L, k = label(binary_opening(q & (c < 0.5), eight)); return np.bincount(L.ravel())[1:].max() * km2 if k else 0.0
    return x, y, patch((a > 0.5) & (m <= 0.5)), patch((m > 0.5) & (a <= 0.5)), u, np.bincount(inv), np.bincount(inv[false.ravel()], minlength=len(u)), np.bincount(inv[(m > 0.5).ravel()], minlength=len(u)), C.sum() * km2, ((a > 0.5) != C).sum() * km2, ((m > 0.5) != C).sum() * km2
def main():
    g = np.memmap(w8 + '/gebco-mid.i16', dtype='<i2', mode='r').reshape(H * 4, W * 4); G, low = np.zeros((H, W), dtype=np.float32), np.zeros((H, W), dtype=np.float32); GS = np.zeros((H, W), dtype=np.uint8)
    for j in range(H): a = np.asarray(g[4 * j:4 * j + 4]).astype(np.float32).reshape(4, W, 4).transpose(1, 0, 2).reshape(W, 16); s = a < 0; k = s.sum(axis=1); G[j] = np.where(k > 0, (a * s).sum(axis=1) / np.maximum(k, 1), 0); GS[j] = k; low[j] = a.min(axis=1)
    say('GEBCO on cells of one minute')
    lat = TOP - (np.arange(H) + 0.5) / 60; N = 128 * 256; fy = row(lat) * N - 0.5; fx = (np.arange(W) + 0.5) / W * N - 0.5; Y, X = np.floor(fy).astype(int), np.floor(fx).astype(int); ay, ax = (fy - Y).astype(np.float32), (fx - X).astype(np.float32)
    A = np.full((H, W), np.nan, dtype=np.float32); strip = {}
    def line(y):                                       # a whole pixel row of the app's zoom 7
        k = y // 256
        if k not in strip:
            for q in [q for q in strip if q < k - 1]: del strip[q]
            strip[k] = np.concatenate([dec(f) if os.path.exists(f := f'{w8}/z7/{x}-{k}.png') else np.full((256, 256), np.nan, dtype=np.float32) for x in range(128)], axis=1)
        return strip[k][y % 256]
    for j in range(H): v = [r[X % N] * (1 - ax) + r[(X + 1) % N] * ax for r in (line(Y[j]), line(Y[j] + 1))]; A[j] = v[0] * (1 - ay[j]) + v[1] * ay[j]
    A = np.where(np.isfinite(A), A, G); say('the tiles on the same')
    hole = pits.holes(low, A, TOP); G[hole] = 0; GS[hole] = 0; say('false holes in GEBCO, their cells', int(hole.sum())); del hole, low
    im = Image.new('L', (W * 2, H * 2), 0); d = ImageDraw.Draw(im); big = {}
    for p in json.load(open(repo + '/data/natural-earth/ne-10m.json'))['layers']['land']['items']:
        q = [np.array(r, dtype=np.int64).reshape(-1, 2).cumsum(axis=0) * 1e-4 for r in p]
        if q[0][:, 1].max() < -62 or q[0][:, 1].min() > 62: continue
        for k, a in enumerate(q): d.polygon(list(zip(((a[:, 0] + 180) * 120).tolist(), ((TOP - a[:, 1]) * 120).tolist())), fill=0 if k else 255)
        a = q[0]; x, y = a[:, 0] * np.cos(np.radians(a[:, 1].mean())), a[:, 1]; km2 = abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2 * 111.195 ** 2
        for a in q:                                    # the zoom-8 tiles its shore runs through
            s = np.maximum(1, np.ceil(np.abs(np.diff(a, axis=0)).max(axis=1) / 0.05).astype(int)); r = np.repeat(np.arange(len(s)), s); f = (np.arange(len(r)) - np.repeat(np.cumsum(s) - s, s)) / np.repeat(s, s); b = a[r] + (a[r + 1] - a[r]) * f[:, None]; b = b[np.abs(b[:, 1]) < 62]
            for t in set(zip((np.floor((b[:, 0] + 180) / 360 * n8).astype(int) % n8).tolist(), np.floor(row(b[:, 1]) * n8).astype(int).tolist())): big[t] = max(big.get(t, 0), km2)
    m = np.asarray(im).reshape(H, 2, W, 2); some, whole = m.max(axis=(1, 3)) > 0, m.min(axis=(1, 3)) > 0; del im, m; say('the coast')
    off = distance_transform_edt(whole); lb, k = label((off > 6) & (A < -15), structure=eight); j, i = np.nonzero((np.bincount(lb.ravel()) >= 40)[lb] & (lb > 0)); del lb; dry = sorted({(min(255, max(0, x + a)), y + b) for x, y in set(zip((i * n8 // W).tolist(), np.floor(row(lat[j]) * n8).astype(int).tolist())) for a in (-1, 0, 1) for b in (-1, 0, 1)} | set(FLATS), key=lambda t: t[::-1])          # (and their neighbours)
    near = np.zeros((n8, n8), dtype=bool); j, i = np.nonzero(off <= 3); near[np.floor(row(lat[j]) * n8).astype(int), i * n8 // W] = True; del off; inland = [t for t in dry if not near[t[1], t[0]]]; say('tiles by land lower than -15 m', len(dry), 'no sea near', len(inland))
    n, false, true = (np.zeros(W * H, dtype=np.int32) for _ in range(3)); isle = np.zeros((n8, n8), dtype=bool); err = np.zeros(3); filled = []
    with Pool(4, init) as pool:
        for x, y, pa, pm, u, c, f, t, land, ea, em in pool.imap_unordered(pixels, [tuple(t) for t in json.load(open(w8 + '/z8.json'))], chunksize=16):
            n[u] += c; false[u] += f; true[u] += t
            if land > 0 and big.get((x, y), 1e9) < LIMIT and (em <= 1.5 or em <= 0.5 * ea or em <= 0.12 * land): isle[y, x] = True; err += (land, ea, em)
            elif pa >= FILLED and pm < 0.3 * pa and em <= ea and (x, y) not in SALT: filled.append((x, y, pa, pm, ea, em))
    say('beside those: tiles with a bay, a fjord or a lagoon filled', len(filled), 'patches of %.0f km2, wrong in all %.0f km2, in Mapterhorn %.0f km2' % tuple(sum(q[k] for q in filled) for k in (2, 4, 5)))
    # (False land of the finer zooms: a patch of 2 km2 or 10 in all, where Mapterhorn has little false land itself and what goes with the old land is no more than what is gained.)
    finer = [q for q in json.load(open(w8 + '/finer.json')) if (q[3] >= 2 or q[2] >= 10) and q[9] < 0.3 * q[3] and q[4] + q[8] <= q[2] + q[6] and not isle[q[1], q[0]] and tuple(q[:2]) not in SALT and tuple(q[:2]) not in {f[:2] for f in filled}]
    say('and with false land in the finer zooms only', len(finer), 'false %.0f km2, lost %.0f km2, won %.0f km2, false in Mapterhorn %.0f km2' % tuple(sum(q[k] for q in finer) for k in (2, 4, 6, 8)))
    for x, y in [q[:2] for q in filled] + [q[:2] for q in finer] + list(LOOKED) + list(BROKEN): isle[y, x] = True
    n, false, true = (a.reshape(H, W) for a in (n, false, true)); say('false land; tiles of islands only %d (land %.0f km2; wrong in the tiles %.0f km2, in Mapterhorn %.0f km2)' % (isle.sum(), *err))
    st = [(-11000, '071624'), (-6000, '0c2335'), (-3000, '14324a'), (-1000, '1a3f5b'), (-200, '22506f'), (0, '2d6283')]; xs = [a for a, _ in st]; cs = np.array([[int(c[k:k + 2], 16) for k in (0, 2, 4)] for _, c in st])
    sea = ~some & (GS == 16); D = np.zeros((H, W), dtype=np.float32); D[sea] = np.sqrt(sum((np.interp(np.minimum(A[sea], 0), xs, cs[:, q]) - np.interp(G[sea], xs, cs[:, q])) ** 2 for q in range(3)))
    f = sea & (D > 8) & (A > -8); lb, k = label(f, structure=eight); size = np.bincount(lb.ravel()); size[0] = 0; f1 = (size >= 3)[lb]; del lb
    
    lb, k = label((false > 0) | (true > 0) | some, structure=eight); own = np.ones(k + 1, dtype=bool); own[np.unique(lb[(true > 0) | some])] = False; own[0] = False; apart = own[lb]; del lb          # (land in the tiles that hangs together with no true land)
    f2 = apart & (false > 0); it = isle[np.floor(row(lat) * n8).astype(int)][:, np.floor((np.arange(W) + 0.5) / W * n8).astype(int)]; f3 = it & (false > 0.1 * n)
    km2 = (1.8532 ** 2 * np.cos(np.radians(lat)))[:, None]; print('flat %.0f km2, false land %.0f km2, beside islands %.0f km2' % tuple((q * km2).sum() for q in (f1, f2, f3)))
    full = f1 | f2 | f3 | binary_propagation(f1, mask=sea & (D > 6) & (distance_transform_edt(~f1) <= 10), structure=eight) | (binary_dilation(f2 | f3, structure=eight) & ~some & (GS > 0))
    for x0, y0, x1, y1 in CRACKS: q = np.s_[int((TOP - y1) * 60 - 0.5):int((TOP - y0) * 60 + 0.5) + 1, int((x0 + 180) * 60 - 0.5):int((x1 + 180) * 60 + 0.5) + 1]; full[q] |= ~whole[q]
    for x0, y0, x1, y1 in LANDS: q = np.s_[round((TOP - y1) * 60):round((TOP - y0) * 60), round((x0 + 180) * 60):round((x1 + 180) * 60)]; full[q] |= ~whole[q]          # (the tiles have a second copy of it beside the true one)
    full |= binary_dilation(full, structure=eight) & ~whole          # (a cell more: the tiles' own cells run over a square's edge)
    v = np.clip(1 - (distance_transform_edt(~full) - 0.5) / 5, 0, 1); w = np.round(v * v * (3 - 2 * v) * 15).astype(np.int16); w[whole] = 0; none = ~some & (true == 0) & (binary_dilation(f2, structure=eight) | (f1 & (A > 0.5) & ((false == 0) | apart)))
    # GEBCO's depth; where it has no sea (or hardly any) carried on from around
    ok = GS >= 4; q, k = np.where(ok, G, 0).astype(np.float32), ok.astype(np.float32); z = np.where(ok, G, 0).astype(np.float32)
    for sig in (1, 2, 4, 8, 16):
        c = gaussian_filter(k, sig, mode=('nearest', 'wrap')); r = ~ok & (c > 0.02); z[r] = (gaussian_filter(q, sig, mode=('nearest', 'wrap')) / np.maximum(c, 1e-6))[r]; ok = ok | r
    z = np.minimum(-1, z); say('cells mended', int(full.sum()), 'with their rims', int((w > 0).sum()), 'no land there', int((none & (w > 0)).sum()))
    B, ACROSS = 10, 200; b = (w > 0).reshape(H // B, B, W // B, B).any(axis=(1, 3)); by, bx = np.nonzero(b); k = len(by); R = -(-k // ACROSS)
    depth, weight = np.zeros((R * B, ACROSS * B), dtype=np.int16), np.zeros((R * B, ACROSS * B), dtype=np.int16); zi, wi = np.round(z).astype(np.int16), w + 16 * (none & (w > 0))
    for i in range(k):                                 # (depths that no place reads are given their neighbour's: the file is a third smaller)
        r, c = i // ACROSS * B, i % ACROSS * B; s = np.s_[by[i] * B:by[i] * B + B, bx[i] * B:bx[i] * B + B]; q = zi[s].copy(); e = np.pad(w[s] > 0, 1); read = np.any([e[1 + a:11 + a, 1 + b:11 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)], axis=0)
        for x in range(1, B): q[:, x] = np.where(read[:, x], q[:, x], q[:, x - 1])
        depth[r:r + B, c:c + B] = q; weight[r:r + B, c:c + B] = wi[s]
    lands = []
    for x0, y0, x1, y1 in LANDS:                       # (its first column from 180 W and row from 90 N, each as whole degrees and what is over; columns, rows; then the heights, the sea round it down to -300 m)
        c0, c1, r0, r1 = round((x0 + 180) * 240), round((x1 + 180) * 240), round((TOP - y1) * 240), round((TOP - y0) * 240); q = np.maximum(-300, np.asarray(g[r0:r1, c0:c1]).astype(np.int32)); r = r0 + (90 - TOP) * 240; lands += [[c0 // 240, c0 % 240, r // 240, r % 240, c1 - c0, r1 - r0], q.ravel()]
    # (Two places and a number, nine values: each place from 180 W and 90 N, as whole degrees and ten-thousandths. The seam of alaska.py: both ends of each piece,
    # and how far to go over it, in metres; the seas that stand too high: the corners of each box, and how many metres.)
    def two(rows): q = np.round((np.array([r[:4] for r in rows], float).reshape(-1, 2) * [1, -1] + [180, 90]) * 1e4).astype(np.int32); return np.concatenate([np.stack([q // 10000, q % 10000], axis=2).reshape(-1, 8), np.array([[r[4]] for r in rows], dtype=np.int32)], axis=1).ravel()
    seam = json.load(open(w8 + '/seam.json')) + [NEEDLE]; high = [(w_, n_, e_, s_, q) for w_, s_, e_, n_, q in shores.SEAS]; say('plates', len(PLATES), 'pieces of the seam', len(seam), 'seas that stand too high', len(high))
    lands += [[len(PLATES)], *[(x, y, sum(1 << h for h in hs)) for x, y, hs in PLATES], [len(seam)], two(seam), [len(high)], two(high)]
    iy, ix = np.nonzero(isle); top = np.concatenate([[k & 0x7fff, k >> 15, len(iy), 0], np.stack([bx, by + (90 - TOP) * 60 // B], axis=1).ravel(), np.stack([ix, iy], axis=1).ravel(), [len(dry)], np.array(dry, dtype=np.int32).ravel(), [len(inland)], np.array(inland, dtype=np.int32).ravel(), [len(LANDS)], *lands]).astype(np.int16)
    top = np.concatenate([top, np.zeros(-len(top) % (ACROSS * B), dtype=np.int16)]).reshape(-1, ACROSS * B); top[0, 3] = len(top); m = np.concatenate([top, depth, weight]); m.astype('<i2').tofile(out); say(out, 'blocks', k, 'width', m.shape[1], 'height', m.shape[0])
    np.savez(out + '.npz', w=w, z=zi, none=none, A=A, isle=isle, sea=sea)
if __name__ == '__main__': main()
