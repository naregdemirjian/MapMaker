# Scratch (blueprint, experiment "learned shapes"): the Earth's and the test planet's heights (10 km grids) laid out in
# Mercator (shapes true everywhere, 60 S to 70 N... here 70 S to 70 N), made equally sharp in every direction; each with
# its heights smoothed as the foundation reads it (a Gaussian of 147 km on the sphere). The planet also re-levelled rank
# for rank to the Earth's heights at that scale (the what-if of whatif1.py).
import numpy as np, json
from scipy import ndimage
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=4096,2048
latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H   # 9.77 km
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell
    a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest')
    F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    F*=np.exp(-0.5*(k[None,:]*(s/np.maximum(np.cos(lat),0.02))[:,None])**2)
    return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
def iso(h):
    # east-west detail finer than a cell's north-south size taken out (a box as wide as 1/cos(lat) cells), so the grid
    # is equally sharp both ways at every latitude
    F=np.fft.rfft(h,axis=1); k=np.fft.rfftfreq(W)   # cycles per cell
    wdt=1/np.maximum(np.cos(lat),0.02)
    x=np.pi*k[None,:]*wdt[:,None]; filt=np.where(x<1e-6,1.0,np.sin(x)/np.maximum(x,1e-6))
    x0=np.pi*k[None,:]; f0=np.where(x0<1e-6,1.0,np.sin(x0)/np.maximum(x0,1e-6))   # the cell's own box, already in the data
    g=np.clip(np.abs(filt)/np.maximum(np.abs(f0),1e-3),0,1); g[np.abs(x)>np.pi]=0
    return np.fft.irfft(F*g,n=W,axis=1).astype(np.float32)
YMAX=np.log(np.tan(np.pi/4+np.radians(70)/2)); dy=2*np.pi/W; HM=int(2*YMAX/dy)
ym=YMAX-(np.arange(HM)+0.5)*dy; phim=2*np.arctan(np.exp(ym))-np.pi/2      # latitude of each Mercator row
rowf=(90-np.degrees(phim))/180*H-0.5                                       # its row in the equirectangular grid
def to_merc(a):
    j0=np.clip(np.floor(rowf).astype(int),0,H-2); t=(rowf-j0)[:,None]
    return (a[j0]*(1-t)+a[j0+1]*t).astype(np.float32)
def from_merc(m):
    # back to the equirectangular grid between 70 S and 70 N (nearest two Mercator rows); NaN beyond
    y=np.log(np.tan(np.pi/4+np.clip(lat,-np.radians(69.99),np.radians(69.99))/2)); r=(YMAX-y)/dy-0.5
    j0=np.clip(np.floor(r).astype(int),0,HM-2); t=np.clip(r-j0,0,1)[:,None]
    out=(m[j0]*(1-t)+m[j0+1]*t).astype(np.float32); out[np.abs(latd)>70]=np.nan; return out
hE=np.fromfile(f'{S}/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)
hP=np.fromfile(f'{S}/bp/planet-base-heights.i16',dtype=np.int16).reshape(H,W).astype(np.float32)
area=(np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
out={}
loE=sphere_gauss(hE,147.0); loP=sphere_gauss(hP,147.0)
def cdf(v,w):
    o=np.argsort(v); return v[o],np.cumsum(w[o])/w.sum()
vE,cE=cdf(loE[mid][::7],area[mid][::7]); vP,cP=cdf(loP[mid][::7],area[mid][::7])
loP2=np.interp(np.interp(loP,vP,cP),cE,vE).astype(np.float32)
np.savez_compressed(f'{S}/amp/data.npz', earth=to_merc(iso(hE)), earth_lo=to_merc(loE), planet=to_merc(iso(hP)), planet_lo=to_merc(loP), planet_lo2=to_merc(loP2), coslat=np.cos(phim).astype(np.float32))
json.dump({'W':W,'HM':HM,'YMAX':float(YMAX)},open(f'{S}/amp/grid.json','w'))
print('Mercator grid',W,HM,'rows; latitude of first/last row',np.degrees(phim[0]).round(2),np.degrees(phim[-1]).round(2))
print('Earth land share on it',float((to_merc(hE)>0).mean()).__round__(3),' planet',float((to_merc(hP)>0).mean()).__round__(3))
# a check of the way back
back=from_merc(to_merc(hE)); m=np.isfinite(back); print('round trip rms (m):',float(np.sqrt(((back-hE)[m]**2).mean())).__round__(1))
