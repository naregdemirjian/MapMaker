# The plain view's shapes in numbers: land masses by size; land and sea in narrow places, by scale (on the sphere).
import sys, numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
S=sys.argv[1]; R=6371.0
def load(name):
    if name=='earth': return np.fromfile(S+'/bp/earth-4096.f32',dtype='<f4').reshape(2048,4096)
    return np.fromfile(S+'/s2/%s/heights.i16'%name if name!='app' else S+'/s2/look3/planet-base-heights.i16',dtype='<i2').reshape(2048,4096).astype(np.float32)
def masses(land,w):
    H,W=land.shape; lab,n=ndimage.label(land,structure=np.ones((3,3)))
    # join across the date line
    par=np.arange(n+1)
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for y in range(H):
        a,b=lab[y,0],lab[y,W-1]
        if a and b: par[find(a)]=find(b)
    root=np.array([find(i) for i in range(n+1)]); lab=root[lab]
    area=np.bincount(lab.ravel(),weights=w.ravel())[1:]; return np.sort(area[area>0])[::-1], lab
def narrow(mask,xyz,rkm):
    # the part of `mask` that no disc of radius r fits into without leaving it (its narrow places), as a mask
    H,W=mask.shape; inside=mask.ravel(); out=~inside
    edge=np.zeros_like(mask); edge[:,1:]|=mask[:,1:]!=mask[:,:-1]; edge[:,:-1]|=mask[:,1:]!=mask[:,:-1]; edge[1:]|=mask[1:]!=mask[:-1]; edge[:-1]|=mask[1:]!=mask[:-1]; edge[:,0]|=mask[:,0]!=mask[:,-1]; edge[:,-1]|=mask[:,0]!=mask[:,-1]
    eo=(edge.ravel()&out)
    if not eo.any(): return np.zeros_like(mask)
    ch=2*np.sin(rkm/R/2)
    d,_=cKDTree(xyz[eo]).query(xyz[inside],distance_upper_bound=ch,workers=-1)
    deep=np.zeros(inside.size,bool); idx=np.flatnonzero(inside); deep[idx[~np.isfinite(d)]]=True
    if not deep.any(): return mask.copy()
    dm=deep.reshape(H,W); e2=np.zeros_like(dm); e2[:,1:]|=dm[:,1:]!=dm[:,:-1]; e2[:,:-1]|=dm[:,1:]!=dm[:,:-1]; e2[1:]|=dm[1:]!=dm[:-1]; e2[:-1]|=dm[1:]!=dm[:-1]
    eb=(e2.ravel()&deep)
    rest=inside&~deep; ridx=np.flatnonzero(rest)
    d2,_=cKDTree(xyz[eb]).query(xyz[ridx],distance_upper_bound=ch,workers=-1)
    res=np.zeros(inside.size,bool); res[ridx[~np.isfinite(d2)]]=True
    return res.reshape(H,W)
for nm in sys.argv[2:]:
    h=load(nm); H,W=2048,4096
    lat=(0.5-(np.arange(H)+.5)/H)*np.pi; w=(np.cos(lat)[:,None]*np.ones((1,W)))*(4*np.pi*R*R)/ (np.cos(lat).sum()*W)
    land=h>0; A,lab=masses(land,w); L=A.sum()
    print('==',nm,'land %.1f%% of the surface (%.0f M km2)'%(100*L/(4*np.pi*R*R),L/1e6))
    print('  land masses: >1 M km2 %d; >100,000 %d; >10,000 %d; >1,000 %d'%tuple((A>t).sum() for t in (1e6,1e5,1e4,1e3)))
    print('  greatest five, share of all land: '+' '.join('%.0f%%'%(100*a/L) for a in A[:5])+'; in masses under 1 M km2: %.1f%%; under 100,000: %.2f%%'%(100*A[A<1e6].sum()/L,100*A[A<1e5].sum()/L))
    # narrow places at 20 km
    l2=land.reshape(1024,2,2048,2).mean((1,3))>0.5; H2,W2=l2.shape
    la=(0.5-(np.arange(H2)+.5)/H2)*np.pi; lo=((np.arange(W2)+.5)/W2*2-1)*np.pi
    LA,LO=np.meshgrid(la,lo,indexing='ij'); xyz=np.stack([np.cos(LA)*np.cos(LO),np.cos(LA)*np.sin(LO),np.sin(LA)],-1).reshape(-1,3)
    w2=np.cos(LA); keep=np.abs(LA)<np.radians(66)   # away from the poles (ice shelves; and the grid's stretch)
    Ls=(w2*l2*keep).sum(); Ss=(w2*~l2*keep).sum()
    print('  narrow places (lat under 66), share of land | of sea, with nothing wider than:')
    for r in (50,100,200,400):
        nl=narrow(l2,xyz,r); ns=narrow(~l2,xyz,r)
        print('    %4d km: land %.1f%% | sea %.1f%%'%(2*r,100*(w2*nl*keep).sum()/Ls,100*(w2*ns*keep).sum()/Ss))
