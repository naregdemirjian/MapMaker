import sys, json, numpy as np
def cross(p,q,r,s):
    d=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    return d(p,q,r)*d(p,q,s)<0 and d(r,s,p)*d(r,s,q)<0
for f in sys.argv[1:]:
    L=json.load(open(f))['lines']; n=0; segs=0
    for l in L:
        a=np.asarray(l); a[:,0]*=np.cos(np.radians(a[:,1].mean()))
        for i in range(len(a)-1):
            segs+=1
            for j in range(i+2,min(len(a)-1,i+40)):
                if cross(a[i],a[i+1],a[j],a[j+1]): n+=1
    print(f, 'self-crossings', n, 'of', segs, 'pieces')
