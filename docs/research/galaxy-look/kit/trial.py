# One trial of the Milky Way design with other settings: python3 trial.py tag "design kw" "history kw"   -> scratch out/T_<tag>.jpg (close, whole; half size)
import sys, pickle, numpy as np, time, glx, r, kinds
from PIL import Image
tag=sys.argv[1]; d=glx.design(**{**kinds.K['mw'], **eval('dict(%s)'%sys.argv[2])}); hk=eval('dict(%s)'%sys.argv[3])
t=time.time(); G=glx.make(d, log=lambda *a:None, nparc=6_000_000, **hk); print('made',round(time.time()-t))
pickle.dump(G,open(r.S+'G_T%s.pkl'%tag,'wb'),protocol=4)
a=r.shot(G,0,30,9,target=(5.5,2.0,0),W=958,H=559); b=r.shot(G,0,30,9,rk=dict(star_gain=0.0),target=(5.5,2.0,0),W=958,H=559)
c=r.shot(G,0,30,28,W=958,H=559); e=r.shot(G,60,30,28,W=958,H=559)
Image.fromarray(np.vstack([np.hstack([a,b]),np.hstack([c,e])])).save(r.S+'T_%s.jpg'%tag,quality=90)
