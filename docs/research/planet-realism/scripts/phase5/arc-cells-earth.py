# What the foundation's cells hold at the Earth's arcs out at sea: the real crest behind each trench (the middle
# along it) beside the mean height of a 240 km cell centred 300 km before the trench, at it, and 140, 380 and
# 620 km behind. (An arc's crest stands 1,600 to 2,900 m above the mean of the cell it lies in: D328.)
#   python arc-cells-earth.py <earth-4096.f32> <earth trenches.json>
import numpy as np, sys, json
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H)
h=np.fromfile(sys.argv[1],np.float32).reshape(H,W)
def boxmean(k):
    hb=ndimage.uniform_filter1d(h,k,axis=0,mode='nearest'); out=np.empty_like(hb)
    for r in range(H):
        kk=int(min(W//4,max(3,round(k/max(0.05,np.cos(lat[r])))))); out[r]=ndimage.uniform_filter1d(hb[r],kk,mode='wrap')
    return out
cell=boxmean(25)
def at(a,p):
    la=np.arcsin(np.clip(p[...,2],-1,1)); lo=np.arctan2(p[...,1],p[...,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    return a[r,c]
def norm(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
BOX={'Izu-Bonin-Mariana':(138,149,10,35),'Tonga-Kermadec':(-180,-171,-38,-14),'Aleutians W':(168,180,49,56),'Aleutians E':(-180,-163,49,56),
     'Kurils':(146,158,43,51.5),'South Sandwich':(-31,-23,-62,-54),'Lesser Antilles':(-64,-57,10,19.5),'Vanuatu':(164,172,-23,-11),'Solomons, New Britain':(146,164,-12,-3)}
t=json.load(open(sys.argv[2])); P=[];N=[]
for tr in t['trenches']:
    if not tr['side']: continue
    pts=norm(np.array(tr['pts'],float))
    for a,b in zip(pts[:-1],pts[1:]):
        Ln=np.arccos(np.clip(a@b,-1,1))*R
        if Ln<1: continue
        nrm=norm(np.cross(a,b))*tr['side']
        for s in np.arange(12.5,Ln,25): P.append(norm(a+(b-a)*s/Ln)); N.append(nrm)
P=np.array(P);N=np.array(N); lo=np.degrees(np.arctan2(P[:,1],P[:,0])); la=np.degrees(np.arcsin(P[:,2]))
def q(d): return P*np.cos(d/R)+N*np.sin(d/R)
DS=np.arange(40,351,10.0)
crest=np.stack([at(h,q(d)) for d in DS],1).max(1)
print('arc: real crest (middle) | the mean of a 240 km cell centred 300 km before the trench, at it, 140, 380, 620 km behind (middle)')
for k,(a,b,c,d) in BOX.items():
    m=(lo>=a)&(lo<=b)&(la>=c)&(la<=d)
    if not m.any(): continue
    print(f"  {k:24s} {np.median(crest[m]):6.0f} | "+'  '.join(f"{np.median(at(cell,q(x))[m]):6.0f}" for x in (-300,0,140,380,620)))
