# Stage 2 (D294): where the Earth's relief below the foundation's scale sits, and how much of it the engine makes
# there: by the kind of plate boundary near (Bird's PB2002), and in the interiors by the foundation's height.
#   python where.py <earth.f32> <pb2002 steps.json> label=heights ...
import numpy as np, json, sys
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); lon=np.radians(-180+(np.arange(W)+0.5)/W*360); cell=20015.0/H
area=(np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
def load(f):
    import os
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
truth=load(sys.argv[1]); tlo=sphere_gauss(truth,147.0); land=mid&(tlo>0)
near=np.zeros((H,W),bool)
regions=[('collision belts (within 300 km)',dc<300),('trenches (within 450 km)',dt<450),('rifts (within 150 km)',dr<150),('transforms and other margins (within 200 km)',dx<200)]
cls=[]
for name,m in regions: cls.append((name,land&m&~near)); near|=m
inner=land&~near
for name,m in (('interiors, foundation under 300 m',tlo<300),('interiors, 300 to 1,000 m',(tlo>=300)&(tlo<1000)),('interiors, over 1,000 m',tlo>=1000)): cls.append((name,inner&m))
cls.append(('all land',land))
cls.append(('shelf seas (foundation 0 to -500 m)',mid&(tlo<=0)&(tlo>-500)))
def band(h):   # what a 80 km mean does not hold
    f=4; return h-np.repeat(np.repeat(h.reshape(H//f,f,W//f,f).mean((1,3)),f,0),f,1)
worlds={'truth':truth}
for a in sys.argv[3:]: n,f=a.split('=',1); worlds[n]=load(f)
rows=[]
for name,m in cls:
    r={'where':name,'share of the land %':round(100*float(area[m].sum()/area[land].sum()),1)}
    for n,h in worlds.items():
        d=h-sphere_gauss(h,147.0); b=band(h)
        r[n]=[round(float(np.sqrt((d[m]**2).mean()))),round(float(np.sqrt((b[m]**2).mean())))]
    rows.append(r)
print('rms of the detail below the foundation\'s scale, and of what an 80 km mean does not hold (m):')
for r in rows: print(json.dumps(r))
