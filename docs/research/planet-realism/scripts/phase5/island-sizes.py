# Islands by size, for each 100 million km2 of land: 300 to 5,000 km2, 5,000 to 50,000, 50,000 to 1 million; within 60
# degrees of the equator.   python island-sizes.py name=heights ... (several files after one name, comma apart: their middle)
import numpy as np, sys
from scipy import ndimage
def one(f):
    h=np.fromfile(f,dtype=np.float32 if f.endswith('.f32') else np.int16); H=int(round((h.size/2)**0.5)); W=2*H; h=h.reshape(H,W)
    la=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); cell=(np.pi*6371/H)**2*np.cos(la); land=h>0
    lab,n=ndimage.label(np.concatenate([land,land[:, :8]],1))
    # (join across the map's edge)
    lab=lab[:, :W]
    area=ndimage.sum(np.broadcast_to(cell[:,None],land.shape),lab,index=np.arange(1,n+1)); cy=ndimage.mean(np.broadcast_to(np.abs(np.degrees(la))[:,None],land.shape),lab,index=np.arange(1,n+1))
    ok=cy<60; total=area[ok].sum()/1e8
    return [((area>=a)&(area<b)&ok).sum()/total for a,b in ((300,5e3),(5e3,5e4),(5e4,1e6))]
for a in sys.argv[1:]:
    name,fs=a.split('='); r=np.array([one(f) for f in fs.split(',')]); m=np.median(r,0)
    print(f'{name} ({len(r)}): islands of 300 to 5,000 km2 {m[0]:.0f}; of 5,000 to 50,000 {m[1]:.0f}; of 50,000 to 1 million {m[2]:.1f}   (for each 100 million km2 of land)')
