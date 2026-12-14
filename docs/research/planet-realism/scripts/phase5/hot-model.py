# (D333) A quick model of what a rule for hotspot volcanoes shows, without the relief's run: chains of volcanoes (one
# a million years, as the features stage places them: none nearer than 20 km to the last) on a flat sea floor, the
# plate's speed and the floor's depth drawn from the planets' own, the cones laid as the relief lays them (the
# highest wins), read on dots of 10 km as the yardstick reads the map: islands of 300 km2 and more for each chain by
# how far from the plume, their areas, their highest dot.
#   python hot-model.py <rule> [chains]      rules: today, and the trials below
import numpy as np, sys
from scipy import ndimage
rng=np.random.default_rng(7)
# the sea floor's depth under the planets' young hotspot volcanoes: their own depths (DEPTHS=<file.npy>) or the
# measured spread (5, 25, 50, 75, 95 %: -5,004, -4,430, -4,111, -3,382, -1,360 m)
import os
DEPTH=np.load(os.environ['DEPTHS']) if os.environ.get('DEPTHS') else np.interp(np.linspace(0,1,400),[0,0.05,0.25,0.5,0.75,0.95,1],[-5600,-5004,-4430,-4111,-3382,-1360,-300])
# the planets' plates over their plumes at sea (hot-chains.py): km a Myr, shares
SPEED=[(2,10,0.17),(10,25,0.43),(25,50,0.37),(50,90,0.03)]
G=2.0; NX,NY=800,300; X0=200.0   # a field of 1,600 by 600 km in 2 km squares; the plume 200 km from its end
xs=(np.arange(NX)+0.5)*G; ys=(np.arange(NY)+0.5)*G-NY*G/2; XX,YY=np.meshgrid(xs,ys)
def smooth(t): t=np.clip(t,0,1); return t*t*(3-2*t)
def chain(rule,P):
    u=rng.random(); acc=0
    for lo,hi,w in SPEED:
        acc+=w
        if u<=acc: v=lo+(hi-lo)*rng.random(); break
    D=float(rng.choice(DEPTH)); D=min(D,-500.0)
    h=np.full((NY,NX),D,np.float32); vol=np.zeros((NY,NX),np.float32)
    last=None
    for age in range(0,61):
        x=X0+v*age
        if last is not None and x-last<20: continue
        last=x
        size=0.5+rng.random(); big=(rng.random()<0.45) or age<1.5
        if rule=='today':
            H=8000*np.exp(-age/40)*size*(1 if big else 0.35); Rr=60*(0.6+0.4*size/1.5)*(0.7+0.3*np.exp(-age/20))*(1 if big else 0.6)
            if H<50: continue
            top=-min(2000,40*(age-3)); cx,cy=x,0.0
            d=np.hypot(XX-cx,YY-cy); add=np.where(d<Rr,H*(1-d/Rr)**2,0)
            if age>3: add=np.where(D+add>top,np.maximum(0,top-D+0.15*(D+add-top)),add)
        else:
            # the trial's rule: P = dict of its numbers
            small=1 if big else P['small']
            H=P['H']*size*small*np.exp(-age/40); Rr=P['R']*(P['r0']+(1-P['r0'])*size/1.5)*(1 if big else P['smallR'])
            s=P['scatter']*np.sqrt(rng.random()); th=2*np.pi*rng.random(); cx,cy=x+s*np.cos(th),s*np.sin(th)
            dist=v*age
            sink=P['sink']*smooth((dist-P['x0'])/(P['x1']-P['x0']))+P['sinkT']*age
            wear=max(P['wearMin'],np.exp(-age/P['wearT']))
            d=np.hypot(XX-cx,YY-cy); cone=np.where(d<Rr,H*(1-d/Rr)**2,0)
            # the part above the sea's surface worn with age; the whole sunk by the swell's fall
            above=np.maximum(0,D+cone)*P.get('flat',1); add=np.maximum(0,np.minimum(cone,-D)+above*wear-sink)
            add=np.where(cone>0,add,0)
        vol=np.maximum(vol,add)
    h=h+vol
    # dots of 10 km
    m=h.reshape(NY//5,5,NX//5,5).mean((1,3)); land=m>0; lab,n=ndimage.label(land)
    out=[]
    for L in range(1,n+1):
        sel=lab==L; a=sel.sum()*100.0
        if a<300: continue
        jj=np.where(sel)[1]; xm=(jj.mean()+0.5)*10-X0
        out.append((abs(xm),a,float(m[sel].max())))
    return v,out
RULES={
 'today':None,
}
import json
rule=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else 300
P=None
if rule!='today': P=json.loads(sys.argv[3]) if len(sys.argv)>3 else None
B=[0,75,150,250,400,600,1e9]; band=np.zeros(6); isl=[]; none=0; per=[]
for i in range(N):
    v,o=chain(rule,P); per.append(len(o)); none+=len(o)==0
    for x,a,pk in o:
        if a<30000: band[[q for q in range(6) if B[q]<=x<B[q+1]][0]]+=1
        isl.append((x,a,pk))
isl=np.array(isl); per=np.array(per)
nb=isl[isl[:,0]<150]; fb=isl[isl[:,0]>=150]
print(f'{rule}: islands for each chain {per.mean():.2f}  by distance 0-75: {band[0]/N:.2f}  75-150: {band[1]/N:.2f}  150-250: {band[2]/N:.2f}  250-400: {band[3]/N:.2f}  400-600: {band[4]/N:.2f}  beyond: {band[5]/N:.2f}   chains with none {100*none/N:.0f} %')
q=lambda a: ' '.join(f'{x:.0f}' for x in np.percentile(a,[25,50,75])) if len(a) else '-'
print(f'   within 150 km: area {q(nb[:,1])} km2, highest dot {q(nb[:,2])} m (max {nb[:,2].max() if len(nb) else 0:.0f});   beyond: area {q(fb[:,1])}, highest {q(fb[:,2])}')
