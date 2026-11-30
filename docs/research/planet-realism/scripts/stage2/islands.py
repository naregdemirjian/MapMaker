# Stage 2: where the Earth's land masses over 1,000 km2 lie, and where the engine's do: by the kind of plate boundary
# near (Bird's PB2002), by latitude, and by their size.
#   python islands.py <earth.f32> <pb2002 steps.json> label=heights ...
import numpy as np, json, sys, os
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); lon=np.radians(-180+(np.arange(W)+0.5)/W*360); cell=20015.0/H
area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W))
def load(f):
    n=os.path.getsize(f)
    return np.fromfile(f,dtype=np.int16 if n==4096*2048*2 else np.float32).reshape(2048,4096).astype(np.float32).reshape(H,2,W,2).mean((1,3))
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest'); F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    F*=np.exp(-0.5*(k[None,:]*(s/np.maximum(np.cos(lat),0.05))[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
def xyz(lo,la): return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
G=xyz(lon[None,:]*np.ones((H,1)),lat[:,None]*np.ones((1,W))).reshape(-1,3)
steps=json.load(open(sys.argv[2]))['features']
def dist_km(classes):
    pts=[]
    for s in steps:
        if s['properties']['STEPCLASS'] in classes:
            c=np.radians(np.array(s['geometry']['coordinates'])); pts.append(xyz(c[:,0],c[:,1]))
    d,_=cKDTree(np.concatenate(pts)).query(G); return (2*np.arcsin(np.minimum(1,d/2))*6371).reshape(H,W)
import os as _os
_cache=sys.argv[2]+'.dist.npz'   # (The distances kept beside the boundaries' file: they take a minute to work out.)
if _os.path.exists(_cache): _d=np.load(_cache); dc,dt,dr,dx=_d['dc'],_d['dt'],_d['dr'],_d['dx']
else:
    dc,dt,dr,dx=dist_km({'CCB'}),dist_km({'SUB'}),dist_km({'CRB'}),dist_km({'CTF','OCB'}); np.savez(_cache,dc=dc,dt=dt,dr=dr,dx=dx)
truth=load(sys.argv[1]); tlo=sphere_gauss(truth,147.0)
def masses(h):
    land=h>0
    # (Joined across the map's edge.)
    lab,n=ndimage.label(land,structure=np.ones((3,3)))
    for j in range(H):
        a,b=lab[j,0],lab[j,W-1]
        if a and b and a!=b: lab[lab==b]=a
    ids=np.unique(lab[lab>0]); out=[]
    ar=ndimage.sum(area,lab,ids); cy=ndimage.center_of_mass(land,lab,ids)
    for i,a,c in zip(ids,ar,cy):
        if a<1000: continue
        j,k=int(round(c[0])),int(round(c[1]))
        out.append((a,j,k))
    return out
def table(h):
    r={'all':0,'over 1e6':0,'1e5-1e6':0,'1e4-1e5':0,'1e3-1e4':0,'collision':0,'trench':0,'rift':0,'transform':0,'other, shelf (foundation over -500 m)':0,'other, deeper':0,'beyond 60 deg':0,'under 60 deg':0}
    for a,j,k in masses(h):
        r['all']+=1
        r['over 1e6' if a>=1e6 else '1e5-1e6' if a>=1e5 else '1e4-1e5' if a>=1e4 else '1e3-1e4']+=1
        if a>=1e6: continue
        r['beyond 60 deg' if abs(latd[j])>=60 else 'under 60 deg']+=1
        if dc[j,k]<300: r['collision']+=1
        elif dt[j,k]<450: r['trench']+=1
        elif dr[j,k]<150: r['rift']+=1
        elif dx[j,k]<200: r['transform']+=1
        elif tlo[j,k]>-500: r['other, shelf (foundation over -500 m)']+=1
        else: r['other, deeper']+=1
    return r
worlds={'truth':truth}
for a in sys.argv[3:]: n,f=a.split('=',1); worlds[n]=load(f)
T={n:table(h) for n,h in worlds.items()}
for k in T['truth']: print(k.ljust(40),' '.join(f'{n}={T[n][k]}'.ljust(12) for n in T))
