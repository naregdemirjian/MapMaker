# A proof outside the engine: what ice sheets' carving does to a world's coasts and islands, tried on the Earth's
# land through our relief under the last ice age's ice (north of 36 degrees; rough boxes for the ice's reach).
#
# The ice: a sheet over the boxes wherever the ground stands above 500 m under the sea; its surface a plastic
# sheet's (Nye: 3.3 * sqrt(distance from the margin, m)) over the ground smoothed across 150 km, dipping a little
# over troughs. Snow 0.3 m of ice a year; the ice runs down its surface, sharing itself among lower neighbours by
# (slope)^3 * (thickness)^5 (the shallow-ice law), so thick ice in a trough draws the flow to itself (Kessler,
# Anderson and Briner 2008). Wear: 1e-5 of the sliding speed (flux / thickness; Humphrey and Raymond 1994, low
# end), over the time given, in rounds; none where the ice would float. The crust rises again by 0.8 of the wear
# smoothed across 200 km.
#   python ice-carve.py <heights in .i16 or .f32> <heights out .i16> [time, Myr: 0.25] [rounds: 8] [K: 1e-5]
import numpy as np, sys
from scipy import ndimage
from numba import njit
W,H=4096,2048; DX=10_000.0; RAD=1250; G=2*RAD
src=sys.argv[1]; out=sys.argv[2]; T=float(sys.argv[3]) if len(sys.argv)>3 else 0.25; ROUNDS=int(sys.argv[4]) if len(sys.argv)>4 else 8; KG=float(sys.argv[5]) if len(sys.argv)>5 else 1e-5
h=np.fromfile(src,dtype=np.float32 if src.endswith('.f32') else np.int16).astype(np.float32).reshape(H,W)
# The north, pole in the middle, 10 km a cell (equal distances from the pole).
yy,xx=np.mgrid[0:G,0:G].astype(np.float32); x=(xx-RAD+0.5)*10; y=(yy-RAD+0.5)*10; r=np.hypot(x,y); la=90-r/111.19; lo=np.degrees(np.arctan2(y,x))
rows=(90-la)/180*H-0.5; cols=(lo+180)/360*W-0.5
pad=np.concatenate([h[:,-2:],h,h[:,:2]],1)
bed=ndimage.map_coordinates(pad,[rows,cols+2],order=1,mode='nearest').astype(np.float64)
def iced(lo,la):
    return ((lo>-140)&(lo<-50)&(la>=40.5))|((lo>-170)&(lo<=-140)&(la>=54)&(la<=62))|((lo>=-75)&(lo<-10)&(la>=59))|((lo>=-12)&(lo<40)&(la>=52))|((lo>=40)&(lo<110)&(la>=66))
ice=iced(lo,la)&(la>36)&(bed>-500)
# (small scraps of ice out at sea are no sheet)
lab,n=ndimage.label(ice); sz=ndimage.sum(ice,lab,index=np.arange(1,n+1)); ice=np.isin(lab,1+np.where(sz>400)[0])
d=ndimage.distance_transform_edt(ice)*DX; nye=3.3*np.sqrt(d)
bs150=ndimage.gaussian_filter(bed,15); s0=nye+0.7*np.maximum(bs150,0)
@njit(cache=True)
def route(order,s,Hi,ice,bedv,acc,G):
    Q=np.zeros(s.size); di=np.array([-1,-1,-1,0,0,1,1,1]); dj=np.array([-1,0,1,-1,1,-1,0,1]); w=np.zeros(8)
    for idx in order:
        if not ice[idx]: continue
        q=Q[idx]+acc[idx]
        if q<=0: Q[idx]=0; continue
        Q[idx]=q
        i=idx//G; j=idx%G; tot=0.0; low=-1; lows=1e30
        for k in range(8):
            w[k]=0.0; a=i+di[k]; b=j+dj[k]
            if a<0 or b<0 or a>=G or b>=G: continue
            t=a*G+b; dist=1.0 if (di[k]==0 or dj[k]==0) else 1.41421356
            if s[t]<lows: lows=s[t]; low=k
            ds=s[idx]-s[t]
            if ds<=0: continue
            th=Hi[idx] if not ice[t] else 0.5*(Hi[idx]+Hi[t])
            if th<=0: continue
            w[k]=(ds/dist)**3*th**5/dist; tot+=w[k]
        # (melt on low ice that ends on land)
        keep=0.905 if (s[idx]<600 and bedv[idx]>0) else 1.0
        if tot<=0:
            if low>=0:
                t=(i+di[low])*G+(j+dj[low])
                if ice[t]: Q[t]+=q*keep
            continue
        for k in range(8):
            if w[k]>0:
                t=(i+di[k])*G+(j+dj[k])
                if ice[t]: Q[t]+=q*keep*w[k]/tot
    return Q
