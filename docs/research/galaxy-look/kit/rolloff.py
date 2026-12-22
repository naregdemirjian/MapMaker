# Trial C (the parent's points 2 and 3): more young light, and highlights that roll off to white instead of a hue-keeping stretch.
import numpy as np, glx, r
from PIL import Image
from sheet import sheet
O='/home/user/MapMaker/docs/research/galaxy-look/'
G=r.load('G_mw.pkl')
def dev2(lin,pts,seed,ex,sat=0.55):
    im=glx.develop(lin*ex,pts*ex,seed=seed).astype(np.float32)/255
    I=im.max(2,keepdims=True); w=np.clip((I-0.45)/0.5,0,1)**1.5*sat      # bright parts lose colour, as cameras' pictures do
    im=im*(1-w)+I*w
    return (np.clip(im,0,1)*255+0.5).astype(np.uint8)
tiles=[]
for incl in (0,55):
    cam=glx.camera(incl=incl,az=30,width_kpc=27*958/559,W=958,H=559)
    lin,pts=glx.render(G,cam,star_gain=2.0); a=glx.develop(lin*1.6,pts*1.6,seed=incl)
    wb=np.array([0.90,0.98,1.12],np.float32)
    lin2,pts2=glx.render(G,cam,star_gain=5.0,hii_gain=1.3,old_gain=0.8); b=dev2(lin2*wb,pts2*wb,incl,1.9)
    tiles+=[(Image.fromarray(a),'As in the proof sheets, %d degrees'%incl,''),(Image.fromarray(b),'Trial C, %d degrees'%incl,'Young stars 2.5 times brighter, old light a little less, highlights roll off to white.',1)]
sheet(O+'trials/C-young-light-and-white-highlights.jpg','Trial C: the light budget and the highlights','The same made galaxy; only the camera and the share of young light differ.',tiles,2,T=(958,559),cap=44)
