# Draws edge-map.ts's shots.  python edge-map.py <in.json> <out.jpg> [lon0 lon1 lat0 lat1]
import json, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
shots=json.load(open(sys.argv[1])); out=sys.argv[2]
box=[float(x) for x in sys.argv[3:7]] if len(sys.argv)>6 else [-180,180,-90,90]
lat=np.radians(np.array(shots[0]['lat'])); lon=np.radians(np.array(shots[0]['lon']))
xyz=np.stack([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)],1); tree=cKDTree(xyz)
W=1200; H=int(W*(box[3]-box[2])/(box[1]-box[0])/max(0.35,np.cos(np.radians((box[2]+box[3])/2)))); H=min(H,1200)
lo=np.radians(np.linspace(box[0],box[1],W)); la=np.radians(np.linspace(box[3],box[2],H)); LO,LA=np.meshgrid(lo,la)
P=np.stack([np.cos(LA)*np.cos(LO),np.cos(LA)*np.sin(LO),np.sin(LA)],-1).reshape(-1,3); idx=tree.query(P)[1].reshape(H,W)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
def px(c):
    x=(np.degrees(lon[c])-box[0])/(box[1]-box[0])*W; y=(box[3]-np.degrees(lat[c]))/(box[3]-box[2])*H; return x,y
panels=[]
for s in shots:
    kind=np.array(s['kind']); age=np.array(s['age'],float); th=np.array(s['thick'],float); own=np.array(s['owner']); grp=np.array(s['group']); seed=np.array(s['seed'])
    col=np.zeros((len(kind),3))
    a=np.clip(age/150,0,1)[:,None]
    col[:]=np.array([150,200,240])*(1-a)+np.array([15,40,100])*a
    t=np.clip((th-15)/35,0,1)[:,None]
    cont=kind==2; col[cont]=(np.array([235,225,190])*(1-t)+np.array([150,115,80])*t)[cont]
    arc=kind==3; col[arc]=np.array([230,150,60])
    img=col[idx].astype(np.uint8)
    o=own[idx]; g=grp[idx]
    edge=np.zeros((H,W),bool); edge[:,1:]|=o[:,1:]!=o[:,:-1]; edge[1:,:]|=o[1:,:]!=o[:-1,:]
    gedge=np.zeros((H,W),bool); gedge[:,1:]|=g[:,1:]!=g[:,:-1]; gedge[1:,:]|=g[1:,:]!=g[:-1,:]
    img[edge]=(120,120,120); img[gedge]=(0,0,0)
    im=Image.fromarray(img); d=ImageDraw.Draw(im)
    for c in np.nonzero(seed>=0)[0]:
        x,y=px(c)
        if 0<=x<W and 0<=y<H: d.ellipse((x-3,y-3,x+3,y+3),fill=(230,30,30) if kind[c]==2 else (255,140,140))
    for c,cls,near in s['events']:
        x,y=px(c)
        if not (0<=x<W and 0<=y<H): continue
        if near==0:
            if cls!=1: d.rectangle((x-2,y-2,x+2,y+2),outline=(255,255,255))
            continue
        f=(255,240,0) if cls==1 and near==2 else (255,0,255) if cls==1 else (0,255,0)
        d.rectangle((x-4,y-4,x+4,y+4),fill=f,outline=(0,0,0))
    d.rectangle((0,0,150,26),fill=(255,255,255)); d.text((6,3),f"{s['t']} Myr",fill=(0,0,0),font=font)
    panels.append(im)
cols=2; rows=(len(panels)+cols-1)//cols
sheet=Image.new('RGB',(cols*(W+8),rows*(H+8)+70),(255,255,255))
for k,im in enumerate(panels): sheet.paste(im,((k%cols)*(W+8),(k//cols)*(H+8)))
d=ImageDraw.Draw(sheet); y=rows*(H+8)+4
d.text((6,y),"tan: continent (darker: thicker); orange: arc; blue: sea floor (darker: older); black lines: plates that move apart from each other; grey: welded plates",fill=(0,0,0),font=font)
d.text((6,y+24),"red dots: continent above a trench (pink: sea floor or arc above a trench). New crust made since the picture before, near a continent's trench edge:",fill=(0,0,0),font=font)
d.text((6,y+46),"yellow: plates read as parting, against the plate going down; magenta: parting, another plate; green: a hole filled. White frames: holes filled elsewhere",fill=(0,0,0),font=font)
sheet.save(out,quality=88)
