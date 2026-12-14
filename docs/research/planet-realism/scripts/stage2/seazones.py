# Stage 2: the sea near trenches and collision belts (where the foundation is under the sea): how rough, how much land.
import numpy as np, json, sys, os
sys.argv=[sys.argv[0]]+sys.argv[1:]
exec(open(os.path.dirname(__file__)+'/islands.py').read().split('def masses')[0])
worlds={'truth':truth}
for a in sys.argv[3:]: n,f=a.split('=',1); worlds[n]=load(f)
mid=(np.abs(latd)<60)[:,None]&np.ones((1,W),bool)
zones=[('sea within 450 km of a trench, foundation over -1000',mid&(tlo<=0)&(tlo>-1000)&(dt<450)),('... -1000 to -2500',mid&(tlo<=-1000)&(tlo>-2500)&(dt<450)),('... under -2500',mid&(tlo<=-2500)&(dt<450)),
       ('sea within 300 km of a collision, over -1000',mid&(tlo<=0)&(tlo>-1000)&(dc<300)),('... under -1000',mid&(tlo<=-1000)&(dc<300)),
       ('other sea, foundation over -500',mid&(tlo<=0)&(tlo>-500)&(dt>=450)&(dc>=300)),('other sea, -500 to -2500',mid&(tlo<=-500)&(tlo>-2500)&(dt>=450)&(dc>=300)),('other sea, under -2500',mid&(tlo<=-2500)&(dt>=450)&(dc>=300))]
for name,m in zones:
    r=[name.ljust(52),f'{area[m].sum()/1e6:6.1f} Mkm2']
    for n,h in worlds.items():
        d=h-sphere_gauss(h,147.0)
        r.append(f'{n}: rms {np.sqrt((d[m]**2*area[m]).sum()/area[m].sum()):5.0f} land {100*(area[m]*(h[m]>0)).sum()/area[m].sum():5.2f}%')
    print('  '.join(r))
