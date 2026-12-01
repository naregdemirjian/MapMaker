# Stage 2 (D294): the blueprint's measures of shape (its section 10.1) for whole pictures of heights (4,096 x 2,048,
# int16 or float32), read as grids of about 20 km; and, against a true picture (--truth), how much of what lies below
# the foundation's scale is in the right place.
#   python shape.py [--truth earth.f32] label=file ...
import numpy as np, json, sys
from scipy import ndimage
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
def load(f):
    import os
    n=os.path.getsize(f)
    a=np.fromfile(f,dtype=np.int16 if n==4096*2048*2 else np.float32).reshape(2048,4096).astype(np.float32)
    return a.reshape(H,2,W,2).mean((1,3))
def block(a,f,fn=np.mean):
    h,w=a.shape; return fn(a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f),axis=(1,3))
def up(a,f): return np.repeat(np.repeat(a,f,0),f,1)
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest')
    F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    srow=s/np.maximum(np.cos(lat),0.05)
    F*=np.exp(-0.5*(k[None,:]*srow[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
def coast_len(land,f):
    l=block(land.astype(np.float32),f)>0.5 if f>1 else land
    hh=l.shape[0]; la=np.radians(90-(np.arange(hh)+0.5)/hh*180); c=cell*f
    ew=(l!=np.roll(l,-1,1)); ns=(l[:-1]!=l[1:])
    return float((ew*c).sum()+(ns*(c*np.cos((la[:-1]+la[1:])/2))[:,None]).sum())
def masses(land):
    lab,n=ndimage.label(land)
    par=list(range(n+1))
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for j in range(H):
        a,b=lab[j,0],lab[j,W-1]
        if a and b:
            ra,rb=find(a),find(b)
            if ra!=rb: par[ra]=rb
    roots=np.array([find(k) for k in range(n+1)]); lab=roots[lab]
    areas=np.bincount(lab.ravel(),weights=area.ravel())[1:]; return areas[areas>0]
def measure(h):
    land=h>0; r={}
    landarea=float(area[land].sum())
    L={f*20:coast_len(land,f)/1e3 for f in (1,2,4,8,16)}
    xs=np.log(np.array(list(L.keys()),float)); ys=np.log(np.array(list(L.values()),float))
    r['land, % of the globe']=round(100*landarea/float(area.sum()),1)
    r['coast, 20 km ruler (thousand km)']=round(L[20])
    r['coast, 160 km ruler']=round(L[160])
    r['coast per million km2 of land']=round(L[20]/(landarea/1e6),2)
    r['fractal dimension 20-160 km']=round(1-np.polyfit(xs[:4],ys[:4],1)[0],3)
    a=masses(land); scale=148.9e6/landarea
    r['land masses over 1,000 km2 (for the Earth\'s land area)']=[int((a>1e3).sum()),round(float((a>1e3).sum()*scale))]
    r['land masses over 1 million km2']=int((a>1e6).sum())
    n3,n5=(a>1e3).sum(),(a>1e5).sum()
    r['number-area exponent 1e3-1e5 km2']=round(float(-(np.log(max(n5,1))-np.log(max(n3,1)))/(np.log(1e5)-np.log(1e3))),2)
    lm=land&mid
    r['land under 200 m, % (under 60 deg)']=round(100*float(area[lm&(h<200)].sum()/area[lm].sum()),1)
    r['land under 500 m, %']=round(100*float(area[lm&(h<500)].sum()/area[lm].sum()),1)
    r['median land height (m)']=round(float(np.median(h[lm])))
    lo=sphere_gauss(h,147.0)
    gy=np.gradient(lo,axis=0)/cell; gx=np.gradient(lo,axis=1)/(cell*np.maximum(np.cos(lat),0.05))[:,None]; g=np.hypot(gx,gy)
    r['rise at the coast, foundation scale (m/km, median)']=round(float(np.median(g[mid&(np.abs(lo)<100)])),2)
    # fine bumps (what lies below the foundation's scale, rms) on lowlands and uplands of the smoothed surface
    d=h-lo
    lowl=mid&land&(lo>100)&(lo<200); upl=mid&land&(lo>1000)&(lo<1500)
    bl=float(np.sqrt((d[lowl]**2).mean())) if lowl.any() else float('nan'); bu=float(np.sqrt((d[upl]**2).mean())) if upl.any() else float('nan')
    r['fine bumps: lowlands, uplands (m), ratio']=[round(bl),round(bu),round(bu/bl,2) if bl>0 else None]
    bands={}
    for k in range(7):
        f=2**(k+1); f0=2**k
        c0=up(block(h,f0),f0) if f0>1 else h
        dd=(c0-up(block(h,f),f))[lm]; bands[f'{20*f0}-{20*f}']=round(float(np.sqrt((dd*dd).mean())))
    r['land relief by octave (m rms)']=bands
    m2=mid&(np.abs(h)<300); b2={}
    for k in (3,4):
        f=2**(k+1); f0=2**k
        dd=(up(block(h,f0),f0)-up(block(h,f),f))[m2]; b2[f'{20*f0}-{20*f}']=round(float(np.sqrt((dd*dd).mean())))
    r['relief within 300 m of sea level (m rms)']=b2
    sea=(~land)&mid
    r['sea shallower than 200 m, % of the sea']=round(100*float(area[sea&(h>-200)].sum()/area[sea].sum()),1)
    return r,lo
args=sys.argv[1:]; truth=None
if args and args[0]=='--truth': truth=load(args[1]); args=args[2:]
out={}
if truth is not None:
    tr,tlo=measure(truth); out['truth']=tr
for a in args:
    name,f=a.split('=',1); h=load(f); r,lo=measure(h)
    if truth is not None:
        # against the truth: land and sea the same; and of the truth's detail below the foundation's scale, how much
        # this picture has in the right place (correlation of the two pictures' details, on land and near coasts)
        r['land and sea as the truth, % of the globe (under 60 deg)']=round(100*float(area[mid&((h>0)==(truth>0))].sum()/area[mid].sum()),2)
        d1=(h-lo); d0=(truth-tlo); m=mid&((truth>-300)|(h>-300))
        r['detail below the foundation\'s scale: correlation with the truth\'s']=round(float(np.corrcoef(d1[m],d0[m])[0,1]),3)
    out[name]=r
print(json.dumps(out,indent=1))
