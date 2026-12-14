# What the foundation's cell size alone loses of the Earth's islands and coast: the real heights blurred to cells of
# about 240 km and 120 km (means over a disc), then read back smoothly; beside the real Earth and our relief's.
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
def count(h, lo=0, hi=50):
    land=h>0; lab,n=ndimage.label(land)
    area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))
    rows=np.array([r[0] for r in ndimage.center_of_mass(land,lab,index=np.arange(1,n+1))]); clat=np.degrees(np.abs(np.pi/2-(rows+0.5)*np.pi/H))
    isl=(area>=300)&(area<1e6)&(clat>=lo)&(clat<hi)
    sel=(np.degrees(np.abs(lat))>=lo)&(np.degrees(np.abs(lat))<hi)
    up=np.vstack([land[:1],land[:-1]]); dn=np.vstack([land[1:],land[-1:]])
    coast=land&((~np.roll(land,1,1))|(~np.roll(land,-1,1))|(~up)|(~dn))
    c8=land.reshape(H//8,8,W//8,8).mean((1,3))>0.5; up8=np.vstack([c8[:1],c8[:-1]]); dn8=np.vstack([c8[1:],c8[-1:]])
    coast8=c8&((~np.roll(c8,1,1))|(~np.roll(c8,-1,1))|(~up8)|(~dn8))
    side=np.sqrt(px); cl=(coast[sel]*side[sel,None]).sum(); rs8=sel.reshape(H//8,8).mean(1)>0.5; cl8=(coast8[rs8]*(8*side.reshape(H//8,8).mean(1))[rs8,None]).sum()
    return int(isl.sum()), cl/cl8, 100*(land[sel]*px[sel,None]).sum()/(px[sel].sum()*W)
real=np.fromfile(sys.argv[1],dtype=np.float32).reshape(H,W)
def blur(h, km):
    # mean over a disc of that width, by rows (the pixels' width in km changes with latitude): done in bands
    out=np.zeros_like(h)
    sy=km/2/(np.pi*R/H)
    for j0 in range(0,H,64):
        j1=min(H,j0+64); c=max(0.2,np.cos(lat[(j0+j1)//2])); sx=km/2/((2*np.pi*R/W)*c)
        a0=max(0,j0-int(4*sy)-1); a1=min(H,j1+int(4*sy)+1)
        b=ndimage.gaussian_filter(h[a0:a1],sigma=(sy/1.5,sx/1.5),mode=('nearest','wrap'))
        out[j0:j1]=b[j0-a0:j1-a0]
    return out
print('within 50 degrees of the equator: islands of 300 km2 and more; coast fine over coarse; land %')
print('  the real Earth            ', count(real))
for km in (60,120,240):
    print('  blurred to %3d km         '%km, count(blur(real,km)))
for name,f in [a.split('=') for a in sys.argv[2:]]:
    print('  %-26s'%name, count(np.fromfile(f,dtype=np.int16).astype(np.float32).reshape(H,W)))
