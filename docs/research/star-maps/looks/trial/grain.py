# The mark against grain (D6008): python3 grain.py <picture> ...   (pictures of space alone, without film grain and far sky)
import sys, numpy as np
from PIL import Image, ImageFilter
for p in sys.argv[1:]:
    l=np.asarray(Image.open(p).convert('RGB')).astype(float)@np.array([0.2126,0.7152,0.0722])
    b=np.asarray(Image.fromarray(np.round(l).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(float)
    d=np.abs(np.round(l)-b)[40:-40,40:-40]
    print('%-34s grain %.3f mean %.0f'%('/'.join(p.split('/')[-2:]), d.mean(), l.mean()))