acc=np.where(ice,0.3*DX*DX,0.0).ravel(); worn=np.zeros_like(bed)
for rnd in range(ROUNDS):
    bs20=ndimage.gaussian_filter(bed,2); s=np.where(ice,s0+0.25*(bs20-ndimage.gaussian_filter(bed,15)),-1e9); Hi=np.where(ice,np.maximum(0,s-bed),0.0)
    order=np.argsort(-s.ravel(),kind='stable')
    Q=route(order,s.ravel(),Hi.ravel(),ice.ravel(),bed.ravel(),acc,G).reshape(G,G)
    u=np.where(Hi>50,Q/(DX*np.maximum(Hi,50)),0.0); u=np.minimum(np.maximum(0,u-5),2000)
    grounded=(-bed)<0.9*Hi
    dz=np.where(ice&grounded,KG*u*(T*1e6/ROUNDS),0.0)
    bed-=dz; worn+=dz
    print(f'round {rnd+1}: sliding speed, the middle {np.median(u[ice]):.0f} m a year, the highest hundredth {np.percentile(u[ice],99):.0f}; worn so far, the middle {np.median(worn[ice]):.0f} m, the highest hundredth {np.percentile(worn[ice],99):.0f}',flush=True)
bed+=0.8*ndimage.gaussian_filter(worn,20)
# Hollows under the sea's level that the sea does not reach are lakes (land in the counts): set just above the sea.
sea=bed<=0; lab,n=ndimage.label(sea); edge=np.unique(np.concatenate([lab[r>=RAD*10-30]]))
open_=np.isin(lab,edge[edge>0]); lakes=sea&~open_&ice
print(f'ice over {ice.sum()*1e-4:.1f} million km2; lakes in hollows under the sea\'s level {lakes.sum()*1e-4:.2f} million km2; land turned to sea {((worn>0)&(bed<=0)&~lakes&(bed+worn-0.8*ndimage.gaussian_filter(worn,20)>0)).sum()*1e-4:.2f} million km2')
bed[lakes]=1
# Back onto the map.
LA=90-(np.arange(H)+0.5)*180/H; LO=(np.arange(W)+0.5)/W*360-180; res=h.copy(); top=np.where(LA>37)[0]
rr=(90-LA[top])*111.19/10; pi=RAD-0.5+rr[:,None]*np.sin(np.radians(LO))[None,:]; pj=RAD-0.5+rr[:,None]*np.cos(np.radians(LO))[None,:]
new=ndimage.map_coordinates(bed,[pi,pj],order=1,mode='nearest'); old=ndimage.map_coordinates(bed+0*bed,[pi,pj],order=1,mode='nearest')
icem=ndimage.map_coordinates(ice.astype(np.float32),[pi,pj],order=1,mode='nearest')>0.5
blk=res[top]; blk[icem]=new[icem]; res[top]=blk
np.clip(np.round(res),-32000,32000).astype(np.int16).tofile(out)
np.save(out+'.worn.npy',worn.astype(np.float32))
