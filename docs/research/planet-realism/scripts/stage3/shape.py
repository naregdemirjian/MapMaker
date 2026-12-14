# What of the photograph's colour within a kind of land follows the land's own shape (D348).  shape.py <bench> <dump>
# The Earth test's ground against the photograph at its wild pixels: the part of the difference that shape explains
# (fitted on four fifths of the Earth by 12-degree blocks, judged on the fifth), feature by feature and together.
import numpy as np, json, sys, os
from PIL import Image
from scipy import ndimage as nd
ROOT=os.environ.get('MM_ROOT','/home/user/MapMaker')
B,D=sys.argv[1],sys.argv[2]; W,H=4096,2048
kinds=json.load(open(D+'/kinds.json'))
g=np.fromfile(D+'/ground.rgb',dtype=np.uint8).reshape(H,W,3).astype(np.float32); kd=np.fromfile(D+'/kind.u8',dtype=np.uint8).reshape(H,W)
wild=np.fromfile(D+'/wild.u8',dtype=np.uint8).reshape(H,W)>0; X=np.fromfile(D+'/inputs.f32',dtype=np.float32).reshape(H,W,8)
ph=np.asarray(Image.open(ROOT+'/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
h=np.maximum(0,np.fromfile(B+'/bp/earth-4096.f32',dtype=np.float32).reshape(H,W))
def box(a,r): return nd.uniform_filter(a,size=(2*r+1,2*r+1),mode=('nearest','wrap'))
F={}
F['above 30 km']=h-(box(h,1)*9-h)/8
F['above 110 km']=h-box(h,5)
F['above 410 km']=h-box(h,20)
F['over lowest in 50 km']=h-nd.minimum_filter(h,size=5,mode=('nearest','wrap'))
F['under highest in 50 km']=nd.maximum_filter(h,size=5,mode=('nearest','wrap'))-h
F['relief in 110 km']=nd.maximum_filter(h,size=11,mode=('nearest','wrap'))-nd.minimum_filter(h,size=11,mode=('nearest','wrap'))
lat=90-(np.arange(H)+0.5)/H*180; dy=np.pi*6371e3/H
F['slope to the sun']=(np.roll(h,1,0)-np.roll(h,-1,0))/(2*dy)*np.sign(lat)[:,None]*-1   # rising towards the pole: faces the equator
F['slope']=np.nan_to_num(X[...,7])
def sq(a): return np.sign(a)*np.sqrt(np.abs(a))
names=list(F); Z=np.stack([sq(F[n]) for n in names],-1)
ok=wild&np.isfinite(X[...,0]); jj,ii=np.nonzero(ok); lon=(ii+0.5)/W*360-180; la=lat[jj]; wt=np.cos(np.radians(la))
fold=(((np.floor((lon+180)/12)+30*np.floor((la+90)/12)).astype(np.int64)+1)*2654435761%2**32)%5
res=(ph-g)[ok]; Z=Z[ok]; k=kd[ok]; warm=X[...,0][ok]; arid=X[...,2][ok]
def cv(cols,inter=False):
    pred=np.zeros_like(res)
    for kk in np.unique(k):
        m=k==kk
        if m.sum()<3000: continue
        A=Z[m][:,cols]; A=(A-A.mean(0))/(A.std(0)+1e-9)
        if inter: A=np.c_[A,A*((warm[m]-20)/10)[:,None],A*arid[m][:,None]]
        A=np.c_[A,np.ones(m.sum())]; f=fold[m]; sw=np.sqrt(wt[m])[:,None]; r=res[m]; p=np.zeros_like(r)
        for q in range(5):
            tr=f!=q; R=np.eye(A.shape[1])*5; R[-1,-1]=0
            p[~tr]=A[~tr]@np.linalg.solve((A[tr]*sw[tr]).T@(A[tr]*sw[tr])+R,(A[tr]*sw[tr]).T@(r[tr]*sw[tr]))
        pred[m]=p
    return pred
def err(p,m=slice(None)): return np.sqrt((((res-p)[m])**2*wt[m,None]).sum()/(3*wt[m].sum()))
zero=np.zeros_like(res); print('error of 255 at the wild pixels, the ground as it is: %.2f'%err(zero))
p0=cv([],False); print('each kind\'s mean difference taken off: %.2f'%err(p0))
for i,n in enumerate(names): print('  %-24s alone %.2f   with warmth and dryness %.2f'%(n,err(cv([i])),err(cv([i],True))))
pa=cv(list(range(len(names)))); pb=cv(list(range(len(names))),True)
print('all together %.2f; with warmth and dryness %.2f'%(err(pa),err(pb)))
print('by kind (as it is, means off, all with warmth and dryness):')
for kk in np.unique(k):
    m=k==kk
    if m.sum()>20000: print('  %-18s %7d  %.1f  %.1f  %.1f'%(kinds[kk],m.sum(),err(zero,m),err(p0,m),err(pb,m)))
out=g.copy(); out[ok]=np.clip(g[ok]+pb-p0,0,255); np.dstack([out.astype(np.uint8),np.full((H,W),255,np.uint8)]).tofile(sys.argv[3]+'/planet-base-colour.rgba')
