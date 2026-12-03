# The land's last 100 km before the sea, and the sea's first 100 km: heights by distance from the shore (the
# middle, and the upper tenth), within 55 degrees of the equator. The real Earth and other worlds.
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048
lat=np.degrees(np.pi/2-(np.arange(H)+0.5)*np.pi/H); band=(np.abs(lat)<55)
def prof(f):
    h=np.fromfile(f,dtype=np.float32 if f.endswith('.f32') else np.int16).astype(np.float32).reshape(H,W)
    land=h>0
    # main lands only (over 100,000 km2), so that islands do not count as shore
    lab,n=ndimage.label(land); sizes=ndimage.sum(land,lab,index=np.arange(1,n+1)); big=np.zeros(n+1,bool); big[1:]=sizes>1000
    main=big[lab]
    dl=ndimage.distance_transform_edt(main)*9.8; ds=ndimage.distance_transform_edt(~main)*9.8
    out=[]
    for lo,hi in [(0,15),(15,30),(30,60),(60,100),(100,200)]:
        m=main&(dl>lo)&(dl<=hi)&band[:,None]; v=h[m]; out.append('%4.0f (%4.0f)'%(np.median(v),np.percentile(v,90)))
    sea=[]
    for lo,hi in [(0,15),(15,30),(30,60),(60,100),(100,200)]:
        m=(~main)&(ds>lo)&(ds<=hi)&band[:,None]; v=h[m]; sea.append('%5.0f (%4.0f)'%(np.median(v),np.percentile(v,90)))
    return out,sea
print('distance from the shore: 0-15, 15-30, 30-60, 60-100, 100-200 km: the middle height (and the upper tenth), m')
for a in sys.argv[1:]:
    name,f=a.split('='); l,s=prof(f); print(f"{name}\n   land: {' | '.join(l)}\n   sea:  {' | '.join(s)}")
