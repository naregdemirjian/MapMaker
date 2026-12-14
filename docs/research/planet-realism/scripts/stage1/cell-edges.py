# Stage 1b: can the foundation's cell edges be found in the planet's colour picture? The colour's step across pixel
# pairs that straddle two foundation cells, against pairs inside a cell at the same places (the picture's land only).
import numpy as np, json, sys
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad'
W,H=4096,2048
rgba=np.fromfile(sys.argv[1]+'/planet-base-colour.rgba',dtype=np.uint8).reshape(H,W,4).astype(np.float32)
h=np.fromfile(sys.argv[1]+'/planet-base-heights.i16',dtype=np.int16).reshape(H,W)
cell=np.fromfile(S+'/s1b/cells'+(sys.argv[2] if len(sys.argv)>2 else '5')+'.i16',dtype=np.int16).reshape(H,W)
lat=90-(np.arange(H)+0.5)/H*180
def measure(mask_name, ok):
    out={}
    for ch,name in ((slice(0,3),'colour'),(slice(3,4),'frozen sea (alpha)')):
        v=rgba[...,ch]
        res=[]
        for ax in (0,1):
            d=np.abs(np.diff(v,axis=ax)).sum(-1)
            e=np.diff(cell,axis=ax)!=0
            m=(ok[1:,:]&ok[:-1,:]) if ax==0 else (ok[:,1:]&ok[:,:-1])
            res.append((d[m&e],d[m&~e]))
        on=np.concatenate([r[0] for r in res]); off=np.concatenate([r[1] for r in res])
        out[name]={'mean step across a cell edge':round(float(on.mean()),3),'inside a cell':round(float(off.mean()),3),'ratio':round(float(on.mean()/max(off.mean(),1e-9)),2),
                   'share of edge pairs with a step over 24':round(float((on>24).mean()),4),'inside':round(float((off>24).mean()),4)}
    return out
band=(np.abs(lat)<75)[:,None]
land=(h>0)&band; sea=(h<0)&band
print(json.dumps({'land (the relief\'s)':measure('land',land),'sea (the relief\'s)':measure('sea',sea),'all':measure('all',np.ones((H,W),bool))},indent=1))
