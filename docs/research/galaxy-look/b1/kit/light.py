# The kit's smooth lights of one galaxy and what goes into them:  python3 light.py <name>
import sys, os, json, math, time, numpy as np
S=os.environ['B1_DATA']+'/'; Q=os.path.dirname(os.path.abspath(__file__))+'/../../'
sys.path[:0]=[Q+'kit5',Q+'kit4',Q+'kit3']; os.environ.setdefault('GLX_OUT',S+'glx/')
import cam8, make7, make8, light8, stars8
from make5 import glx, sm, EXT
from scipy import ndimage as ndi
name=sys.argv[1]; O=S+'ref/%s/'%name; os.makedirs(O,exist_ok=True); f32=np.float32; t0=time.time()
put=lambda n,a: np.ascontiguousarray(a,f32).tofile(O+n+'.bin')
G=cam8.load(name); G['K']={**G['K'],**make7.F7,**cam8.F8,**light8.L8,**G.get('own',{})}; K=G['K']; d=G['d']; L=G['light']; N=2048; seed=K['seed']*1000
ax=(np.arange(N,dtype=f32)+0.5)/N*2*EXT-EXT; X,Y=np.meshgrid(ax,ax); R=np.hypot(X,Y)+1e-3
b=np.minimum((R*20).astype(np.int32),599); ring=lambda a: np.interp(R,(np.arange(600)+0.5)/20,ndi.gaussian_filter1d(np.bincount(b.ravel(),a.ravel(),600)/np.maximum(np.bincount(b.ravel(),minlength=600),1),5))
wave=1+K['disc_arm']*np.minimum(ndi.gaussian_filter(L['So'],0.3*N/40)*sm((K['arm_out']-L['Rw'])/K['arm_fade']),1.4); wave=wave/np.maximum(ring(wave),1e-6)
th=np.arctan2(Y,X); f=0.8*np.cos(th-2*math.pi*np.random.default_rng(seed+71).random())+0.6*glx.grf(N,14.0,seed+72)+0.2*glx.grf(N,5.0,seed+73)
mot=ndi.gaussian_filter(L['haze']/np.maximum(ring(L['haze']),1e-9),K['haze_deep']*N/40)
half=lambda a: a.reshape(1024,2,1024,2).mean((1,3)); put('lplan',np.stack([half(wave),half(f),half(mot),0*half(mot)],-1))
c=(np.arange(1536)+0.5)/1536*N-0.5; at=lambda a: ndi.map_coordinates(a.astype(f32),np.meshgrid(c,c,indexing='ij'),order=1,mode='nearest',output=f32)
light8.light8(G,K); put('light',np.stack([at(G[k]) for k in ('old2d','mid2d','midh','haze')],-1)); print('lights %.0f s'%(time.time()-t0),flush=True)
born=cam8.pink_law(G); put('thin',G['thin']); C=G['C']; zs,ws=make8.slices(24)
r={'pink_k':float(G['pink_k']),'born':float(born),'d':{k:(v if not isinstance(v,np.generic) else v.item()) for k,v in d.items()},'thinSum':float(G['thin'].sum(dtype=np.float64))}; print(r,'thin %.0f s'%(time.time()-t0),flush=True)
pc=1000*float(sys.argv[2]) if len(sys.argv)>2 else 1000*cam8.camera(28,-60,0.0)[13]*K.get('unit',1.0); deep=cam8.depths(K,pc); r['pc']=pc; r['deep']=[float(v) for v in deep]
G2=dict(G); sig=G['sig']; put('sig',half(sig))
ro,rf=K['young_out']; w=sm((ro-np.hypot(C['x'],C['y']))/rf)*K['w_young']; s,took=stars8.bound(G,deep[2],w); rest=stars8.rest(G,deep[2],w*(1-took)); put('undrawn',at(rest)); r['undrawn']=float(rest.sum(dtype=np.float64))
a=stars8.young(G,deep[2],None,w); M=2048; cc=40.0/M; g=glx.splat2d(M,a['x'],a['y'],a['lum'])*(1.8e-5/cc**2); r['drawn']=float(g.sum(dtype=np.float64)); q=sum(ndi.gaussian_filter(g,l/cc) for l in K['scat_L'])/2
s=ndi.gaussian_filter(sig,0.02/cc); m=np.median(s[q>np.percentile(q,80)])*K['scat_ref']; q*=s/(s+m); r['scat_m']=float(m); rest=rest+(q*(K['scat']*g.sum()/max(q.sum(),1e-9))).astype(f32); rest=ndi.gaussian_filter(rest,0.025*M/40.0)/K.get('unit',1.0)**2; put('haze',at(rest)); r['haze']=float(rest.sum(dtype=np.float64))
ages,tot,sh=stars8.young_shares(deep[2]); r['shares']=[ages.tolist(),tot.tolist(),sh.tolist()]
json.dump(r,open(O+'light.json','w'),indent=0,default=float); print('haze %.0f s'%(time.time()-t0),flush=True)
