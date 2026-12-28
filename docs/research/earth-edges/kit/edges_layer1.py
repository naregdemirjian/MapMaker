"""The satellite colours' data for the far north and south (D2000). Takes the whole Earth's layer 1 as docs/research/map-studio/
satellite-colours/kit made it (<l1 folder>/l1/world8192) and writes a copy of it, <out folder>/l1/world8192, changed only there:
  - south of 60 S nothing grows, and the ground is Antarctica's own dark brown rock (its tone read off the Landsat mosaic's sunlit rock);
  - in the far north the bare ground has its summer tone (arctic_ground.py), where Blue Marble saw only snow;
  - beyond 57 to 60 degrees the ice's share is the mapped one (ice_tiles.py), wherever it lies;
  - ice-share.u8 and ice-bare.u8 go with it, for scripts/build-mapcolour-earth.ts.
With the new heights beside it (<out folder>/work/earth-4096.i16), that script and the other kit's pack_tiles.py make the app's pictures.
usage: python3 -I edges_layer1.py <l1 folder> <work folder> <out folder>"""
import sys, os, shutil
import numpy as np
src, w, out = (a.rstrip('/') for a in sys.argv[1:4]); A, B = src + '/l1/world8192/', out + '/l1/world8192/'; os.makedirs(B, exist_ok=True); os.makedirs(out + '/work', exist_ok=True); os.makedirs(out + '/parts', exist_ok=True)
H, W = 4096, 8192; lat = 90 - (np.arange(H) + 0.5) * 180 / H; ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
south = ss(-lat, 59.5, 60.5)[:, None]; far = ss(np.abs(lat), 57, 60)[:, None]; rd = lambda p: np.fromfile(p, dtype=np.uint8).reshape(H, W)
wr = lambda n, a: np.round(np.clip(a, 0, 255)).astype(np.uint8).tofile(B + n)
for n in ('rain', 'mixed', 'conif', 'woodsav', 'sav', 'shrub', 'grass', 'wet', 'crop', 'mosaic', 'town', 'plants', 'year'): wr(n + '.u8', rd(A + n + '.u8') * (1 - south))
share = rd(w + '/ice-share.u8').astype(np.float32); near = rd(A + 'glnear.u8').astype(np.float32); wr('ice.u8', rd(A + 'ice.u8') * (1 - far) + share * far); wr('glnear.u8', near * (1 - far) + 255 * far)
for n in ('ice-share.u8', 'ice-bare.u8'): shutil.copy(w + '/' + n, B + n)
# The rock's tone before the rule brings it into its band of lightness (mapcolour.ts, groundColour): drawn about #6f6557.
ROCK = np.array([96, 80, 60], dtype=np.float32)
b = np.fromfile(A + 'bare.rgb', dtype=np.uint8).reshape(H, W, 3).astype(np.float32); R = 680; k = np.fromfile(w + '/arctic-ground.u8', dtype=np.uint8).reshape(R, W, 1) / 255.0; b[:R] += (np.fromfile(w + '/arctic-ground.rgb', dtype=np.uint8).reshape(R, W, 3) - b[:R]) * k; wr('bare.rgb', b * (1 - south[..., None]) + ROCK * south[..., None]); shutil.copy(w + '/earth-4096-new.i16', out + '/work/earth-4096.i16'); print('written', B)
