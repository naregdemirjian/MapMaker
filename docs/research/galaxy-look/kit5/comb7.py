# One spot's dust alone, seen from above, with one thing of its flow changed or switched off a tile: how the cause of a fault is found (round 6).
#   python3 comb7.py <galaxy> <out.jpg> "" "key=value ..." "nolane=1" ...    AT=x,y,half in the environment (kpc), N=pixels, COLS=tiles a row
import sys, os, pickle, time, numpy as np
sys.path.insert(0, os.environ.get('K5', '.')); sys.path.insert(0, '.')
from PIL import Image, ImageDraw
import make7, flow7
from cam7 import look4
cx, cy, half = (float(v) for v in os.environ.get('AT', '-1.8,5.15,0.8').split(',')); N = int(os.environ.get('N', '360'))
G = pickle.load(open(look4.O + 'G3_%s.pkl' % sys.argv[1], 'rb')); G['K'] = {**G['K'], **make7.F7, **G.get('own', {})}; make7.patch()
K0 = G['K']; T = []
for spec in sys.argv[3:]:
    k = {}; least = 0.0; nolane = 0
    for s in spec.split():
        a, v = s.split('=', 1); v = eval(v)
        if a == 'least': least = v
        elif a == 'nolane': nolane = v
        else:
            if a not in K0: raise SystemExit('no such setting: ' + a)
            k[a] = v
    t = time.time(); G_ = {**G, 'DX': 0 * G['DX'], 'DY': 0 * G['DY']} if nolane else G; out, Ls = flow7.lay({**K0, **k}, G_, cx, cy, half, N, 2, least=least, soft=k.get('fl_soft', K0['fl_soft'])); s = out.sum(0) * (2 * 0.6 / out.shape[0]); s = s[::-1]
    im = 255 * np.exp(-s / max(1e-6, np.percentile(s, 60)) * 0.5); im = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).convert('RGB'); ImageDraw.Draw(im).text((4, 4), spec or 'as it is', fill=(255, 60, 60)); T.append(im); print('%-50s %d sizes to %.0f pc, %.1f s, spread %.2f of mean' % (spec, len(Ls), 1000 * min(Ls), time.time() - t, s.std() / s.mean()), flush=True)
c = int(os.environ.get('COLS', '4')); r = (len(T) + c - 1) // c; o = Image.new('RGB', (c * (N + 4), r * (N + 4)))
for i, im in enumerate(T): o.paste(im, ((i % c) * (N + 4), (i // c) * (N + 4)))
o.save(sys.argv[2], quality=93)
