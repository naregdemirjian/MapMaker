import sys, time, numpy as np, glx, r, kinds
from PIL import Image
n=sys.argv[1]; kw=dict(kinds.K[n]); kw['N']=1024; kw['nstars']=1_000_000; kw['nold']=600_000
t=time.time(); G=glx.make(glx.design(**kw),log=lambda *a:None,nparc=1_500_000,**kinds.HK.get(n,{})); print('made',round(time.time()-t))
h=27 if n not in('lens','ragged') else 20
a=r.shot(G,0,30,h,W=958,H=559); b=r.shot(G,60,30,h,W=958,H=559)
Image.fromarray(np.vstack([a,b])).save(r.S+'q_%s.jpg'%n,quality=90)
