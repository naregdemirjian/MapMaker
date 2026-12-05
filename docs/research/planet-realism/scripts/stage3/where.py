# Where two whole pictures of a planet differ most:  where.py <before folder> <after folder>
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048
a=np.fromfile(sys.argv[1]+'/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4)[...,:3].astype(int)
b=np.fromfile(sys.argv[2]+'/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4)[...,:3].astype(int)
h=np.fromfile(sys.argv[1]+'/planet-base-heights.i16',dtype=np.int16).reshape(H,W)
d=np.abs(a-b).sum(2)*(h>0)
print('land pixels changed (by over 6 of 765): %.2f %%; mean change where changed %.1f'%(100*(d>6).sum()/(h>0).sum(), d[d>6].mean() if (d>6).any() else 0))
m=ndimage.uniform_filter((d>12).astype(float),96,mode='wrap')
for k in range(5):
    j,i=np.unravel_index(m.argmax(),m.shape); print(round(i/W*360-180,1),round(90-j/H*180,1),round(float(m[j,i]),4))
    m[max(0,j-150):j+150,max(0,i-150):i+150]=0
