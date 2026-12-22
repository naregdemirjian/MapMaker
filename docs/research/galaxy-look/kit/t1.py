import sys, time, pickle, numpy as np
from PIL import Image
import glx
S='/tmp/claude-0/s/220168993641/scratchpad/out/'
import os; os.makedirs(S,exist_ok=True)
t=time.time()
d=glx.design(seed=7, arms=2, pitch=13, arm_start=3.6, bar=1.0, bar_len=3.6, bar_angle=28, minor=0.7, gas_hole=0.6, hR=2.9)
G=glx.make(d, nparc=5_000_000); print('made',time.time()-t)
import PIL
g=G['dust'].sum(0)*0.06; PIL.Image.fromarray((np.clip(g/3.0,0,1)**0.5*255).astype(np.uint8)).resize((1024,1024),PIL.Image.LANCZOS).save(S+'t1_dustmap.jpg',quality=90)
if 'mapsonly' in sys.argv: sys.exit()
for name,inc,w in [('top',0,36),('i55',55,36)]:
    t=time.time(); lin,pts=glx.render(G, glx.camera(incl=inc, az=30, width_kpc=w*1916/1118)); print('render',time.time()-t, lin.max(), pts.max())
    np.save(S+'t1_%s_lin.npy'%name, lin); np.save(S+'t1_%s_pts.npy'%name, pts)
    Image.fromarray(glx.develop(lin,pts)).save(S+'t1_%s.jpg'%name, quality=92)
    Image.fromarray(glx.develop(lin,pts)).crop((700,150,1400,850)).save(S+'t1_%s_crop.png'%name)
