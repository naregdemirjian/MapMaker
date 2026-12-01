# Scratch (blueprint, experiment "learned shapes", second form): the planet whose plate boundaries are at hand (the
# step-12 build of seed 4, baked at 20 km) smoothed as the foundation reads it, as it is and re-levelled to the Earth's
# heights rank for rank, on the experiment's Mercator grid.
import numpy as np, json
from scipy import ndimage
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=4096,2048; latd=90-(np.arange(H)+0.5)/H*180; lat=np.radians(latd); cell=20015.0/H
g=json.load(open(f'{S}/amp/grid.json')); HM,YMAX=g['HM'],g['YMAX']
def sphere_gauss(h,sigma_km):
    s=sigma_km/cell; a=ndimage.gaussian_filter1d(h,s,axis=0,mode='nearest'); F=np.fft.rfft(a,axis=1); k=np.fft.rfftfreq(W)*2*np.pi
    F*=np.exp(-0.5*(k[None,:]*(s/np.maximum(np.cos(lat),0.02))[:,None])**2); return np.fft.irfft(F,n=W,axis=1).astype(np.float32)
dy=2*np.pi/W; ym=YMAX-(np.arange(HM)+0.5)*dy; phim=2*np.arctan(np.exp(ym))-np.pi/2; rowf=(90-np.degrees(phim))/180*H-0.5
def to_merc(a):
    j0=np.clip(np.floor(rowf).astype(int),0,H-2); t=(rowf-j0)[:,None]; return (a[j0]*(1-t)+a[j0+1]*t).astype(np.float32)
hP=np.fromfile(f'{S}/p14b/coast-3.f32',dtype=np.float32).reshape(1024,2048); hP=ndimage.zoom(hP,2,order=1,mode='grid-wrap')
hE=np.fromfile(f'{S}/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)
loE=sphere_gauss(hE,147.0); loP=sphere_gauss(hP,147.0)
area=(np.cos(lat))[:,None]*np.ones((1,W)); mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
def cdf(v,w):
    o=np.argsort(v); return v[o],np.cumsum(w[o])/w.sum()
vE,cE=cdf(loE[mid][::7],area[mid][::7]); vP,cP=cdf(loP[mid][::7],area[mid][::7])
loP2=np.interp(np.interp(loP,vP,cP),cE,vE).astype(np.float32)
np.savez_compressed(f'{S}/amp/planet2.npz',planet=to_merc(hP),planet_lo=to_merc(loP),planet_lo2=to_merc(loP2))
print('planet (step-12 build): land share on the grid',round(float((to_merc(hP)>0).mean()),3),'smoothed',round(float((to_merc(loP)>0).mean()),3),'re-levelled',round(float((to_merc(loP2)>0).mean()),3))
