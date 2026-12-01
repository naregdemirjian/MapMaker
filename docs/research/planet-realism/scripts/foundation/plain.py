# The plain view (land, sea, the coast's line) drawn from heights at 10 km, the Earth beside the planets.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
S=sys.argv[1]
def load(name):
    if name=='earth': return np.fromfile(S+'/bp/earth-4096.f32',dtype='<f4').reshape(2048,4096)
    return np.fromfile(S+'/s2/%s/heights.i16'%name if name!='app' else S+'/s2/look3/planet-base-heights.i16',dtype='<i2').reshape(2048,4096).astype(np.float32)
LAND=(58,64,56); SEA=(20,48,74); LINE=(150,165,170)
def draw(land):
    h,w=land.shape; img=np.zeros((h,w,3),np.uint8); img[:]=SEA; img[land]=LAND
    e=np.zeros_like(land); e[:,1:]|=land[:,1:]!=land[:,:-1]; e[1:,:]|=land[1:,:]!=land[:-1,:]
    img[e&land]=LINE; return Image.fromarray(img)
def world(h): return draw(h>0).resize((1366,683),Image.LANCZOS)
def crop(h,lon,lat,wdeg=46,hdeg=29):
    x0=int((lon+180)/360*4096-wdeg/360*4096/2); y0=int((90-lat)/180*2048-hdeg/180*2048/2)
    xs=np.arange(x0,x0+int(wdeg/360*4096))%4096; ys=np.clip(np.arange(y0,y0+int(hdeg/180*2048)),0,2047)
    c=h[np.ix_(ys,xs)]
    # 3x finer by bilinear interpolation of heights, then the coast drawn (as the app draws between its cells)
    im=Image.fromarray(c).resize((c.shape[1]*3,c.shape[0]*3),Image.BILINEAR); return draw(np.asarray(im)>0).resize((683,430),Image.LANCZOS)
def busiest(h,n=2):
    land=h>0; e=np.zeros_like(land); e[:,1:]|=land[:,1:]!=land[:,:-1]; e[1:,:]|=land[1:,:]!=land[:-1,:]
    out=[]; ee=e.astype(np.float32).copy(); ee[:456]=0; ee[-456:]=0   # within 50 degrees of the equator
    for k in range(n):
        ww,hh=int(46/360*4096),int(29/180*2048)
        ii=np.cumsum(np.cumsum(np.pad(np.concatenate([ee,ee[:,:ww]],1),((1,0),(1,0))),0),1)
        sc=ii[hh:,ww:]-ii[:-hh,ww:]-ii[hh:,:-ww]+ii[:-hh,:-ww]; y,x=np.unravel_index(sc.argmax(),sc.shape)
        out.append((((x+ww/2)%4096)/4096*360-180, 90-(y+hh/2)/2048*180)); ee[max(0,y-hh):y+2*hh, :]*=1; 
        xs=np.arange(x-ww,x+2*ww)%4096; ee[max(0,y-hh):y+2*hh][:,xs]=0
    return out
names=sys.argv[2:]; f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
rows=[]
for nm in names:
    h=load(nm)
    regs=[(117,6),(17,38)] if nm in ('earth','e-j1') else busiest(h)
    row=Image.new('RGB',(1366,683+430+40),(14,17,23)); d=ImageDraw.Draw(row)
    d.text((8,8),('The Earth' if nm=='earth' else 'The Earth blurred to the foundation, then our relief' if nm=='e-j1' else 'Invented planet (%s)'%nm)+': whole world, and its two busiest coasts (each 5,000 km across)',fill=(235,235,235),font=f)
    row.paste(world(h),(0,40)); row.paste(crop(h,*regs[0]),(0,40+683)); row.paste(crop(h,*regs[1]),(683,40+683)); rows.append(row)
out=Image.new('RGB',(1366,sum(r.size[1] for r in rows))); y=0
for r in rows: out.paste(r,(0,y)); y+=r.size[1]
out.save(S+'/f1/plain-%s.png'%'-'.join(names)); print(out.size)
