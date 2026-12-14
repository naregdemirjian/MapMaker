# Phase 0 of the foundation plan: the yardstick's table. The Earth, the Earth through our relief (if measured) and
# the planets' middle and range, measure by measure, from measure.py's and world.ts's files in <scratch>/out.
#   python table.py <scratch> <planets, e.g. p01,p02,...> [<other world>=<title> ...]  > table.md
import sys, json, os, numpy as np
S = sys.argv[1]; names = sys.argv[2].split(','); others = [a.partition('=')[::2] for a in sys.argv[3:]]
load = lambda n: json.load(open(S+'/out/measure-%s.json' % n)) if os.path.exists(S+'/out/measure-%s.json' % n) else {}
earth = load('earth'); P = [load(n) for n in names]; P = [p for p in P if p]; O = [(t, load(n)) for n, t in others]
def fmt(v):
    if isinstance(v, list): return ' / '.join(fmt(x) for x in v)
    if v is None or (isinstance(v, float) and v != v): return ''
    return ('%.2f' % v if abs(v) < 10 else '%.1f' % v if abs(v) < 100 else format(int(round(v)), ',')) if isinstance(v, float) and v != int(v) else format(int(v), ',')
def spread(k):
    vals = [p[k] for p in P if k in p and not isinstance(p[k], list)]
    if not vals:
        vs = [p[k] for p in P if k in p]
        if not vs: return ''
        a = np.array(vs, float); return ' / '.join(fmt(float(np.median(a[:, i]))) for i in range(a.shape[1]))
    a = np.array(vals, float); a = a[np.isfinite(a)]
    return '%s (%s to %s)' % (fmt(float(np.median(a))), fmt(float(a.min())), fmt(float(a.max()))) if a.size else ''
keys = list(earth.keys())
for p in P:
    for k in p:
        if k not in keys: keys.append(k)
print('| Measure | The Earth | '+''.join(t+' | ' for t, _ in O)+'%d planets: middle (least to most) |' % len(P))
print('|---|---|'+'---|'*len(O)+'---|')
for k in keys: print('| %s | %s | ' % (k[0].upper()+k[1:], fmt(earth.get(k)))+''.join(fmt(o.get(k))+' | ' for _, o in O)+spread(k)+' |')
wf = S+'/out/world.json'
if os.path.exists(wf):
    W = json.load(open(wf)); E = json.load(open(S+'/out/earth-plates.json')) if os.path.exists(S+'/out/earth-plates.json') else {}
    def sp(f):
        a = np.array([f(w) for w in W], float); return '%s (%s to %s)' % (fmt(float(np.median(a))), fmt(float(a.min())), fmt(float(a.max())))
    print('\n| The plate history (cells of 240 km) | The Earth | %d planets today | through the history (mean) | at its start |' % len(W)); print('|---|---|---|---|---|')
    for k, title, e in (('pieces', 'Plates as the history numbers them (those welded to another counted apart)', None), ('plates', 'Plates (what moves as one)', E.get('plates')), ('plates1M', 'Plates over 1 million km2', E.get('plates1M')), ('top7', 'The 7 greatest plates, % of the surface', E.get('top7')),
                        ('blocks1M', 'Blocks of continental crust over 1 million km2', None), ('masses1M', 'Land masses over 1 million km2 (at the cells)', None)):
        print('| %s | %s | %s | %s | %s |' % (title, fmt(e) if e is not None else '', sp(lambda w: w['today'][k]), sp(lambda w: w['mean'][k]), sp(lambda w: w['start'][k])))
    print('| Plates under the greatest land mass (each a twentieth of it or more) | | %s | | %s |' % (sp(lambda w: w['today']['platesUnderGreatest']), sp(lambda w: w['start']['platesUnderGreatest'])))
    print('| Seconds to make the history here | | %s | | |' % sp(lambda w: w['seconds']))
