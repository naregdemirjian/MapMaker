# The second trial (D348): a free fit (boosted trees; scikit-learn) of the photograph's fine pattern (under about 90 km)
# on the land's shape and the climate, all kinds together.   fine2.py <bench> <dump> <picture to write>
# The picture: two places left out of the fit, as photographed, as the ground has them, and with all the fit finds.
# (The numbers of D348, each fifth of the Earth left out in turn, and which shapes carry them: the functions `cv` and
# the shuffling at the end of this file's first version, in the decision's text.)
import numpy as np, json, sys, os
from PIL import Image
from scipy import ndimage as nd
from sklearn.ensemble import HistGradientBoostingRegressor as HGB
ROOT=os.environ.get('MM_ROOT','/home/user/MapMaker')
B,D=sys.argv[1],sys.argv[2]; W,H=4096,2048
kinds=json.load(open(D+'/kinds.json'))
g=np.fromfile(D+'/ground.rgb',dtype=np.uint8).reshape(H,W,3).astype(np.float32); kd=np.fromfile(D+'/kind.u8',dtype=np.uint8).reshape(H,W)
wild=np.fromfile(D+'/wild.u8',dtype=np.uint8).reshape(H,W)>0; X=np.fromfile(D+'/inputs.f32',dtype=np.float32).reshape(H,W,8)
ph=np.asarray(Image.open(ROOT+'/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(np.float32)
h=np.maximum(0,np.fromfile(B+'/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)); land=h>0
def box(a,r): return nd.uniform_filter(a,size=(2*r+1,2*r+1),mode=('nearest','wrap'))
lw=box(land.astype(np.float32),4)
def fine(a):
    if a.ndim==3: return np.stack([fine(a[...,c]) for c in range(a.shape[2])],-1)
    return a-box(np.where(land,a,0),4)/np.maximum(lw,1e-3)
lat=90-(np.arange(H)+0.5)/H*180; dy=np.pi*6371e3/H
mn=lambda r: nd.minimum_filter(h,size=2*r+1,mode=('nearest','wrap')); mx=lambda r: nd.maximum_filter(h,size=2*r+1,mode=('nearest','wrap'))
gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*dy); gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*dy)
shape=[h-(box(h,1)*9-h)/8,h-box(h,2),h-box(h,5),h-box(h,20),h-mn(1),h-mn(3),mx(1)-h,mx(3)-h,mx(5)-mn(5),np.nan_to_num(X[...,7]),gy*np.sign(lat)[:,None],gx,h,
       box(h,1)-box(h,3), nd.laplace(h,mode=('nearest','wrap'))]
clim=[X[...,i] for i in range(7)]+[kd.astype(np.float32)]
inner=wild&np.isfinite(X[...,0])&(lw>0.98)
jj,ii=np.nonzero(inner); rng=np.random.default_rng(1); pick=rng.choice(len(jj),size=min(len(jj),700000),replace=False); jj=jj[pick]; ii=ii[pick]
lon=(ii+0.5)/W*360-180; la=lat[jj]; fold=(((np.floor((lon+180)/12)+30*np.floor((la+90)/12)).astype(np.int64)+1)*2654435761%2**32)%5
fp=fine(ph)[jj,ii]; fg=fine(g)[jj,ii]; res=fp-fg; k=kd[jj,ii]
def feats(L): return np.stack([a[jj,ii] for a in L],1)
FS=feats(shape); FC=feats(clim)

# The picture: two places left out of the fit; the photograph, the ground, and the ground with all the free fit finds in the shape.
from PIL import ImageDraw, ImageFont
places=[('Iran to Central Asia',44,76,26,46),('Eastern Siberia',100,140,52,70)]
inbox=np.zeros(len(jj),bool)
for _,x0,x1,y0,y1 in places: inbox|=(lon>=x0-3)&(lon<=x1+3)&(la>=y0-3)&(la<=y1+3)
F=np.c_[FS,FC]; models=[HGB(max_iter=150,learning_rate=0.1,max_leaf_nodes=31,min_samples_leaf=200).fit(F[~inbox],res[~inbox,c]) for c in range(3)]
allF=shape+clim; sea=np.array([24,42,74],np.float32)
try: font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22)
except Exception: font=ImageFont.load_default()
P=520; G=10; T=40; im=Image.new('RGB',(3*P+4*G,len(places)*(P+T)+G),(255,255,255)); d=ImageDraw.Draw(im)
for r,(name,x0,x1,y0,y1) in enumerate(places):
    i0,i1=int((x0+180)/360*W),int((x1+180)/360*W); j0,j1=int((90-y1)/180*H),int((90-y0)/180*H)
    sub=np.stack([a[j0:j1,i0:i1] for a in allF],-1).reshape(-1,len(allF)); okp=np.isfinite(sub[:,len(shape)])
    add=np.zeros((sub.shape[0],3),np.float32); add[okp]=np.stack([m.predict(sub[okp]) for m in models],1)
    add=add.reshape(j1-j0,i1-i0,3); lm=land[j0:j1,i0:i1,None]
    a=np.where(lm,ph[j0:j1,i0:i1],sea); b=np.where(lm,g[j0:j1,i0:i1],sea); c=np.where(lm,np.clip(g[j0:j1,i0:i1]+add,0,255),sea)
    fa=fine(ph)[j0:j1,i0:i1][lm[...,0]]; fb=fine(g)[j0:j1,i0:i1][lm[...,0]]; fc=(fine(g)[j0:j1,i0:i1]+add)[lm[...,0]]
    print(name,'fine pattern (of 255): photograph %.1f, ground %.1f, with shape %.1f; of the photograph\'s explained: ground %.0f %%, with shape %.0f %%'%(fa.std(),fb.std(),fc.std(),100*(1-((fa-fb)**2).sum()/(fa**2).sum()),100*(1-((fa-fc)**2).sum()/(fa**2).sum())))
    for q,(pic,label) in enumerate(((a,'The Earth: '+name),(b,'Our colours on its land'),(c,'With all its shape can tell'))):
        x=G+q*(P+G); y=r*(P+T); d.text((x,y+6),label,fill=(0,0,0),font=font); im.paste(Image.fromarray(pic.astype(np.uint8)).resize((P,P),Image.BICUBIC),(x,y+T))
im.save(sys.argv[3],quality=90); print(im.size)
