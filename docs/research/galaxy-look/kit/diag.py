import r, numpy as np, glx
from PIL import Image
G=r.load('G_mw.pkl')
print(G.keys() if hasattr(G,'keys') else type(G))
kw=dict(incl=0,az=30,h=9,target=(5.5,2.0,0),W=958,H=559)
a=r.shot(G,rk=dict(star_gain=0.0),**kw)
b=r.shot(G,rk=dict(star_gain=1.0,kappa0=0.0),**kw)
c=r.shot(G,**kw)
lin,pts=glx.render(G, glx.camera(incl=90, az=30, width_kpc=34*958/559, W=958, H=559))
d=glx.develop(lin*3,pts*3)
Image.fromarray(np.vstack([np.hstack([a,b]),np.hstack([c,d])])).save(r.S+'diag.jpg',quality=90)
