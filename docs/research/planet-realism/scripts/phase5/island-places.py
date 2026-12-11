# (D332) island-kinds.py for any world with its trenches in the bench's own form (a source's -tr.json): islands of
# 300 km2 to 1 million km2 by place (on a great land's shelf: joined to a land over 1 million km2 by sea shallower
# than 200 m; by a trench: within 400 km of one, not on such a shelf; out at sea: neither) and by size.
#   python island-places.py name=heights(.i16|.f32):trenches.json ...   (names beginning with "Earth" are shown singly)
import numpy as np, sys, json
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=4096,2048
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H)
SIZES=[(300,3000),(3000,30000),(30000,1e6)]
def read(f): return np.fromfile(f,np.float32).reshape(H,W) if f.endswith('.f32') else np.fromfile(f,np.int16).reshape(H,W).astype(np.float32)
def kinds(h,tf,earth=False):
    t=json.load(open(tf)); R=t['radiusKm']; px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
    P=[]
    for tr in t['trenches']:
        pts=np.array(tr['pts'],float); pts/=np.linalg.norm(pts,axis=1,keepdims=True)
        for a,b in zip(pts[:-1],pts[1:]):
            Lk=np.arccos(np.clip(a@b,-1,1))*R
            for s in np.arange(0,max(Lk,1),50): P.append(a+(b-a)*s/max(Lk,1))
    P=np.array(P); P/=np.linalg.norm(P,axis=1,keepdims=True)
    land=h>0; lab,n=ndimage.label(land); idx=np.arange(1,n+1)
    # the map wraps round: join labels across the seam
    for r in range(H):
        a,b=lab[r,0],lab[r,-1]
        if a and b and a!=b: lab[lab==max(a,b)]=min(a,b)
    area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=idx)
    ok=area>0
    com=ndimage.center_of_mass(land,lab,index=idx[ok]); rows=np.array([c[0] for c in com]); cols=np.array([c[1] for c in com]); area=area[ok]; ids=idx[ok]
    shal=h>-200; slab,m=ndimage.label(shal)
    for r in range(H):
        a,b=slab[r,0],slab[r,-1]
        if a and b and a!=b: slab[slab==max(a,b)]=min(a,b)
    plat=ndimage.maximum(slab,lab,index=ids).astype(int)
    great=set(plat[area>=1e6])
    la=np.pi/2-(rows+0.5)*np.pi/H; lo=(cols+0.5)/W*2*np.pi-np.pi
    xyz=np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],1)
    d,_=cKDTree(P).query(xyz); near=2*np.arcsin(np.clip(d/2,0,1))*R<400
    landA=area.sum()
    out={}
    lod=np.degrees(lo); lad=np.degrees(la)
    ice=((lod>-140)&(lod<-50)&(lad>=40.5))|((lod>-170)&(lod<=-140)&(lad>=54)&(lad<=62))|((lod>=-75)&(lod<-10)&(lad>=59))| \
        ((lod>=-12)&(lod<40)&(lad>=52))|((lod>=40)&(lod<110)&(lad>=66))|((lod>-80)&(lod<-62)&(lad<=-41))|(lad<=-48)|((lod>165)&(lod<175)&(lad<=-43.5))
    for i in np.where((area>=300)&(area<1e6))[0]:
        k='shelf' if plat[i] in great else ('trench' if near[i] else 'sea')
        if earth:
            out[(k,'iced' if ice[i] else 'free')]=out.get((k,'iced' if ice[i] else 'free'),0)+1
            if k=='sea' and not ice[i]: out.setdefault('list',[]).append((round(float(lad[i])),round(float(lod[i])),int(area[i])))
        s=[j for j,(lo_,hi_) in enumerate(SIZES) if lo_<=area[i]<hi_][0]
        out[(k,s)]=out.get((k,s),0)+1; out[(k,'area')]=out.get((k,'area'),0)+area[i]
    return out,landA
rows={}
import os
LIST=os.environ.get('LIST')
for a in sys.argv[1:]:
    name,rest=a.split('='); hf,tf=rest.split(':'); o,la=kinds(read(hf),tf,name.startswith('Earth'))
    rows[name]=(o,la)
def line(name,o,la,k=1.0):
    s=f'{name:28s} land {la/1e6:6.1f} M km2 |'
    tot=0
    for kk in ('shelf','trench','sea'):
        c=[o.get((kk,j),0)*k for j in range(3)]; tot+=sum(c)
        s+=f' {kk}: {sum(c):5.0f} ({c[0]:4.0f} {c[1]:4.0f} {c[2]:4.0f}) {o.get((kk,"area"),0)*k/1e6:5.2f} M km2 |'
    print(s+f' all {tot:5.0f}')
print('islands by place: count (small 300-3,000 km2, middle 3,000-30,000, large to 1 million), their area')
pl=[n for n in rows if not n.startswith('Earth')]
for n in rows:
    if n.startswith('Earth'):
        line(n,*rows[n]); o=rows[n][0]
        print('      under the last ice age\'s ice (rough boxes) / elsewhere: '+', '.join(f"{k} {o.get((k,'iced'),0)} / {o.get((k,'free'),0)}" for k in ('shelf','trench','sea')))
        if LIST: print('      out at sea, not iced (lat, lon, km2):', sorted(o.get('list',[]),key=lambda t:-t[2]))
if pl:
    agg={}; la=0
    for n in pl:
        for k,v in rows[n][0].items(): agg[k]=agg.get(k,0)+v
        la+=rows[n][1]
    line(f'{len(pl)} planets, mean of each',agg,la/len(pl),1/len(pl))
    for n in pl: line('  '+n,*rows[n])
