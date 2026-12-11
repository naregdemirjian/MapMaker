# The Earth test's ground against the photograph by kind of land, warmth and steepness (D347).  bykind.py <bench> <dump> [kinds...]
import numpy as np, json, sys, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../../..'))
from PIL import Image
B,D=sys.argv[1],sys.argv[2]; W,H=4096,2048
kinds=json.load(open(D+'/kinds.json')); want=sys.argv[3:] or ['desert','steppe','alpine']
g=np.fromfile(D+'/ground.rgb',dtype=np.uint8).reshape(H,W,3).astype(float); kd=np.fromfile(D+'/kind.u8',dtype=np.uint8).reshape(H,W)
warm=np.fromfile(D+'/warmest.f32',dtype=np.float32).reshape(H,W); wild=np.fromfile(D+'/wild.u8',dtype=np.uint8).reshape(H,W)>0
ph=np.asarray(Image.open(ROOT+'/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(float)
h=np.fromfile(B+'/bp/earth-4096.f32',dtype=np.float32).reshape(H,W)
lat=90-(np.arange(H)+0.5)/H*180; dy=np.pi*6371e3/H; dx=dy*np.maximum(0.05,np.cos(np.radians(lat)))[:,None]
sl=np.zeros_like(h); 
for a,b in ((0,1),(1,0),(1,1),(1,-1)):
    d=np.hypot(a*dy,b*dx); sl+=np.abs(np.roll(np.roll(h,-a,0),-b,1)-h)/d+np.abs(np.roll(np.roll(h,a,0),b,1)-h)/d
sl/=8
print('%-9s %-12s %-12s %7s  %-14s %-14s %s'%('kind','warmest','slope','pixels','photograph','ground','error'))
for k in want:
    mk=wild&(kd==kinds.index(k))
    for w0,w1 in ((-99,10),(10,16),(16,22),(22,28),(28,99)):
        for s0,s1 in ((0,0.003),(0.003,0.012),(0.012,0.03),(0.03,9)):
            m=mk&(warm>=w0)&(warm<w1)&(sl>=s0)&(sl<s1); n=int(m.sum())
            if n<300: continue
            p=ph[m].mean(0); q=g[m].mean(0); e=np.sqrt(((ph[m]-g[m])**2).mean())
            print('%-9s %-12s %-12s %7d  %-14s %-14s %.0f'%(k,'%d to %d'%(w0,w1),'%g to %g'%(s0,s1),n,' '.join('%d'%v for v in p),' '.join('%d'%v for v in q),e))
