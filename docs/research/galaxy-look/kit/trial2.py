import sys, pickle, numpy as np, time, glx, r, kinds
from PIL import Image
tag=sys.argv[1]; d=glx.design(**{**kinds.K['mw'], **eval('dict(%s)'%sys.argv[2])}); hk=eval('dict(%s)'%sys.argv[3])
t=time.time(); G=glx.make(d, log=lambda *a:None, nparc=6_000_000, **hk); print('made',round(time.time()-t))
pickle.dump(G,open(r.S+'G_T%s.pkl'%tag,'wb'),protocol=4)
a=r.shot(G,90,30,10,W=1916,H=600); b=r.shot(G,0,30,9,target=(5.5,2.0,0),W=958,H=559); c=r.shot(G,75,30,20,W=958,H=559)
sh=Image.new('RGB',(1916,1159)); sh.paste(Image.fromarray(a),(0,0)); sh.paste(Image.fromarray(b),(0,600)); sh.paste(Image.fromarray(c),(958,600)); sh.save(r.S+'T_%s.jpg'%tag,quality=90)
