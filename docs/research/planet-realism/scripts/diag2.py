# Scratch (blueprint diagnosis): the colours of the planet's whole picture against the Earth as photographed (both 4096 x
# 2048, about 10 km a pixel): variety by scale, flat areas, hard edges; and how much of the photograph's fine contrast
# is relief shading.
import numpy as np, json
from PIL import Image
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/bp'
W,H=4096,2048
def lin(u): u=u/255.0; return np.where(u<=0.04045,u/12.92,((u+0.055)/1.055)**2.4)
def lum(rgb): l=lin(rgb.astype(np.float32)); return 0.2126*l[...,0]+0.7152*l[...,1]+0.0722*l[...,2]
def Lstar(Y): return np.where(Y>0.008856,116*np.cbrt(Y)-16,903.3*Y)
earth=np.asarray(Image.open('/home/user/MapMaker/data/terrain/earth-photo-4096.webp').convert('RGB'))
eh=np.fromfile(f'{S}/earth-4096.f32',dtype=np.float32).reshape(H,W)
planet=np.fromfile(f'{S}/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4)[...,:3]
ph=np.fromfile(f'{S}/planet-base-heights.i16',dtype=np.int16).reshape(H,W).astype(np.float32)
lat=90-(np.arange(H)+0.5)/H*180
band=(np.abs(lat)<55)[:,None]
def block(a,f): h,w=a.shape; return a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f).mean(axis=(1,3))
def up(a,f): return np.repeat(np.repeat(a,f,0),f,1)
out={}
for name,rgb,h in (('Earth photograph',earth,eh),('planet picture',planet,ph)):
    land=(h>0)&band
    L=Lstar(lum(rgb)); r={}
    r['land lightness L*: mean, 5th, 95th centile']=[round(float(x),1) for x in (L[land].mean(),np.percentile(L[land],5),np.percentile(L[land],95))]
    bands={}
    for k in range(7):
        f0,f1=2**k,2**(k+1)
        a0=up(block(L,f0),f0) if f0>1 else L; a1=up(block(L,f1),f1)
        m=land[:a1.shape[0],:a1.shape[1]]
        d=(a0[:a1.shape[0],:a1.shape[1]]-a1)[m]; bands[f'{10*f0}-{10*f1} km']=round(float(np.sqrt((d*d).mean())),2)
    r['lightness variety by band (L*, rms)']=bands
    gx=np.abs(np.diff(L,axis=1))[:-1,:]; gy=np.abs(np.diff(L,axis=0))[:,:-1]; g=np.hypot(gx,gy); m=land[:-1,:-1]&land[1:,:-1]&land[:-1,1:]
    gv=g[m]
    r['land pixels with no change to their neighbours (under 0.25 L*) %']=round(100*float((gv<0.25).mean()),1)
    s=np.sort(gv)[::-1]; r['share of all change carried by the sharpest 1 % of pixels %']=round(100*float(s[:len(s)//100].sum()/s.sum()),1)
    r['median and 99th centile change between neighbours (L*)']=[round(float(np.median(gv)),2),round(float(np.percentile(gv,99)),2)]
    # distinct colours in 320 km windows (32 x 32 pixels), land windows only
    cnt=[]
    q=(rgb//8).astype(np.int32); code=q[...,0]*1024+q[...,1]*32+q[...,2]
    for j in range(int(H*35/180),int(H*145/180)-32,32):
        for i in range(0,W-32,32):
            if land[j:j+32,i:i+32].mean()>0.95: cnt.append(len(np.unique(code[j:j+32,i:i+32])))
    r['distinct colours (5 bits a channel) in a 320 km window of land: median']=int(np.median(cnt)); r['windows']=len(cnt)
    out[name]=r
# How much of the Earth photograph's fine contrast is relief shading: hillshade of the Earth's heights (sun from the
# south-east at 50 degrees, as Sentinel-2 sees the northern mid-latitudes) against the photograph's lightness, both with
# everything broader than 80 km taken out, over land between 20 and 55 N.
def hp(a,f=8): return a-up(block(a,f),f)[:a.shape[0],:a.shape[1]]
R=6371e3; dy=np.pi*R/H
coslat=np.cos(np.radians(lat))[:,None]
dzdx=(np.roll(eh,-1,1)-np.roll(eh,1,1))/(2*dy*coslat); dzdy=(np.roll(eh,-1,0)-np.roll(eh,1,0))/(2*dy)   # y down = south
az=np.radians(135); el=np.radians(50); sx,sy,sz=np.sin(az)*np.cos(el),np.cos(az)*np.cos(el),np.sin(el)  # east, north, up
nx,ny,nz=-dzdx,dzdy,np.ones_like(eh); n=np.sqrt(nx*nx+ny*ny+nz*nz); shade=(nx*sx+ny*sy+nz*sz)/n
L=Lstar(lum(earth)); m=(eh>0)&((lat>20)&(lat<55))[:,None]
a=hp(L)[m]; b=hp(shade)[m]
out['Earth: share of the photograph\'s contrast finer than 80 km explained by relief shading (r squared)']=round(float(np.corrcoef(a,b)[0,1]**2),3)
mm=m&(np.hypot(dzdx,dzdy)>0.03)
a=hp(L)[mm]; b=hp(shade)[mm]
out['the same on ground steeper than 3 % at 10 km (mountains)']=round(float(np.corrcoef(a,b)[0,1]**2),3)
out['Earth land steeper than 3 % at 10 km, share %']=round(100*float(mm.sum()/m.sum()),1)
print(json.dumps(out,indent=1)); json.dump(out,open(f'{S}/diag2.json','w'),indent=1)
