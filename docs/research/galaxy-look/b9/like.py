"""(D3033) How like the finished picture of the same camera a moving frame is, by how fine a thing is: a frame's mean difference and light, then for structure of some 0.7, 1.4, 2.8 and 5.6 pixels how much of it there is and how alike it is,
where it lies (1: the same). For the files of moving.ts and of page.ts:   python3 docs/research/galaxy-look/b9/like.py <folder> [names with this in them]
(The app's own background lies over a frame kept in the app, not over the finished one: it is taken off first.)"""
import glob, os, sys
import numpy as np
from multiprocessing import Pool
def blur(a,s):
    r=int(3*s+1); k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum()
    p=np.pad(a,((r,r),(0,0)),mode='edge'); n=a.shape[0]
    b=np.zeros_like(a)
    for i,w in enumerate(k): b+=w*p[i:i+n]
    p=np.pad(b,((0,0),(r,r)),mode='edge'); c=np.zeros_like(a); m=a.shape[1]
    for i,w in enumerate(k): c+=w*p[:,i:i+m]
    return c
def one(f):
    import json
    base=f[:-9]; j=json.load(open(base+'.json')); W,H=j['W'],j['H']
    t=base+'-true.rgb'
    if not os.path.exists(t): return base+' no true'
    a=np.fromfile(f,np.uint8).reshape(H,W,3).astype(np.float32); b=np.fromfile(t,np.uint8).reshape(H,W,3).astype(np.float32)
    lum=b.sum(2); k=lum<=np.percentile(lum,30); veil=(a[k]-b[k]).mean(0); a=255-(255-a)/(1-veil/255); off=float(np.median((a-b)[::7,::7])); a=a-off
    out=[f"{os.path.basename(base):28s} apart {np.abs(a-b).mean():5.2f} light {a.mean()/b.mean():.3f} "]
    A=a.mean(2); B=b.mean(2); pa,pb=A,B
    m=blur(B,20)>12
    for s in (.7,1.4,2.8,5.6):
        qa,qb=blur(A,s),blur(B,s); x,y=(pa-qa)[m],(pb-qb)[m]; pa,pb=qa,qb
        out.append(f"{x.std()/y.std():.2f}/{(x*y).mean()/(x.std()*y.std()):.2f}")
    return ' '.join(out)
if __name__=='__main__':
    d=sys.argv[1]; l=sorted(glob.glob(d+'/*-seen.rgb'))
    if len(sys.argv)>2: l=[x for x in l if any(n in x for n in sys.argv[2:])]
    with Pool(3) as p:
        for r in p.imap(one,l): print(r)
