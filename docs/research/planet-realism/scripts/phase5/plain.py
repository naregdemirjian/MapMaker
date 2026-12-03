# A plain picture of a relief's heights: land pale by height, sea blue by depth.  python plain.py <heights.i16> <out.png> [x0 y0 w h]
import numpy as np, sys
from PIL import Image
h=np.fromfile(sys.argv[1],dtype=np.float32 if sys.argv[1].endswith('.f32') else np.int16).astype(np.float32); H=int(round((h.size/2)**0.5)); W=2*H; h=h.reshape(H,W)
if len(sys.argv)>6:
    x0,y0,w,hh=map(int,sys.argv[3:7]); h=h[y0:y0+hh,x0:x0+w]
img=np.zeros(h.shape+(3,),np.float32)
land=h>0
t=np.clip(h/3000,0,1)[...,None]
img[land]=(np.array([222,214,180])*(1-t)+np.array([150,120,90])*t)[land]
d=np.clip(-h/6000,0,1)[...,None]
img[~land]=(np.array([170,205,235])*(1-d)+np.array([20,50,110])*d)[~land]
Image.fromarray(img.astype(np.uint8)).save(sys.argv[2])
