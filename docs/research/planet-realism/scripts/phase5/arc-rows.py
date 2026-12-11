# What stands behind a world's trenches: along every trench, each 25 km, the heights across it from 150 km before
# to 600 km behind on the upper plate's side. Told apart: trenches at a great land (a land over 1 million km2
# within 400 km behind) and trenches at sea. For those at sea: how high the highest ground 40 to 350 km behind
# stands, how much of the trench's length has land there, and the islands there.
#   python arc-rows.py name=heights(.i16|.f32):trenches.json ...     (trenches.json from trench-lines.mjs)
import numpy as np, sys, json
from scipy import ndimage
W,H=4096,2048
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H)
def read(f): return np.fromfile(f,np.float32).reshape(H,W) if f.endswith('.f32') else np.fromfile(f,np.int16).reshape(H,W).astype(np.float32)
def at(a,p):
    la=np.arcsin(np.clip(p[...,2],-1,1)); lo=np.arctan2(p[...,1],p[...,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    return a[r,c]
def norm(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
DS=np.arange(-150,601,10.0)
def one(name,hf,tf):
    h=read(hf); t=json.load(open(tf)); R=t['radiusKm']; px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
    land=h>0; lab,n=ndimage.label(land); idx=np.arange(1,n+1)
    area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=idx)])
    P=[];N=[];A=[]
    for tr in t['trenches']:
        if not tr['side']: continue
        pts=norm(np.array(tr['pts'],float))
        for a,b in zip(pts[:-1],pts[1:]):
            L=np.arccos(np.clip(a@b,-1,1))*R
            if L<1: continue
            nrm=norm(np.cross(a,b))*tr['side']
            for s in np.arange(12.5,L,25):
                P.append(norm(a+(b-a)*s/L)); N.append(nrm); A.append(tr['slabAge'])
    P=np.array(P); N=np.array(N); A=np.array(A); ang=DS/R
    Q=P[:,None,:]*np.cos(ang)[None,:,None]+N[:,None,:]*np.sin(ang)[None,:,None]
    prof=at(h,Q); labs=at(lab,Q); ar=area[labs]
    behind=(DS>=40)&(DS<=350); near=(DS>=0)&(DS<=400)
    great=(ar[:,near]>=1e6).any(1); sea=~great
    crest=prof[:,behind].max(1); cd=DS[behind][prof[:,behind].argmax(1)]
    trench=prof[:,(DS>=-60)&(DS<=60)].min(1)
    km=len(P)*25
    isl=(ar>0)&(ar<1e6)
    hasl=(isl[:,behind]).any(1)
    ids=set(np.unique(labs[sea][:,behind][isl[sea][:,behind]]).tolist())
    big=sum(1 for i in ids if area[i]>=300); small=len(ids)-big
    def q(v,p): return float(np.percentile(v,p)) if len(v) else float('nan')
    seakm=sea.sum()*25
    print(f"{name:14s} trenches {km/1e3:5.1f} thousand km; at sea {100*sea.mean():3.0f} %"
          f" | at sea: trench {q(trench[sea],50):6.0f} m, crest behind: quartiles {q(crest[sea],25):6.0f} {q(crest[sea],50):6.0f} {q(crest[sea],75):6.0f} m at {q(cd[sea],50):3.0f} km;"
          f" length with crest above the sea {100*(crest[sea]>0).mean():3.0f} %, above -500 m {100*(crest[sea]>-500).mean():3.0f} %, below -2000 m {100*(crest[sea]<-2000).mean():3.0f} %;"
          f" islands behind for each 10,000 km: {big/seakm*1e4:5.1f} of 300 km2 and more, {small/seakm*1e4:5.1f} smaller"
          f" | at a great land: crest {q(crest[great],50):5.0f} m at {q(cd[great],50):3.0f} km")
    return dict(km=km,sea=float(sea.mean()),crest=crest[sea],prof=np.median(prof[sea],0) if sea.any() else None,big=big,small=small,seakm=seakm)
if __name__=='__main__':
    for a in sys.argv[1:]:
        name,rest=a.split('=',1); hf,tf=rest.split(':'); one(name,hf,tf)
