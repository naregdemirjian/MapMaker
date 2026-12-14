# Coast by coast (boxes of 5 degrees that hold coast): how wrinkled the coast is and how many islands lie off it,
# against how hilly the land by the sea is (the spread of heights of the land within 100 km of the sea) and how
# rough the shelf is (the spread of depths of the sea shallower than 300 m). The real Earth and other worlds.
#   python coastland.py name=file ...
import numpy as np, sys
from scipy import ndimage
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat); side=np.sqrt(px)
B=int(round(5/180*H))   # 5 degrees in rows
def world(f):
    h=np.fromfile(f,dtype=np.float32 if f.endswith('.f32') else np.int16).astype(np.float32).reshape(H,W)
    land=h>0
    up=np.vstack([land[:1],land[:-1]]); dn=np.vstack([land[1:],land[-1:]])
    coast=land&((~np.roll(land,1,1))|(~np.roll(land,-1,1))|(~up)|(~dn))
    c8=land.reshape(H//8,8,W//8,8).mean((1,3))>0.5; up8=np.vstack([c8[:1],c8[:-1]]); dn8=np.vstack([c8[1:],c8[-1:]])
    coast8=np.kron((c8&((~np.roll(c8,1,1))|(~np.roll(c8,-1,1))|(~up8)|(~dn8))).astype(np.uint8),np.ones((8,8),np.uint8))/64.0*8
    # land within about 100 km of the sea, sea within 100 km of land (10 pixels north-south; east-west by latitude: crude, 10 pixels)
    nearsea=ndimage.binary_dilation(~land,iterations=10)&land
    lab,n=ndimage.label(land); area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=np.arange(1,n+1))
    small=np.zeros(n+1,bool); small[1:]=(area>=300)&(area<1e5)
    com=ndimage.center_of_mass(land,lab,index=np.arange(1,n+1))
    rows=[]
    for j0 in range(int(H*20/180),int(H*160/180),B):      # to 70 degrees
        for i0 in range(0,W,B):
            sl=(slice(j0,j0+B),slice(i0,i0+B))
            cl8=(coast8[sl]*side[j0:j0+B,None]).sum()
            if cl8<300: continue
            cl=(coast[sl]*side[j0:j0+B,None]).sum()
            ls=h[sl][nearsea[sl]]
            if ls.size<50: continue
            sh=h[sl][(~land[sl])&(h[sl]>-300)]
            isl=sum(1 for k,(r,c) in enumerate(com) if small[k+1] and j0<=r<j0+B and i0<=c<i0+B)
            rows.append((cl/cl8, isl/(cl8/1000), np.percentile(ls,90)-np.percentile(ls,10), np.median(ls), (np.percentile(sh,90)-np.percentile(sh,10)) if sh.size>50 else np.nan, abs(90-(j0+B/2)/H*180)))
    return np.array(rows)
for a in sys.argv[1:]:
    name,f=a.split('='); r=world(f)
    hilly=r[:,2]; q=np.percentile(hilly,[25,50,75])
    lo=r[hilly<200]; mid=r[(hilly>=200)&(hilly<600)]; hi=r[hilly>=600]
    print(f"{name}: {len(r)} coast boxes; the land by the sea, spread of heights (m): quarter {q[0]:.0f}, half {q[1]:.0f}, three quarters {q[2]:.0f}; boxes with flat land by the sea (under 200 m) {100*len(lo)/len(r):.0f} %, hilly (over 600 m) {100*len(hi)/len(r):.0f} %")
    for nm,g in (('flat',lo),('middling',mid),('hilly',hi)):
        if len(g): print(f"     {nm:9s}: coast fine over coarse {np.median(g[:,0]):.2f}; islands for each 1,000 km of coast {np.mean(g[:,1]):.2f}; shelf's spread of depths {np.nanmedian(g[:,4]):.0f} m")
