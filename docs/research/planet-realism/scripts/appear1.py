# Scratch (blueprint, experiment "colours from causes"): how much of the real Earth's colour, band by band, a model that
# looks at one place at a time can give back, from the engine's own climate worked out on the real Earth (step 10's
# rasters, 20 km) alone, and with the real land's shape added (height, slopes, relief at three scales, distance to the
# sea). Tested on land it has not seen (blocks of 1,280 km, five folds).
import numpy as np, json, os
os.environ.setdefault('OMP_NUM_THREADS','1')
from PIL import Image
from scipy import ndimage
from sklearn.ensemble import HistGradientBoostingRegressor
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=2048,1024
def load(n): return np.fromfile(f'{S}/p11/earth-{n}.f32',dtype=np.float32).reshape(H,W)
h=load('height'); clim={k:load(k) for k in ('tann','twarm','tcold','pann','pwet','pdry','pet','runoff','icefrac','grow')}
ph=np.asarray(Image.open('/home/user/MapMaker/data/terrain/earth-photo-4096.webp').convert('RGB').resize((W,H),Image.BOX)).astype(np.float32)/255
def lin(u): return np.where(u<=0.04045,u/12.92,((u+0.055)/1.055)**2.4)
def lab(rgb):
    r=lin(rgb); X=0.4124*r[...,0]+0.3576*r[...,1]+0.1805*r[...,2]; Y=0.2126*r[...,0]+0.7152*r[...,1]+0.0722*r[...,2]; Z=0.0193*r[...,0]+0.1192*r[...,1]+0.9505*r[...,2]
    f=lambda t: np.where(t>0.008856,np.cbrt(np.maximum(t,1e-9)),7.787*t+16/116)
    fx,fy,fz=f(X/0.9505),f(Y),f(Z/1.089); return np.stack([116*fy-16,500*(fx-fy),200*(fy-fz)],-1)
L=lab(ph)
latd=90-(np.arange(H)+0.5)/H*180; cell=20015.0/H
land=(h>0)&(np.abs(latd)<60)[:,None]&(clim['icefrac']<0.5)
gy=np.gradient(h,axis=0)/(cell*1000); gx=np.gradient(h,axis=1)/(cell*1000*np.maximum(np.cos(np.radians(latd)),0.05))[:,None]
slope=np.hypot(gx,gy)
def rel(k):
    m=ndimage.uniform_filter(h,k,mode='wrap'); s=ndimage.uniform_filter(h*h,k,mode='wrap'); return np.sqrt(np.maximum(s-m*m,0)),h-m
r3,t3=rel(3); r9,t9=rel(9); r27,t27=rel(27)
dcoast=ndimage.distance_transform_edt(h>0)*cell
abslat=np.abs(latd)[:,None]*np.ones((1,W))
A=[clim[k] for k in clim]+[abslat]
B=A+[h,slope,r3,t3,r9,t9,r27,t27,np.minimum(dcoast,2000)]
blk=(np.arange(H)[:,None]//64)*64+(np.arange(W)[None,:]//64); fold=(blk*2654435761%5)
idx=np.where(land); y=L[idx]; f=fold[idx]
def block(a,k): hh,ww=a.shape; return a[:hh//k*k,:ww//k*k].reshape(hh//k,k,ww//k,k).mean(axis=(1,3))
def up(a,k): return np.repeat(np.repeat(a,k,0),k,1)
def bands(Lmap):
    out={}
    for k in range(5):
        f0,f1=2**k,2**(k+1); a=Lmap if f0==1 else up(block(Lmap,f0),f0); b=up(block(Lmap,f1),f1); d=(a-b)[land]
        out[f'{20*f0}-{20*f1} km']=round(float(np.sqrt((d*d).mean())),2)
    return out
res={'the photograph':{'lightness variety by band (L*)':bands(L[...,0])}}
for name,feats in (('climate alone',A),('climate and the shape of the land',B)):
    X=np.stack([a[idx] for a in feats],1).astype(np.float32); pred=np.zeros_like(y)
    for k in range(5):
        tr=f!=k; te=~tr
        for c in range(3):
            m=HistGradientBoostingRegressor(max_iter=120,learning_rate=0.1,max_leaf_nodes=31,min_samples_leaf=200,l2_regularization=1.0)
            m.fit(X[tr][::2],y[tr][::2,c]); pred[te,c]=m.predict(X[te])
    Lp=L.copy(); Lp[idx]=pred
    r2=1-((pred-y)**2).sum()/((y-y.mean(0))**2).sum()
    hp=lambda M: (M-up(block(M,4),4))[land]
    a=hp(L[...,0]); b=hp(Lp[...,0])
    res[name]={'colour explained on unseen land (r squared, all three channels)':round(float(r2),3),
               'lightness variety by band (L*) of what the model draws':bands(Lp[...,0]),
               'finer than 80 km: share of the photograph\'s lightness explained (r squared)':round(float(np.corrcoef(a,b)[0,1]**2),3),
               'finer than 80 km: variety drawn / variety in the photograph':round(float(b.std()/a.std()),2)}
    out=np.zeros((H,W,3),np.float32); out[idx]=pred; np.save(f'{S}/bp/appear-{len(feats)}.npy',out)
    print(name,json.dumps(res[name]),flush=True)
print(json.dumps(res,indent=1)); json.dump(res,open(f'{S}/bp/appear1.json','w'),indent=1)
