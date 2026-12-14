# The pieces' isolated specks (D369): for each piece, the share of its pixels far (twice the pieces' brightness rms)
# from the mean of their 3 x 3 neighbours: the speckled twentieth (mostly snow in the Pamirs and the Karakoram) is left
# out of the library by select.py.
#   python -I speck.py <out folder>
import sys, numpy as np
from scipy import ndimage as nd
OUT = sys.argv[1]
p = np.load(f'{OUT}/pieces.npy').astype(np.float32)
L = p.mean(-1); g = np.sqrt((L ** 2).mean())
loc = np.stack([nd.uniform_filter(L[k], 3, mode='nearest') for k in range(len(L))])
frac = (np.abs(L - loc) > 2.0 * g).mean((1, 2))
print('brightness rms', round(float(g), 2), 'speck share percentiles 50 75 90 95 99:', np.percentile(frac, [50, 75, 90, 95, 99]).round(4))
np.save(f'{OUT}/speck.npy', frac)
