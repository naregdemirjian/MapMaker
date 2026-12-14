# Where on a planet land newly stands behind trenches in a second set of heights (boxes of 15 degrees with the
# most of it): places for close-up pictures (regions.py).
#   python arc-where.py <trenches.json> <heights before.i16> <heights after.i16>
import numpy as np, sys, json
W,H=4096,2048
def read(f): return np.fromfile(f,np.int16).reshape(H,W).astype(np.float32)
def at(a,p):
    la=np.arcsin(np.clip(p[...,2],-1,1)); lo=np.arctan2(p[...,1],p[...,0])
    r=np.clip(((np.pi/2-la)/np.pi*H).astype(int),0,H-1); c=((lo+np.pi)/(2*np.pi)*W).astype(int)%W
    return a[r,c]
def norm(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
t=json.load(open(sys.argv[1])); R=t['radiusKm']; a=read(sys.argv[2]); b=read(sys.argv[3]); P=[];N=[]
for tr in t['trenches']:
    if not tr['side']: continue
    pts=norm(np.array(tr['pts'],float))
    for p,q in zip(pts[:-1],pts[1:]):
        Ln=np.arccos(np.clip(p@q,-1,1))*R
        if Ln<1: continue
        nrm=norm(np.cross(p,q))*tr['side']
        for s in np.arange(12.5,Ln,25): P.append(norm(p+(q-p)*s/Ln)); N.append(nrm)
P=np.array(P);N=np.array(N); DS=np.arange(40,351,10.0)
ca=np.stack([at(a,P*np.cos(d/R)+N*np.sin(d/R)) for d in DS],1).max(1); cb=np.stack([at(b,P*np.cos(d/R)+N*np.sin(d/R)) for d in DS],1).max(1)
new=(ca<=0)&(cb>0); lo=np.degrees(np.arctan2(P[:,1],P[:,0])); la=np.degrees(np.arcsin(P[:,2]))
m=np.abs(la)<60; hist,ye,xe=np.histogram2d(la[m&new],lo[m&new],bins=[8,24],range=[[-60,60],[-180,180]])
for k in np.argsort(hist.ravel())[::-1][:4]:
    i,j=divmod(k,24); print(f"lat {ye[i]+7.5:.0f} lon {xe[j]+7.5:.0f}: {int(hist[i,j])} samples newly with land")
