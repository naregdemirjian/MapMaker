# Two sets of planets measured by measure.py, beside the Earth: for every number the Earth's, each set's middle, and
# how many planets of the second set are nearer the Earth than the first set's middle is.
#   python sets.py <bench folder> <first set's letter> <second set's letter> [word ...]   (words: only keys holding one)
import json, numpy as np, os, sys
S=sys.argv[1]+'/out/'; a,b=sys.argv[2],sys.argv[3]; want=sys.argv[4:]
def flat(d,p=''):
    o={}
    for k,v in d.items():
        if isinstance(v,dict): o.update(flat(v,p+k+' / '))
        elif isinstance(v,(int,float)): o[p+k]=v
    return o
def load(x): return [flat(json.load(open(S+'measure-%s%02d.json'%(x,i)))) for i in range(1,17) if os.path.exists(S+'measure-%s%02d.json'%(x,i))]
A,B=load(a),load(b); E=flat(json.load(open(S+'measure-earth.json')))
print(f'{len(A)} planets of set {a} | {len(B)} of set {b}: the Earth | {a} middle | {b} middle | of set {b} nearer the Earth than {a}\'s middle')
for k in A[0]:
    if k.startswith('as the app') or (want and not any(w in k for w in want)) or k not in B[0]: continue
    x=np.array([d[k] for d in A if k in d]); y=np.array([d[k] for d in B if k in d]); e=E.get(k,float('nan'))
    near=int(np.sum(np.abs(y-e)<abs(np.median(x)-e)))
    print(f"{k[:74]:74s} | {e:8.4g} | {np.median(x):8.4g} | {np.median(y):8.4g} | {near} of {len(y)}")
