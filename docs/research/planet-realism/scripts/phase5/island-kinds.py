# The Earth's islands (300 km2 to 1 million km2, at 10 km) by what they are: on a great land's shelf (joined to a land
# over 1 million km2 by sea shallower than 200 m), by a trench (within 400 km of one, not on such a shelf), or
# neither (out at sea). The same for any other world's heights (no trenches known: shelf or not).
import numpy as np, sys, json
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); lon=(np.arange(W)+0.5)/W*2*np.pi-np.pi; px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
def kinds(h, trench=None):
    land=h>0; lab,n=ndimage.label(land); idx=np.arange(1,n+1)
    area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=idx)
    com=ndimage.center_of_mass(land,lab,index=idx); rows=np.array([c[0] for c in com]); cols=np.array([c[1] for c in com])
    shal=h>-200; slab,m=ndimage.label(shal)
    # each land mass's shallow platform; platforms that hold a great land
    plat=ndimage.maximum(slab,lab,index=idx).astype(int)
    great=set(plat[area>=1e6])
    isl=(area>=300)&(area<1e6)
    out={'shelf':0,'trench':0,'other':0}; byl={}
    la=np.pi/2-(rows+0.5)*np.pi/H; lo=(cols+0.5)/W*2*np.pi-np.pi
    xyz=np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],1)
    near=np.zeros(n,bool)
    if trench is not None:
        d,_=cKDTree(trench).query(xyz); near=2*np.arcsin(np.clip(d/2,0,1))*R<400
    for i in np.where(isl)[0]:
        k='shelf' if plat[i] in great else ('trench' if near[i] else 'other')
        out[k]+=1; b=min(3,int(abs(np.degrees(la[i]))//25)); byl.setdefault(k,[0,0,0,0])[b]+=1
    return out, byl, int(isl.sum())
tr=None
if len(sys.argv)>3:
    d=json.load(open(sys.argv[3])); P=[]
    for f in d['features']:
        if f['properties']['STEPCLASS']!='SUB': continue
        for lo_,la_ in f['geometry']['coordinates']:
            lo_,la_=np.radians(lo_),np.radians(la_); P.append([np.cos(la_)*np.cos(lo_),np.cos(la_)*np.sin(lo_),np.sin(la_)])
    tr=np.array(P)
real=np.fromfile(sys.argv[1],dtype=np.float32).reshape(H,W)
print('the real Earth:', kinds(real,tr))
for a in sys.argv[4:]:
    name,f=a.split('='); print(name+':', kinds(np.fromfile(f,dtype=np.int16).astype(np.float32).reshape(H,W), tr if name.startswith('Earth') else None))
