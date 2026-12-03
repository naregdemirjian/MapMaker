import json, numpy as np, os, sys
S=sys.argv[1]+'/out/'
def flat(d,p=''):
    o={}
    for k,v in d.items():
        if isinstance(v,dict): o.update(flat(v,p+k+' / '))
        elif isinstance(v,(int,float)): o[p+k]=v
    return o
ids=[i for i in range(1,17) if os.path.exists(S+'measure-b%02d.json'%i)]
A=[flat(json.load(open(S+'measure-a%02d.json'%i))) for i in ids]; B=[flat(json.load(open(S+'measure-b%02d.json'%i))) for i in ids]; E=flat(json.load(open(S+'measure-earth.json')))
print(len(ids),'planets, the same foundations: the arc placed by the dip (before) | 40 to 280 km (now) | planets better with the new place')
want=['land, % of','land masses over 1,000','narrow land (under','narrow sea (under','islands of 300','islands in rows of four or more, per','seas nearly shut in (','solid lands over 1 million','nearly smooth','very ragged','rivers of 100 m3/s or more: km','draining to no sea','lakes over 1,000 km2, per','land under lakes over 50']
for k in A[0]:
    if not any(w in k for w in want) or k.startswith('as the app'): continue
    a=np.array([d[k] for d in A]); b=np.array([d[k] for d in B]); e=E.get(k,float('nan'))
    better=int(np.sum(np.abs(a-e)<np.abs(b-e)))
    print(f"{k[:66]:66s} | E {e:7.4g} | dip {np.median(b):7.4g} | new {np.median(a):7.4g} | {better} of {len(ids)}")
