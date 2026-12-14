# (D333) A world's hotspot chains one by one: each chain followed from its youngest volcano (the next older one is
# the nearest volcano 0.5 to 2.5 Myr older within 300 km), the plate's speed over the plume (km a Myr, from the
# chain's first 5 Myr), whether the plume is under the sea, and the islands (300 km2 to 1 million km2) with a volcano
# of the chain's first 25 Myr on them or within 20 km. Summed by the plate's speed.
#   [KIND=3] python hot-chains.py name=heights.i16:points.json ...     (KIND=3: the lesser plumes' chains, D335)
import numpy as np, sys, json, os
KIND=int(os.environ.get("KIND","2"))   # 2: the plumes' volcanoes; 3: the lesser plumes' (D335)
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
SP=[(0,10),(10,25),(25,50),(50,80),(80,1e9)]
agg={}; rowsOut=[]; BANDS=[0,75,150,250,400,600,1e9]; band=np.zeros(6); bandA=np.zeros(6); sizes=np.zeros(4); perChain=[]; islRows=[]
for a in sys.argv[1:]:
    name,rest=a.split('='); hf,pf=rest.split(':')
    h=np.fromfile(hf,np.int16).reshape(H,W).astype(np.float32)
    P=json.load(open(pf)); xyz=np.array(P['xyz']).reshape(-1,3); kind=np.array(P['kind']); age=np.array(P['age'])
    xyz=xyz[kind==KIND]; age=age[kind==KIND]
    land=h>0; lab,n=ndimage.label(land)
    for r in range(H):
        u,v=lab[r,0],lab[r,-1]
        if u and v and u!=v: lab[lab==max(u,v)]=min(u,v)
    area=np.concatenate([[0],ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))])
    grow=ndimage.grey_dilation(lab,size=(5,5)); peak=np.concatenate([[0],ndimage.maximum(h,lab,index=np.arange(1,n+1))])
    la=np.arcsin(np.clip(xyz[:,2],-1,1)); lo=np.arctan2(xyz[:,1],xyz[:,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    on=grow[r,c]
    young=np.where(age<25)[0]; used=set()
    heads=[i for i in np.argsort(age) if age[i]<25]
    for i in heads:
        if i in used: continue
        chain=[i]; used.add(i)
        while True:
            j=chain[-1]; cand=[k for k in young if k not in used and 0.5<=age[k]-age[j]<=2.5]
            if not cand: break
            d=np.arccos(np.clip(xyz[cand]@xyz[j],-1,1))*R; k=int(np.argmin(d))
            if d[k]>300: break
            chain.append(cand[k]); used.add(cand[k])
        if age[chain[0]]>2.5: continue   # a chain whose plume no longer builds (or whose young end is gone)
        first=[k for k in chain if age[k]-age[chain[0]]<=5.01]
        dist=sum(np.arccos(np.clip(xyz[first[q]]@xyz[first[q+1]],-1,1))*R for q in range(len(first)-1)); span=age[first[-1]]-age[first[0]]
        speed=dist/span if span>0 else 0.0
        L0=on[chain[0]]; greatland=bool(L0) and area[L0]>=1e6
        isl={}
        for k in chain:
            Lk=on[k]
            if Lk and 300<=area[Lk]<1e6 and (Lk not in isl or age[k]<isl[Lk][0]): isl[Lk]=(age[k],area[Lk])
        if not greatland:
            perChain.append(len(isl))
            best={}
            for k in chain:
                Lk=on[k]
                if Lk and 300<=area[Lk]<1e6:
                    dd=np.arccos(np.clip(xyz[k]@xyz[chain[0]],-1,1))*R
                    if Lk not in best or dd<best[Lk]: best[Lk]=dd
            for Lk,dd in best.items():
                sizes[1 if area[Lk]<3000 else 2 if area[Lk]<30000 else 3]+=1
                if area[Lk]<30000:
                    islRows.append((dd,area[Lk],peak[Lk]))
                    q=[i for i in range(6) if BANDS[i]<=dd<BANDS[i+1]][0]; band[q]+=1; bandA[q]+=area[Lk]
        b=[q for q,(x,y) in enumerate(SP) if x<=speed<y][0]
        key=('land' if greatland else 'sea',b)
        g=agg.setdefault(key,[0,0,0,0,0]); g[0]+=1; g[1]+=len(isl); g[2]+=len(chain); g[3]+=sum(1 for v in isl.values() if v[0]>3.5); g[4]+=1 if isl else 0
N=len(sys.argv)-1
print(f'{N} worlds, the mean of each; chains whose youngest volcano is under 2.5 Myr old')
print('plume under   speed km/Myr   chains   volcanoes (25 Myr)   islands 300 km2+   for each chain   of them older than 3.5 Myr   chains with an island')
for where in ('sea','land'):
    for b,(x,y) in enumerate(SP):
        g=agg.get((where,b))
        if not g: continue
        print(f'{where:10s} {x:4.0f} to {y if y<1e8 else 0:4.0f} {g[0]/N:9.2f} {g[2]/N:14.1f} {g[1]/N:18.2f} {g[1]/max(1,g[0]):14.2f} {g[3]/N:18.2f} {g[4]/N:18.2f}')
s=[sum(agg.get(('sea',b),[0]*5)[q] for b in range(5)) for q in range(5)]
print(f'sea, all       {s[0]/N:9.2f} {s[2]/N:14.1f} {s[1]/N:18.2f} {s[1]/max(1,s[0]):14.2f} {s[3]/N:18.2f} {s[4]/N:18.2f}')

print('islands of 300 to 30,000 km2 on chains under the sea, by how far their nearest volcano lies from the plume (km), a world: '+', '.join(f'{BANDS[i]:.0f}-{BANDS[i+1] if BANDS[i+1]<1e8 else 0:.0f}: {band[i]/N:.1f} ({bandA[i]/max(1,band[i]):.0f} km2 each)' for i in range(6)))
pc=np.array(perChain); print(f'chains under the sea, a world: with no island {np.sum(pc==0)/N:.1f}, one {np.sum(pc==1)/N:.1f}, two or three {np.sum((pc>=2)&(pc<=3))/N:.1f}, four and more {np.sum(pc>=4)/N:.1f}; islands 300-3,000 km2 {sizes[1]/N:.1f}, 3,000-30,000 {sizes[2]/N:.1f}, larger {sizes[3]/N:.1f}')

ir=np.array(islRows).reshape(-1,3); qq=lambda a: ' '.join(f'{x:.0f}' for x in np.percentile(a,[25,50,75])) if len(a) else '-'
nb=ir[ir[:,0]<150]; fb=ir[ir[:,0]>=150]
print(f'   islands within 150 km of the plume: area {qq(nb[:,1])} km2, highest dot {qq(nb[:,2])} m (max {nb[:,2].max() if len(nb) else 0:.0f});   beyond: area {qq(fb[:,1])}, highest {qq(fb[:,2])}')
