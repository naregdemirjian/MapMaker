# Lays the lowering worked out by ice-engine.ts on a world's heights (smoothed across the ice's cells), and turns
# hollows under the sea's level that the sea does not reach into lakes (land in the counts).
#   python ice-apply.py <heights .i16> <lowering .f32> <out .i16> [smoothing, cells of the map: 3]
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048; h=np.fromfile(sys.argv[1],dtype=np.int16).astype(np.float32).reshape(H,W); low=np.fromfile(sys.argv[2],dtype=np.float32).reshape(H,W)
sg=float(sys.argv[4]) if len(sys.argv)>4 else 3.0
lat=np.radians(90-(np.arange(H)+0.5)*180/H)
# (smooth more along the rows near the pole, where the map's cells are narrow)
out=low.copy()
for r0 in range(0,H,32):
    c=max(0.05,np.cos(lat[min(H-1,r0+16)])); out[r0:r0+32]=ndimage.gaussian_filter(np.pad(low[max(0,r0-16):r0+48],((0,0),(64,64)),mode='wrap'),[sg,sg/c])[(r0-max(0,r0-16)):(r0-max(0,r0-16))+32,64:-64]
res=h-out; sea=res<=0; lab,n=ndimage.label(sea); big=np.argmax(ndimage.sum(sea,lab,index=np.arange(1,n+1)))+1; inland=sea&(lab!=big)&(h>0)
w=np.cos(lat)[:,None]*np.ones((1,W)); cell=(40030/W)**2
print(f'land turned to sea {(((h>0)&(res<=0)&~inland)*w).sum()*cell/1e6:.2f} million km2; lakes in hollows under the sea\'s level {(inland*w).sum()*cell/1e6:.2f} million km2; lowering: the most {out.max():.0f} m')
res[inland]=1; np.clip(np.round(res),-32000,32000).astype(np.int16).tofile(sys.argv[3])
