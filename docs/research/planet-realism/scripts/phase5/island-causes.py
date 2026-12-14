# The Earth's islands (300 km2 to 1 million km2, at 10 km) and its coast's wrinkle by what stands behind them:
# under the last ice age's ice (rough boxes), in a belt where plates close or the crust is crushed (within 600 km of
# Bird's trenches and collisions, or inside one of his wide zones, the "orogens"), by another boundary (rifts, sliding
# faults, ridges; within 600 km), or by none of these. The same for another world's heights on the Earth's map
# (the Earth through our relief).
#   python island-causes.py <earth-4096.f32> <steps.json> <PB2002_orogens.json> [name=heights.i16 ...]
import numpy as np, sys, json
from scipy import ndimage
from scipy.spatial import cKDTree
W,H=4096,2048; R=6371.0
lat=(np.pi/2-(np.arange(H)+0.5)*np.pi/H); lon=(np.arange(W)+0.5)/W*2*np.pi-np.pi; px=(2*np.pi*R/W)*(np.pi*R/H)*np.cos(lat)
def xyz(lo,la): return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
steps=json.load(open(sys.argv[2])); close=[]; other=[]
for f in steps['features']:
    c=f['properties']['STEPCLASS']; pts=[xyz(np.radians(a),np.radians(b)) for a,b in f['geometry']['coordinates']]
    (close if c in ('SUB','OCB','CCB') else other).extend(pts)
close=cKDTree(np.array(close)); other=cKDTree(np.array(other))
oro=[np.array(f['geometry']['coordinates'][0]) for f in json.load(open(sys.argv[3]))['features']]
def inside(poly,x,y):
    # Points in a polygon (even-odd rule).
    r=np.zeros(x.shape,bool); x1,y1=poly[:-1,0],poly[:-1,1]; x2,y2=poly[1:,0],poly[1:,1]
    for a,b,c,d in zip(x1,y1,x2,y2):
        if b==d: continue
        r^=((b>y)!=(d>y))&(x<(c-a)*(y-b)/(d-b)+a)
    return r
def iced(lo,la):
    # Rough boxes of the last ice age's ice sheets (degrees).
    return ((lo>-140)&(lo<-50)&(la>=40.5))|((lo>-170)&(lo<=-140)&(la>=54)&(la<=62))|((lo>=-75)&(lo<-10)&(la>=59))| \
           ((lo>=-12)&(lo<40)&(la>=52))|((lo>=40)&(lo<110)&(la>=66))|((lo>-80)&(lo<-62)&(la<=-41))|(la<=-48)|((lo>165)&(lo<175)&(la<=-43.5))
def cause(lo,la):
    # lo, la in degrees (arrays) -> 0 ice, 1 closing belt or wide zone, 2 another boundary, 3 none
    p=xyz(np.radians(lo),np.radians(la)); km=lambda t: 2*np.arcsin(np.clip(t.query(p)[0]/2,0,1))*R
    inoro=np.zeros(lo.shape,bool)
    for o in oro: inoro|=inside(o,lo,la)
    k=np.full(lo.shape,3); k[km(other)<600]=2; k[(km(close)<600)|inoro]=1; k[iced(lo,la)]=0
    return k
names=['under the ice age\'s ice','closing belt or wide zone','another boundary','none of these']
def islands(h):
    land=h>0; lab,n=ndimage.label(land); idx=np.arange(1,n+1)
    area=ndimage.sum(np.broadcast_to(px[:,None],land.shape),lab,index=idx)
    com=ndimage.center_of_mass(land,lab,index=idx); rows=np.array([c[0] for c in com]); cols=np.array([c[1] for c in com])
    shal=h>-200; slab,m=ndimage.label(shal); plat=ndimage.maximum(slab,lab,index=idx).astype(int); great=set(plat[area>=1e6])
    isl=(area>=300)&(area<1e6); la=90-(rows+0.5)*180/H; lo=(cols+0.5)/W*360-180
    k=cause(lo,la); onshelf=np.array([p in great for p in plat])
    out=[]
    for c in range(4):
        m=isl&(k==c); out.append((int(m.sum()),int((m&onshelf).sum()),int((m&(area<5000)).sum()),int((m&(area>=5000)).sum())))
    return out
def coast(h):
    # Boxes of 5 degrees that hold coast, to 70 degrees: the coast's length at 10 km over its length at 80 km, by cause.
    land=(h>0).astype(np.float32)
    def length(a):
        e1=(a[:,1:]!=a[:,:-1]); e2=(a[1:,:]!=a[:-1,:]); return e1,e2
    f=8; small=land.reshape(H//f,f,W//f,f).mean((1,3))>0.5
    out={c:[] for c in range(4)}; B=int(5/180*H)
    e1,e2=length(land>0.5); s1,s2=length(small)
    dy=np.pi*R/H
    for r0 in range(int(20/180*H),int(160/180*H),B):
        dx=2*np.pi*R/W*np.cos(lat[r0+B//2])
        for c0 in range(0,W,B):
            fine=e1[r0:r0+B,c0:c0+B].sum()*dy+e2[r0:r0+B,c0:c0+B].sum()*dx
            r8,c8,b8=r0//f,c0//f,B//f
            coarse=(s1[r8:r8+b8,c8:c8+b8].sum()*dy+s2[r8:r8+b8,c8:c8+b8].sum()*dx)*f
            if coarse<300: continue
            la=np.array([90-(r0+B/2)*180/H]); lo=np.array([(c0+B/2)/W*360-180]); out[int(cause(lo,la)[0])].append(fine/coarse)
    return {c:(len(v),float(np.median(v)) if v else float('nan')) for c,v in out.items()}
def show(name,h):
    print(name); I=islands(h); C=coast(h); tot=sum(i[0] for i in I)
    print('  | cause | islands | on a great land\'s shelf | under 5,000 km2 | larger | coast boxes | their wrinkle (middle) |')
    for c in range(4): print(f'  | {names[c]} | {I[c][0]} ({100*I[c][0]/tot:.0f} %) | {I[c][1]} | {I[c][2]} | {I[c][3]} | {C[c][0]} | {C[c][1]:.2f} |')
show('The real Earth',np.fromfile(sys.argv[1],dtype=np.float32).reshape(H,W))
for a in sys.argv[4:]:
    name,f=a.split('='); show(name,np.fromfile(f,dtype=np.int16).astype(np.float32).reshape(H,W))
