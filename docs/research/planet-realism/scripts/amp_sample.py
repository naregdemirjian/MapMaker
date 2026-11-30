# Scratch (blueprint, experiment "learned shapes"): finer shapes asked of the trained model for a smoothed map, in
# pieces that agree (each piece worked out with a margin wider than the network sees, the same noise everywhere).
import sys, json, math, time, numpy as np, torch
sys.path.insert(0,'/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp')
from model import *
S='/tmp/claude-0/-home-user-MapMaker/5695c9bb-98d8-5b17-aa65-aa681d1083e8/scratchpad/amp'
torch.set_num_threads(int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 4)
def load(ck):
    st=torch.load(ck,map_location='cpu'); net=UNet(cin=st.get('cin',3),base=st.get('base',32)); net.load_state_dict(st['ema']); net.eval(); return net,st['it']
@torch.no_grad()
def apply_tiled(net,x,sig,cond,wrap,tile=384,halo=64):
    # the denoiser over a large picture: tiles with a halo, the centre kept (the network is local, so pieces agree)
    _,_,Hh,Ww=x.shape; out=torch.empty_like(x)
    for y0 in range(0,Hh,tile):
        for x0 in range(0,Ww,tile):
            y1=min(Hh,y0+tile); x1=min(Ww,x0+tile)
            ya=max(0,y0-halo); yb=min(Hh,y1+halo)
            if wrap:
                idx=torch.arange(x0-halo,x1+halo)%Ww; xin=x[:,:,ya:yb][:,:,:,idx]; cin=cond[:,:,ya:yb][:,:,:,idx]; lx=halo
            else:
                xa=max(0,x0-halo); xb=min(Ww,x1+halo); xin=x[:,:,ya:yb,xa:xb]; cin=cond[:,:,ya:yb,xa:xb]; lx=x0-xa
            # sizes to a multiple of 8 (three halvings and the 2x2 packing)
            ph=(-xin.shape[2])%8; pw=(-xin.shape[3])%8
            if ph or pw: xin=torch.nn.functional.pad(xin,(0,pw,0,ph),mode='replicate'); cin=torch.nn.functional.pad(cin,(0,pw,0,ph),mode='replicate')
            d=denoise(net,xin,sig.expand(xin.shape[0]),cin)
            out[:,:,y0:y1,x0:x1]=d[:,:,y0-ya:y0-ya+(y1-y0),lx:lx+(x1-x0)]
    return out
@torch.no_grad()
def sample(net,c_t,cos,seed,steps=20,wrap=True,log=None,feats=None):
    # c_t: the smoothed heights on the model's scale (H, W); cos: cos(latitude) per row or per pixel. Returns heights (m).
    RS=json.load(open(f'{S}/norm.json'))['RS']; Hh,Ww=c_t.shape
    cosm=np.broadcast_to(cos if cos.ndim==2 else cos[:,None],(Hh,Ww))
    cond=torch.from_numpy(np.concatenate([np.stack([c_t,cosm]),feats] if feats is not None else [np.stack([c_t,cosm])]).astype(np.float32))[None]
    g=torch.Generator().manual_seed(seed); sg=sigmas(steps); x=torch.randn(1,1,Hh,Ww,generator=g)*sg[0]
    for i in range(steps):
        t0=time.time(); d=apply_tiled(net,x,sg[i:i+1],cond,wrap); dx=(x-d)/sg[i]
        if sg[i+1]>0 and i<steps-1:
            # Heun's correction on the later, finer steps only (where it matters most for the detail)
            xe=x+dx*(sg[i+1]-sg[i])
            if i>=steps//2:
                d2=apply_tiled(net,xe,sg[i+1:i+2],cond,wrap); x=x+0.5*(dx+(xe-d2)/sg[i+1])*(sg[i+1]-sg[i])
            else: x=xe
        else: x=x+dx*(sg[i+1]-sg[i])
        if log: print(f'  step {i+1}/{steps} {time.time()-t0:.1f}s',flush=True)
    t=c_t+x[0,0].numpy()*RS
    return tinv(t).astype(np.float32)
