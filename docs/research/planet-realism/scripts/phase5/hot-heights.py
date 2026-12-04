# (D333) How high and how large the islands on young hotspot volcanoes stand in a world's relief: for each hotspot
# volcano under the sea's plates by age, the highest ground within 30 km and the island's area.
#   python hot-heights.py name=heights.i16:points.json ...
import numpy as np, sys, json
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
out={}
for a in sys.argv[1:]:
    name,rest=a.split('='); hf,pf=rest.split(':')
    h=np.fromfile(hf,np.int16).reshape(H,W).astype(np.float32)
    P=json.load(open(pf)); xyz=np.array(P['xyz']).reshape(-1,3); kind=np.array(P['kind']); age=np.array(P['age'])
    xyz=xyz[kind==2]; age=age[kind==2]
    land=h>0; lab,n=ndimage.label(land)
    area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))])
    mx=ndimage.maximum_filter(h,size=7); grow=ndimage.grey_dilation(lab,size=(5,5))
    la=np.arcsin(np.clip(xyz[:,2],-1,1)); lo=np.arctan2(xyz[:,1],xyz[:,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    for i in range(len(age)):
        if abs(np.degrees(la[i]))>70: continue
        L=grow[r[i],c[i]]
        if L and area[L]>=1e6: continue
        b=0 if age[i]<1.5 else 1 if age[i]<3.5 else 2 if age[i]<6.5 else 3 if age[i]<12.5 else 4 if age[i]<25 else 5
        out.setdefault(b,[]).append((mx[r[i],c[i]],area[L] if L else 0))
for b,nm in enumerate(['under 1.5 Myr','1.5 to 3.5','3.5 to 6.5','6.5 to 12.5','12.5 to 25','older']):
    v=np.array(out.get(b,[(0,0)])); top=v[:,0]; ar=v[:,1]
    print(f'{nm:14s} volcanoes {len(v):5d}  highest ground within 30 km: quartiles {np.percentile(top,25):6.0f} {np.percentile(top,50):6.0f} {np.percentile(top,75):6.0f}  the highest {top.max():6.0f} m;  above the sea {100*np.mean(top>0):3.0f} %;  island area where there is one: middle {np.median(ar[ar>0]) if (ar>0).any() else 0:6.0f} km2.')
