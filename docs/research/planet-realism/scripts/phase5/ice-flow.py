# A proof outside the engine, second form: what ice sheets' carving does to a world's coasts, tried on the Earth's
# land through our relief under the last ice age's ice (north of 36 degrees; rough boxes for the ice's reach).
#
# The ice sheet is worked out as it flows (the shallow-ice law with sliding, as the engine's ice.ts, on a square
# grid of 40 km with the pole in the middle, the size of the relief's coarsest level): snow 0.3 m of ice a year inside the boxes, none outside; ice afloat
# breaks off. Sliding: f * (the ice's drag on its bed)^2; wear: K * sliding (Humphrey and Raymond 1994), applied
# in rounds between which the sheet settles again, so that a trough deepening draws more ice (Kessler, Anderson and
# Briner 2008). The crust rises again by 0.8 of the wear smoothed across 200 km.
#   python ice-flow.py <heights in> <heights out .i16> [time, Myr: 0.3] [rounds: 12] [K: 1e-4] [f: 5e-9] [cell, m: 40000]
import numpy as np, sys
from scipy import ndimage
from numba import njit
W,H=4096,2048; DX=float(sys.argv[7]) if len(sys.argv)>7 else 40_000.0; RAD=int(12_500_000/DX); G=2*RAD
src=sys.argv[1]; out=sys.argv[2]; T=float(sys.argv[3]) if len(sys.argv)>3 else 0.3; ROUNDS=int(sys.argv[4]) if len(sys.argv)>4 else 12
KG=float(sys.argv[5]) if len(sys.argv)>5 else 1e-4; FS=float(sys.argv[6]) if len(sys.argv)>6 else 5e-9
h=np.fromfile(src,dtype=np.float32 if src.endswith('.f32') else np.int16).astype(np.float32).reshape(H,W)
yy,xx=np.mgrid[0:G,0:G].astype(np.float64); x=(xx-RAD+0.5)*DX/1000; y=(yy-RAD+0.5)*DX/1000; r=np.hypot(x,y); la=90-r/111.19; lo=np.degrees(np.arctan2(y,x))
k=int(DX/10_000); pad=np.concatenate([h[:,-8:],h,h[:,:8]],1); pad=ndimage.uniform_filter(pad,size=(k,k))
bed=ndimage.map_coordinates(pad,[(90-la)/180*H-0.5,(lo+180)/360*W-0.5+8],order=1,mode='nearest').astype(np.float64)
def iced(lo,la):
    return ((lo>-140)&(lo<-50)&(la>=40.5))|((lo>-170)&(lo<=-140)&(la>=54)&(la<=62))|((lo>=-75)&(lo<-10)&(la>=59))|((lo>=-12)&(lo<40)&(la>=52))|((lo>=40)&(lo<110)&(la>=66))
