# (D333) What a world's hotspot chains show: for each active plume (a hotspot's volcano under 1.5 Myr old) and the
# volcanoes of its chain, the islands that stand on them (a land mass under 1 million km2 with a hotspot volcano
# on it or within 20 km), by size and by the age of the youngest volcano on the island; and how many hotspot
# volcanoes of each age stand above the sea at all.
#   python hot-islands.py name=heights.i16:points.json ...   (points.json from points-dump.ts)
import numpy as np, sys, json
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
AGES=[(0,1.5),(1.5,3.5),(3.5,6.5),(6.5,12.5),(12.5,25),(25,60),(60,1e9)]
tot={}
def add(k,v=1): tot[k]=tot.get(k,0)+v
names=[]
for a in sys.argv[1:]:
    name,rest=a.split('='); hf,pf=rest.split(':'); names.append(name)
    h=np.fromfile(hf,np.int16).reshape(H,W).astype(np.float32)
    P=json.load(open(pf)); xyz=np.array(P['xyz']).reshape(-1,3); kind=np.array(P['kind']); age=np.array(P['age'])
    hot=kind==2; xyz=xyz[hot]; age=age[hot]
    land=h>0; lab,n=ndimage.label(land)
    for r in range(H):
        u,v=lab[r,0],lab[r,-1]
        if u and v and u!=v: lab[lab==max(u,v)]=min(u,v)
    area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))])
    # each land dot's label spread 2 dots out, so a volcano just off an island finds it
    grow=ndimage.grey_dilation(lab,size=(5,5))
    la=np.arcsin(np.clip(xyz[:,2],-1,1)); lo=np.arctan2(xyz[:,1],xyz[:,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    on=grow[r,c]; here=h[r,c]
    # was the place sea floor without the volcano? take the lowest height within 150 km as the floor
    add('plumes active',int((age<1.5).sum()))
    isl={}
    for i in range(len(age)):
        b=[j for j,(x,y) in enumerate(AGES) if x<=age[i]<y][0]
        add(('volcanoes',b))
        L=on[i]
        if L and area[L]<1e6:
            add(('on an island',b))
            if L not in isl or age[i]<isl[L]: isl[L]=age[i]
        elif L: add(('on a great land',b))
    for L,ag in isl.items():
        b=[j for j,(x,y) in enumerate(AGES) if x<=ag<y][0]
        s=0 if area[L]<300 else 1 if area[L]<3000 else 2 if area[L]<30000 else 3
        add(('islands',b,s)); add(('islands','all',s))
N=len(names)
print(f'{N} worlds, the mean of each. Active plumes: {tot["plumes active"]/N:.1f}')
print('age of the volcano, Myr      volcanoes  on a great land  on an island |  islands by their youngest volcano: under 300 km2, 300-3,000, 3,000-30,000, larger')
for j,(x,y) in enumerate(AGES):
    g=lambda k: tot.get(k,0)/N
    print(f'  {x:5.1f} to {y if y<1e8 else 0:5.1f} {g(("volcanoes",j)):12.1f} {g(("on a great land",j)):12.1f} {g(("on an island",j)):12.1f}       | '+'  '.join(f'{g(("islands",j,s)):6.1f}' for s in range(4)))
print('  all'+' '*58+'| '+'  '.join(f'{tot.get(("islands","all",s),0)/N:6.1f}' for s in range(4)))
