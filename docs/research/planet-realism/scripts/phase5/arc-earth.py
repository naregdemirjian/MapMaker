# The Earth's trenches (as the relief's Earth source holds them, from trench-lines.mjs) in three kinds: a great land
# behind (over 1 million km2 within 400 km), the ten arcs out at sea named below, and the rest (Japan, the
# Philippines, Sunda, New Zealand and the like). For each and for each named arc: the crest 40 to 350 km behind the
# trench (quartiles), the share of the trench's length with land there, and the islands there. For the real Earth
# and for any heights on the Earth's map (the Earth through our relief, with trial settings).
#   python arc-earth.py <earth trenches.json> name=heights(.f32|.i16) ...
import numpy as np, sys, json
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
def read(f): return np.fromfile(f,np.float32).reshape(H,W) if f.endswith('.f32') else np.fromfile(f,np.int16).reshape(H,W).astype(np.float32)
def at(a,p):
    la=np.arcsin(np.clip(p[...,2],-1,1)); lo=np.arctan2(p[...,1],p[...,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    return a[r,c]
def norm(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
BOX={'Izu-Bonin-Mariana':(138,149,10,35),'Tonga-Kermadec W':(174,180,-38,-14),'Tonga-Kermadec E':(-180,-171,-38,-14),'Aleutians W':(168,180,49,56),'Aleutians E':(-180,-163,49,56),
     'Kurils':(146,158,43,51.5),'South Sandwich':(-31,-23,-62,-54),'Lesser Antilles':(-64,-57,10,19.5),'Vanuatu':(164,172,-23,-11),'Solomons, New Britain':(146,164,-12,-3)}
t=json.load(open(sys.argv[1])); P=[];N=[]
for tr in t['trenches']:
    if not tr['side']: continue
    pts=norm(np.array(tr['pts'],float))
    for a,b in zip(pts[:-1],pts[1:]):
        Ln=np.arccos(np.clip(a@b,-1,1))*R
        if Ln<1: continue
        nrm=norm(np.cross(a,b))*tr['side']
        for s in np.arange(12.5,Ln,25): P.append(norm(a+(b-a)*s/Ln)); N.append(nrm)
P=np.array(P);N=np.array(N); DS=np.arange(-150,601,10.0); ang=DS/R
Q=P[:,None,:]*np.cos(ang)[None,:,None]+N[:,None,:]*np.sin(ang)[None,:,None]
lo=np.degrees(np.arctan2(P[:,1],P[:,0])); la=np.degrees(np.arcsin(P[:,2]))
arc=np.zeros(len(P),bool); which=np.full(len(P),'',object)
for k,(a,b,c,d) in BOX.items():
    m=(lo>=a)&(lo<=b)&(la>=c)&(la<=d); arc|=m; which[m]=k
behind=(DS>=40)&(DS<=350); near=(DS>=0)&(DS<=400)
for a in sys.argv[2:]:
    name,hf=a.split('='); h=read(hf); land=h>0; lab,n=ndimage.label(land)
    area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))])
    prof=at(h,Q); labs=at(lab,Q); ar=area[labs]; great=(ar[:,near]>=1e6).any(1); crest=prof[:,behind].max(1)
    isl=(ar>0)&(ar<1e6)
    def row(nm,m):
        if not m.any(): return
        ids=set(np.unique(labs[m][:,behind][isl[m][:,behind]]).tolist()); big=sum(1 for i in ids if area[i]>=300); km=m.sum()*25
        landkm=sum(area[i] for i in ids)
        print(f"  {nm:34s} {km/1e3:5.1f} thousand km; crest behind, quartiles {np.percentile(crest[m],25):6.0f} {np.percentile(crest[m],50):6.0f} {np.percentile(crest[m],75):6.0f} m; land behind along {100*(crest[m]>0).mean():3.0f} % of it; islands of 300 km2 and more: {big:3d} ({big/km*1e4:5.1f} for each 10,000 km), smaller {len(ids)-big:3d}")
    print(name); row('a great land behind',great); row('arcs out at sea (the ten named)',~great&arc); row('other trenches with no great land',~great&~arc)
    for k in BOX: row('   '+k,~great&(which==k))
