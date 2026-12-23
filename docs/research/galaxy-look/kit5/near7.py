# The fast loop for the CLOSE view: one strip of it, at the close view's own scale and star law, in several variants side by side.
#   python3 near7.py <galaxy> <out.jpg> "key=value ..." "..." ...      NEAR=tx,ty,h,W,H in the environment (kpc; pixels); cell= the dust's cell in parsecs
import os, sys, time, pickle, numpy as np
from PIL import Image
import cam7, make7
from cam7 import look4
tx, ty, h, W, H = (float(v) for v in os.environ.get('NEAR', '-3.25,7.25,9,470,900').split(',')); W, H = int(W), int(H); _D = {}
def one(G0, kv):
    a = dict(cam7.A); g = dict(cam7.GAINS); c = dict(cam7.CAM7); gk = {}; cell = 8.0; known = {**look4.shot3.CAM, **look4.DEV4, **c}
    for s in kv.split():
        k, v = s.split('=', 1); v = eval(v)
        if k == 'cell': cell = v; continue
        if not (k in a or k in g or k in make7.F7 or k in G0['K'] or k in known): raise SystemExit('no such setting: ' + k)
        (a if k in a else g if k in g else gk if k in make7.F7 or k in G0['K'] else c)[k] = v
    G = dict(G0); G['K'] = {**G['K'], **make7.F7, **G.get('own', {}), **gk}; make7.relight(G, G['K']); view = h * H / 1118.0; half = 0.5 * max(view, view * W / H) + 0.1; N = int(2000 * half / cell)
    key = str([cell] + [(k, G['K'][k]) for k in sorted(G['K']) if k[:3] in ('fl_', 'lan', 'kap', 'act', 'war', 'nea')])
    if key not in _D: make7.patch(); d = make7.dust7(G, (tx, ty, half), N, lambda *x: None); _D.clear(); _D[key] = (*d, G['_rich'])
    G['dust'], sig, G['_rich'] = _D[key]; G['dbox'] = G['hbox'] = (tx, ty, half); G['hii'] = make7.pink7(G, sig, (tx, ty, half), N)
    make7.restar(G, G['K'], h, (tx, ty, half))
    L = cam7.expose(G, 0, a['az'], view, W, H, (tx, ty, 0), a['sharp'], a['clip'], a['over'] * (h / view) ** a['sharp'], a['soft'] * h / view)
    return look4.shot3.develop(sum(g[k] * L[k] for k in g), sum(g[k] * L[k + '_p'] for k in g), 7, {**look4.shot3.CAM, **look4.DEV4, **c})
if __name__ == '__main__':
    G = pickle.load(open(look4.O + 'G3_%s.pkl' % sys.argv[1], 'rb')); ims = []
    for kv in sys.argv[3:]: t = time.time(); ims.append(np.asarray(one(G, kv))); print('%-70s %.0f s' % (kv[:70], time.time() - t), flush=True)
    o = np.zeros((H, (W + 6) * len(ims), 3), np.uint8)
    for i, im in enumerate(ims): o[:, i * (W + 6):i * (W + 6) + W] = im
    Image.fromarray(o).save(sys.argv[2], quality=92)
