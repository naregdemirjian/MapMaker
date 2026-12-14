# (D333) Pictures of the sea round a world's active plumes (500 km across each), reliefs of the same foundation one
# above the other: land by height (green to brown to white at 3,000 m), sea by depth, the hotspot volcanoes' places
# on the plume's track as dots (white: under 3.5 Myr old; black: older).
#   python hot-crops.py <points.json> <out.jpg> name=heights.i16 [name=heights.i16 ...] [-n how many]
import numpy as np, sys, json
from PIL import Image, ImageDraw
W,H=4096,2048; R=6371.0
P=json.load(open(sys.argv[1])); xyz=np.array(P['xyz']).reshape(-1,3); kind=np.array(P['kind']); age=np.array(P['age'])
xyz=xyz[kind==2]; age=age[kind==2]
args=sys.argv[3:]; N=6
if '-n' in args: N=int(args[args.index('-n')+1]); args=args[:args.index('-n')]
sets=[a.split('=') for a in args]; maps=[np.fromfile(f,np.int16).reshape(H,W).astype(np.float32) for _,f in sets]
la=np.degrees(np.arcsin(xyz[:,2])); lo=np.degrees(np.arctan2(xyz[:,1],xyz[:,0]))
picked=[]
for i in np.argsort(age):
    if age[i]>=0.5 or abs(la[i])>60: continue
    r0=int((90-la[i])/180*H); c0=int((lo[i]+180)/360*W)
    if maps[0][max(0,r0-25):r0+25,np.arange(c0-25,c0+25)%W].mean()<-1500: picked.append(i)
    if len(picked)>=N: break
def ramp(v,stops):
    xs=[s[0] for s in stops]; out=np.zeros(v.shape+(3,))
    for k in range(3): out[...,k]=np.interp(v,xs,[s[1][k] for s in stops])
    return out
SEA=[(-5000,(11,42,85)),(-2500,(43,108,176)),(-200,(140,200,235)),(0,(170,220,245))]
LAND=[(0,(46,125,50)),(600,(201,194,122)),(1500,(141,110,99)),(3000,(255,255,255))]
S=260; half=2.25; pad=18
img=Image.new('RGB',(len(picked)*(S+4)+4,len(sets)*(S+pad+4)+4),(255,255,255)); dr=ImageDraw.Draw(img)
for k,i in enumerate(picked):
    kx=1/max(0.2,np.cos(np.radians(la[i])))
    rr=np.clip(((90-(la[i]+half-np.arange(S)/S*2*half))/180*H).astype(int),0,H-1); cc=(((lo[i]-half*kx+np.arange(S)/S*2*half*kx)+180)/360*W).astype(int)%W
    for s,(name,_) in enumerate(sets):
        m=maps[s][rr][:,cc]; rgb=np.where((m>0)[...,None],ramp(m,LAND),ramp(m,SEA)).astype(np.uint8)
        x0=4+k*(S+4); y0=4+s*(S+pad+4)+pad
        img.paste(Image.fromarray(rgb),(x0,y0))
        d=np.arccos(np.clip(xyz@xyz[i],-1,1))*R
        for j in np.where(d<420)[0]:
            px=x0+(((lo[j]-lo[i]+180)%360-180)/(2*half*kx)+0.5)*S; py=y0+(0.5-(la[j]-la[i])/(2*half))*S
            if x0<=px<x0+S and y0<=py<y0+S: dr.ellipse([px-2,py-2,px+2,py+2],fill=(255,255,255) if age[j]<3.5 else (0,0,0),outline=(0,0,0))
        land=m>0
        dr.text((x0+2,y0-pad+3),f'{name}: highest {m.max():.0f} m, land {land.mean()*(2*half*111.2)**2:.0f} km2',fill=(0,0,0))
img.save(sys.argv[2],quality=92)
