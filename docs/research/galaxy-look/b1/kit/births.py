# The kit's inputs of the births (one galaxy): the gas of the nine older ages, where stars may be born, its composition's maps:  python3 births.py <name>
import sys, os, pickle, json, math, time, numpy as np
S=os.environ['B1_DATA']+'/'; Q=os.path.dirname(os.path.abspath(__file__))+'/../../'
sys.path[:0]=[Q+'kit5',Q+'kit4',Q+'kit3']; os.environ.setdefault('GLX_OUT',S+'glx/')
import make7, make8, make5, make6, flow7, kinds8
from make5 import found, glx, sm
from scipy import ndimage as ndi
name=sys.argv[1]; O=S+'ref/%s/'%name; os.makedirs(O,exist_ok=True); f=np.float32; t0=time.time()
J=json.load(open(S+'ref/K_%s.json'%name)); K=J['K']; seed=K['seed']; N=2048
put=lambda n,a: np.ascontiguousarray(a,f).tofile(O+n+'.bin')
make7.more_courses=make8.courses; make7.patch()
K=dict(K)
Lb=(make6.layout_b if name.startswith('mw') else kinds8.layout_d)(K,seed); found.mw_strands=lambda: Lb
F=make7.composition7(K,N,seed); make6.middle(K,F,N,seed); sd=seed*1000
F['sfm']=(F['sfm']*np.exp(K['rag']*(glx.grf(N,1.5,sd+95)+0.7*glx.grf(N,0.5,sd+96))*sm((7.0-F['R'])/4.0))).astype(f); print('composition %.0f s'%(time.time()-t0),flush=True)
half=lambda a: a.reshape(1024,2,1024,2).mean((1,3))
put('comp',np.stack([half(F[k]) for k in ('So','Sg','sig','sfm')],-1)); put('rw',np.stack([half(F[k]) for k in ('Rw','Rr')],-1))
G=dict(sig0=F['sig'],act=make7._F['act'],DX=make7._F['flow'][0],DY=make7._F['flow'][1]); put('plan1024',np.stack([half(G[k]) for k in ('sig0','act','DX','DY')],-1))
if len(sys.argv)<3:
    A=make6.AGES; past=[]
    for g,(a,b) in enumerate(zip(A[:-1],A[1:])):
        if g: past.append(flow7.column(K,G,1024,0.5*(a+b),g))
    put('past',np.stack(past)); print('past %.0f s'%(time.time()-t0),flush=True)
