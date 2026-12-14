# Scratch (blueprint diagnosis): the test planet's relief against the Earth's, both as 2048 x 1024 grids of about 20 km:
# coast length by ruler (Richardson), land masses by size, relief by octave band, land near the sea, shelf width.
import numpy as np, json
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=2048,1024
lat=np.radians(90-(np.arange(H)+0.5)/H*180); cell=20015.0/H
def load(f): return np.fromfile(f,dtype=np.float32).reshape(H,W)
worlds={'Earth':load(f'{S}/p11/earth-height.f32'),'planet (5 km relief)':load(f'{S}/p14b/coast-3.f32')}
def block(a,f,fn=np.mean):
    h,w=a.shape; return fn(a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f),axis=(1,3))
def coast_len(land,f):
    # land mask coarsened by majority to cells f times larger; land-sea edges, each as long as its cell side
    l=block(land.astype(np.float32),f)>0.5 if f>1 else land
    hh=l.shape[0]; la=np.radians(90-(np.arange(hh)+0.5)/hh*180); c=cell*f
    ew=(l!=np.roll(l,-1,1)); ns=(l[:-1]!=l[1:])
    return float((ew*c).sum()+(ns*(c*np.cos((la[:-1]+la[1:])/2))[:,None]).sum())
def masses(land):
    from scipy import ndimage
    lab,n=ndimage.label(np.concatenate([land,land[:,:1]],axis=1))  # wrap handled roughly: join first column
    area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W))
    # union across the date line
    lab=lab[:,:W].copy(); 
    import collections
    par=list(range(n+1))
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for j in range(H):
        a,b=lab[j,0],lab[j,W-1]
        if a and b:
            ra,rb=find(a),find(b)
            if ra!=rb: par[ra]=rb
    roots=np.array([find(k) for k in range(n+1)])
    lab=roots[lab]
    areas=np.bincount(lab.ravel(),weights=area.ravel())[1:]; areas=areas[areas>0]
    return areas
out={}
for name,h in worlds.items():
    land=h>0; r={}
    area=(cell*cell*np.cos(lat))[:,None]*np.ones((1,W)); landarea=float(area[land].sum())
    r['land share %']=round(100*landarea/float(area.sum()),1)
    L={f*20:round(coast_len(land,f)/1e3,1) for f in (1,2,4,8,16)}
    r['coast length by ruler (thousand km)']=L
    xs=np.log(np.array(list(L.keys()),float)); ys=np.log(np.array(list(L.values()),float)); sl=np.polyfit(xs[:4],ys[:4],1)[0]
    r['fractal dimension (20-160 km)']=round(1-sl,3)
    a=masses(land)
    r['land masses']={f'>{t:g} km2':int((a>t).sum()) for t in (400,1e3,1e4,1e5,1e6)}
    # Korcak: N(>a) ~ a^-b between 1e3 and 1e5
    r['Korcak exponent b (1e3-1e5 km2)']=round(-(np.log((a>1e5).sum())-np.log((a>1e3).sum()))/(np.log(1e5)-np.log(1e3)),2)
    # relief by octave band over land, |lat|<60
    m=(np.abs(np.degrees(lat))<60)[:,None]&land
    bands={}
    prev=h
    for k in range(7):
        f=2**(k+1); c=block(h,f); up=np.repeat(np.repeat(c,f,0),f,1)
        f0=2**k; c0=block(h,f0) if f0>1 else h; up0=np.repeat(np.repeat(c0,f0,0),f0,1) if f0>1 else h
        d=(up0-up)[m]; bands[f'{20*f0}-{20*f} km']=round(float(np.sqrt((d*d).mean())),1)
    r['land relief by band (m, rms)']=bands
    # the same within 300 m of the sea's level (where coasts are decided)
    m2=(np.abs(np.degrees(lat))<60)[:,None]&(np.abs(h)<300)
    bands={}
    for k in range(6):
        f=2**(k+1); c=block(h,f); up=np.repeat(np.repeat(c,f,0),f,1)
        f0=2**k; c0=block(h,f0) if f0>1 else h; up0=np.repeat(np.repeat(c0,f0,0),f0,1) if f0>1 else h
        d=(up0-up)[m2]; bands[f'{20*f0}-{20*f} km']=round(float(np.sqrt((d*d).mean())),1)
    r['relief by band within 300 m of sea level (m, rms)']=bands
    # distance to the coast (km) by a distance transform in cells (rough: equirect cells, |lat|<60)
    from scipy import ndimage
    sub=slice(int(H*30/180),int(H*150/180))
    dl=ndimage.distance_transform_edt(land[sub])*cell; ds=ndimage.distance_transform_edt(~land[sub])*cell
    ll=land[sub]
    r['land within 50/100/200 km of the sea %']=[round(100*float((dl[ll]<=t).mean()),1) for t in (50,100,200)]
    r['median distance of land from the sea (km)']=round(float(np.median(dl[ll])),0)
    # shelf: sea shallower than 200 m, its share of the sea, and how far it reaches from land
    hs=h[sub]; shelf=(~ll)&(hs>-200)
    r['sea shallower than 200 m, % of sea']=round(100*float(shelf.sum())/float((~ll).sum()),1)
    r['shelf reach from land (km): 10/50/90 centile']=[round(float(np.percentile(ds[shelf],q)),0) for q in (10,50,90)]
    # hypsometry
    r['land height centiles (m) 10/50/90/99']=[round(float(np.percentile(h[land],q)),0) for q in (10,50,90,99)]
    r['land under 200 m %']=round(100*float((h[land]<200).mean()),1)
    r['sea depth centiles (m) 10/50/90']=[round(float(np.percentile(h[~land],q)),0) for q in (10,50,90)]
    out[name]=r
print(json.dumps(out,indent=1))
json.dump(out,open(f'{S}/bp/diag1.json','w'),indent=1)
