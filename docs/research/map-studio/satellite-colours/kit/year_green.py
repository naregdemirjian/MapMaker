# The year's mean greenness as a share of the three greenest months' (D4007), for farmland: fields green the year
# round against fields bare most of it. On the grid of the world's plants (10,240 x 5,120): <scratch>/l1/year.npy
#   python3 -I year_green.py <scratch folder> <kit folder>
import sys, os
import numpy as np
W, K = sys.argv[1].rstrip('/'), sys.argv[2].rstrip('/')
src = open(K + '/step1_layer1.py').read(); src = src[:src.index('def plants(')]
sys.argv = [sys.argv[0], W, K + '/step1-views.json', 'none']
exec(src)
tot = None; n = None
for mo in range(1, 13):
    a, geo = mosaic(R + f'gibs/ndvi/{mo:02d}/' + '{level}-{r}-{c}.png', 4, NDK, np.nan)
    ok = ~np.isnan(a); a = np.where(ok, np.maximum(a, 0), 0)
    tot = a if tot is None else tot + a; n = ok.astype(np.float32) if n is None else n + ok
top = np.nan_to_num(np.load(W + '/l1/world.npz')['plants'])
year = np.clip((tot / np.maximum(n, 1)) / np.maximum(top, 0.05), 0, 1).astype(np.float32)
year[(n < 6) | (top < 0.1)] = np.nan
np.save(W + '/l1/year.npy', year); print('year', year.shape, np.nanmean(year))
