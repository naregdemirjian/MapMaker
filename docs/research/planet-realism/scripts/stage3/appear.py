# The blueprint's marks of appearance (section 10.2; after scripts/diag2.py): a planet's whole picture against the Earth
# as photographed, both about 10 km a pixel.   appear.py <bench folder> <dump folder> [<dump folder> ...]
import numpy as np, json, sys, os
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
B=sys.argv[1]; W,H=4096,2048
def lin(u): u=u/255.0; return np.where(u<=0.04045,u/12.92,((u+0.055)/1.055)**2.4)
def lum(rgb): l=lin(rgb.astype(np.float32)); return 0.2126*l[...,0]+0.7152*l[...,1]+0.0722*l[...,2]
def Lstar(Y): return np.where(Y>0.008856,116*np.cbrt(Y)-16,903.3*Y)
lat=90-(np.arange(H)+0.5)/H*180; band=(np.abs(lat)<55)[:,None]
def block(a,f): h,w=a.shape; return a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f).mean(axis=(1,3))
def up(a,f): return np.repeat(np.repeat(a,f,0),f,1)
def marks(rgb,h):
    land=(h>0)&band; L=Lstar(lum(rgb)); r={}
    r['L* mean, 5th, 95th']=[round(float(x),1) for x in (L[land].mean(),np.percentile(L[land],5),np.percentile(L[land],95))]
    b=[]
    for k in range(1,5):
        f0,f1=2**k,2**(k+1); a0=up(block(L,f0),f0); a1=up(block(L,f1),f1); m=land[:a1.shape[0],:a1.shape[1]]
        d=(a0[:a1.shape[0],:a1.shape[1]]-a1)[m]; b.append(round(float(np.sqrt((d*d).mean())),2))
    r['variety 20-40,40-80,80-160,160-320 km']=b
    gx=np.abs(np.diff(L,axis=1))[:-1,:]; gy=np.abs(np.diff(L,axis=0))[:,:-1]; g=np.hypot(gx,gy); m=land[:-1,:-1]&land[1:,:-1]&land[:-1,1:]; gv=g[m]
    r['equal to neighbours %']=round(100*float((gv<0.25).mean()),1)
    s=np.sort(gv)[::-1]; r['change in sharpest 1 % %']=round(100*float(s[:len(s)//100].sum()/s.sum()),1)
    q=(rgb//8).astype(np.int32); code=q[...,0]*1024+q[...,1]*32+q[...,2]; cnt=[]
    for j in range(int(H*35/180),int(H*145/180)-32,32):
        for i in range(0,W-32,32):
            if land[j:j+32,i:i+32].mean()>0.95: cnt.append(len(np.unique(code[j:j+32,i:i+32])))
    r['distinct colours in 320 km']=int(np.median(cnt)) if cnt else None; r['windows']=len(cnt)
    # mean colour of the land by its lightness thirds, and spread of hue
    return r
earth=np.asarray(Image.open('/home/user/MapMaker/data/terrain/earth-photo-4096.webp').convert('RGB'))
eh=np.fromfile(f'{B}/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)
print('Earth',json.dumps(marks(earth,eh)))
for d in sys.argv[2:]:
    n=os.path.getsize(f'{d}/planet-base-colour.rgba')//4; cw=int(round((2*n)**0.5)); ch=cw//2
    c=np.fromfile(f'{d}/planet-base-colour.rgba',dtype=np.uint8).reshape(ch,cw,4)[...,:3]
    n=os.path.getsize(f'{d}/planet-base-heights.i16')//2; gw=int(round((2*n)**0.5)); gh=gw//2
    h=np.fromfile(f'{d}/planet-base-heights.i16',dtype=np.int16).reshape(gh,gw).astype(np.float32)
    if cw!=W: c=np.asarray(Image.fromarray(c).resize((W,H),Image.BOX))
    if gw!=W: h=np.asarray(Image.fromarray(h).resize((W,H),Image.BOX))
    print(d.split('/')[-1],f'colours {cw}x{ch} heights {gw}x{gh}',json.dumps(marks(c,h)))
