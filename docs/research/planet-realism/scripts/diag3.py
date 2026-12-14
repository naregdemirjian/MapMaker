# Scratch (blueprint diagnosis): the planet's picture as the app shades it at about 10 km a pixel (the shader's own
# arithmetic: slopes six times exaggerated, light from the north-west at 35 degrees): how much of its fine contrast is
# relief shading, against the Earth photograph's.
import numpy as np, json
from PIL import Image
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/bp'
W,H=4096,2048
def lin(u): u=u/255.0; return np.where(u<=0.04045,u/12.92,((u+0.055)/1.055)**2.4)
def lumY(rgb01): return 0.2126*rgb01[...,0]+0.7152*rgb01[...,1]+0.0722*rgb01[...,2]
def Lstar(Y): return np.where(Y>0.008856,116*np.cbrt(np.maximum(Y,1e-9))-16,903.3*Y)
def block(a,f): h,w=a.shape; return a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f).mean(axis=(1,3))
def up(a,f): return np.repeat(np.repeat(a,f,0),f,1)
def hp(a,f=8): return a-up(block(a,f),f)[:a.shape[0],:a.shape[1]]
lat=90-(np.arange(H)+0.5)/H*180; coslat=np.cos(np.radians(lat))[:,None]
R=6371e3; dy=np.pi*R/H
rgb=np.fromfile(f'{S}/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4)[...,:3].astype(np.float32)/255
h=np.fromfile(f'{S}/planet-base-heights.i16',dtype=np.int16).reshape(H,W).astype(np.float32)
sE=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*dy*coslat); sN=(np.roll(h,1,0)-np.roll(h,-1,0))/(2*dy)
az=np.radians(315); alt=np.radians(35); Lx,Ly,Lz=np.sin(az)*np.cos(alt),np.cos(az)*np.cos(alt),np.sin(alt)
out={}
for name,ex in (('as drawn at about 10 km a pixel (slopes x 6)',6.0),('as drawn zoomed out to 40 km a pixel (x 12)',12.0),('with true slopes (x 1)',1.0)):
    nx,ny,nz=-sE*ex,-sN*ex,np.ones_like(h); n=np.sqrt(nx*nx+ny*ny+nz*nz); shade=(nx*Lx+ny*Ly+nz*Lz)/n-Lz
    s=shade*1.4
    col=np.where((s<0)[...,None],rgb*(1+np.maximum(s,-0.85))[...,None],rgb+(1-rgb)*np.minimum(s*0.6,0.6)[...,None])
    L=Lstar(lumY(lin(col*255))); L0=Lstar(lumY(lin(rgb*255)))
    m=(h>0)&(np.abs(lat)<55)[:,None]
    a=hp(L)[m]; b=hp(s)[m]; a0=hp(L0)[m]
    out[name]={'fine contrast (L* rms, finer than 80 km): shaded picture':round(float(a.std()),2),'unshaded colours':round(float(a0.std()),2),
               'share of the fine contrast explained by relief shading (r squared)':round(float(np.corrcoef(a,b)[0,1]**2),3)}
print(json.dumps(out,indent=1)); json.dump(out,open(f'{S}/diag3.json','w'),indent=1)
# the Earth photograph's fine contrast, for the same measure
earth=np.asarray(Image.open('/home/user/MapMaker/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
eh=np.fromfile(f'{S}/earth-4096.f32',dtype=np.float32).reshape(H,W)
L=Lstar(lumY(lin(earth))); m=(eh>0)&(np.abs(lat)<55)[:,None]
print('Earth photograph fine contrast (L* rms, finer than 80 km):', round(float(hp(L)[m].std()),2))
