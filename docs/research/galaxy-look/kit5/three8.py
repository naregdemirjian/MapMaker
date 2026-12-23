# can three maps (column, height, depth) stand for the volume of dust and of glow?  python3 three.py <galaxy>        first view and edge on, both ways, the stars kept
import sys, time, numpy as np; from PIL import Image
import cam8, make7, make8, light8
g=sys.argv[1]; G=cam8.load(g); G['K']={**G['K'],**make7.F7,**cam8.F8,**light8.L8,**G.get('own',{})}; light8.light8(G,G['K']); cam8.pink_law(G); zs,ws=make8.slices(G['dust'].shape[0]); zs=zs.astype(np.float32); ws=ws.astype(np.float32); keep={}
def maps(v):
    c=np.tensordot(ws,v,1); q=np.maximum(c,1e-6); m=np.tensordot(ws*zs,v,1)/q; s=np.sqrt(np.maximum(np.tensordot(ws*zs*zs,v,1)/q-m*m,1e-6)); return c,m,s
def back(c,m,s):
    e=[np.exp(-0.5*((z-m)/s)**2) for z in zs]; n=sum(w*x for w,x in zip(ws,e)); n=c/np.maximum(n,1e-6); return np.stack([n*x for x in e]).astype(np.float32)
views=[('first',dict(lat=28,lon=-60,zoom=0.0)),('edge',dict(lat=2,lon=-60,zoom=0.0))]; pic={}
for way in ('volume','three','four'):
    if way=='four':          # the glow's column alone; it stands at the dust's height, thinner by the root of two (it goes with the square of the density)
        c,m,s=maps(G['dust']); G['hii']=back(np.tensordot(ws,G['hii'],1),m,s/np.float32(2**0.5)); print('glow from its column alone')
    if way=='three':
        for k in ('dust','hii'):
            c,m,s=maps(G[k]); print(k,'height over the sheet, middle %.1f pc, tenth to ninetieth %.1f to %.1f; depth %.1f pc (%.1f to %.1f)'%(1000*np.median(m[c>0.05*c.max()**0.5]),*(1000*np.percentile(m[c>0.05*c.max()**0.5],[10,90])),1000*np.median(s[c>0.05*c.max()**0.5]),*(1000*np.percentile(s[c>0.05*c.max()**0.5],[10,90])))); G[k]=back(c,m,s)
    for n,v in views:
        t=time.time(); cam=cam8.camera(v['lat'],v['lon'],v['zoom']); L=cam8.expose(G,cam,1916,1118,keep=keep); im=cam8.develop(L,cam,{},7); pic[n,way]=im; Image.fromarray(im).save(cam8.O+'three_%s_%s.jpg'%(n,way),quality=93); print(n,way,'%.0f s'%(time.time()-t),flush=True)
for w in ('three','four'):
    for n,_ in views:
        a,b=pic[n,'volume'].astype(float),pic[n,w].astype(float); on=a.mean(2)>25; d=np.abs(a-b).mean(2); print('%s, %s: difference on the galaxy, of 255: mean %.1f, ninety-ninth hundredth %.1f; mean light %.1f against %.1f'%(w,n,d[on].mean(),np.percentile(d[on],99),b[on].mean(),a[on].mean()))
