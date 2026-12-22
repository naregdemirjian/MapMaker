# Draw a made galaxy (a pickle from t1.py / kinds.py) from one side.  python3 r.py G.pkl out.jpg incl az height_kpc "render kw" "develop kw" [crop]
import sys, pickle, time, numpy as np
from PIL import Image
import glx
S='/tmp/claude-0/s/220168993641/scratchpad/out/'
def load(name):
    G=pickle.load(open(S+name,'rb')); return G
def shot(G, incl=0, az=30, h=32, rk={}, dk={}, target=(0,0,0), W=1916, H=1118, roll=0.0):
    G2=G
    lin,pts=glx.render(G2, glx.camera(incl=incl, az=az, width_kpc=h*W/H, W=W, H=H, target=target, roll=roll), **rk)
    return glx.develop(lin,pts,**dk)
if __name__=='__main__':
    G=load(sys.argv[1]); t=time.time()
    im=shot(G, float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]), eval('dict(%s)'%sys.argv[6]), eval('dict(%s)'%sys.argv[7]))
    print('shot',time.time()-t)
    im=Image.fromarray(im)
    if len(sys.argv)>8: im=im.crop(eval(sys.argv[8]))
    im.save(S+sys.argv[2],quality=92)
