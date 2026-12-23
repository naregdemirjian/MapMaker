# The probe's data: one galaxy's plan maps and flows from the study's kit, and the map the kit itself makes of them.
#   python3 export.py <a galaxy made by the kit, .pkl> [cells=2048]     (writes beside itself; nothing of it is kept in the repository)
import sys, os, pickle, time, json, math, numpy as np
KIT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','')
sys.path[:0]=[KIT+'kit5',KIT+'kit4',KIT+'kit3']
import make7, make8, make5, flow7
G=pickle.load(open(sys.argv[1],'rb'))
K={**make7.F7,**G['K'],**make8.F9}; K['seed']=G['K']['seed']
N=int(sys.argv[2]) if len(sys.argv)>2 else 2048; sub=2; ext=20.0; d=2*ext/N
G['act']=G['act'] if 'act' in G else make7._F['act']
t=time.time(); out,Ls=make8.leaves(K,G,(0.0,0.0,20.0),N,sub,[0.0],0.0,soft=K['fl_soft']); print('kit: warm-up and map %.1f s'%(time.time()-t))
t=time.time(); out,Ls=make8.leaves(K,G,(0.0,0.0,20.0),N,sub,[0.0],0.0,soft=K['fl_soft']); tk=time.time()-t; print('kit: map %.1f s, %.1f million parcels, %d sizes'%(tk,(N*sub)**2/1e6,Ls.size))
Ls,amps,rots,offs,tabs,stab,zsc,dr,lane_o,lane2_o=flow7.flows(K,d,K['seed']); BX,BY=flow7.bends(K)
f=np.float32
np.stack([G['sig0'],G['act'],G['DX'],G['DY']],-1).astype(f).tofile('plan.bin'); np.stack([BX,BY],-1).astype(f).tofile('bends.bin')
np.stack([tabs,stab,amps,0*amps],-1).astype(f).tofile('tables.bin'); out[0].astype(f).tofile('kit.bin')
json.dump(dict(N=N,sub=sub,plan=G['sig0'].shape[0],bends=BX.shape[0],nt=tabs.shape[1],no=int(Ls.size),Ls=Ls.tolist(),rots=rots.reshape(-1).tolist(),offs=offs.reshape(-1).tolist(),dr=dr,lane_o=lane_o,lane2_o=lane2_o,
  wand=K['fl_wand'],swirl=K['fl_swirl'],wid=K['fl_width'],soft=K['fl_soft'],clump=K['fl_clump'],clL=K['fl_clump_L'],lane2=K['lane2'],seed=int(K['seed']),pnorm=float(make5.PNORM),kit_s=tk),open('meta.json','w'))
print('sizes',np.round(Ls*1000).tolist(),'lane at',lane_o,'second at',lane2_o,'soft',K['fl_soft'],'clump',K['fl_clump'],'wid',K['fl_width'])
