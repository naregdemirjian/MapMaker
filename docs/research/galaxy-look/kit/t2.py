# Trial B, gas only: run the history on a simple two-armed disc and look at the gas map.
import sys, time, numpy as np, math
from PIL import Image
import glx, hist
S='/tmp/claude-0/s/220168993641/scratchpad/out/'
N=1024
ax=(np.arange(N,dtype=np.float32)+0.5)/N*40-20; X,Y=np.meshgrid(ax,ax); R=np.hypot(X,Y)+1e-4; TH=np.arctan2(Y,X)
d=glx.design(seed=7, arms=2, pitch=14, arm_start=3.0)
cot=1/math.tan(math.radians(d['pitch']))
psi=2*(TH-cot*np.log(R/3.0))+0.8*glx.grf(N,9.0,11)
arm=np.exp(6.0*(np.cos(psi-0.5)-1))*glx.smooth01((R-2)/2)*np.exp(0.5*glx.grf(N,5.0,12))
env=np.exp(-R/6.0)*glx.smooth01((19-R)/6)*(1+4.0*arm)
rng=np.random.default_rng(7)
t=time.time()
npar=int(sys.argv[1]) if len(sys.argv)>1 else 6_000_000
vol,cl=hist.history(d, env, arm.astype(np.float32), np.ones((8,8),np.float32), rng, N=2048, nparc=npar, armc=4.0, **eval('dict(%s)'%(sys.argv[2] if len(sys.argv)>2 else '')))
print('history',time.time()-t, vol.shape, len(cl['x']))
g=vol.sum(0); g=g/g[g>0].mean()
Image.fromarray((np.clip(g/8.0,0,1)**0.5*255).astype(np.uint8)).save(S+'t2_gas.jpg',quality=90)
Image.fromarray((np.clip(g/8.0,0,1)**0.5*255).astype(np.uint8)).crop((900,300,1700,1100)).save(S+'t2_gas_crop.jpg',quality=92)
np.save(S+'t2_vol.npy',vol); np.savez(S+'t2_cl.npz',**cl)
