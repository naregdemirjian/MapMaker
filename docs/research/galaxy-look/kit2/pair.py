# Round 2: ours beside today's app and the user's reference, whole, at the map's size.  python3 pair.py ours.jpg out.jpg [title]
import sys, os
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(HERE, '..')
def sq(im, s=640):
    w, h = im.size; m = min(w, h); im = im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2)); return im.resize((s, s), Image.LANCZOS)
def pair(ours, out, title='', today='full/today-mw-top.jpg', labels=('NEW (round 2)', "TODAY'S APP", 'YOUR REFERENCE'), ref=True):
    ims = [sq(Image.open(ours).convert('RGB')), sq(Image.open(os.path.join(O, today)).convert('RGB'))]
    if ref: ims.append(sq(Image.open(os.path.join(O, 'reference/the-users-reference.jpg')).convert('RGB').crop((150, 150, 1850, 1850))))
    W = 650 * len(ims) + 10; im = Image.new('RGB', (W, 700), (12, 12, 12)); d = ImageDraw.Draw(im)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 15)
    except Exception: f = ImageFont.load_default()
    for i, a in enumerate(ims):
        im.paste(a, (10 + 650 * i, 10)); d.text((10 + 650 * i, 660), labels[i] + ('  ' + title if i == 0 else ''), fill=(235, 235, 235), font=f)
    im.save(out, quality=90)
if __name__ == '__main__': pair(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '')
