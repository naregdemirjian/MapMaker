# Regions of the Earth: real, and through reliefs.  python regions.py out.jpg "lat,lon,halfdeg;..." name=heights ...
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFont
W,H=4096,2048
def load(f): return np.fromfile(f,dtype=np.float32 if f.endswith('.f32') else np.int16).astype(np.float32).reshape(H,W)
regs=[tuple(float(x) for x in r.split(',')) for r in sys.argv[2].split(';')]; sets=[(a.split('=')[0],load(a.split('=')[1])) for a in sys.argv[3:]]
def render(h,la,lo,half,size=420):
    r0=int((90-la-half)/180*H); r1=int((90-la+half)/180*H); c0=int((lo-half*1.3+180)/360*W); c1=int((lo+half*1.3+180)/360*W)
    a=np.take(h[max(0,r0):r1],np.arange(c0,c1)%W,axis=1); img=np.zeros(a.shape+(3,),np.float32); land=a>0
    t=np.clip(a/2000,0,1)[...,None]; img[land]=(np.array([222,214,180])*(1-t)+np.array([150,120,90])*t)[land]
    d=np.clip(-a/3000,0,1)[...,None]; img[~land]=(np.array([170,205,235])*(1-d)+np.array([20,50,110])*d)[~land]
    return Image.fromarray(img.astype(np.uint8)).resize((int(size*1.3),size),Image.NEAREST)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',16)
cw,ch=int(420*1.3)+6,420+26; sheet=Image.new('RGB',(cw*len(sets),ch*len(regs)),'white'); d=ImageDraw.Draw(sheet)
for j,(la,lo,half) in enumerate(regs):
    for i,(n,h) in enumerate(sets):
        d.text((i*cw+3,j*ch+3),n,fill='black',font=font); sheet.paste(render(h,la,lo,half),(i*cw,j*ch+24))
sheet.save(sys.argv[1],quality=88); print(sheet.size)
