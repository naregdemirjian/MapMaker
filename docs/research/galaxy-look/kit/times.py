# Draft, working and finished: the same design made at three sizes, timed, drawn whole and close.  -> proof-5-draft-and-finished.jpg
import time, pickle, numpy as np, glx, r, kinds
from PIL import Image
from sheet import sheet
O='/home/user/MapMaker/docs/research/galaxy-look/'
rows=[('Draft',512,300_000,150_000),('Working',1024,1_500_000,1_000_000),('Finished',2048,6_000_000,None)]
tiles=[]; out=[]
for name,N,npar,ns in rows:
    if name=='Finished':
        G=r.load('G_mw.pkl'); tm=None
    else:
        kw=dict(kinds.K['mw']); kw['N']=N
        if ns: kw['nstars']=ns; kw['nold']=ns
        d=glx.design(**kw); t=time.time(); G=glx.make(d,log=lambda *a:None,nparc=npar); tm=time.time()-t
    t=time.time(); a=r.shot(G,35,30,26,W=958,H=559); tp=time.time()-t
    b=r.shot(G,0,30,9,target=(5.5,2.0,0),W=958,H=559)
    out.append((name,N,npar,tm,tp)); print(out[-1],flush=True)
    cap='%s: %s gas bits, maps %d across'%(name,format(npar,','),N)
    tiles+=[(Image.fromarray(a),cap,('made in %.0f s here; ' % tm if tm else 'made in about 100 s here; ')+'this picture %.0f s (processor only, no graphics card)'%tp),(Image.fromarray(b),name+', close','')]
sheet(O+'proof-5-draft-and-finished.jpg','Proof 5: draft, working and finished','The same design made with few, more and most gas bits. Times measured on this study\'s machine: 4 processor cores, no graphics card, the kit\'s slow language.',tiles,2,T=(958,559),cap=44)
