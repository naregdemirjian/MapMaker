import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
worst = 0
for f in sorted(os.listdir(a)):
    if not f.endswith('.png'): continue
    A = Image.open(os.path.join(a, f)).convert('RGBA'); B = Image.open(os.path.join(b, f)).convert('RGBA')
    if A.size != B.size: print(f, 'SIZES DIFFER', A.size, B.size); worst = 999; continue
    d = ImageChops.difference(A, B); ex = max(x[1] for x in d.getextrema())
    n = sum(1 for px in d.getdata() if px != (0, 0, 0, 0)) if ex else 0
    worst = max(worst, ex)
    print(f"{f:36s} largest difference {ex:3d}  points that differ {n}")
print('largest of all:', worst)
