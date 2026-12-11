# Two sets of planets made from the same foundations (measured by measure.py), planet by planet: for each number the
# Earth's, the middle of the first set (before) and of the second (now), and on how many planets the second is
# nearer the Earth's than the first.   python pair.py <bench folder> [first set's letter, b] [second set's, a] [word ...]
import json, numpy as np, os, sys
S=sys.argv[1]+'/out/'; X=sys.argv[2] if len(sys.argv)>2 else 'b'; Y=sys.argv[3] if len(sys.argv)>3 else 'a'; words=sys.argv[4:]
def flat(d,p=''):
    o={}
    for k,v in d.items():
        if isinstance(v,dict): o.update(flat(v,p+k+' / '))
        elif isinstance(v,(int,float)): o[p+k]=v
    return o
ids=[i for i in range(1,17) if os.path.exists(S+'measure-%s%02d.json'%(X,i)) and os.path.exists(S+'measure-%s%02d.json'%(Y,i))]
A=[flat(json.load(open(S+'measure-%s%02d.json'%(Y,i)))) for i in ids]; B=[flat(json.load(open(S+'measure-%s%02d.json'%(X,i)))) for i in ids]; E=flat(json.load(open(S+'measure-earth.json')))
print(len(ids),'planets, the same foundations: the Earth | before (set %s) | now (set %s) | planets nearer the Earth now'%(X,Y))
want=words or ['land, % of','land masses over 1,000','narrow land (under','narrow sea (under','long narrow land: pieces','long narrow sea: pieces','islands of 300','islands in rows of four or more, per','seas nearly shut in (','solid lands over 1 million','the two greatest solid','nearly smooth','very ragged','rivers of 100 m3/s or more: km','rivers of 1000','draining to no sea','lakes over 1,000','land under lakes']
for k in A[0]:
    if not any(w in k for w in want) or k.startswith('as the app') or k not in B[0]: continue
    a=np.array([d[k] for d in A]); b=np.array([d[k] for d in B]); e=E.get(k,float('nan'))
    better=int(np.sum(np.abs(a-e)<np.abs(b-e))); worse=int(np.sum(np.abs(a-e)>np.abs(b-e)))
    print(f"{k[:66]:66s} | E {e:7.4g} | before {np.median(b):7.4g} | now {np.median(a):7.4g} | nearer on {better}, farther on {worse} of {len(ids)}")
