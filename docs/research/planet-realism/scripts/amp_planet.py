# Scratch (blueprint, experiment "learned shapes"): the trained model asked for the finer shapes of the test planet
# (the step-12 build of seed 4), from its smoothed heights (as they are, or re-levelled to the Earth's) and its own
# plate boundaries; the whole map between 70 S and 70 N at about 10 km; measured as the Earth and the planet were.
import sys, json, math, time, numpy as np, torch
sys.path.insert(0,'/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp')
from model import *; from sample import *
from scipy import ndimage
from PIL import Image
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
ck=sys.argv[2]; steps=int(sys.argv[3]); seed=int(sys.argv[4]); variant=sys.argv[5]; usef=sys.argv[6]=='1'; tag=sys.argv[7]
net,it=load(f'{S}/amp/{ck}'); d=np.load(f'{S}/amp/data.npz'); p=np.load(f'{S}/amp/planet2.npz'); cl=d['coslat']
g=json.load(open(f'{S}/amp/grid.json')); W,HM,YMAX=g['W'],g['HM'],g['YMAX']; H=W//2
lo=p['planet_lo2'] if variant=='relevelled' else p['planet_lo']
if variant=='earth': lo=d['earth_lo']
F=np.load(f'{S}/amp/feat.npz')['earth' if variant=='earth' else 'planet'] if net.inp.weight.shape[1]>12 else None
if F is not None and not usef: F=np.zeros_like(F)
t0=time.time(); out=sample(net,tfwd(lo).astype(np.float32),cl,seed,steps=steps,wrap=True,log=True,feats=F); secs=time.time()-t0
np.save(f'{S}/amp/out-{tag}.npy',out.astype(np.float32))
# back to a grid of latitude and longitude at 20 km (70 S to 70 N; beyond it sea, for all the worlds measured alike)
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); dy=2*np.pi/W
def from_merc(m):
    y=np.log(np.tan(np.pi/4+np.clip(lat,-np.radians(69.9),np.radians(69.9))/2)); r=(YMAX-y)/dy-0.5
    j0=np.clip(np.floor(r).astype(int),0,HM-2); t=np.clip(r-j0,0,1)[:,None]; return (m[j0]*(1-t)+m[j0+1]*t).astype(np.float32)
def to20(a): return a.reshape(H//2,2,W//2,2).mean(axis=(1,3))
lat20=90-(np.arange(H//2)+0.5)/(H//2)*180; band=(np.abs(lat20)<68)[:,None]; cell=20015.0/(H//2)
area=(cell*cell*np.cos(np.radians(lat20)))[:,None]*np.ones((1,W//2))
def block(a,f): hh,ww=a.shape; return a[:hh//f*f,:ww//f*f].reshape(hh//f,f,ww//f,f).mean(axis=(1,3))
def coast_len(land,f):
    l=block(land.astype(np.float32),f)>0.5 if f>1 else land
    hh=l.shape[0]; la=np.radians(90-(np.arange(hh)+0.5)/hh*180); c=cell*f
    return float(((l!=np.roll(l,-1,1))*c).sum()+((l[:-1]!=l[1:])*(c*np.cos((la[:-1]+la[1:])/2))[:,None]).sum())
def masses(land):
    lab,n=ndimage.label(land); par=list(range(n+1))
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for j in range(land.shape[0]):
        a,b=lab[j,0],lab[j,-1]
        if a and b:
            ra,rb=find(a),find(b)
            if ra!=rb: par[ra]=rb
    roots=np.array([find(k) for k in range(n+1)]); lab=roots[lab]
    ar=np.bincount(lab.ravel(),weights=area.ravel())[1:]; return ar[ar>0]
def measure(z):
    z=np.where(band,z,-1000.0); land=z>0; r={}
    L={f*20:coast_len(land,f)/1e3 for f in (1,2,4,8,16)}
    r['land share of the band %']=round(100*float(area[land].sum()/area[band[:,0]].sum()),1)
    r['coast at a 20 km ruler (thousand km)']=round(L[20]); r['coast at 160 km']=round(L[160])
    r['fractal dimension (20-160 km)']=round(1-np.polyfit(np.log([20,40,80,160]),np.log([L[20],L[40],L[80],L[160]]),1)[0],3)
    a=masses(land); r['land masses >1e3/1e4/1e5/1e6 km2']=[int((a>t).sum()) for t in (1e3,1e4,1e5,1e6)]
    r['number-area exponent (1e3-1e5)']=round(-(np.log(max(1,(a>1e5).sum()))-np.log(max(1,(a>1e3).sum())))/(np.log(1e5)-np.log(1e3)),2)
    lm=land&(np.abs(lat20)<60)[:,None]; r['land under 200 m %']=round(100*float(area[lm&(z<200)].sum()/area[lm].sum()),1); r['median land height (m)']=round(float(np.median(z[lm])))
    for k in range(3):
        f0,f1=2**k,2**(k+1); A=z if f0==1 else np.repeat(np.repeat(block(z,f0),f0,0),f0,1); B=np.repeat(np.repeat(block(z,f1),f1,0),f1,1); dd=(A-B)[lm]
        r[f'land relief {20*f0}-{20*f1} km (m rms)']=round(float(np.sqrt((dd*dd).mean())))
    return r
res={'checkpoint step':it,'passes':steps,'seconds':round(secs),'megapixels':round(out.size/1e6,2),'given':variant,'plate boundaries given':bool(usef and F is not None)}
res['model']=measure(to20(from_merc(out)))
if variant=='earth': res['truth (the Earth)']=measure(to20(from_merc(d['earth'])))
else:
    res['the planet as it is']=measure(to20(from_merc(p['planet']))); res['the Earth']=measure(to20(from_merc(d['earth'])))
res['the smoothed heights given']=measure(to20(from_merc(lo)))
print(json.dumps(res,indent=1)); json.dump(res,open(f'{S}/amp/planet-{tag}.json','w'),indent=1)