box=iced(lo,la)&(la>36)
RHO=917.0; GR=9.81; A=5e-17; GAM=2*A*(RHO*GR)**3/5
@njit(cache=True)
def settle(Hi,bed,box,years,acc,GAM,FS,DX,G,RHOG):
    t=0.0; us=np.zeros_like(Hi); qx=np.zeros_like(Hi); qy=np.zeros_like(Hi); s=np.zeros_like(Hi)
    while t<years:
        dmax=1.0
        for i in range(G):
            for j in range(G): s[i,j]=bed[i,j]+Hi[i,j] if Hi[i,j]>0 else max(bed[i,j],0.0)
        for i in range(1,G-2):
            for j in range(1,G-2):
                # the flow across the edge to the right, and across the edge below
                for e in range(2):
                    if e==0: a,b=i,j+1; gx=(s[a,b]-s[i,j])/DX; gy=(s[i+1,j]+s[i+1,j+1]-s[i-1,j]-s[i-1,j+1])/(4*DX)
                    else: a,b=i+1,j; gx=(s[a,b]-s[i,j])/DX; gy=(s[i,j+1]+s[i+1,j+1]-s[i,j-1]-s[i+1,j-1])/(4*DX)
                    q=0.0
                    if Hi[i,j]>0 or Hi[a,b]>0:
                        # ice does not climb onto bare ground higher than its surface
                        up_i=s[i,j]>s[a,b]
                        Hup=Hi[i,j] if up_i else Hi[a,b]
                        if Hup>0:
                            He=0.5*(Hi[i,j]+Hi[a,b]); g2=gx*gx+gy*gy; g1=np.sqrt(g2)
                            D=GAM*He**5*g2+FS*RHOG*RHOG*He**3*g1
                            if D>3e7: D=3e7   # (the fastest flow held back, so that the steps stay long)
                            if D>dmax: dmax=D
                            q=-D*gx
                    if e==0: qx[i,j]=q
                    else: qy[i,j]=q
        dt=min(0.12*DX*DX/dmax, years-t, 200.0)
        for i in range(2,G-2):
            for j in range(2,G-2):
                if not box[i,j]:
                    Hi[i,j]=0.0; continue
                v=Hi[i,j]+dt*(acc-(qx[i,j]-qx[i,j-1]+qy[i,j]-qy[i-1,j])/DX)
                if v<0: v=0.0
                if bed[i,j]<0 and v*0.917< -bed[i,j]: v=0.0
                Hi[i,j]=v
        t+=dt
    for i in range(2,G-2):
        for j in range(2,G-2):
            if Hi[i,j]>0:
                gx=(s[i,j+1]-s[i,j-1])/(2*DX); gy=(s[i+1,j]-s[i-1,j])/(2*DX); us[i,j]=FS*(RHOG*Hi[i,j])**2*(gx*gx+gy*gy)
    return us
d=ndimage.distance_transform_edt(box&(bed>-300))*DX; Hi=np.where(box&(bed>-300),np.maximum(0,3.0*np.sqrt(d)-np.maximum(bed,0)*0.3),0.0)
bed0=bed.copy(); worn=np.zeros_like(bed)
us=settle(Hi,bed,box,20000.0,0.3,GAM,FS,DX,G,RHO*GR)
print(f'the sheet: {np.sum(Hi>0)*DX*DX*1e-12:.1f} million km2, thickest {Hi.max():.0f} m, sliding the middle {np.median(us[Hi>0]):.0f} m a year, highest hundredth {np.percentile(us[Hi>0],99):.0f}',flush=True)
for rnd in range(ROUNDS):
    dz=np.where(Hi>0,KG*np.minimum(us,3000)*(T*1e6/ROUNDS),0.0); bed-=dz; worn+=dz
    us=settle(Hi,bed,box,3000.0,0.3,GAM,FS,DX,G,RHO*GR)
    print(f'round {rnd+1}: worn, the middle {np.median(worn[Hi>0]):.0f} m, the highest hundredth {np.percentile(worn[Hi>0],99):.0f}, most {worn.max():.0f}; sliding highest hundredth {np.percentile(us[Hi>0],99):.0f} m a year',flush=True)
rise=0.8*ndimage.gaussian_filter(worn,200_000/DX); net=worn-rise
np.save(out+'.net.npy',net.astype(np.float32)); np.save(out+'.ice.npy',Hi.astype(np.float32))
# Back onto the map: the net lowering laid on the heights given (10 km), smoothly.
LA=90-(np.arange(H)+0.5)*180/H; LO=(np.arange(W)+0.5)/W*360-180; res=h.copy(); top=np.where(LA>36.5)[0]
rr=(90-LA[top])*111.19/(DX/1000); pi=RAD-0.5+rr[:,None]*np.sin(np.radians(LO))[None,:]; pj=RAD-0.5+rr[:,None]*np.cos(np.radians(LO))[None,:]
res[top]-=ndimage.map_coordinates(net,[pi,pj],order=1,mode='nearest').astype(np.float32)
# Hollows under the sea's level that the sea does not reach are lakes (land in the counts): set just above the sea.
sea=res<=0; lab,n=ndimage.label(sea); big=np.argmax(ndimage.sum(sea,lab,index=np.arange(1,n+1)))+1; inland=sea&(lab!=big)&(h>0)
print(f'land turned to sea {np.sum((h>0)&(res<=0)&~inland)*1e-4*0.6:.2f} million km2 (rough); lakes in hollows under the sea\'s level: {inland.sum()} cells of the map')
res[inland]=1
np.clip(np.round(res),-32000,32000).astype(np.int16).tofile(out)
