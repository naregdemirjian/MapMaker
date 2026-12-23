# any galaxy of the kit written in the form of mine (four numbers a cell), as cheap8.py's main reads them from its volume:  python3 as_mine.py <G3 name> <own folder> <faintest young star drawn> <ly a unit> <a folder of the app's galaxy of that kind: its warp>
import sys, os, json, numpy as np
S=os.environ['B1_DATA']+'/'; Q=os.path.dirname(os.path.abspath(__file__))+'/../../'; os.environ['GLX_OUT']=S+'glx/'; kit=Q+'kit5'; sys.path[:0]=[kit,kit+'/../kit4',kit+'/../kit3']
import cam8, make7, make8, light8, glx
g3,out,vd,ly=sys.argv[1],S+'own/'+sys.argv[2]+'/',float(sys.argv[3]),float(sys.argv[4]); f=np.float32; os.makedirs(out,exist_ok=True)
G=cam8.load(g3); G['K']={**G['K'],**make7.F7,**cam8.F8,**light8.L8,**G.get('own',{})}; light8.light8(G,G['K']); cam8.pink_law(G)
zs,ws=make8.slices(G['dust'].shape[0]); zs=zs.astype(f); ws=ws.astype(f); v=G['dust']; C=np.tensordot(ws,v,1); q=np.maximum(C,1e-6); m=np.tensordot(ws*zs,v,1)/q; D=np.sqrt(np.maximum(np.tensordot(ws*zs*zs,v,1)/q-m*m,1e-5)).astype(f); CG=np.tensordot(ws,G['hii'],1).astype(f)
N=C.shape[0]; ax=(np.arange(N)+.5)/N*40-20; X,Y=np.meshgrid(ax,ax); Z=(m+G['dmid']+glx.sample(G['zw'].astype(f),X,Y,mode='nearest')).astype(f)
np.stack([C.astype(f),Z*f(ly),D*f(ly),CG],-1).astype(f).tofile(out+'gas.bin')
def two(a): return a.reshape(a.shape[0],-1)
np.stack([G['old2d'],G['mid2d'],G['midh']*f(ly),G['haze']],-1).astype(f).tofile(out+'light.bin')
rest=cam8.stars(G,G['K'],(-3.0,-3.0,vd))[2]; n=rest.shape[0]; t=G['thin']; M=t.shape[0]
from scipy import ndimage as ndi
c=(np.arange(2048)+.5)/2048*M-.5; t2=ndi.map_coordinates(t,np.meshgrid(c,c,indexing='ij'),order=1,mode='nearest',output=f); print('haze',rest.shape,'thin',t.shape)
np.stack([rest*f(108.72),t2*f(45.3)],-1).astype(f).tofile(out+'haze.bin'); K=G['C']; np.stack([K[k] for k in('x','y','z','mass','age')],-1).astype(f).tofile(out+'list.bin'); G['wisp'].astype(f).tofile(out+'lifted.bin')
json.dump({'ly':ly,'glow':float(G['pink_k'])*45.3,'warp':json.load(open(S+'own/'+sys.argv[5]+'/made.json'))['warp']},open(out+'made.json','w'))
