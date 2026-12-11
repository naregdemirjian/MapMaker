# Rules for steep ground's colour tried at the Earth test's pixels (D347).  rules.py <dump of the ground as it was before D347>
# (The dump: scripts/measure-ground.ts --variant rivers --dump <folder>, and beside it model.json: {colours: EARTH_COLOURS,
# bare: BARE_GROUND, plants: each biome's share of plants}. Written for the ground of D346, whose dump had 8 numbers a pixel.)
import numpy as np, json, sys, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../../..'))
from PIL import Image
D=sys.argv[1]; W,H=4096,2048
kinds=json.load(open(D+'/kinds.json')); M=json.load(open(D+'/model.json')); C=M['colours']; B=M['bare']
kd=np.fromfile(D+'/kind.u8',dtype=np.uint8); X=np.fromfile(D+'/inputs.f32',dtype=np.float32).reshape(H*W,8).astype(float); wild=np.fromfile(D+'/wild.u8',dtype=np.uint8)>0
g=np.fromfile(D+'/ground.rgb',dtype=np.uint8).reshape(H*W,3).astype(float)
ph=np.asarray(Image.open(ROOT+'/data/terrain/earth-photo-4096.webp').convert('RGB')).astype(float).reshape(H*W,3)
jj,ii=np.divmod(np.arange(H*W),W); lon=(ii+0.5)/W*360-180; lat=90-(jj+0.5)/H*180
idx=np.nonzero(wild&np.isfinite(X[:,0]))[0]; X=X[idx]; ph=ph[idx]; kd=kd[idx]; g=g[idx]; lon=lon[idx]; lat=lat[idx]; wt=np.cos(np.radians(lat)); sl=X[:,7]
fold=(((np.floor((lon+180)/12)+30*np.floor((lat+90)/12)).astype(np.int64)+1)*2654435761%2**32)%5
mean=np.array(C['mean']); spread=np.array(C['spread']); base=np.zeros((len(idx),3)); opn=np.zeros(len(idx))
for name,k in C['kinds'].items():
    m=kd==kinds.index(name)
    z=(X[m,:7]-mean)/spread-np.array(k['at']); v=np.array(k['colour'])+z@np.array(k['change']).reshape(7,3)
    base[m]=np.round(255*np.clip(v,k['lo'],k['hi'])); opn[m]=0 if name=='ice' else 1-M['plants'][name]
rows=B['slope']; rs=np.log(np.array([r['slope'] for r in rows])); rc=np.array([r['colour'] for r in rows],float); bm=np.array(B['mean'],float)
s=np.log(np.clip(sl,rows[0]['slope'],rows[-1]['slope'])); rowc=np.stack([np.interp(s,rs,rc[:,ch]) for ch in range(3)],1); sf=rowc/bm
sandy=np.clip((0.12-(10**X[:,2]-0.01))/0.08,0,1)[:,None]
sfs=np.where(sf>1,1+(sf-1)*sandy,sf); o=opn[:,None]
R={}
R['none']=base
R['now']=np.clip(base*(1+o*(sfs-1)),0,255)
# 1: steep ground shows bare rock of its own colour: as far as its slope darkens bare ground, towards the steepest rows' colour
t=np.clip((1-sf)/(1-sf[:, :].min(0)),0,1); pale=np.where(sf>1,1+(sf-1)*sandy,1)
R['to-rock']=np.clip(base*(1+o*(pale-1))+o*t*(rc[-1]-base),0,255)
# 2: each kind's steep ground as photographed (from the other four fifths of the Earth), mixed in by slope
tt=np.clip(np.log(np.clip(sl,1e-5,1)/0.006)/np.log(0.045/0.006),0,1)[:,None]; r2=np.array(base*(1+o*(pale-1)))
for k in np.unique(kd):
    for f in range(5):
        tr=(kd==k)&(fold!=f)&(sl>0.03); te=(kd==k)&(fold==f)
        if tr.sum()<200: continue
        r2[te]=r2[te]+tt[te]*((ph[tr]*wt[tr,None]).sum(0)/wt[tr].sum()-r2[te])
R['kind-steep']=r2
# 3: as now, but no darker than the steepest bare ground as photographed
R['floor']=np.maximum(R['now'],np.minimum(base,rc[-1]*0.8))
def score(c,m):
    e=((c[m]-ph[m])**2*wt[m,None]).sum(); return '%5.1f'%np.sqrt(e/(3*wt[m].sum()))
print('ground.rgb against now (kinds unmixed):',score(g,opn>=0),score(R['now'],opn>=0))
print('%-22s %8s '%('error of 255','pixels')+''.join('%-11s'%n for n in R))
def line(name,m):
    if m.sum()>500: print('%-22s %8d '%(name,m.sum())+''.join('%-11s'%score(c,m) for c in R.values()))
line('all open kinds',opn>0); line('open, steeper 0.012',(opn>0)&(sl>0.012)); line('all land',opn>=0); line('all, steeper 0.012',sl>0.012)
for k in np.unique(kd):
    if opn[kd==k].max()>0 or True: line(kinds[k],kd==k); line(kinds[k]+' >0.012',(kd==k)&(sl>0.012))
for nm,(x0,x1,y0,y1) in {'Tibet':(78,100,29,36),'Andes':(-72,-64,-28,-14),'Sahara':(-10,30,18,30),'W N America':(-122,-104,32,48),'Iran':(44,64,25,40),'Australia':(112,154,-39,-11)}.items():
    line(nm,(lon>x0)&(lon<x1)&(lat>y0)&(lat<y1))
print('\ndesert and steppe by warmest month, steeper than 0.03: photograph, then each rule')
for kn in ('desert','steppe'):
    for w0,w1 in ((10,16),(16,22),(22,28),(28,99)):
        m=(kd==kinds.index(kn))&(X[:,0]>=w0)&(X[:,0]<w1)&(sl>0.03)
        if m.sum()>300: print('%-7s %2d-%2d %6d  %-13s'%(kn,w0,w1,m.sum(),' '.join('%d'%v for v in ph[m].mean(0)))+''.join('%-9s %-13s'%(n,' '.join('%d'%v for v in c[m].mean(0))) for n,c in R.items() if n!='none'))
print('plants:',{k:v for k,v in M['plants'].items() if k in C['kinds']})
print('\nhow far towards its steep colour each kind is, by slope (least squares):')
r0=np.array(base*(1+o*(pale-1))); bands=[0,0.002,0.005,0.01,0.02,0.03,0.045,9]
for kn in ('desert','steppe','savanna','boreal','grassland','tundra','alpine','ice','polarDesert','temperateForest'):
    k=kinds.index(kn); st=(kd==k)&(sl>0.03)
    if st.sum()<300: continue
    sc=(ph[st]*wt[st,None]).sum(0)/wt[st].sum(); out=[]
    for a,b in zip(bands[:-1],bands[1:]):
        m=(kd==k)&(sl>=a)&(sl<b)
        if m.sum()<300: out.append('  .  '); continue
        d=sc-r0[m]; out.append('%5.2f'%(((ph[m]-r0[m])*d*wt[m,None]).sum()/((d*d)*wt[m,None]).sum()))
    print('%-16s steep %-12s pixels %6d  '%(kn,' '.join('%d'%v for v in sc),st.sum())+' '.join(out))
