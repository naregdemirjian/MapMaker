# Scratch (blueprint, experiment "learned shapes", second form): the same network, given also what a plate history
# knows (how near each place is to a trench, a collision belt, a ridge or rift, a transform), started from the first
# form's weights; a quarter of the time those four maps are withheld, so it can be asked with and without them.
import sys, time, json, math, os, numpy as np, torch
sys.path.insert(0,'/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp')
from model import *
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp'
steps=int(sys.argv[1]); B=int(sys.argv[2]); C=int(sys.argv[3]); tag=sys.argv[4]; warm=sys.argv[5] if len(sys.argv)>5 else ''
torch.set_num_threads(4); torch.manual_seed(2); rng=np.random.default_rng(2)
d=np.load(f'{S}/data.npz'); g=json.load(open(f'{S}/grid.json')); W,HM,YMAX=g['W'],g['HM'],g['YMAX']
h=d['earth']; lo=d['earth_lo']; cl=d['coslat']; FE=np.load(f'{S}/feat.npz')['earth']
t=tfwd(h).astype(np.float32); c=tfwd(lo).astype(np.float32); RS=json.load(open(f'{S}/norm.json'))['RS']
x_all=((t-c)/RS).astype(np.float32); cos_all=np.repeat(cl[:,None],W,1).astype(np.float32)
HOLD=json.load(open(f'{S}/hold.json'))['HOLD']
land=(h>0).astype(np.float32); I=np.zeros((HM+1,W+C+1),np.float64); I[1:,1:]=np.concatenate([land,land[:,:C]],1).cumsum(0).cumsum(1)
NF=FE.shape[0]
def crop():
    while True:
        y=int(rng.integers(0,HM-C)); x=int(rng.integers(0,W))
        if any((x+C>a and x<b and y+C>t0 and y<t1) or (x+C-W>a and x-W<b and y+C>t0 and y<t1) for a,b,t0,t1 in HOLD): continue
        share=(I[y+C,x+C]-I[y,x+C]-I[y+C,x]+I[y,x])/(C*C)
        if share<0.03 and rng.random()<0.85: continue
        xs=(np.arange(x,x+C)%W); f=FE[:,y:y+C][:,:,xs]
        if rng.random()<0.25: f=np.zeros_like(f)
        a=np.concatenate([np.stack([x_all[y:y+C][:,xs],c[y:y+C][:,xs],cos_all[y:y+C][:,xs]]),f])
        k=int(rng.integers(0,4)); a=np.rot90(a,k,(1,2))
        if rng.random()<0.5: a=a[:,:,::-1]
        return np.ascontiguousarray(a)
BASE=32; net=UNet(cin=3+NF,base=BASE); ema=UNet(cin=3+NF,base=BASE); start=1; run=0.0
opt=torch.optim.AdamW(net.parameters(),lr=4e-4,betas=(0.9,0.99),weight_decay=0.0)
if os.path.exists(f'{S}/{tag}-state.pt'):
    st=torch.load(f'{S}/{tag}-state.pt'); net.load_state_dict(st['net']); ema.load_state_dict(st['ema']); opt.load_state_dict(st['opt']); start=st['it']+1; run=st['run']; rng=np.random.default_rng(2000+start); print('resumed at',start,flush=True)
elif warm:
    st=torch.load(warm)
    for model,key in ((net,'net'),(ema,'ema')):
        sd=st[key]; w=sd['inp.weight']; nw=torch.zeros(w.shape[0],(3+NF)*4,3,3); nw[:,:w.shape[1]]=w; sd=dict(sd); sd['inp.weight']=nw; model.load_state_dict(sd)
    print('started from',warm,'at its step',st['it'],flush=True)
else: ema.load_state_dict(net.state_dict())
print('parameters',sum(p.numel() for p in net.parameters()),flush=True)
t0=time.time()
for it in range(start,steps+1):
    lr=4e-4*min(1,it/200)*(0.5*(1+math.cos(math.pi*min(1,it/steps)))*0.9+0.1)
    for gq in opt.param_groups: gq['lr']=lr
    b=torch.from_numpy(np.stack([crop() for _ in range(B)])); x0=b[:,:1]; cond=b[:,1:]
    sig=torch.exp(torch.randn(B)*1.2-1.2); n=torch.randn_like(x0)*sig.view(-1,1,1,1)
    D=denoise(net,x0+n,sig,cond); w=(sig**2+SIGMA_DATA**2)/(sig*SIGMA_DATA)**2
    loss=(w.view(-1,1,1,1)*(D-x0)**2).mean(); opt.zero_grad(set_to_none=True); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(),1.0); opt.step()
    with torch.no_grad():
        dk=0.999
        for pe,pn in zip(ema.parameters(),net.parameters()): pe.mul_(dk).add_(pn.detach(),alpha=1-dk)
    run=0.98*run+0.02*loss.item() if run>0 else loss.item()
    if it%50==0 or it==start+4: print(f'{it} loss {run:.4f} lr {lr:.2e} {(time.time()-t0)/(it-start+1):.2f} s/step',flush=True)
    if it%500==0 or it==steps:
        torch.save({'net':net.state_dict(),'ema':ema.state_dict(),'opt':opt.state_dict(),'it':it,'run':run,'base':BASE,'cin':3+NF},f'{S}/{tag}-state.tmp'); os.replace(f'{S}/{tag}-state.tmp',f'{S}/{tag}-state.pt')
    if it%2000==0 or it==steps: torch.save({'ema':ema.state_dict(),'it':it,'base':BASE,'cin':3+NF},f'{S}/{tag}-ema-{it}.pt')
