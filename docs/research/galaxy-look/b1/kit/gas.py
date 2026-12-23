# The kit's inputs and outputs of the gas and the glow, one galaxy, for the comparison:  python3 gas.py <name>
import sys, os, pickle, json, math, time, numpy as np
S=os.environ['B1_DATA']+'/'; Q=os.path.dirname(os.path.abspath(__file__))+'/../../'
sys.path[:0]=[Q+'kit5',Q+'kit4',Q+'kit3']; os.environ.setdefault('GLX_OUT',S+'glx/')
import make7, make8, make5, make6, flow7, cam8
from scipy import ndimage as ndi
name=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else 3072; O=S+'ref/%s/'%name; os.makedirs(O,exist_ok=True); f=np.float32
t0=time.time(); G=pickle.load(open(S+'glx/G3_%s.pkl'%name,'rb')); K={**make8.F9,**G['K']}; G['K']=K
put=lambda n,a: np.ascontiguousarray(a,f).tofile(O+n+'.bin')
put('plan',np.stack([G['sig0'],G['act'],G['DX'],G['DY']],-1)); put('bends',np.stack(flow7.bends(K),-1)); put('sheet',np.stack([G['sheet'][k] for k in ('z0c','hzc','z0w','hzw')],-1)); put('Rr',G['Rr'])
d=40.0/N; half=20.0
def tables(KK,cell,least=0.0,age=0.0,group=0):
    Ls,amps,rots,offs,tabs,stab,zsc,dr,lo,l2=flow7.flows(KK,cell,K['seed'],age,group,least)
    return dict(Ls=Ls.tolist(),amps=amps.tolist(),rots=rots.reshape(-1).tolist(),offs=offs.reshape(-1).tolist(),tabs=tabs.tolist(),stab=stab.tolist(),zsc=zsc.tolist(),dr=dr,lane_o=lo,lane2_o=l2,
      wand=KK['fl_wand'],swirl=KK['fl_swirl'],wid=KK['fl_width'],clump=KK['fl_clump'],clL=KK['fl_clump_L'],lane2=KK['lane2'],seed=int(KK['seed']))
M=int(round(40.0/max(2*d,K['fl_warm_cell']))); D=40.0/M; W={**K,**flow7.WARM,'fl_z_L':K['warm_z_L'],**K.get('warm',{})}
meta=dict(N=N,M=M,plan=G['sig0'].shape[0],bends=1024,pnorm=float(make5.PNORM),cold=dict(tables(K,d),soft=K['fl_soft']),warm=dict(tables(W,D,K['fl_warm_L']),soft=0.03,zc=[-1.05*K['rip_warm'],0.0,1.05*K['rip_warm']],dz=K['rip_warm']))
box=(0.0,0.0,20.0); a,Ls=make8.leaves(K,G,box,N,2,[0.0],0.0,soft=K['fl_soft']); a=a[0]; put('cold',a); print('cold %.0f s'%(time.time()-t0),a.mean(),flush=True)
b,_=make8.leaves(W,G,box,M,2,np.array([-1.05,0.0,1.05])*K['rip_warm'],K['rip_warm'],least=K['fl_warm_L'],soft=0.03); put('warm',np.moveaxis(b,0,-1)); print('warm %.0f s'%(time.time()-t0),b.mean((1,2)),flush=True)
for l in range(3): b[l]=ndi.gaussian_filter(b[l],0.025/D)
r,deep=make8.rounded(a,d,K); print('depth',np.percentile(deep,[0,50,100])); e=make8.even(r,d,K['web_pow'],K['web_over']); put('rounded',r); put('even',e); put('coldat',flow7.cold(K,G)); meta['coldat']=flow7.cold(K,G).shape[0]; print('even %.0f s'%(time.time()-t0),flush=True)
zs,ws=make8.slices(K['nz']); mid=np.zeros((N,N),f); out=np.zeros((K['nz'],N,N),f); qw=np.array([-1.05,0.0,1.05])
make8.stack(out,mid,deep*f(1+(K['tall']-1)*min(max((d-K['tall_d'][0])/(K['tall_d'][1]-K['tall_d'][0]),0.0),1.0)),e,b,*[G['sheet'][k].astype(f) for k in ('z0c','hzc','z0w','hzw')],-20.0,-20.0,-20.0,-20.0,D,d,zs,ws,qw,K['fl_warm'],K['fl_warm_in'],*K['fl_in_r'],K['fl_warm_out'],flow7.cold(K,G),K['seed']*1000,np.array(K['wave'],float))
zs=zs.astype(f); ws=ws.astype(f)
def four(v): C=np.tensordot(ws,v,1); q=np.maximum(C,1e-6); m=np.tensordot(ws*zs,v,1)/q; return C,m,np.sqrt(np.maximum(np.tensordot(ws*zs*zs,v,1)/q-m*m,1e-5))
C,m,s=four(out); put('stack',np.stack([C,m+mid,s],-1)); print('stack %.0f s'%(time.time()-t0),C.mean(),flush=True); del out
g=make5.holes(G,box,N,C); put('hole',g); print('holes %.0f s'%(time.time()-t0),g.min(),g.mean(),flush=True)
v=G['dust'].astype(f); C2,m2,s2=four(v); CG=np.tensordot(ws,G['hii'].astype(f),1); put('final',np.stack([C2,m2+G['dmid'],s2,CG],-1)); del v
# the light that falls on the gas round the young (pink7's I), before the gas
Q=dict(G); Q['_rich']=np.ones((N,N),f); keep={}
one=np.zeros((1,N,N),f)          # with no gas and a ball alone: out = pk_ball * I * gain
KK=dict(K); KK['pk_ball']=0.0; Q['K']=KK; import types
src=make7.pink7
r_=np.full((1,N,N),1.0,f); KK['pk_ref']=1.0; KK['kappa']=1.0; KK['pk_gain']=1/60.0; I=src(Q,None,box,N,dust=r_)[0]*math.e; put('light',I); print('light %.0f s'%(time.time()-t0),I.max(),I.mean(),flush=True)
c=G['C']; put('clusters',np.stack([c['x'],c['y'],c['z'],c['mass'],c['age']],-1)); meta['n']=int(c['x'].size); meta['pk_ref']=K['pk_ref']; meta['pk_gain']=K['pk_gain']; meta['K']={k:v for k,v in json.load(open(S+'ref/K_%s.json'%name))['K'].items()}
json.dump(meta,open(O+'meta.json','w')); print('all %.0f s'%(time.time()-t0))
