# The fast loop: one piece of the whole view, at the whole view's own scale and cells, in several variants side by side.
#   python3 piece7.py <galaxy> <out.jpg> "key=value key=value" "..." ...      (settings of flow, pink, light and camera alike)
import os, sys, time, pickle, numpy as np
from PIL import Image
import cam7, make7
from cam7 import look4
from bands7 import bands, points
COMP = ('floor', 'lane_share', 'lane_in', 'arm_gain', 'lane_c', 'lane_w', 'gap', 'gas_cloud', 'gas_scale', 'spurs', 'pieces', 'vary', 'bar_gas', 'bar_lane', 'bar_sweep', 'bar_pull', 'swirl', 'swirl_n', 'swirl2', 'swirl2_n', 'swirl2_w', 'bar_even', 'in_dust', 'bay_gas', 'gas_hole')      # these change the composition: made anew
P = dict(tx=-5.0, ty=5.0, h=16.49, W=512, H=512, half=8.6, N=880)
if os.environ.get('PIECE'): P['tx'], P['ty'] = map(float, os.environ['PIECE'].split(','))          # another place: PIECE=0,0
_D = {}; _MW = make7.found.mw_strands
def one(G, kv, P, T):
    T.append(time.time())
    a = {**cam7.A, 'over': cam7.A['over'], **P}; g = {}; c = dict(cam7.CAM7); gk = {}
    for s in kv.split():
        k, v = s.split('=', 1); v = eval(v); known = {**look4.shot3.CAM, **look4.DEV4, **cam7.CAM7}
        if not (k in a or k in cam7.GAINS or k in make7.F7 or k in G['K'] or k in known): raise SystemExit('no such setting: ' + k)          # one passed over in silence cost a false trial
        (a if k in a else g if k in cam7.GAINS else gk if k in make7.F7 or k in G['K'] else c)[k] = v
    G = dict(G); G['K'] = {**G['K'], **make7.F7, **G.get('own', {}), **gk}; make7.relight(G, G['K']); make7.restar(G, G['K']); T.append(time.time())
    key = str([(k, G['K'][k]) for k in sorted(G['K']) if k[:3] in ('fl_', 'lan', 'kap', 'act', 'war', 'col')]); make7.patch(); box = (a['tx'], a['ty'], a['half'])
    key += str([(k, G['K'].get(k)) for k in COMP])
    if key not in _D and any(k in gk for k in COMP):
        K = {**G['K'], 'comp_n': 640}; make7.found.mw_strands = _MW; lay = (make7.make6.layout_b if K['layout'] == 'b' else lambda K, s: make7.make6.layout_a(K))(K, K['seed']); make7.found.mw_strands = lambda: lay
        F = make7.composition7(K, 2048, K['seed']); make7.make6.middle(K, F, 2048, K['seed']); G['sig0'] = F['sig']; G['DX'], G['DY'] = make7._F['flow']; G['act'] = make7._F['act']
    if key not in _D: d = make7.dust7(G, box, a['N'], lambda *x: None); _D[key] = (*d, G['_rich'])
    G['dust'], sig, G['_rich'] = _D[key]; G['dbox'] = G['hbox'] = box; T.append(time.time()); G['hii'] = make7.pink7(G, sig, box, a['N']); T.append(time.time())
    f = (a['h'] / 36) ** a['sharp']          # the whole view's stars, not a closer view's
    L = cam7.expose(G, a['incl'], a['az'], a['h'], a['W'], a['H'], (a['tx'], a['ty'], 0), a['sharp'], a['clip'], a['over'] / f, a['soft'] * 36 / a['h'])
    g = {**cam7.GAINS, **g}; return look4.shot3.develop(sum(g[k] * L[k] for k in g), sum(g[k] * L[k + '_p'] for k in g), 7, {**look4.shot3.CAM, **look4.DEV4, **c})
if __name__ == '__main__':
    G = pickle.load(open(look4.O + 'G3_%s.pkl' % sys.argv[1], 'rb')); ims = []
    s = G['stars']; b = P['half'] + 1.0; k = (np.abs(s['x'] - P['tx']) < b) & (np.abs(s['y'] - P['ty']) < b); G['stars'] = {n: v[k] for n, v in s.items()}
    for kv in sys.argv[3:]:
        t = time.time(); T = []; im = one(G, kv, P, T); T.append(time.time()); ims.append(im); print('%-60s %s s | points %s | bands %s' % (kv[:60], '+'.join('%.0f' % (b - a) for a, b in zip(T, T[1:])), points(im), ' '.join('%.2f/%.2f' % p for p in bands(im))), flush=True)
    n = len(ims); w = 2 if n in (2, 4) else min(n, 3); s = ims[0].shape[0]; o = np.zeros(((s + 6) * -(-n // w), (s + 6) * w, 3), np.uint8)
    for i, im in enumerate(ims): y, x = divmod(i, w); o[y * (s + 6):y * (s + 6) + s, x * (s + 6):x * (s + 6) + s] = im
    Image.fromarray(o).save(sys.argv[2], quality=90)
