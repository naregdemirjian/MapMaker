# Stage 2: the rise at the coast at the foundation's scale, looked into: how much of the globe the smoothed surface
# holds within 100 m of the sea's level, how steep it is there, and the smoothed surface's levels on each side.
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
for a in sys.argv[1:]:
    n,f=a.split('=',1); h=load(f); lo=sphere_gauss(h,147.0)
    gy=np.gradient(lo,axis=0)/cell; gx=np.gradient(lo,axis=1)/(cell*np.maximum(np.cos(lat),0.05))[:,None]; g=np.hypot(gx,gy)
    m=mid&(np.abs(lo)<100); A=area[mid].sum()
    q=np.percentile(g[m],[10,25,50,75,90])
    bands=[(-3000,-1000),(-1000,-300),(-300,-100),(-100,0),(0,100),(100,300),(300,1000),(1000,9000)]
    sh=' '.join(f'{lo_}..{hi_}: {100*area[mid&(lo>=lo_)&(lo<hi_)].sum()/A:4.1f}' for lo_,hi_ in bands)
    print(f'{n.ljust(8)} within 100 m of the sea: {100*area[m].sum()/A:4.1f}% of the globe; rise there m/km 10/25/50/75/90: {" ".join(f"{x:.2f}" for x in q)}\n         smoothed surface, % of the globe by level (m): {sh}')
