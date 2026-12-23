import numpy as np, json, sys
from PIL import Image
M=json.load(open('meta.json')); N=M['N']
k=np.fromfile('kit.bin',np.float32).reshape(N,N)
def show(n):
    a=np.fromfile(n,np.float32)
    # half target read back as floats: same size
    a=a.reshape(N,N)
    e=np.abs(a-k); s=k.sum()
    print(n,'sum kit %.6g card %.6g ratio %.6f'%(s,a.sum(),a.sum()/s),'mean |diff| over mean %.4f'%(e.mean()/k.mean()),'max kit %.1f card %.1f'%(k.max(),a.max()))
    m=k>0.2*k.mean()
    r=(a[m]-k[m])/k[m]
    print('   relative difference where there is gas: median |r| %.5f, 99th %.4f, 99.9th %.4f, share above 1%%: %.5f, above 10%%: %.5f'%(np.median(np.abs(r)),np.percentile(np.abs(r),99),np.percentile(np.abs(r),99.9),(np.abs(r)>0.01).mean(),(np.abs(r)>0.1).mean()))
    print('   correlation %.7f'%np.corrcoef(a.ravel(),k.ravel())[0,1])
    return a
c=show('card.bin'); h=show('card-half.bin')
t=lambda a: (255*np.clip(1-np.exp(-a/np.percentile(k,97)),0,1)).astype(np.uint8)
q=slice(700,1348)
Image.fromarray(np.hstack([t(k[q,q]),t(c[q,q]),t(h[q,q])])).save('cmp.png')
