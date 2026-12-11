# The fine pattern (under about 90 km) of the photograph's colour within a kind of land: how much of it the land's
# own shape explains on land not seen (D348).  fine.py <bench> <dump>
import numpy as np, json, sys, os
from PIL import Image
from scipy import ndimage as nd
ROOT=os.environ.get('MM_ROOT','/home/user/MapMaker')
B,D=sys.argv[1],sys.argv[2]; W,H=4096,2048
kinds=json.load(open(D+'/kinds.json'))
g=np.fromfile(D+'/ground.rgb',dtype=np.uint8).reshape(H,W,3).astype(np.float32); kd=np.fromfile(D+'/kind.u8',dtype=np.uint8).reshape(H,W)
wild=np.fromfile(D+'/wild.u8',dtype=np.uint8).reshape(H,W)>0; X=np.fromfile(D+'/inputs.f32',dtype=np.float32).reshape(H,W,8)
ph=np.asarray(Image.open(ROOT+'/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
h=np.maximum(0,np.fromfile(B+'/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)); land=h>0
def box(a,r): return nd.uniform_filter(a,size=(2*r+1,2*r+1),mode=('nearest','wrap'))
lw=box(land.astype(np.float32),4)
def fine(a):   # less its mean over the land within 90 km
    if a.ndim==3: return np.stack([fine(a[...,c]) for c in range(a.shape[2])],-1)
    return a-box(np.where(land,a,0),4)/np.maximum(lw,1e-3)
lat=90-(np.arange(H)+0.5)/H*180; dy=np.pi*6371e3/H
mn=lambda r: nd.minimum_filter(h,size=2*r+1,mode=('nearest','wrap')); mx=lambda r: nd.maximum_filter(h,size=2*r+1,mode=('nearest','wrap'))
F={'height above the land within 30 km':h-(box(h,1)*9-h)/8,'above 110 km':h-box(h,5),'over the lowest within 30 km':h-mn(1),'over the lowest within 70 km':h-mn(3),
   'under the highest within 30 km':mx(1)-h,'slope':np.nan_to_num(X[...,7]),'facing the equator':(np.roll(h,-1,0)-np.roll(h,1,0))/(2*dy)*np.sign(lat)[:,None],'height':h}
def sq(a): return np.sign(a)*np.sqrt(np.abs(a))
names=list(F); Z=np.stack([fine(sq(F[n])) for n in names],-1)
inner=wild&np.isfinite(X[...,0])&(lw>0.98)
jj,ii=np.nonzero(inner); lon=(ii+0.5)/W*360-180; la=lat[jj]; wt=np.cos(np.radians(la))
fold=(((np.floor((lon+180)/12)+30*np.floor((la+90)/12)).astype(np.int64)+1)*2654435761%2**32)%5
fp=fine(ph)[inner]; fg=fine(g)[inner]; res=fp-fg; Z=Z[inner]; k=kd[inner]; warm=X[...,0][inner]; arid=X[...,2][inner]
def cv(cols,inter=True):
    pred=np.zeros_like(res)
    for kk in np.unique(k):
        m=k==kk
        if m.sum()<3000: continue
        A=Z[m][:,cols]; A=A/(A.std(0)+1e-9)
        if inter: A=np.c_[A,A*((warm[m]-20)/10)[:,None],A*arid[m][:,None]]
        f=fold[m]; sw=np.sqrt(wt[m])[:,None]; r=res[m]; p=np.zeros_like(r)
        for q in range(5):
            tr=f!=q; p[~tr]=A[~tr]@np.linalg.solve((A[tr]*sw[tr]).T@(A[tr]*sw[tr])+np.eye(A.shape[1])*5,(A[tr]*sw[tr]).T@(r[tr]*sw[tr]))
        pred[m]=p
    return pred
def ss(a,m=slice(None)): return float(((a[m])**2*wt[m,None]).sum())
print('the fine pattern, of 255 (root mean square): the photograph %.1f, the ground %.1f; the ground explains %.0f %% of the photograph\'s'%(np.sqrt(ss(fp)/3/wt.sum()),np.sqrt(ss(fg)/3/wt.sum()),100*(1-ss(res)/ss(fp))))
for i,n in enumerate(names): print('  %-36s explains %5.1f %% of what is left'%(n,100*(1-ss(res-cv([i]))/ss(res))))
pa=cv(list(range(len(names)))); print('all together: %.1f %% of what is left; the fine pattern then drawn %.1f of 255'%(100*(1-ss(res-pa)/ss(res)),np.sqrt(ss(fg+pa)/3/wt.sum())))
for kk in np.unique(k):
    m=k==kk
    if m.sum()>20000: print('  %-18s %7d  photograph %.1f  ground %.1f  shape explains %5.1f %% of what is left'%(kinds[kk],m.sum(),np.sqrt(ss(fp,m)/3/wt[m].sum()),np.sqrt(ss(fg,m)/3/wt[m].sum()),100*(1-ss(res-pa,m)/ss(res,m))))
