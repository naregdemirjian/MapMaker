# (D332) arc-rows.py in three kinds, told apart by the foundation's own crust: trenches at a great land (a land over
# 1 million km2 within 400 km behind), trenches with continental crust above and no great land (strips: the kind of
# Japan, the Philippines, Sunda, New Zealand), and trenches with sea floor or a thin arc above. For each: its length,
# the crest 40 to 350 km behind (quartiles), the share of its length with land there, the islands there, and how
# wide the land is that the crest stands on. For the Earth the kinds are arc-earth.py's (by name).
#   python ribbon-rows.py name=heights(.i16|.f32):trenches.json:cells.json ...   (cells.json from cells-dump.ts)
import numpy as np, sys, json
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=4096,2048
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H)
def read(f): return np.fromfile(f,np.float32).reshape(H,W) if f.endswith('.f32') else np.fromfile(f,np.int16).reshape(H,W).astype(np.float32)
def at(a,p):
    la=np.arcsin(np.clip(p[...,2],-1,1)); lo=np.arctan2(p[...,1],p[...,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    return a[r,c]
def norm(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
DS=np.arange(-150,601,10.0)
tot={}
def one(name,hf,tf,cf):
    h=read(hf); t=json.load(open(tf)); R=t['radiusKm']; px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
    cells=json.load(open(cf)); xyz=np.array(cells['xyz']).reshape(-1,3); cont=np.array(cells['continental'])>0; ch=np.array(cells['heights'],float); tree=cKDTree(xyz)
    land=h>0; lab,n=ndimage.label(land); idx=np.arange(1,n+1)
    area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=idx)])
    P=[];N=[]
    for tr in t['trenches']:
        if not tr['side']: continue
        pts=norm(np.array(tr['pts'],float))
        for a,b in zip(pts[:-1],pts[1:]):
            L=np.arccos(np.clip(a@b,-1,1))*R
            if L<1: continue
            nrm=norm(np.cross(a,b))*tr['side']
            for s in np.arange(12.5,L,25): P.append(norm(a+(b-a)*s/L)); N.append(nrm)
    P=np.array(P); N=np.array(N); ang=DS/R
    Q=P[:,None,:]*np.cos(ang)[None,:,None]+N[:,None,:]*np.sin(ang)[None,:,None]
    prof=at(h,Q); labs=at(lab,Q); ar=area[labs]
    behind=(DS>=40)&(DS<=350); near=(DS>=0)&(DS<=400)
    great=(ar[:,near]>=1e6).any(1)
    def cell(d): return tree.query(P*np.cos(d/R)+N*np.sin(d/R))[1]
    c1,c2=cell(120),cell(360)
    strip=~great&(cont[c1]|cont[c2]); bare=~great&~strip
    crest=prof[:,behind].max(1); isl=(ar>0)&(ar<1e6)
    # how wide the land at the crest is, along the line across the trench
    wid=np.zeros(len(P))
    for i in range(len(P)):
        k=np.argmax(prof[i,behind])+np.argmax(behind)
        if prof[i,k]<=0: continue
        a=k
        while a>0 and prof[i,a-1]>0: a-=1
        b=k
        while b<len(DS)-1 and prof[i,b+1]>0: b+=1
        wid[i]=(b-a+1)*10
    out=[]
    for nm,m in (('a great land behind',great),('a strip of continental crust above',strip),('sea floor or a thin arc above',bare)):
        km=m.sum()*25
        if not km: continue
        ids=set(np.unique(labs[m][:,behind][isl[m][:,behind]]).tolist()); big=sum(1 for i in ids if area[i]>=300)
        row=dict(km=km,q=np.percentile(crest[m],[25,50,75]),land=100*(crest[m]>0).mean(),big=big,small=len(ids)-big,c1=np.median(ch[c1][m]),c2=np.median(ch[c2][m]),wid=np.median(wid[m][crest[m]>0]) if (crest[m]>0).any() else 0)
        out.append((nm,row)); T=tot.setdefault(nm,[]); T.append(row)
    return out
def show(nm,rows):
    km=np.mean([r['km'] for r in rows]); q=np.mean([r['q'] for r in rows],0)
    print(f"  {nm:36s} {km/1e3:5.1f} thousand km; crest behind, quartiles {q[0]:6.0f} {q[1]:6.0f} {q[2]:6.0f} m; land behind along {np.mean([r['land'] for r in rows]):3.0f} %"
          f" (its width across, middle {np.mean([r['wid'] for r in rows]):4.0f} km); islands for each 10,000 km: {np.sum([r['big'] for r in rows])/np.sum([r['km'] for r in rows])*1e4:5.1f} of 300 km2 and more, {np.sum([r['small'] for r in rows])/np.sum([r['km'] for r in rows])*1e4:5.1f} smaller;"
          f" the foundation's cells 120 and 360 km behind, middle: {np.mean([r['c1'] for r in rows]):6.0f} {np.mean([r['c2'] for r in rows]):6.0f} m")
if __name__=='__main__':
    for a in sys.argv[1:]:
        name,rest=a.split('='); hf,tf,cf=rest.split(':'); o=one(name,hf,tf,cf)
        if len(sys.argv)<=3:
            print(name)
            for nm,r in o: show(nm,[r])
    if len(sys.argv)>3:
        print(f"{len(sys.argv)-1} worlds, means")
        for nm,rows in tot.items(): show(nm,rows)
