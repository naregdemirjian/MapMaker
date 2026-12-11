# Sand by the wind (D349): on the Earth's flat, very dry desert, does the photograph's colour follow where the engine's
# winds would gather sand?   sand.py <bench> <dump of measure-ground --variant water> [picture]
import numpy as np, json, sys, os
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import griddata
ROOT=os.environ.get('MM_ROOT','/home/user/MapMaker')
B,D=sys.argv[1],sys.argv[2]; W,H=4096,2048
kinds=json.load(open(D+'/kinds.json')); kd=np.fromfile(D+'/kind.u8',dtype=np.uint8).reshape(H,W)
g=np.fromfile(D+'/ground.rgb',dtype=np.uint8).reshape(H,W,3).astype(np.float32); X=np.fromfile(D+'/inputs.f32',dtype=np.float32).reshape(H,W,8)
wild=np.fromfile(D+'/wild.u8',dtype=np.uint8).reshape(H,W)>0
ph=np.asarray(Image.open(ROOT+'/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
h=np.maximum(0,np.fromfile(B+'/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)); land=h>0
w=np.fromfile(D+'/winds.f32',dtype=np.float32).reshape(-1,6); lon=np.degrees(w[:,0]); lat=np.degrees(w[:,1])
# the winds on a grid of one degree (repeated across the date line), then the sand they could carry and where it gathers
gl,gt=np.meshgrid(np.arange(-179.5,180,1),np.arange(89.5,-90,-1))
pts=np.c_[np.r_[lon,lon-360,lon+360],np.r_[lat,lat,lat]]
def grid(v): return griddata(pts,np.r_[v,v,v],(gl,gt),method='linear')
R=6371e3; dy=np.radians(1)*R; dx=dy*np.maximum(0.05,np.cos(np.radians(gt)))
fields={}
qx=np.zeros_like(gl); qy=np.zeros_like(gl); sp=np.zeros_like(gl)
for a,b in ((2,3),(4,5)):
    u=nd.gaussian_filter(np.nan_to_num(grid(w[:,a])),1,mode=('nearest','wrap')); v=nd.gaussian_filter(np.nan_to_num(grid(w[:,b])),1,mode=('nearest','wrap')); s=np.hypot(u,v)
    qx+=s*s*u/2; qy+=s*s*v/2; sp+=s/2
div=(np.roll(qx,-1,1)-np.roll(qx,1,1))/(2*dx)+(np.roll(qy,1,0)-np.roll(qy,-1,0))/(2*dy)     # rows run from north to south
fields['wind speed']=sp; fields['sand gathering (the carrying falls)']=-div; fields['how steady the wind']=np.hypot(qx,qy)/np.maximum(1e-9,sp**3)
def at(f): return np.asarray(Image.fromarray(f.astype(np.float32)).resize((W,H),Image.BILINEAR))
F={n:at(f) for n,f in fields.items()}
print('winds: speed median %.1f m/s (5th %.1f, 95th %.1f)'%tuple(np.percentile(sp,[50,5,95])))
latp=90-(np.arange(H)+0.5)/H*180
m=wild&land&(kd==kinds.index('desert'))&(X[...,7]<0.003)&(X[...,2]<-1.0)
jj,ii=np.nonzero(m); lo=(ii+0.5)/W*360-180; la=latp[jj]; wt=np.cos(np.radians(la))
fold=(((np.floor((lo+180)/12)+30*np.floor((la+90)/12)).astype(np.int64)+1)*2654435761%2**32)%5
res=(ph-g)[m]; L=ph[m].mean(1)
print('flat, very dry desert: %d pixels; the photograph %s (spread of its lightness %.1f of 255), our ground %s; error %.1f'%(m.sum(),ph[m].mean(0).round(),L.std(),g[m].mean(0).round(),np.sqrt((res**2).mean())))
def cv(A):
    A=np.c_[(A-A.mean(0))/(A.std(0)+1e-9),np.ones(len(A))]; p=np.zeros_like(res)
    for q in range(5):
        tr=fold!=q; p[~tr]=A[~tr]@np.linalg.lstsq(A[tr],res[tr],rcond=None)[0]
    return np.sqrt(((res-p)**2).mean())
print('error on land not seen, with only the mean difference taken off: %.2f'%cv(np.zeros((len(L),0))))
for n,f in F.items(): print('  with %-38s %.2f   (its link with the photograph\'s lightness: %+.2f)'%(n,cv(f[m][:,None]),np.corrcoef(f[m],L)[0,1]))
print('  with all three: %.2f'%cv(np.stack([f[m] for f in F.values()],1)))
