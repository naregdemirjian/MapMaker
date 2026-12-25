"""The clouds' picture as two graphics cards made it, side by side, layer by layer and copy by copy (D1085):

    python3 -I card.py <folder> <folder>

each a folder written by e2e/globe-weather-card.ts (the test browser's, and the Windows check's `card`). Four numbers a
dot: low cloud, its form, the high sheet, the low cloud's top (layer 0); the wind's lines (two), its speed, open cells (1)."""
import gzip, json, os, sys
import numpy as np

a, b = sys.argv[1], sys.argv[2]
A, B = (json.load(open(os.path.join(x, 'card.json'))) for x in (a, b))
for x, y in ((a, A), (b, B)): print(f"{x}: {next(iter(y.values()))['drawnBy']}")
for way in (w for w in A if w in B):
    for l in A[way]['levels']:
        f = f"{way}-{l['layer']}-{l['level']}.rgba.gz"
        x, y = (np.frombuffer(gzip.open(os.path.join(p, f)).read(), np.uint8).reshape(-1, 4).astype(int) for p in (a, b))
        d, row = np.abs(x - y), lambda v, k: ' '.join(f'{n:{k}}' for n in v)
        print(f"{way} layer {l['layer']} copy {l['level']:2d} ({l['w']} x {l['h']}): mean {row(x.mean(0), '6.1f')} | {row(y.mean(0), '6.1f')} · most apart {row(d.max(0), '3d')} · apart by more than 2: {row(100 * (d > 2).mean(0), '.2f')} %")
    if A[way].get('numbers'): print(f"{way}: {A[way]['numbers']}\n{' ' * len(way)}| {B[way]['numbers']}")
