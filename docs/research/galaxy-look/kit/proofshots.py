# Draw every proof view of the six made galaxies at 1,916 x 1,118 into scratch out/proof/.  python3 proofshots.py [names]
import sys, os, time, r
from PIL import Image
H={'mw':34,'grand':30,'fleecy':30,'barring':30,'lens':15,'ragged':12}
V=[('top',0,30),('55',55,30),('75',75,30),('edge',90,30)]
os.makedirs(r.S+'proof',exist_ok=True)
for n in (sys.argv[1:] or list(H)):
    G=r.load('G_%s.pkl'%n)
    for tag,incl,az in V:
        t=time.time(); im=r.shot(G,incl,az,H[n])
        Image.fromarray(im).save(r.S+'proof/%s_%s.jpg'%(n,tag),quality=93); print(n,tag,round(time.time()-t),flush=True)
    if n=='mw':
        for tag,incl,az,h,tg in [('close_top',0,30,9,(5.5,2.0,0)),('close_55',55,30,9,(5.5,2.0,0)),('close_arm',35,60,4.5,(6.5,-1.5,0))]:
            im=r.shot(G,incl,az,h,target=tg); Image.fromarray(im).save(r.S+'proof/mw_%s.jpg'%tag,quality=93); print(n,tag,flush=True)
