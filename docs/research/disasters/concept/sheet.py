# Contact sheet: python3 sheet.py out.png cols width label1=file1 label2=file2 ...
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
items = [a.split('=', 1) for a in sys.argv[4:]]
ims = [(l, Image.open(f).convert('RGB')) for l, f in items]
w0, h0 = ims[0][1].size
H = round(W * h0 / w0)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * W + (cols - 1) * 8, rows * (H + 34) + (rows - 1) * 8), 'white')
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: font = ImageFont.load_default()
d = ImageDraw.Draw(sheet)
for i, (l, im) in enumerate(ims):
    x, y = (i % cols) * (W + 8), (i // cols) * (H + 34 + 8)
    d.text((x + 4, y + 4), l, fill='black', font=font)
    sheet.paste(im.resize((W, H), Image.LANCZOS), (x, y + 34))
sheet.save(out)
print(out, sheet.size)
