# Stage 2: a planet's whole pictures drawn roughly as the map draws them seen from space (D290, D292): the land's
# colours lit by its true slopes, the sea by its depth, ice over the frozen sea.  python draw.py <folder> <out.png> [x0 y0 w h]
import numpy as np, sys
from PIL import Image
W,H=4096,2048
d=sys.argv[1]
rgba=np.fromfile(d+'/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4).astype(np.float32)
h=np.fromfile(d+'/planet-base-heights.i16',dtype=np.int16).reshape(H,W).astype(np.float32)
lat=np.radians(90-(np.arange(H)+0.5)/H*180); dy=np.pi*6371e3/H
sE=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*dy*np.maximum(np.cos(lat),0.05)[:,None]); sN=(np.roll(h,1,0)-np.roll(h,-1,0))/(2*dy)
az=np.radians(315); alt=np.radians(45); L=np.array([np.sin(az)*np.cos(alt),np.cos(az)*np.cos(alt),np.sin(alt)])
n=np.sqrt(sE*sE+sN*sN+1); direct=np.maximum(0,(-sE*L[0]-sN*L[1]+L[2])/n)/L[2]
sky=np.array([0.86,0.97,1.17],dtype=np.float32)
land=np.minimum(rgba[...,:3]*(0.75*direct[...,None]+0.25*sky)/(0.75+0.25*sky),255)
stops=[(-8000,(13,23,42)),(-4500,(16,28,49)),(-2000,(18,33,60)),(-750,(21,38,65)),(-350,(22,40,70)),(-75,(23,43,75)),(-10,(27,50,74)),(0,(30,58,73))]
xs=np.array([s[0] for s in stops],dtype=np.float32); sea=np.stack([np.interp(np.minimum(h,0),xs,np.array([s[1][k] for s in stops],dtype=np.float32)) for k in range(3)],-1)
t=np.clip((rgba[...,3]/255-0.35)/0.3,0,1); ice=(t*t*(3-2*t))[...,None]
sea=sea*(1-ice)+np.array([224,233,240],dtype=np.float32)*ice
out=np.where((h>0)[...,None],land,sea).astype(np.uint8)
im=Image.fromarray(out)
if len(sys.argv)>3:
    x0,y0,w,hh=map(int,sys.argv[3:7]); im=im.crop((x0,y0,x0+w,y0+hh))
else: im=im.resize((1638,819),Image.LANCZOS)
im.save(sys.argv[2])
