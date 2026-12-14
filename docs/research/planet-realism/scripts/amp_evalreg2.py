# Scratch (blueprint, experiment "learned shapes"): the model asked for the finer shapes of the two regions of the real
# Earth kept out of its training (East Asia; the Caribbean and Central America), from their smoothed heights alone; the
# result measured against the truth there, and against the smoothed heights it was given.
import sys, json, math, time, numpy as np, torch
sys.path.insert(0,'/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp')
from model import *; from sample import *
from scipy import ndimage
from PIL import Image
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp'
ck=sys.argv[2]; steps=int(sys.argv[3]) if len(sys.argv)>3 else 20; seeds=[int(s) for s in (sys.argv[4].split(',') if len(sys.argv)>4 else ['1'])]
net,it=load(ck); d=np.load(f'{S}/data.npz'); HOLD=json.load(open(f'{S}/hold.json'))['HOLD']
h=d['earth']; lo=d['earth_lo']; cl=d['coslat']; FE=np.load(f'{S}/feat.npz')['earth']; USE=net.inp.weight.shape[1]>12
def block(a,f): hh,ww=a.shape; return a[:hh//f*f,:ww//f*f].reshape(hh//f,f,ww//f,f).mean(axis=(1,3))
def measures(z):
    land=z>0; r={}
    L={}
    for f in (1,2,4,8):
        l=block(land.astype(np.float32),f)>0.5 if f>1 else land
        L[f]=float(((l!=np.roll(l,-1,1))[:,:-1].sum()+(l[:-1]!=l[1:]).sum())*f)
    r['coast (cells) at rulers 1,2,4,8']=[round(L[f]) for f in (1,2,4,8)]
    r['fractal dimension']=round(1-np.polyfit(np.log([1,2,4,8]),np.log([L[1],L[2],L[4],L[8]]),1)[0],3)
    lab,n=ndimage.label(land); sz=np.bincount(lab.ravel())[1:]
    r['land masses over 10 / 100 / 1000 cells']=[int((sz>t).sum()) for t in (10,100,1000)]
    r['land share %']=round(100*float(land.mean()),1)
    r['land under 200 m %']=round(100*float((z[land]<200).mean()),1) if land.any() else None
    for k in range(3):
        f0,f1=2**k,2**(k+1); a=z if f0==1 else np.repeat(np.repeat(block(z,f0),f0,0),f0,1); b=np.repeat(np.repeat(block(z,f1),f1,0),f1,1)
        hh=min(a.shape[0],b.shape[0]); ww=min(a.shape[1],b.shape[1]); dd=(a[:hh,:ww]-b[:hh,:ww])[land[:hh,:ww]]
        r[f'land relief, band {f0}-{f1} cells (m rms)']=round(float(np.sqrt((dd*dd).mean())),1)
    return r
def tint(z):
    # a plain height picture: sea by depth in blues, land by height from green through tan to white
    out=np.zeros(z.shape+(3,),np.float32)
    s=np.clip(-z/6000,0,1)[...,None]; out[:]=np.array([70,120,170])*(1-s)+np.array([8,24,58])*s
    t=np.clip(z/4000,0,1)[...,None]; stops=np.array([[88,128,78],[150,160,100],[196,170,120],[160,120,90],[245,245,245]],np.float32)
    i=np.clip((t[...,0]**0.6)*4,0,3.999); k=i.astype(int); fr=(i-k)[...,None]; landc=stops[k]*(1-fr)+stops[k+1]*fr
    out=np.where((z>0)[...,None],landc,out); return out.astype(np.uint8)
res={'checkpoint step':it,'steps':steps}
names=['East Asia','Caribbean and Central America']
for (x0,x1,y0,y1),name in zip(HOLD,names):
    x0,x1,y0,y1=int(x0),int(x1),int(y0),int(y1); M=96
    ys=slice(max(0,y0-M),min(h.shape[0],y1+M)); xs=np.arange(x0-M,x1+M)%h.shape[1]
    c=tfwd(lo[ys][:,xs]).astype(np.float32); cos=cl[ys]
    truth=h[ys][:,xs]; inner=(slice(y0-ys.start,y1-ys.start),slice(M,M+(x1-x0)))
    r={'truth':measures(truth[inner]),'smoothed heights given':measures(lo[ys][:,xs][inner])}
    gens=[]; F=FE[:,ys][:,:,xs]
    variants=[('with plate boundaries',F),('without',np.zeros_like(F))] if USE else [('heights only',None)]
    for vn,fv in variants:
      for sd in seeds:
        t0=time.time(); g=sample(net,c,cos,sd,steps=steps,wrap=False,feats=fv); dt=time.time()-t0; key=f'model {vn}, seed {sd}'
        gens.append(g); r[key]=measures(g[inner]); r[key]['seconds']=round(dt,1); r[key]['megapixels']=round(c.size/1e6,3)
        dT=(truth-lo[ys][:,xs])[inner]; dG=(g-lo[ys][:,xs])[inner]; r[key]['its detail against the true detail (correlation)']=round(float(np.corrcoef(dT.ravel(),dG.ravel())[0,1]),3)
        r[key]['land and sea as the truth, % of cells']=round(100*float(((g[inner]>0)==(truth[inner]>0)).mean()),1)
    r['smoothed heights given']['land and sea as the truth, % of cells']=round(100*float(((lo[ys][:,xs][inner]>0)==(truth[inner]>0)).mean()),1)
    res[name]=r
    row=np.concatenate([tint(truth[inner]),np.full((truth[inner].shape[0],6,3),255,np.uint8),tint(lo[ys][:,xs][inner])]+sum([[np.full((truth[inner].shape[0],6,3),255,np.uint8),tint(g[inner])] for g in gens],[]),1)
    Image.fromarray(row).save(f'{S}/held2-{name.split()[0].lower()}-{it}.png')
print(json.dumps(res,indent=1)); json.dump(res,open(f'{S}/evalreg2-{it}.json','w'),indent=1)
