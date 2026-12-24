import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
worst = 0
pngs = lambda d: {f for f in os.listdir(d) if f.endswith('.png')}
for where, only in (('before', pngs(a) - pngs(b)), ('after', pngs(b) - pngs(a))):
    if only: print(f"only {where} ({len(only)} pictures, not compared):", ' '.join(sorted({f.rsplit('-', 1)[0] for f in only})))
for f in sorted(pngs(a) & pngs(b)):
    A = Image.open(os.path.join(a, f)).convert('RGBA'); B = Image.open(os.path.join(b, f)).convert('RGBA')
    if A.size != B.size: print(f, 'SIZES DIFFER', A.size, B.size); worst = 999; continue
    d = ImageChops.difference(A, B); ex = max(x[1] for x in d.getextrema())
    n = sum(1 for px in d.getdata() if px != (0, 0, 0, 0)) if ex else 0
    worst = max(worst, ex)
    print(f"{f:36s} largest difference {ex:3d}  points that differ {n}")
print('largest of all:', worst)
