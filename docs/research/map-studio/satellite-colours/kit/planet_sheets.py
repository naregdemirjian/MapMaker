# Full-size pictures and before-and-after sheets of a planet's views (Map Studio, D4009).
import sys, os
from PIL import Image, ImageDraw, ImageFont
# python3 -I planet_sheets.py <now: the folder of planet-close's pictures> <before: the same from the app before D4009> <out>
# (D4015) ... <out> pair: only the satellite colours, before and now, for the views that both folders hold (a second planet's too:
# ... <out> pair second).
NOW, BEFORE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
def font(n):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/usr/share/fonts/dejavu/DejaVuSans.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, n)
    return ImageFont.load_default()
def full(src, name, q=86):
    im=Image.open(src).convert('RGB'); assert im.size==(1916,1118), im.size
    out=f'{OUT}/{name}.jpg'
    while True:
        im.save(out, quality=q, optimize=True)
        if os.path.getsize(out) < 1000_000 or q <= 60: break
        q -= 4
    return os.path.getsize(out)
VIEWS=[('world','from afar'),('continent','a continent'),('range','a mountain range'),('coast','a coast'),('edge','a desert\'s edge'),('south','a range of the temperate south'),('crest','closer: a crest'),('close','a close-up'),('massif','a desert\'s highland')]
SECOND=[('world','a second planet, from afar'),('range','its highest range'),('equator','a range at its equator'),('east','a third range')]
def save(sheet, out):
    q=84
    while True:
        sheet.save(out, quality=q, optimize=True)
        if os.path.getsize(out) < 1000_000 or q <= 60: break
        q -= 4
    print(out, os.path.getsize(out))
def pairs(views, tag):
    views=[v for v in views if all(os.path.exists(f'{f}/mapcolour-{v[0]}.png') for f in (NOW,BEFORE))]
    F=font(26); W=950; H=round(1118*W/1916); pad=8; top=44
    for i,(v,_) in enumerate(views): print(v, full(f'{NOW}/mapcolour-{v}.png', f'full-{tag}{i+1}-{v}'))
    for gi in range(0,len(views),3):
        g=views[gi:gi+3]; sheet=Image.new('RGB',(2*W+3*pad, len(g)*(H+top)+pad),(255,255,255)); d=ImageDraw.Draw(sheet)
        for r,(v,label) in enumerate(g):
            for c,(title,f) in enumerate((('before',BEFORE),('now',NOW))):
                x=pad+c*(W+pad); y=r*(H+top)+top
                sheet.paste(Image.open(f'{f}/mapcolour-{v}.png').convert('RGB').resize((W,H), Image.LANCZOS),(x,y)); d.text((x+2,y-36), f'{label}: {title}', fill=(20,20,20), font=F)
        save(sheet, f'{OUT}/sheet-{tag}{gi//3+1}-'+'-'.join(v for v,_ in g)+'.jpg')
if __name__=='__main__' and 'pair' in sys.argv[4:]:
    second='second' in sys.argv[4:]; pairs(SECOND if second else VIEWS, 'second-' if second else '')
elif __name__=='__main__':
    for i,(v,_) in enumerate(VIEWS):
        print(v, full(f'{NOW}/mapcolour-{v}.png', f'full-{i+1}-{v}'))
    F=font(26); W=900; H=round(1118*W/1916); pad=8; top=44
    cols=[('present satellite colours',NOW+'/satellite-%s.png'),('satellite colours before (far picture only)',BEFORE+'/mapcolour-%s.png'),('satellite colours now',NOW+'/mapcolour-%s.png')]
    groups=[VIEWS[0:3],VIEWS[3:6],VIEWS[6:9]]
    for gi,g in enumerate(groups):
        sheet=Image.new('RGB',(3*W+4*pad, len(g)*(H+top)+pad),(255,255,255)); d=ImageDraw.Draw(sheet)
        for r,(v,label) in enumerate(g):
            for c,(title,pat) in enumerate(cols):
                im=Image.open(pat%v).convert('RGB').resize((W,H), Image.LANCZOS)
                x=pad+c*(W+pad); y=r*(H+top)+top
                sheet.paste(im,(x,y)); d.text((x+2,y-36), f'{label}: {title}', fill=(20,20,20), font=F)
        out=f'{OUT}/sheet-{gi+1}-'+'-'.join(v for v,_ in g)+'.jpg'
        q=84
        while True:
            sheet.save(out, quality=q, optimize=True)
            if os.path.getsize(out) < 1000_000 or q <= 60: break
            q -= 4
        print(out, os.path.getsize(out))
