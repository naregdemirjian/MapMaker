# Plain pictures of several worlds on one sheet.  python worlds.py <out.jpg> <columns> "title=heights file" ...   (a title alone: a text cell)
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; cols=int(sys.argv[2]); items=sys.argv[3:]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17); small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
PW,PH=800,400
def render(f):
    h=np.fromfile(f,dtype=np.float32 if f.endswith('.f32') else np.int16).astype(np.float32); H=int(round((h.size/2)**0.5)); W=2*H; h=h.reshape(H,W)
    img=np.zeros(h.shape+(3,),np.float32); land=h>0
    t=np.clip(h/3000,0,1)[...,None]; img[land]=(np.array([222,214,180])*(1-t)+np.array([150,120,90])*t)[land]
    d=np.clip(-h/6000,0,1)[...,None]; img[~land]=(np.array([170,205,235])*(1-d)+np.array([20,50,110])*d)[~land]
    return Image.fromarray(img.astype(np.uint8)).resize((PW,PH),Image.LANCZOS)
rows=(len(items)+cols-1)//cols
sheet=Image.new('RGB',(cols*(PW+10),rows*(PH+34)),(255,255,255)); d=ImageDraw.Draw(sheet)
for k,it in enumerate(items):
    x=(k%cols)*(PW+10); y=(k//cols)*(PH+34)
    if '=' in it:
        t,f=it.split('=',1); sheet.paste(render(f),(x,y+28)); d.text((x+4,y+4),t,fill=(0,0,0),font=font)
    else: d.multiline_text((x+10,y+40),it.replace('\\n','\n'),fill=(0,0,0),font=small,spacing=6)
sheet.save(out,quality=88)
