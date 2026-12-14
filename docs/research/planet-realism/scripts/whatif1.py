# Scratch (blueprint, a what-if, not a build): the test planet's large shapes kept, but its heights at the foundation's
# scale re-levelled so that as much of it lies at each height as on the Earth (rank for rank); then its own fine detail
# (what the 5 km relief adds within the foundation's cells) put back unchanged (A) or as strong as the Earth's detail is
# at that height (B). Coasts and islands measured again. What it tests: how much of the blobby outline is only the
# land's standing too high and too steep at the coast.
import numpy as np, json, sys
from scipy import ndimage
sys.path.insert(0,'/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/bp')
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
def load(f): return np.fromfile(f,dtype=np.float32).reshape(H,W)
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest')
    F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    F*=np.exp(-0.5*(k[None,:]*(s/np.maximum(np.cos(lat),0.05))[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
def block(a,f,fn=np.mean):
    h,w=a.shape; return fn(a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f),axis=(1,3))
def coast_len(land,f):
    l=block(land.astype(np.float32),f)>0.5 if f>1 else land
    hh=l.shape[0]; la=np.radians(90-(np.arange(hh)+0.5)/hh*180); c=cell*f
    ew=(l!=np.roll(l,-1,1)); ns=(l[:-1]!=l[1:])
    return float((ew*c).sum()+(ns*(c*np.cos((la[:-1]+la[1:])/2))[:,None]).sum())
def masses(land):
    lab,n=ndimage.label(land); par=list(range(n+1))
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
    L={f*20:coast_len(land,f)/1e3 for f in (1,2,4,8,16)}
    r['land share %']=round(100*float(area[land].sum()/area.sum()),1)
    r['coast at a 20 km ruler (thousand km)']=round(L[20])
    xs=np.log(np.array(list(L.keys()),float)); ys=np.log(np.array(list(L.values()),float))
    r['fractal dimension (20-160 km)']=round(1-np.polyfit(xs[:4],ys[:4],1)[0],3)
    a=masses(land); r['land masses >1e3/1e4/1e5/1e6 km2']=[int((a>t).sum()) for t in (1e3,1e4,1e5,1e6)]
    r['Korcak b (1e3-1e5)']=round(-(np.log((a>1e5).sum())-np.log((a>1e3).sum()))/(np.log(1e5)-np.log(1e3)),2)
    lm=land&mid; r['land under 200 m %']=round(100*float(area[lm&(h<200)].sum()/area[lm].sum()),1)
    r['land median height (m)']=round(float(np.median(h[lm])))
    return r
hE=load(f'{S}/p11/earth-height.f32'); hP=load(f'{S}/p14b/coast-3.f32')
loE=sphere_gauss(hE,147.0); loP=sphere_gauss(hP,147.0); dE=hE-loE; dP=hP-loP
# rank-for-rank re-levelling of the planet's smoothed heights to the Earth's (areas weighed, latitudes under 60 degrees)
def cdf(v,w):
    o=np.argsort(v); return v[o],np.cumsum(w[o])/w.sum()
vE,cE=cdf(loE[mid],area[mid]); vP,cP=cdf(loP[mid],area[mid])
rank=np.interp(loP,vP,cP); loP2=np.interp(rank,cE,vE).astype(np.float32)
# how strong the fine detail is by the smoothed height (rms in bins), on the Earth and on the planet
edges=np.array([-8000,-4000,-2000,-1000,-500,-200,-100,-50,0,50,100,200,300,500,750,1000,1500,2000,3000,9000],float)
def rms_by(lo,d):
    k=np.digitize(lo[mid],edges); dd=d[mid]; out=np.zeros(len(edges)+1)
    for b in range(len(edges)+1):
        m=k==b; out[b]=np.sqrt((dd[m]**2).mean()) if m.sum()>50 else np.nan
    return out
rE=rms_by(loE,dE); rP=rms_by(loP,dP); rP2=rms_by(loP2,dP)
print('fine detail (rms, m) by the smoothed height:')
for b in range(1,len(edges)): print(f'  {edges[b-1]:>6.0f} to {edges[b]:>6.0f} m   Earth {rE[b]:6.0f}   planet as is {rP[b]:6.0f}   planet re-levelled, own detail {rP2[b]:6.0f}')
gain=np.where(np.isfinite(rE/rP2),rE/rP2,1.0); gain=np.clip(gain,0.2,5.0)
centres=np.concatenate([[edges[0]],(edges[:-1]+edges[1:])/2,[edges[-1]]])
g=np.interp(loP2,centres,gain)
out={'Earth':measure(hE),'planet as it is':measure(hP),'A: re-levelled, its own detail':measure(loP2+dP),'B: re-levelled, detail as strong as the Earth\'s at that height':measure(loP2+dP*g)}
print(json.dumps(out,indent=1)); json.dump(out,open(f'{S}/bp/whatif1.json','w'),indent=1)
(loP2+dP).astype(np.float32).tofile(f'{S}/bp/whatif-A.f32'); (loP2+dP*g).astype(np.float32).tofile(f'{S}/bp/whatif-B.f32'); loP2.tofile(f'{S}/bp/planet-low147-relevelled.f32')
