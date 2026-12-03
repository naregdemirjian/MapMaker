# The land's last 200 km before the sea on the Earth, by what the coast is: within 500 km of a trench or a
# collision belt (an active margin), or far from both (a passive margin). The same heights for the Earth through
# our relief. Within 55 degrees of the equator.
import numpy as np, sys, json
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=4096,2048; R=6371.0
la=np.pi/2-(np.arange(H)+0.5)*np.pi/H; lo=(np.arange(W)+0.5)/W*2*np.pi-np.pi
d=json.load(open(sys.argv[1])); P=[]
for f in d['features']:
    if f['properties']['STEPCLASS'] not in ('SUB','CCB','OCB'): continue
    (a,b)=f['geometry']['coordinates']
    for t in np.linspace(0,1,4):
        x=np.radians(a[0]+(b[0]-a[0])*t); y=np.radians(a[1]+(b[1]-a[1])*t); P.append([np.cos(y)*np.cos(x),np.cos(y)*np.sin(x),np.sin(y)])
tree=cKDTree(np.array(P))
# every 4th pixel's distance to an active boundary
jj,ii=np.meshgrid(np.arange(0,H,4),np.arange(0,W,4),indexing='ij')
X=np.stack([np.cos(la[jj])*np.cos(lo[ii]),np.cos(la[jj])*np.sin(lo[ii]),np.sin(la[jj])],-1).reshape(-1,3)
dist=(2*np.arcsin(np.clip(tree.query(X)[0]/2,0,1))*R).reshape(jj.shape)
active=np.kron((dist<500).astype(np.uint8),np.ones((4,4),np.uint8)).astype(bool)
band=(np.abs(np.degrees(la))<55)[:,None]
print('distance from the shore 0-15, 15-30, 30-60, 60-100, 100-200 km: middle height (upper tenth), m; and the share of the shore that is of each kind')
for a in sys.argv[2:]:
    name,f=a.split('='); h=np.fromfile(f,dtype=np.float32 if f.endswith('.f32') else np.int16).astype(np.float32).reshape(H,W)
    land=h>0; lab,n=ndimage.label(land); sizes=ndimage.sum(land,lab,index=np.arange(1,n+1)); big=np.zeros(n+1,bool); big[1:]=sizes>1000; main=big[lab]
    dl=ndimage.distance_transform_edt(main)*9.8
    shore=main&(dl<=15)&band
    for kind,mask in (('active',active),('passive',~active)):
        out=[]
        for lo_,hi_ in [(0,15),(15,30),(30,60),(60,100),(100,200)]:
            m=main&(dl>lo_)&(dl<=hi_)&band&mask; v=h[m]; out.append('%4.0f (%4.0f)'%(np.median(v),np.percentile(v,90)))
        print(f"{name}, {kind} ({100*(shore&mask).sum()/shore.sum():.0f} % of the shore): {' | '.join(out)}")
