# Stage 1a: the planet's picture lit by its true slopes as the app now lights it (look.ts trueLight): how much of its
# fine contrast is relief shading.
import numpy as np, json, sys
S=sys.argv[1]
W,H=4096,2048
def lin(u): return np.where(u<=0.04045,u/12.92,((u+0.055)/1.055)**2.4)
def lumY(c): return 0.2126*c[...,0]+0.7152*c[...,1]+0.0722*c[...,2]
def Lstar(Y): return np.where(Y>0.008856,116*np.cbrt(np.maximum(Y,1e-9))-16,903.3*Y)
def block(a,f): h,w=a.shape; return a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f).mean(axis=(1,3))
def up(a,f): return np.repeat(np.repeat(a,f,0),f,1)
def hp(a,f=8): return a-up(block(a,f),f)[:a.shape[0],:a.shape[1]]
lat=90-(np.arange(H)+0.5)/H*180; coslat=np.cos(np.radians(lat))[:,None]
R=6371e3; dy=np.pi*R/H
rgb=np.fromfile(f'{S}/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4)[...,:3].astype(np.float32)/255
h=np.fromfile(f'{S}/planet-base-heights.i16',dtype=np.int16).reshape(H,W).astype(np.float32)
sE=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*dy*coslat); sN=(np.roll(h,1,0)-np.roll(h,-1,0))/(2*dy)
az=np.radians(315); alt=np.radians(45); Lx,Ly,Lz=np.sin(az)*np.cos(alt),np.cos(az)*np.cos(alt),np.sin(alt)
sky=np.array([0.86,0.97,1.17],dtype=np.float32)
nx,ny=-sE,-sN; n=np.sqrt(nx*nx+ny*ny+1); direct=np.maximum(0,(nx*Lx+ny*Ly+Lz)/n)/Lz
f=(0.75*direct[...,None]+0.25*sky)/(0.75+0.25*sky)
col=np.minimum(rgb*f,1)
L=Lstar(lumY(lin(col))); L0=Lstar(lumY(lin(rgb)))
m=(h>0)&(np.abs(lat)<55)[:,None]
a=hp(L)[m]; b=hp(direct)[m]; a0=hp(L0)[m]
print(json.dumps({'fine contrast lit':round(float(a.std()),2),'unlit':round(float(a0.std()),2),'share from shading (r2)':round(float(np.corrcoef(a,b)[0,1]**2),4),'share (variance added)':round(float(1-a0.var()/a.var()),4)}))
