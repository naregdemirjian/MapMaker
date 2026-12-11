# Islands and the coast's raggedness by latitude: a world's heights (equirectangular, 4096 x 2048).
#   python bylat.py name=file[.i16|.f32] ...
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)   # km2 a pixel, by row
BANDS=[(0,30),(30,50),(50,70),(70,90)]
def load(f):
    a=np.fromfile(f,dtype=np.int16 if f.endswith('.i16') else np.float32).astype(np.float32)
    return a.reshape(H,W)
for arg in sys.argv[1:]:
    name,f=arg.split('='); h=load(f); land=h>0
    lab,n=ndimage.label(np.concatenate([land,land[:,:8]],1))   # (wrap: crude)
    lab=lab[:,:W]
    area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))
    rows=ndimage.center_of_mass(land,lab,index=np.arange(1,n+1))
    crow=np.array([r[0] for r in rows]); clat=np.degrees(np.abs(np.pi/2-(crow+0.5)*np.pi/H))
    isl=(area>=300)&(area<1e6)
    # coast: land pixels with a sea neighbour, and the same on a grid 8 times coarser (land where over half is land)
    sea_n=(~land)|np.roll(~land,1,1)|np.roll(~land,-1,1); up=np.vstack([land[:1],land[:-1]]); dn=np.vstack([land[1:],land[-1:]])
    coast=land&((~np.roll(land,1,1))|(~np.roll(land,-1,1))|(~up)|(~dn))
    c8=land.reshape(H//8,8,W//8,8).mean((1,3))>0.5
    up8=np.vstack([c8[:1],c8[:-1]]); dn8=np.vstack([c8[1:],c8[-1:]])
    coast8=c8&((~np.roll(c8,1,1))|(~np.roll(c8,-1,1))|(~up8)|(~dn8))
    out=[]
    for lo,hi in BANDS:
        rowsel=(np.degrees(np.abs(lat))>=lo)&(np.degrees(np.abs(lat))<hi)
        landkm=(land[rowsel]*px[rowsel,None]).sum()
        k=int(np.sum(isl&(clat>=lo)&(clat<hi)))
        # coast length: pixels times the pixel's mean side
        side=np.sqrt(px); cl=(coast[rowsel]*side[rowsel,None]).sum()
        rs8=rowsel.reshape(H//8,8).mean(1)>0.5; side8=8*side.reshape(H//8,8).mean(1); cl8=(coast8[rs8]*side8[rs8,None]).sum()
        out.append(f"{lo}-{hi} deg: land {landkm/1e6:5.1f} M km2, islands {k:4d} ({k/max(landkm,1)*1e8:5.0f} per 100 M km2 of land there), coast fine/coarse {cl/max(cl8,1):.2f}")
    print(name+': '+' | '.join(out)); print(f"   islands in all {int(isl.sum())}")
