# quick look: the Milky Way's gas alone.  python3 g1.py tag key=value ...
import sys, time, numpy as np, math
from PIL import Image
from scipy import ndimage as ndi
import found, dyn
S_='/tmp/claude-0/s/875860600972/scratchpad/out/'
tag=sys.argv[1]; kw=dict(a.split('=') for a in sys.argv[2:]); kw={k:eval(v) for k,v in kw.items()}
N=1024
strands,bar,rmax=found.mw_strands()
fs=kw.pop('fseed',7)
S,own,X,Y=found.arm_fields(strands,N,fs,rmax,vary=kw.pop('vary',0.45),patch=kw.pop('patch',0.5))
R=np.hypot(X,Y)
gas0=np.exp(-R/6.0)*found.sm((16-R)/5)*(1-0.7*np.exp(-(R/2.5)**2))
sfm=(0.3+S)*found.sm((15-R)/5)
def gaspic(rho):
    g=np.clip(np.log1p(rho*0.6)/np.log1p(12),0,1); return (g*255).astype(np.uint8)
t=time.time()
P,C=dyn.history(S,gas0,sfm.astype(np.float32),bar=bar,**kw)
print('made in %.0f s'%(time.time()-t))
M=1536
import numba
d=np.zeros((M,M),np.float32)
u=((P['x']+20)/40*M).astype(int); v=((P['y']+20)/40*M).astype(int); ok=(u>=0)&(u<M)&(v>=0)&(v<M)
d=np.bincount(v[ok]*M+u[ok],minlength=M*M).reshape(M,M).astype(np.float32)
d=ndi.gaussian_filter(d,0.8); d/=d[d>0].mean()
im=np.stack([gaspic(d)]*3,2)
# young clusters over it: under 10 Myr red, under 40 blue
c=C
for a0,a1,col in ((10,60,(90,150,255)),(0,10,(255,70,90))):
    s=(c['age']>=a0)&(c['age']<a1); uu=((c['x'][s]+20)/40*M).astype(int); vv=((c['y'][s]+20)/40*M).astype(int); ok=(uu>=0)&(uu<M)&(vv>=0)&(vv<M)
    im2=im.copy(); im2[vv[ok],uu[ok]]=col
    if a0==10: both=im2
Image.fromarray(np.hstack([im[::-1][250:-250,250:-250],im2[::-1][250:-250,250:-250]])).save(S_+'gas_%s.jpg'%tag,quality=88)
np.savez(S_+'run_%s.npz'%tag,**{'p'+k:v for k,v in P.items()},**{'c'+k:v for k,v in C.items()})
