# Stage 2: how much of the coast lies on seas cut off from the ocean (ground under the sea's level inland), and how
# the coast's length is shared between the mainlands and the islands.
import numpy as np, sys, os
from scipy import ndimage
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W))
def load(f):
    n=os.path.getsize(f)
    return np.fromfile(f,dtype=np.int16 if n==4096*2048*2 else np.float32).reshape(2048,4096).astype(np.float32).reshape(H,2,W,2).mean((1,3))
def lab(mask):
    l,n=ndimage.label(mask,structure=np.ones((3,3)))
    for j in range(H):
        a,b=l[j,0],l[j,W-1]
        if a and b and a!=b: l[l==b]=a
    return l
def coast_by(h,owner):   # coast edges (km), summed by the label `owner` gives the edge's cell on one side
    land=h>0; out={}
    ew=cell*np.ones((H,W)); ns=(cell*np.cos(lat))[:,None]*np.ones((1,W))
    # edges between (j,i) and (j,i+1): length = cell (north-south extent); between (j,i),(j+1,i): cell*cos
    e1=land!=np.roll(land,-1,axis=1); e2=land[:-1]!=land[1:]
    tot=ew[e1].sum()+ns[:-1][e2].sum()
    return tot,e1,e2,ew,ns
for a in sys.argv[1:]:
    n,f=a.split('=',1); h=load(f); land=h>0
    sl=lab(~land); ids,cnt=np.unique(sl[sl>0],return_counts=True); ar=ndimage.sum(area,sl,ids); main=ids[np.argmax(ar)]
    tot,e1,e2,ew,ns=coast_by(h,None)
    # coast on cut-off seas: edges where the sea side is not the main ocean
    seaside1=np.where(land,np.roll(sl,-1,axis=1),sl); seaside2=np.where(land[:-1],sl[1:],sl[:-1])
    cut=ew[e1&(seaside1!=main)].sum()+ns[:-1][e2&(seaside2!=main)].sum()
    ll=lab(land); lid=np.unique(ll[ll>0]); la=ndimage.sum(area,ll,lid); big=set(lid[la>=1e6])
    landside1=np.where(land,ll,np.roll(ll,-1,axis=1)); landside2=np.where(land[:-1],ll[:-1],ll[1:])
    isl=ew[e1&~np.isin(landside1,list(big))].sum()+ns[:-1][e2&~np.isin(landside2,list(big))].sum()
    small=(la<1000).sum()
    print(f'{n}: coast {tot/1e3:.0f}k km; on seas cut off from the ocean {cut/1e3:.0f}k ({len(ids)-1} such seas, {ar.sum()-ar.max():.0f} km2... {(ar.sum()-ar.max())/1e6:.2f} Mkm2); on islands under 1 Mkm2 {isl/1e3:.0f}k; on the great lands {(tot-isl)/1e3:.0f}k; islets under 1,000 km2: {small}')
