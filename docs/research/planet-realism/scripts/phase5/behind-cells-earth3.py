# The Earth's mean heights at the foundation's cell size behind its trenches: the mean of a 240 km cell centred
# 120, 360, 600 and 840 km behind (the middle and the upper quarter along the trenches), for trenches at sea and
# at a great land. To set beside arc-rise.ts, which gives the same for the planets' own cells.
#   python behind-cells-earth.py <earth-4096.f32> <earth trenches.json>
import numpy as np, sys, json
from scipy import ndimage
W,H=4096,2048; R=6371.0
h=np.fromfile(sys.argv[1],np.float32).reshape(H,W)
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H)
# mean over ~240 km: box in rows, and in columns by latitude
k=25; hb=ndimage.uniform_filter1d(h,k,axis=0,mode='nearest'); out=np.empty_like(hb)
for r in range(H):
    kk=int(min(W//4,max(3,round(k/max(0.05,np.cos(lat[r])))))); out[r]=ndimage.uniform_filter1d(hb[r],kk,mode='wrap')
land=h>0; lab,n=ndimage.label(land); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))])
t=json.load(open(sys.argv[2]))
def norm(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
def at(a,p):
    la=np.arcsin(np.clip(p[...,2],-1,1)); lo=np.arctan2(p[...,1],p[...,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    return a[r,c]
P=[];N=[]
for tr in t['trenches']:
    if not tr['side']: continue
    pts=norm(np.array(tr['pts'],float))
    for a,b in zip(pts[:-1],pts[1:]):
        L=np.arccos(np.clip(a@b,-1,1))*R
        if L<1: continue
        nrm=norm(np.cross(a,b))*tr['side']
        for s in np.arange(12.5,L,25): P.append(norm(a+(b-a)*s/L)); N.append(nrm)
P=np.array(P);N=np.array(N)
def q(d): return P*np.cos(d/R)+N*np.sin(d/R)
DS=np.arange(0,401,10.0); near=np.stack([area[at(lab,q(d))]>=1e6 for d in DS],1).any(1); sea=~near
BOX={'Izu-Bonin-Mariana':(138,149,10,35),'Tonga-Kermadec W':(174,180,-38,-14),'Tonga-Kermadec E':(-180,-171,-38,-14),'Aleutians W':(168,180,49,56),'Aleutians E':(-180,-163,49,56),
     'Kurils':(146,158,43,51.5),'South Sandwich':(-31,-23,-62,-54),'Lesser Antilles':(-64,-57,10,19.5),'Vanuatu':(164,172,-23,-11),'Solomons, New Britain':(146,164,-12,-3)}
lo_=np.degrees(np.arctan2(P[:,1],P[:,0])); la_=np.degrees(np.arcsin(P[:,2])); arc=np.zeros(len(P),bool)
for k_,(a_,b_,c_,d_) in BOX.items(): arc|=(lo_>=a_)&(lo_<=b_)&(la_>=c_)&(la_<=d_)
for name,sel in (('at sea',sea),('at a great land',near),('the ten arcs out at sea',sea&arc),('the rest (Japan, the Philippines, Sunda, New Zealand)',sea&~arc)):
    row=[]
    for d in (120,360,600,840):
        v=at(out,q(d))[sel]; row.append(f"{np.median(v):6.0f} ({np.percentile(v,75):6.0f}; land {100*(v>0).mean():2.0f} %)")
    print(name, int(sel.sum()*25), 'km; mean height of a 240 km cell centred 120, 360, 600, 840 km behind, middle (upper quarter):', '; '.join(row))
