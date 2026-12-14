# Scratch (blueprint diagnosis): how much of an outline lives below the foundation's cells. Both worlds' heights (20 km
# grids) smoothed as the foundation is read (cell means of about 220 km, then Gaussian weights of 0.6 spacings: together
# a Gaussian of about 147 km), and the coasts, land masses and heights measured again on what is left.
import numpy as np, json
from scipy import ndimage
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
def load(f): return np.fromfile(f,dtype=np.float32).reshape(H,W)
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest')
    F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    srow=s/np.maximum(np.cos(lat),0.05)
    F*=np.exp(-0.5*(k[None,:]*srow[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
def block(a,f,fn=np.mean):
    h,w=a.shape; return fn(a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f),axis=(1,3))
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
    area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W))
    areas=np.bincount(lab.ravel(),weights=area.ravel())[1:]; return areas[areas>0]
area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
def measure(h):
    land=h>0; r={}
    L={f*20:coast_len(land,f)/1e3 for f in (1,2,4,8,16)}
    r['coast by ruler 20/40/80/160/320 km (thousand km)']=[round(v) for v in L.values()]
    xs=np.log(np.array(list(L.keys()),float)); ys=np.log(np.array(list(L.values()),float))
    r['fractal dimension (20-160 km)']=round(1-np.polyfit(xs[:4],ys[:4],1)[0],3)
    a=masses(land); r['land masses >1e3/1e4/1e5/1e6 km2']=[int((a>t).sum()) for t in (1e3,1e4,1e5,1e6)]
    lm=land&mid
    r['ice-free latitudes (under 60 deg): land under 100/200/500 m %']=[round(100*float(area[lm&(h<t)].sum()/area[lm].sum()),1) for t in (100,200,500)]
    r['land height centiles 10/25/50/75/90 (m), under 60 deg']=[round(float(np.percentile(h[lm],q))) for q in (10,25,50,75,90)]
    r['surface within 200 m of sea level, % of the globe (under 60 deg)']=round(100*float(area[mid&(np.abs(h)<200)].sum()/area[mid].sum()),1)
    r['of which land / sea']=[round(100*float(area[mid&(h>0)&(h<200)].sum()/area[mid].sum()),1),round(100*float(area[mid&(h<=0)&(h>-200)].sum()/area[mid].sum()),1)]
    return r,land
out={}
for name,f in (('Earth',f'{S}/p11/earth-height.f32'),('planet',f'{S}/p14b/coast-3.f32')):
    h=load(f); full,land=measure(h); lo=sphere_gauss(h,147.0); low,land2=measure(lo)
    low['land and sea the same as at full detail, % of the globe']=round(100*float(area[land==land2].sum()/area.sum()),1)
    # the slope across the coast at the foundation's scale: the smoothed surface's gradient where it crosses sea level (m per km)
    gy=np.gradient(lo,axis=0)/cell; gx=np.gradient(lo,axis=1)/(cell*np.maximum(np.cos(lat),0.05))[:,None]; g=np.hypot(gx,gy)
    band=mid&(np.abs(lo)<100)
    low['smoothed surface: slope where it crosses sea level, m per km: 25/50/75 centile']=[round(float(np.percentile(g[band],q)),2) for q in (25,50,75)]
    out[name]={'full detail (20 km)':full,'smoothed as the foundation reads it (147 km)':low}
    lo.tofile(f'{S}/bp/{name}-low147.f32')
print(json.dumps(out,indent=1)); json.dump(out,open(f'{S}/bp/diag4.json','w'),indent=1)
