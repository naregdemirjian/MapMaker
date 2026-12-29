# python3 l3-kept.py <folder of l3-kept.mjs> : the pictures "before" and "now" compared point by point
import sys,glob
from PIL import Image,ImageChops
d=sys.argv[1]; worst=0
for a in sorted(glob.glob(d+'/*-before.png')):
    b=a.replace('-before.png','-now.png'); A,B=Image.open(a).convert('RGB'),Image.open(b).convert('RGB')
    if A.size!=B.size: print('sizes differ',a,A.size,B.size); worst=1e9; continue
    D=ImageChops.difference(A,B); r,g,b=D.split(); n=D.size[0]*D.size[1]-ImageChops.lighter(ImageChops.lighter(r,g),b).histogram()[0]; worst=max(worst,n)
    print(a.split('/')[-1][:-11],'of',A.size[0]*A.size[1],'points differ:',n, D.getbbox() or '')
print('most points that differ:',worst)
