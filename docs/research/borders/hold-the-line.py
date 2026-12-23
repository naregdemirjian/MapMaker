#!/usr/bin/env python3
# A model of the next step behind a longer one (docs/research/borders/long-move.e2e.ts shows the software's own): today's
# rule beside "hold the line", on the peninsula of the pictures. Made by the parent session after step 6, for step 7.
#   python3 docs/research/borders/hold-the-line.py <folder>      writes hold-the-line.png there (needs numpy and Pillow)
# S(b): when the next one may set off at a place b of its border (the longer one's front has arrived, and its own date is
# there). d(p): how far p is from that border; v: its own speed (its depth in its own time).
#   today          T(p) = least over b of S(b) + dist(b, p) / v              it spreads from the first gap, round what is held
#   hold the line  T(p) = d(p) / v + greatest over b of S(b) - (dist(b, p) - d(p)) / w
# Land falls only after the land behind it: T grows along every way out from the border (no island), equals S(b) at the
# border itself and has no tears. w, how steeply the line may slope between a part that goes ahead and one that is held:
# half of v lets the free part keep its date; v or more drags it back. The greatest is one distance field more: with
# U(p) = least over b of dist(b, p) / w - S(b), a field from the border with its times turned round, T = d (1/v + 1/w) - U.
import sys
import numpy as np
from PIL import Image, ImageDraw
levels=[42.1,41.2,40.35,39.5,38.6,37.75]
def B(k,x): return levels[k]+0.3*np.sin(x*1.7+1.3*k)+0.15*np.sin(x*4.1+2.1*k)+0.06*np.sin(x*9.7+3.3*k)
R=0.05; xs=np.arange(-9.0,0.6,R); ys=np.arange(36.6,42.6,R); X,Y=np.meshgrid(xs,ys); C=np.cos(np.radians(40))
def pts(k,w=-9.0,e=0.6): x=np.arange(w,e,0.04); return np.stack([x,B(k,x)],1)
def dist(P,Q):  # P: grid points (n,2), Q: border points (m,2)
    out=np.empty((len(P),len(Q)),np.float32)
    for i in range(0,len(P),4000): d=P[i:i+4000,None,:]-Q[None,:,:]; out[i:i+4000]=np.hypot(d[...,0]*C,d[...,1])
    return out
G=np.stack([X.ravel(),Y.ravel()],1)
def field(mask,k0,w=-9.0,e=0.6): # distance from border k0 for the cells of a land, and its depth
    D=dist(G[mask],pts(k0,w,e)).min(1); return D, D.max()
def at(mask,D,Q): # value of a land's field at border points: from its nearest cell
    P=G[mask]; return D[dist(Q,P).argmin(1)]
def run(case):
    y=G[:,1]; x=G[:,0]
    if case=='bands':
        long_=(y<B(3,x))&(y>=B(4,x)); nxt=(y<B(4,x))&(y>=B(5,x)); D1,m1=field(long_,3); Q=pts(4); T1=8*at(long_,D1,Q)/m1; early=None
        moves=[(long_,8*D1/m1)]
    else:
        west=(y<B(1,x))&(y>=B(3,x))&(x<-4); east=(y<B(1,x))&(y>=B(3,x))&(x>=-4); nxt=(y<B(3,x))&(y>=B(5,x))
        Dw,mw=field(west,1); De,me=field(east,1); Q=pts(3); T1=np.where(Q[:,0]<-4,0,8*at(east,De,Q)/me); moves=[(west,3*Dw/mw),(east,8*De/me)]
    S=np.maximum(T1,3.0)                                  # when the next one may set off at each place of its border (months)
    d=dist(G[nxt],Q); near=d.min(1); v=near.max()/3.0      # its own speed: its depth in three months
    now=(S[None,:]+d/v).min(1)
    if case!='bands': now=(3.0+dist(G[nxt],Q[Q[:,0]<-4])/v).min(1)   # today's: only from the border held for certain
    res={'today':now}
    for f in (0.5,1.0,2.0):
        w=v*f; res[f'hold {f}']=near/v+(S[None,:]-(d-near[:,None])/w).max(1)
    return moves,nxt,res
def draw(moves,nxt,T2,t):
    img=np.zeros((len(G),3),np.uint8); y=G[:,1]; x=G[:,0]; img[:]=(192,137,63)
    top=(y>=B(3 if len(moves)==1 else 1,x)); img[top]=(63,116,189)
    for m,T in moves: c=img[m]; c[T<=t]=(63,116,189); img[m]=c
    c=img[nxt]; c[T2<=t]=(63,116,189); img[nxt]=c
    return Image.fromarray(img.reshape(len(ys),len(xs),3)[::-1]).resize((len(xs)*2,len(ys)*2),Image.NEAREST)
ts=[3.5,4.5,5.5,6.5,8.0,10.0]; W,H=len(xs)*2,len(ys)*2
sheet=Image.new('RGB',(len(ts)*(W+4),4*(H+24)),'white'); dr=ImageDraw.Draw(sheet); r=0
for case,what in (('two','two at once, the eastern one longer, then a next step behind both'),('bands','the next land all along behind the longer one\'s')):
    moves,nxt,res=run(case)
    for name,says in (('today','today'),('hold 0.5','hold the line')):
        dr.text((4,r*(H+24)+5),f'{says}: {what} (done after {res[name].max():.1f} months)',fill='black')
        for c,t in enumerate(ts): im=draw(moves,nxt,res[name],t); ImageDraw.Draw(im).text((6,4),f'{t} months',fill='white'); sheet.paste(im,(c*(W+4),r*(H+24)+22))
        r+=1
sheet.quantize(colors=64).save((sys.argv[1] if len(sys.argv)>1 else '.')+'/hold-the-line.png',optimize=True); print(sheet.size)
