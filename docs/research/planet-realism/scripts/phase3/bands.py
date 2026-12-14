# Land by height (north of 60 S... all latitudes under 60) from the 10 km heights of a set of worlds.
import sys, numpy as np
S=sys.argv[1]
def bands(h):
    H,W=h.shape; lat=(0.5-(np.arange(H)+.5)/H)*180; w=np.cos(np.radians(lat))[:,None]*np.ones((1,W)); ok=(np.abs(lat)<60)[:,None]&(h>0)
    tot=w[ok].sum(); f=lambda a,b: 100*w[ok&(h>=a)&(h<b)].sum()/tot
    return [f(0,200),f(200,500),f(500,1500),f(1500,2500),f(2500,99999)]
E=bands(np.fromfile(S+'/bp/earth-4096.f32',dtype='<f4').reshape(2048,4096))
print('Earth       under 200 / 200-500 / 500-1500 / 1500-2500 / over 2500: '+' '.join('%.1f'%x for x in E))
for pre in sys.argv[2:]:
    R=np.array([bands(np.fromfile(S+'/s2/%s%02d/heights.i16'%(pre,i),dtype='<i2').reshape(2048,4096).astype(np.float32)) for i in range(1,17)])
    print('%s (16)      '%pre+' '.join('%.1f'%x for x in np.median(R,0))+'   least-most over 1500: %.1f-%.1f'%((R[:,3]+R[:,4]).min(),(R[:,3]+R[:,4]).max()))
