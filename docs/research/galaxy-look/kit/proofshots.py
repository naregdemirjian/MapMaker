# Draw every proof view of the six made galaxies at 1,916 x 1,118 into scratch out/proof/.  python3 proofshots.py [names]
import sys, os, time, r
from PIL import Image
H={'mw':28,'grand':27,'fleecy':27,'barring':27,'lens':22,'ragged':14}
EX={'lens':0.8}
V=[('top',0,30),('55',55,30),('75',75,30),('edge',90,30)]
os.makedirs(r.S+'proof',exist_ok=True)
for n in ([a for a in sys.argv[1:] if a in H] or ([] if sys.argv[1:] else list(H))):
    G=r.load('G_%s.pkl'%n)
    for tag,incl,az in V:
        t=time.time(); im=r.shot(G,incl,az,H[n],dk=dict(ex=EX.get(n,1.6)))
        Image.fromarray(im).save(r.S+'proof/%s_%s.jpg'%(n,tag),quality=93); print(n,tag,round(time.time()-t),flush=True)
    if n=='mw':
        for tag,incl,az,h,tg in [('close_top',0,30,9,(5.5,2.0,0)),('close_55',55,30,9,(5.5,2.0,0)),('close_arm',35,60,4.5,(6.5,-1.5,0))]:
            im=r.shot(G,incl,az,h,target=tg); Image.fromarray(im).save(r.S+'proof/mw_%s.jpg'%tag,quality=93); print(n,tag,flush=True)
# the turn: one galaxy, the camera going round and over it
if not sys.argv[1:] or 'turn' in sys.argv:
    G=r.load('G_mw.pkl')
    for i,(incl,az) in enumerate([(20,0),(40,30),(55,60),(68,90),(78,120),(86,150),(90,180),(80,210)]):
        Image.fromarray(r.shot(G,incl,az,26,W=958,H=559)).save(r.S+'proof/turn_%d.jpg'%i,quality=93)
    print('turn done',flush=True)
