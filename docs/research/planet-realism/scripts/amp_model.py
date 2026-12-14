# Scratch (blueprint, experiment "learned shapes"): a small denoising network (a U-Net, no attention, every layer
# local so a whole map can be made in pieces that agree) and the EDM way of training and sampling a diffusion model
# (Karras and others 2022). It learns, from the Earth, what the land's finer shapes look like given its heights
# smoothed to the foundation's scale; then it is asked for the finer shapes of other smoothed heights.
import math, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
TS=40.0
def tfwd(h): return np.sign(h)*np.sqrt(np.abs(h))/TS            # metres -> the scale the model works in (fine near sea level)
def tinv(t): return np.sign(t)*(t*TS)**2
SIGMA_DATA=0.5
class PN(nn.Module):                                              # each pixel's channels normalised (no statistics over the picture)
    def __init__(s,c): super().__init__(); s.g=nn.Parameter(torch.ones(1,c,1,1)); s.b=nn.Parameter(torch.zeros(1,c,1,1))
    def forward(s,x): m=x.mean(1,keepdim=True); v=x.var(1,keepdim=True,unbiased=False); return (x-m)/torch.sqrt(v+1e-5)*s.g+s.b
class Res(nn.Module):
    def __init__(s,ci,co,te):
        super().__init__(); s.n1=PN(ci); s.c1=nn.Conv2d(ci,co,3,padding=1); s.t=nn.Linear(te,2*co); s.n2=PN(co); s.c2=nn.Conv2d(co,co,3,padding=1)
        nn.init.zeros_(s.c2.weight); nn.init.zeros_(s.c2.bias); s.sk=nn.Conv2d(ci,co,1) if ci!=co else nn.Identity()
    def forward(s,x,e):
        h=s.c1(F.silu(s.n1(x))); a,b=s.t(e)[:,:,None,None].chunk(2,1); h=s.n2(h)*(1+a)+b
        return s.sk(x)+s.c2(F.silu(h))
class UNet(nn.Module):
    def __init__(s,cin=3,base=32,mult=(1,2,4),nres=2,te=128,ps=2):
        super().__init__(); s.te=te; s.ps=ps; s.emb=nn.Sequential(nn.Linear(64,te),nn.SiLU(),nn.Linear(te,te))
        s.register_buffer('freq',torch.exp(torch.linspace(math.log(0.5),math.log(50),32)))
        s.inp=nn.Conv2d(cin*ps*ps,base,3,padding=1); ch=[base*m for m in mult]; s.down=nn.ModuleList(); s.pool=nn.ModuleList(); c=base; skips=[]
        for i,co in enumerate(ch):
            blk=nn.ModuleList([Res(c if k==0 else co,co,te) for k in range(nres)]); s.down.append(blk); c=co; skips.append(co)
            s.pool.append(nn.Conv2d(co,co,3,stride=2,padding=1) if i<len(ch)-1 else nn.Identity())
        s.mid=nn.ModuleList([Res(c,c,te),Res(c,c,te)]); s.up=nn.ModuleList(); s.upc=nn.ModuleList()
        for i in reversed(range(len(ch))):
            co=ch[i]; s.up.append(nn.ModuleList([Res((c+skips[i]) if k==0 else co,co,te) for k in range(nres)])); c=co
            s.upc.append(nn.Conv2d(co,co,3,padding=1) if i>0 else nn.Identity())
        s.outn=PN(c); s.out=nn.Conv2d(c,ps*ps,3,padding=1); nn.init.zeros_(s.out.weight); nn.init.zeros_(s.out.bias)
    def forward(s,x,cn):
        a=cn[:,None]*s.freq[None]*2*math.pi; e=s.emb(torch.cat([a.sin(),a.cos()],1)); h=s.inp(F.pixel_unshuffle(x,s.ps) if s.ps>1 else x); sk=[]
        for i,blk in enumerate(s.down):
            for r in blk: h=r(h,e)
            sk.append(h); h=s.pool[i](h)
        for r in s.mid: h=r(h,e)
        for j,blk in enumerate(s.up):
            i=len(s.down)-1-j; z=sk[i]
            if h.shape[-2:]!=z.shape[-2:]: h=F.interpolate(h,size=z.shape[-2:],mode='nearest')
            h=torch.cat([h,z],1)
            for r in blk: h=r(h,e)
            if i>0: h=s.upc[j](F.interpolate(h,scale_factor=2.0,mode='nearest'))
        h=s.out(F.silu(s.outn(h))); return F.pixel_shuffle(h,s.ps) if s.ps>1 else h
def denoise(net,x,sigma,cond):
    # the EDM preconditioning: the network sees unit-size inputs and predicts a unit-size mix of signal and noise
    s=sigma.view(-1,1,1,1); cin=1/torch.sqrt(s*s+SIGMA_DATA**2); cskip=SIGMA_DATA**2/(s*s+SIGMA_DATA**2); cout=s*SIGMA_DATA/torch.sqrt(s*s+SIGMA_DATA**2)
    return cskip*x+cout*net(torch.cat([cin*x,cond],1),torch.log(sigma)/4)
def sigmas(n,smin=0.002,smax=80.0,rho=7.0):
    i=torch.arange(n,dtype=torch.float64); t=(smax**(1/rho)+i/(n-1)*(smin**(1/rho)-smax**(1/rho)))**rho
    return torch.cat([t,torch.zeros(1,dtype=torch.float64)]).float()
