import sys, time, pickle, numpy as np
from PIL import Image
import glx
S='/tmp/claude-0/s/220168993641/scratchpad/out/'
import os; os.makedirs(S,exist_ok=True)
t=time.time()
d=glx.design(seed=7, arms=4, alt=0.45, pitch=13.5, arm_start=3.4, arm_wobble=0.45, bar=1.0, bar_len=3.4, bar_angle=28, minor=0.35, gas_hole=0.5, hR=3.3)
G=glx.make(d, nparc=6_000_000);
print('made',time.time()-t)
import pickle; pickle.dump(G,open(S+'G_mw.pkl','wb'),protocol=4)
import PIL
g=G['dust'].sum(0)*0.06; PIL.Image.fromarray((np.clip(g/3.0,0,1)**0.5*255).astype(np.uint8)).resize((1024,1024),PIL.Image.LANCZOS).save(S+'t1_dustmap.jpg',quality=90)
import r
g=G['dust'].sum(0); g=g/g[g>0].mean(); a=G['arm_gas']
sh=Image.new('L',(1800,900)); sh.paste(Image.fromarray((np.clip(g/6,0,1)**0.5*255).astype(np.uint8)).resize((900,900)),(0,0)); sh.paste(Image.fromarray((np.clip(a/3,0,1)*255).astype(np.uint8)).resize((900,900)),(900,0)); sh.save(S+'dbg.jpg',quality=88)
Image.fromarray(r.shot(G,0,30,32)).save(S+'mw_top.jpg',quality=92)
Image.fromarray(r.shot(G,55,30,32)).save(S+'mw_55.jpg',quality=92)
