# The library (D369): of the pieces (less the speckled twentieth, their specks held), up to N that overlap little,
# rarer kinds of land first (the deserts thinned), and the strength they must be laid at to give back the Earth's.
#   [LINES_PCT=80] python -I select.py <out folder> [N]
# (LINES_PCT: only pieces at most as linear as that percentile of all, lines.py: lines laid by lot would not follow
# the planet's own valleys and ridges.)
import sys, os, numpy as np
OUT = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
SC = np.array([1 / 12, 1 / 12, 1 / 12, 1 / 6, 1 / 1.0, 10], np.float32)
pieces = np.load(f'{OUT}/pieces.npy').astype(np.float32); feats = np.load(f'{OUT}/feats.npy'); where = np.load(f'{OUT}/where.npy'); speck = np.load(f'{OUT}/speck.npy')
keep = speck <= np.percentile(speck, 95)
if os.environ.get('LINES_PCT'):
    lines = np.load(f'{OUT}/lines.npy'); keep &= lines <= np.percentile(lines, float(os.environ['LINES_PCT']))
pieces, feats, where = pieces[keep], feats[keep], where[keep]
lum = pieces.mean(-1, keepdims=True); most = 2.5 * np.sqrt((lum ** 2).mean())
pieces = pieces * np.minimum(1, most / np.maximum(np.abs(lum), 1e-6))
z = feats * SC
d2 = ((z[:, None, :] - z[None, :, :]) ** 2).sum(-1)
density = (d2 < 1.0).sum(1)
rng = np.random.default_rng(5)
prio = rng.random(len(z)) / np.sqrt(density)
order = np.argsort(-prio)
chosen = []
for k in order:
    lat, lon = where[k]
    ok = True
    for j in chosen:
        dy = abs(where[j, 0] - lat) * 111.2; dx = abs(((where[j, 1] - lon + 180) % 360) - 180) * 111.2 * np.cos(np.radians(lat))
        if dy < 0.6 * 156 and dx < 0.6 * 156: ok = False; break
    if ok: chosen.append(k)
    if len(chosen) >= N: break
chosen = np.array(chosen)
print('chosen', len(chosen), 'of', len(z))
L = feats[chosen, :3].mean(1); G = feats[chosen, 1] - feats[chosen, 0]
import collections
cls = np.where(L > 170, 'bright desert', np.where((G > 5) & (L < 90), 'dark green', np.where(L < 90, 'dark other', np.where(feats[chosen, 4] > 2.5, 'rough mid', 'smooth mid'))))
print(collections.Counter(cls).most_common())
np.save(f'{OUT}/lib-pieces.npy', np.clip(np.round(pieces[chosen]), -127, 127).astype(np.int8)); np.save(f'{OUT}/lib-feats.npy', feats[chosen]); np.save(f'{OUT}/lib-where.npy', where[chosen])
