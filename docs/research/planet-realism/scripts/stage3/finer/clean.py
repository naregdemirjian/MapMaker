# Where the rule is learned and pieces are cut (D369): wild land, not ice, north of 60 S; more than 6 px (15 km) from
# lakes and the photograph's water and 8 px from the sea (their darkness would enter the 10 km means), 4 px from land
# that is not wild, and off the rivers' own belts (a river's thin line hardly moves a 10 km mean).
import sys, json, numpy as np
from scipy import ndimage as nd
DL, DUMP, OUT = sys.argv[1:4]
GW, GH = 16384, 8192; D = 360 / GW
def bits(n): return np.unpackbits(np.fromfile(f'{DL}/{n}.bits', np.uint8))[:GW * GH].reshape(GH, GW).astype(bool)
land = bits('land'); lakes = bits('lakes'); pw = bits('pwater'); rivers = bits('rivers')
wild4 = np.fromfile(f'{DUMP}/wild.u8', np.uint8).reshape(2048, 4096) > 0
kind4 = np.fromfile(f'{DUMP}/kind.u8', np.uint8).reshape(2048, 4096); kinds = json.load(open(f'{DUMP}/kinds.json'))
ice4 = (kind4 == kinds.index('ice')) | (kind4 == kinds.index('seaIce'))
wild = np.repeat(np.repeat(wild4 & ~ice4, 4, 0), 4, 1)
clean = np.zeros((GH, GW), bool)
for r0 in range(0, GH, 1024):
    a0, a1 = max(0, r0 - 16), min(GH, r0 + 1024 + 16); s = slice(r0 - a0, r0 - a0 + 1024)
    far = lambda m, d: ~nd.binary_dilation(m[a0:a1], iterations=d)[s]
    clean[r0:r0 + 1024] = land[r0:r0 + 1024] & wild[r0:r0 + 1024] & far(lakes | pw, 6) & far(~land, 8) & far(~wild & land, 4) & far(rivers, 1)
clean[int((90 + 60) / D):] = False
print('clean share of land', clean.sum() / land.sum(), flush=True)
np.packbits(clean).tofile(f'{OUT}/clean.bits')
