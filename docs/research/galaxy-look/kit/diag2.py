import r, numpy as np, glx
from PIL import Image
G=r.load('G_Tf2.pkl'); out=[]
for sg,ex in [(1.0,1.0),(2.0,1.0),(2.0,1.6),(3.0,1.6)]:
    lin,pts=glx.render(G, glx.camera(incl=0, az=30, width_kpc=27*958/559, W=958, H=559), star_gain=sg)
    out.append(glx.develop(lin*ex,pts*ex))
Image.fromarray(np.vstack([np.hstack(out[:2]),np.hstack(out[2:])])).save(r.S+'diag2.jpg',quality=90)
