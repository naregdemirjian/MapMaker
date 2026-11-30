import sys, time, json, math, numpy as np, torch
sys.path.insert(0,'/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp')
from model import *
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp'
steps=int(sys.argv[1]); B=int(sys.argv[2]); C=int(sys.argv[3]); tag=sys.argv[4] if len(sys.argv)>4 else 'run'
torch.set_num_threads(4); torch.manual_seed(1); rng=np.random.default_rng(1)
d=np.load(f'{S}/data.npz'); g=json.load(open(f'{S}/grid.json')); W,HM,YMAX=g['W'],g['HM'],g['YMAX']
h=d['earth']; lo=d['earth_lo']; cl=d['coslat']
t=tfwd(h).astype(np.float32); c=tfwd(lo).astype(np.float32); r=t-c
RS=float(2*r.std()); json.dump({'RS':RS},open(f'{S}/norm.json','w')); print('residual std',r.std(),'scale',RS,flush=True)
x_all=(r/RS).astype(np.float32); cos_all=np.repeat(cl[:,None],W,1).astype(np.float32)
# the places kept out of the training, to test on: East Asia (115-150 E, 20-50 N), the Caribbean and Central America (95-58 W, 5-30 N)
def row(latdeg): return (YMAX-math.log(math.tan(math.pi/4+math.radians(latdeg)/2)))/(2*math.pi/W)
def col(londeg): return (londeg+180)/360*W
HOLD=[(col(115),col(150),row(50),row(20)),(col(-95),col(-58),row(30),row(5))]
json.dump({'HOLD':HOLD},open(f'{S}/hold.json','w'))
land=(h>0).astype(np.float32)
# integral image of land for the crops' land share
I=np.zeros((HM+1,W+C+1),np.float64); lp=np.concatenate([land,land[:,:C]],1); I[1:,1:]=lp.cumsum(0).cumsum(1)
def crop():
    while True:
        y=int(rng.integers(0,HM-C)); x=int(rng.integers(0,W))
        if any((x+C>a and x<b and y+C>t0 and y<t1) or (x+C-W>a and x-W<b and y+C>t0 and y<t1) for a,b,t0,t1 in HOLD): continue
        share=(I[y+C,x+C]-I[y,x+C]-I[y+C,x]+I[y,x])/(C*C)
        if share<0.03 and rng.random()<0.85: continue
        xs=(np.arange(x,x+C)%W)
        a=np.stack([x_all[y:y+C][:,xs],c[y:y+C][:,xs],cos_all[y:y+C][:,xs]])
        k=int(rng.integers(0,4)); a=np.rot90(a,k,(1,2))
        if rng.random()<0.5: a=a[:,:,::-1]
        return np.ascontiguousarray(a)
BASE=int(sys.argv[5]) if len(sys.argv)>5 else 32
net=UNet(base=BASE); ema=UNet(base=BASE); ema.load_state_dict(net.state_dict()); print('parameters',sum(p.numel() for p in net.parameters()),flush=True)
opt=torch.optim.AdamW(net.parameters(),lr=5e-4,betas=(0.9,0.99),weight_decay=0.0)
import os
start=1; run=0.0
if os.path.exists(f'{S}/{tag}-state.pt'):
    st=torch.load(f'{S}/{tag}-state.pt'); net.load_state_dict(st['net']); ema.load_state_dict(st['ema']); opt.load_state_dict(st['opt']); start=st['it']+1; run=st['run']; rng=np.random.default_rng(1000+start); print('resumed at',start,flush=True)
t0=time.time()
for it in range(start,steps+1):
    lr=5e-4*min(1,it/300)*(0.5*(1+math.cos(math.pi*min(1,it/steps)))*0.9+0.1)
    for gq in opt.param_groups: gq['lr']=lr
    b=torch.from_numpy(np.stack([crop() for _ in range(B)])); x0=b[:,:1]; cond=b[:,1:]
    sig=torch.exp(torch.randn(B)*1.2-1.2); n=torch.randn_like(x0)*sig.view(-1,1,1,1)
    D=denoise(net,x0+n,sig,cond); w=(sig**2+SIGMA_DATA**2)/(sig*SIGMA_DATA)**2
    loss=(w.view(-1,1,1,1)*(D-x0)**2).mean(); opt.zero_grad(set_to_none=True); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(),1.0); opt.step()
    with torch.no_grad():
        dk=min(0.999,(1+it)/(10+it))
        for pe,pn in zip(ema.parameters(),net.parameters()): pe.mul_(dk).add_(pn.detach(),alpha=1-dk)
    run=0.98*run+0.02*loss.item() if it>1 else loss.item()
    if it%50==0 or it==5: print(f'{it} loss {run:.4f} lr {lr:.2e} {(time.time()-t0)/(it-start+1):.2f} s/step',flush=True)
    if it%500==0 or it==steps:
        torch.save({'net':net.state_dict(),'ema':ema.state_dict(),'opt':opt.state_dict(),'it':it,'run':run,'base':BASE},f'{S}/{tag}-state.tmp'); os.replace(f'{S}/{tag}-state.tmp',f'{S}/{tag}-state.pt')
    if it%2000==0 or it==steps: torch.save({'ema':ema.state_dict(),'it':it,'base':BASE},f'{S}/{tag}-ema-{it}.pt')
