# (D336) The islands on a great land's shelf, one by one (300 km2 to 1 million km2, joined to a land over 1 million
# km2 by sea shallower than 200 m): how deep the sea is that parts each from its great land (the shallowest sill:
# 5, 10, 20, 40, 70, 120 or 200 m), how wide (km to the great land's coast), how high the island stands, how high
# the great land stands within 100 km of the place nearest to it, and whether a trench lies within 400 km.
#   python shelf-islands.py name=heights(.i16|.f32):trenches.json ...   (names beginning with "Earth": singly, and
#   split by the last ice age's ice; other worlds: the mean of all)        LIST=1: the Earth's islands one by one
import numpy as np, sys, json, os
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=4096,2048
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); lon=(np.arange(W)+0.5)/W*2*np.pi-np.pi
SILLS=[5,10,20,40,70,120,200]
CLASSES=[(-1e9,50),(50,150),(150,400),(400,1e9)]; CNAMES=['under 50 m','50 to 150','150 to 400','over 400']
def iceBox(la,lo): return ((lo>-140)&(lo<-50)&(la>=40.5))|((lo>-170)&(lo<=-140)&(la>=54)&(la<=62))|((lo>=-75)&(lo<-10)&(la>=59))|((lo>=-12)&(lo<40)&(la>=52))|((lo>=40)&(lo<110)&(la>=66))|((lo>-80)&(lo<-62)&(la<=-41))|(la<=-48)|((lo>165)&(lo<175)&(la<=-43.5))
def read(f): return np.fromfile(f,np.float32).reshape(H,W) if f.endswith('.f32') else np.fromfile(f,np.int16).reshape(H,W).astype(np.float32)
def label(m):
    lab,n=ndimage.label(m)
    for r in range(H):
        a,b=lab[r,0],lab[r,-1]
        if a and b and a!=b: lab[lab==max(a,b)]=min(a,b)
    return lab,n
def xyz_of(r,c): la=lat[r]; lo=lon[c]; return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
def world(h,tf,earth):
    t=json.load(open(tf)); R=t['radiusKm']; px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat); PX=np.broadcast_to(px[:,None],(H,W))
    P=[]
    for tr in t['trenches']:
        pts=np.array(tr['pts'],float); pts/=np.linalg.norm(pts,axis=1,keepdims=True)
        for a,b in zip(pts[:-1],pts[1:]):
            Lk=np.arccos(np.clip(a@b,-1,1))*R
            for s in np.arange(0,max(Lk,1),50): P.append(a+(b-a)*s/max(Lk,1))
    P=np.array(P); P/=np.linalg.norm(P,axis=1,keepdims=True); trench=cKDTree(P)
    land=h>0; lab,n=label(land); idx=np.arange(1,n+1)
    area=np.concatenate([[0],ndimage.sum(PX,lab,index=idx)]); peak=np.concatenate([[0],ndimage.maximum(h,lab,index=idx)])
    greatIds=np.where(area>=1e6)[0]; isGreat=np.zeros(n+1,bool); isGreat[greatIds]=True
    gmask=isGreat[lab]
    # the sill: the shallowest depth at which an island's land is joined to a great land
    sill=np.full(n+1,1e9)
    for T in SILLS:
        slab,_=label(h>-T); comp=np.concatenate([[0],ndimage.maximum(slab,lab,index=idx)]).astype(int)
        great=set(comp[greatIds]); hit=np.isin(comp,list(great)); sill=np.where(hit&(sill>1e8),T,sill)
    isl=np.where((area>=300)&(area<1e6)&(sill<=200))[0]
    # the great lands' coast and their ground (thinned), as points on the sphere
    edge=gmask&~(np.roll(gmask,1,0)&np.roll(gmask,-1,0)&np.roll(gmask,1,1)&np.roll(gmask,-1,1)); er,ec=np.where(edge); coast=cKDTree(xyz_of(er,ec))
    gr,gc=np.where(gmask[::3,::3]); gr*=3; gc*=3; gx=xyz_of(gr,gc); ground=cKDTree(gx); gh=h[gr,gc]
    objs=ndimage.find_objects(lab)
    # the great lands' coast by how high the land stands within 100 km of it: km in each class (every fourth dot of
    # the coast, each standing for four dots' width), the ice's coasts of the Earth apart
    k4=np.arange(0,len(er),4); cx=coast.data[k4]; balls=ground.query_ball_point(cx,2*np.sin(100/R/2))
    cH=np.array([np.mean(gh[b_]) if len(b_) else 0.0 for b_ in balls]); cla=np.degrees(lat[er[k4]]); clo=np.degrees(lon[ec[k4]])
    cIce=iceBox(cla,clo) if earth else np.zeros(len(k4),bool); cKm=4*np.sqrt(px[er[k4]]*(np.pi*R/H))
    coastKm={(ic,j):float(cKm[(cIce==ic)&(cH>=lo_)&(cH<hi_)].sum()) for ic in (False,True) for j,(lo_,hi_) in enumerate(CLASSES)}
    rows=[]
    for L in isl:
        sl=objs[L-1]
        if sl is None: continue
        sub=lab[sl]==L; r,c=np.where(sub); r=r+sl[0].start; c=c+sl[1].start
        if len(r)>4000: k=np.linspace(0,len(r)-1,4000).astype(int); r,c=r[k],c[k]
        x=xyz_of(r,c); d,j=coast.query(x); m=int(np.argmin(d)); gap=2*np.arcsin(min(1,d[m]/2))*R
        near=ground.query_ball_point(coast.data[j[m]],2*np.sin(100/R/2)); mainH=float(np.mean(gh[near])) if len(near) else 0.0
        cm=x.mean(0); cm/=np.linalg.norm(cm); la=np.degrees(np.arcsin(cm[2])); lo=np.degrees(np.arctan2(cm[1],cm[0]))
        dt,_=trench.query(cm); byTrench=2*np.arcsin(min(1,dt/2))*R<400
        iced=bool(earth and iceBox(la,lo))
        rows.append(dict(area=float(area[L]),peak=float(peak[L]),sill=float(sill[L]),gap=gap,mainH=mainH,trench=bool(byTrench),iced=iced,lat=la,lon=lo))
    return rows,coastKm
