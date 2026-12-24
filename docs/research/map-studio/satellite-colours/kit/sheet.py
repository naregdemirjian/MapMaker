# A sheet of labelled pictures in rows: python3 -I sheet.py <out.jpg> <cols> <width of one> then pairs "label=path[@x,y,w,h]"
import sys, os
from PIL import Image, ImageDraw, ImageFont
out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); items = sys.argv[4:]
def font(n):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/usr/share/fonts/dejavu/DejaVuSans.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, n)
    return ImageFont.load_default()
F = font(24); pad = 8; top = 40
ims = []
for it in items:
    label, path = it.split('=', 1); crop = None
    if '#' in path: path, c = path.split('#'); crop = [int(v) for v in c.split(',')]
    im = Image.open(path).convert('RGB')
    if crop: im = im.crop((crop[0], crop[1], crop[0]+crop[2], crop[1]+crop[3]))
    ims.append((label, im))
H = max(round(im.height * W / im.width) for _, im in ims)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols*W + (cols+1)*pad, rows*(H+top) + pad), (255,255,255)); d = ImageDraw.Draw(sheet)
for i, (label, im) in enumerate(ims):
    x = pad + (i % cols)*(W+pad); y = (i // cols)*(H+top) + top
    sheet.paste(im.resize((W, round(im.height*W/im.width)), Image.LANCZOS), (x, y)); d.text((x+2, y-34), label, fill=(20,20,20), font=F)
q = 86
while True:
    sheet.save(out, quality=q, optimize=True)
    if os.path.getsize(out) < 1000_000 or q <= 60: break
    q -= 4
print(out, sheet.size, os.path.getsize(out))
