# Scratch (blueprint, experiment "learned shapes", second form): what a plate history knows beside smoothed heights, as
# four maps for the Earth (Bird's 2003 plate boundaries) and for the test planet (its own boundary lines): how near
# each place is to a trench, to a collision belt, to a ridge or rift, to a transform (exp(-distance / 150 km)).
import json, numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
g=json.load(open(f'{S}/amp/grid.json')); W,HM,YMAX=g['W'],g['HM'],g['YMAX']; H=W//2; R=6371.0
def xyz(lon,lat):
    lo=np.radians(lon); la=np.radians(lat); return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
# a coarse grid of places (1024 x 512), distances worked out there and read smoothly onto the Mercator rows
w,h=1024,512; glon=-180+(np.arange(w)+0.5)*360/w; glat=90-(np.arange(h)+0.5)*180/h
P=xyz(*np.meshgrid(glon,glat)).reshape(-1,3)
dy=2*np.pi/W; ym=YMAX-(np.arange(HM)+0.5)*dy; phim=np.degrees(2*np.arctan(np.exp(ym))-np.pi/2)
rowf=(90-phim)/180*h-0.5; colf=(np.arange(W)+0.5)/W*w-0.5
def to_merc(a):
    j0=np.clip(np.floor(rowf).astype(int),0,h-2); t=(rowf-j0)[:,None]; b=a[j0]*(1-t)+a[j0+1]*t
    i0=np.floor(colf).astype(int); u=(colf-i0)[None,:]; return (b[:,i0%w]*(1-u)+b[:,(i0+1)%w]*u).astype(np.float32)
def fields(groups):
    out=[]
    for pts in groups:
        if len(pts)==0: out.append(np.zeros((HM,W),np.float32)); continue
        d,_=cKDTree(np.asarray(pts)).query(P,workers=2); km=2*R*np.arcsin(np.clip(d/2,0,1))
        out.append(to_merc(np.exp(-km/150.0).reshape(h,w)))
    return np.stack(out)
def dens(a,b,step_km=20.0):
    a=np.asarray(a,float); b=np.asarray(b,float); ang=np.arccos(np.clip((a*b).sum(),-1,1)); n=max(1,int(ang*R/step_km))
    t=np.linspace(0,1,n+1)[:,None]; p=a*(1-t)+b*t; return p/np.linalg.norm(p,axis=1,keepdims=True)
# the Earth: PB2002's steps by class
cls={'SUB':0,'OCB':0,'CCB':1,'OSR':2,'CRB':2,'OTF':3,'CTF':3}; ge=[[],[],[],[]]; km=[0,0,0,0]
for f in json.load(open(f'{S}/pb2002/steps.json'))['features']:
    k=cls.get(f['properties']['STEPCLASS']); 
    if k is None: continue
    c=np.asarray(f['geometry']['coordinates'],float); pts=xyz(c[:,0],c[:,1])
    for a,b in zip(pts[:-1],pts[1:]): ge[k].extend(dens(a,b))
    km[k]+=f['properties']['STEPLENGTH']
print('Earth boundary lengths (thousand km): trench',round(km[0]/1e3),'collision',round(km[1]/1e3),'ridge and rift',round(km[2]/1e3),'transform',round(km[3]/1e3))
FE=fields(ge)
# the planet: its own lines (kinds 1 ridge, 2 rift, 3 trench, 4 collision, 5 transform)
kmap={3:0,4:1,1:2,2:2,5:3}; gp=[[],[],[],[]]; kmp=[0,0,0,0]
J=json.load(open(f'{S}/p14b/features-4.json'))
for L in J['lines']:
    k=kmap[L['kind']]; pts=np.asarray(L['pts'],float)
    for a,b in zip(pts[:-1],pts[1:]):
        gp[k].extend(dens(a,b)); kmp[k]+=np.arccos(np.clip((a*b).sum(),-1,1))*R
print('planet boundary lengths (thousand km): trench',round(kmp[0]/1e3),'collision',round(kmp[1]/1e3),'ridge and rift',round(kmp[2]/1e3),'transform',round(kmp[3]/1e3))
FP=fields(gp)
np.savez_compressed(f'{S}/amp/feat.npz',earth=FE,planet=FP)
print('share of the map within 300 km of each, Earth:',[round(float((f>np.exp(-2)).mean()),3) for f in FE],' planet:',[round(float((f>np.exp(-2)).mean()),3) for f in FP])
# is this the planet whose map the app drew? its foundation's cell heights against the app's base, smoothed
d=np.load(f'{S}/amp/data.npz'); lo=d['planet_lo']; c=np.asarray(J['cells']['xyz'],float).reshape(-1,3); hc=np.asarray(J['cells']['height'],float)
lat=np.degrees(np.arcsin(c[:,2])); lon=np.degrees(np.arctan2(c[:,1],c[:,0])); ok=np.abs(lat)<65
y=np.log(np.tan(np.pi/4+np.radians(lat[ok])/2)); r=np.clip(((YMAX-y)/dy).astype(int),0,HM-1); cidx=((lon[ok]+180)/360*W).astype(int)%W
print('foundation cell heights against the app\'s smoothed map: correlation',round(float(np.corrcoef(hc[ok],lo[r,cidx])[0,1]),3),' land agreement',round(float(((hc[ok]>0)==(lo[r,cidx]>0)).mean()),3))