def coastTable(title,rows,ck,k=1.0):
    print(f'{title}: the great lands\' coast by the height of the land within 100 km, and the shelf islands within 120 km of it')
    for j,nm in enumerate(CNAMES):
        lo_,hi_=CLASSES[j]; km=ck.get(j,0)*k; tot=sum(ck.values())*k
        isl=[r for r in rows if lo_<=r['mainH']<hi_ and r['gap']<120]; n=len(isl)*k; sm=sum(1 for r in isl if r['area']<3000)*k
        print(f'      {nm:12s} {km/1000:7.1f} thousand km ({100*km/max(1,tot):4.1f} %)   islands {n:5.1f} (small {sm:5.1f})   for each 10,000 km: {1e4*n/max(1,km):5.1f} (small {1e4*sm/max(1,km):5.1f})')
def table(title,rows,k=1.0):
    n=len(rows)*k
    print(f'{title}: {n:.0f} islands on great lands\' shelves')
    def by(name,key,edges,labels):
        v=np.array([key(r) for r in rows]) if rows else np.array([])
        print(f'   {name:46s} '+'  '.join(f'{lab} {((v>=lo)&(v<hi)).sum()*k:5.1f}' for (lo,hi),lab in zip(zip(edges[:-1],edges[1:]),labels)))
    by('size, km2',lambda r:r['area'],[300,1000,3000,30000,1e6],['300-1,000','to 3,000','to 30,000','larger'])
    by('the sea that parts it from its great land, m',lambda r:r['sill'],[0,5.5,10.5,20.5,40.5,70.5,120.5,201],['to 5','to 10','to 20','to 40','to 70','to 120','to 200'])
    by('km from the great land\'s coast',lambda r:r['gap'],[0,15,30,60,120,250,1e9],['under 15','to 30','to 60','to 120','to 250','more'])
    by('its highest ground, m',lambda r:r['peak'],[0,50,150,400,1000,1e9],['under 50','to 150','to 400','to 1,000','more'])
    by('the great land within 100 km: mean height, m',lambda r:r['mainH'],[-1e9,50,150,400,1000,1e9],['under 50','to 150','to 400','to 1,000','more'])
    by('a trench within 400 km',lambda r:float(r['trench']),[0,0.5,2],['no','yes'])
    for nm,sel in [('low (highest ground under 50 m)',[r for r in rows if r['peak']<50]),('hilly (50 m and more)',[r for r in rows if r['peak']>=50])]:
        c=lambda f: sum(1 for r in sel if f(r))*k
        print(f'   {nm:32s} {len(sel)*k:5.1f}: small {c(lambda r:r["area"]<3000):5.1f}, larger {c(lambda r:r["area"]>=3000):5.1f} | within 60 km of the great land {c(lambda r:r["gap"]<60):5.1f}, 60 to 250 {c(lambda r:60<=r["gap"]<250):5.1f}, farther {c(lambda r:r["gap"]>=250):5.1f} | a trench within 400 km {c(lambda r:r["trench"]):5.1f}, none {c(lambda r:not r["trench"]):5.1f}')
    # two-way: the mainland's height against the island's sill
    if rows:
        print('   by the great land\'s height (rows) and the parting sea\'s depth (to 20 m, to 70, to 200); small islands (under 3,000 km2) apart from larger:')
        for lo,hi,lab in [(-1e9,150,'low coast (under 150 m)'),(150,400,'hills (to 400 m)'),(400,1e9,'mountains')]:
            sel=[r for r in rows if lo<=r['mainH']<hi]
            cell=lambda a,b,small: sum(1 for r in sel if a<r['sill']<=b and (r['area']<3000)==small)*k
            print(f'      {lab:26s} small: {cell(0,20,True):5.1f} {cell(20,70,True):5.1f} {cell(70,200,True):5.1f}   larger: {cell(0,20,False):5.1f} {cell(20,70,False):5.1f} {cell(70,200,False):5.1f}')
allp=[]; np_=0; allck={}
for a in sys.argv[1:]:
    name,rest=a.split('='); hf,tf=rest.split(':'); earth=name.startswith('Earth')
    rows,ck=world(read(hf),tf,earth)
    if earth:
        table(name+', free of the last ice age\'s ice',[r for r in rows if not r['iced']]); table(name+', under that ice',[r for r in rows if r['iced']])
        coastTable(name+', free of ice',[r for r in rows if not r['iced']],{j:ck[(False,j)] for j in range(4)}); coastTable(name+', under the ice',[r for r in rows if r['iced']],{j:ck[(True,j)] for j in range(4)})
        if os.environ.get('LIST'):
            for r in sorted([r for r in rows if not r['iced']],key=lambda r:-r['area']): print(f"      {r['lat']:6.1f} {r['lon']:7.1f}  {r['area']:9.0f} km2  peak {r['peak']:5.0f} m  sill {r['sill']:3.0f} m  {r['gap']:5.0f} km off  mainland {r['mainH']:5.0f} m  {'trench' if r['trench'] else ''}")
    else:
        allp+=rows; np_+=1
        for j in range(4): allck[j]=allck.get(j,0)+ck[(False,j)]
if np_: table(f'{np_} planets, the mean of each',allp,1/np_); coastTable(f'{np_} planets, the mean of each',allp,allck,1/np_)
