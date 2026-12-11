# Stage 2: the fine bumps of low land near the coast and far from it (the smoothed surface 100 to 200 m and 0 to 300 m).
import numpy as np, sys, os
from scipy import ndimage
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
def load(f):
    n=os.path.getsize(f)
    return np.fromfile(f,dtype=np.int16 if n==4096*2048*2 else np.float32).reshape(2048,4096).astype(np.float32).reshape(H,2,W,2).mean((1,3))
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest'); F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    F*=np.exp(-0.5*(k[None,:]*(s/np.maximum(np.cos(lat),0.05))[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
mid=(np.abs(latd)<45)[:,None]&np.ones((1,W),bool)
for a in sys.argv[1:]:
    n,f=a.split('=',1); h=load(f); lo=sphere_gauss(h,147.0); d=h-lo; land=h>0
    dist=ndimage.distance_transform_edt(land)*cell   # km to the sea (rough: no account of latitude; under 45 deg)
    r=[n.ljust(8)]
    for name,m in (('100-200 m',(lo>100)&(lo<200)),('0-300 m',(lo>0)&(lo<300)),('300-1000 m',(lo>=300)&(lo<1000))):
        for dn,dm in (('within 100 km of the sea',dist<100),('100-300 km',(dist>=100)&(dist<300)),('beyond 300 km',dist>=300)):
            mm=mid&land&m&dm
            r.append(f'{name} {dn}: {np.sqrt((d[mm]**2).mean()):4.0f} m ({100*mm.sum()/(mid&land).sum():4.1f}% of land)')
    print('\n   '.join(r))
