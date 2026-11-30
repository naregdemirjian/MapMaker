# The land's fine relief (what lies below the foundation's scale, rms) by the smoothed surface's height, and how much
# of the land each band holds: a picture against the true Earth.
import numpy as np, sys, os
from scipy import ndimage
W,H=2048,1024
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
area=(np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
def load(f):
    n=os.path.getsize(f)
    return np.fromfile(f,dtype=np.int16 if n==4096*2048*2 else np.float32).reshape(2048,4096).astype(np.float32).reshape(H,2,W,2).mean((1,3))
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest'); F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    F*=np.exp(-0.5*(k[None,:]*(s/np.maximum(np.cos(lat),0.05))[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
bands=[(0,200),(200,500),(500,1000),(1000,1500),(1500,2500),(2500,9000)]
for a in sys.argv[1:]:
    n,f=a.split('=',1); h=load(f); lo=sphere_gauss(h,147.0); d=h-lo; land=mid&(h>0); A=area[land].sum()
    print(n.ljust(8),'  '.join(f'{b0}-{b1}: {np.sqrt((d[land&(lo>=b0)&(lo<b1)]**2).mean()) if (land&(lo>=b0)&(lo<b1)).any() else 0:4.0f} m ({100*area[land&(lo>=b0)&(lo<b1)].sum()/A:4.1f}%)' for b0,b1 in bands), f' all {np.sqrt((d[land]**2).mean()):4.0f}')
