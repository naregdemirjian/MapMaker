# sheet.py <spec.json> : a sheet of pictures in columns with plain captions (2,000 px wide JPEG).
# spec: { out, title, cols: [heading...], rows: [ { cap, pics: [path|null|{path, crop:[x0,y0,x1,y1] (fractions)}...], note? } ], width?, quality? }
import sys, json
from PIL import Image, ImageDraw, ImageFont
sp = json.load(open(sys.argv[1])); W = sp.get('width', 2000); n = len(sp['cols']); pad = 8; cw = (W - pad * (n + 1)) // n
def font(sz, bold=False):
    for f in (['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'] if bold else []) + ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, sz)
        except Exception: pass
    return ImageFont.load_default()
FT, FH, FC = font(34, True), font(26, True), font(22)
def load(p, h=None):
    if p is None: return None
    crop = None
    if isinstance(p, dict): crop, p = p.get('crop'), p['path']
    im = Image.open(p).convert('RGB')
    if crop: w, hh = im.size; im = im.crop((int(crop[0] * w), int(crop[1] * hh), int(crop[2] * w), int(crop[3] * hh)))
    return im
def fit(im, h):
    # the picture at the column's width; cut to the row's height about its middle if taller, centred on black if lower
    r = im.resize((cw, max(1, round(cw * im.size[1] / im.size[0]))), Image.LANCZOS)
    if r.size[1] > h: t = (r.size[1] - h) // 2; return r.crop((0, t, cw, t + h))
    o = Image.new('RGB', (cw, h), (0, 0, 0)); o.paste(r, (0, (h - r.size[1]) // 2)); return o
import textwrap
def wrap(t, f, width):
    # lines of a text that fit a width
    out = []
    for para in t.split('\n'):
        words, line = para.split(' '), ''
        for w in words:
            if f.getlength((line + ' ' + w).strip()) <= width: line = (line + ' ' + w).strip()
            else: out.append(line); line = w
        out.append(line)
    return out
y = pad
rows = []
heads = [wrap(c, FH, cw) for c in sp['cols']]; HH = 32 * max(len(h) for h in heads) + 8
for r in sp['rows']:
    ims = [load(p) for p in r['pics']]
    first = next(i for i in ims if i is not None); h = r.get('h') or round(cw * first.size[1] / first.size[0])
    rows.append((r, ims, h))
def extra(r): return (28 * max(len(wrap(u, FC, cw)) for u in r['under']) + 4 if r.get('under') else 0) + (28 * len(wrap(r['note'], FC, W - 2 * pad)) + 6 if r.get('note') else 0)
H = pad + 50 + HH + sum(h + 34 + extra(r) + pad for r, _, h in rows) + pad
O = Image.new('RGB', (W, H), (18, 18, 18)); d = ImageDraw.Draw(O)
d.text((pad, y), sp['title'], fill=(240, 240, 240), font=FT); y += 50
for i, ls in enumerate(heads):
    for j, t in enumerate(ls): d.text((pad + i * (cw + pad), y + 32 * j), t, fill=(255, 214, 120), font=FH)
y += HH
for r, ims, h in rows:
    d.text((pad, y), r['cap'], fill=(225, 225, 225), font=FC); y += 34
    for i, im in enumerate(ims):
        if im is not None: O.paste(fit(im, h), (pad + i * (cw + pad), y))
    y += h
    if r.get('under'):
        m = 0
        for i, u in enumerate(r['under']):
            ls = wrap(u, FC, cw); m = max(m, len(ls))
            for j, t in enumerate(ls): d.text((pad + i * (cw + pad), y + 2 + 28 * j), t, fill=(190, 190, 190), font=FC)
        y += 28 * m + 4
    if r.get('note'):
        for j, t in enumerate(wrap(r['note'], FC, W - 2 * pad)): d.text((pad, y + 3 + 28 * j), t, fill=(170, 170, 170), font=FC)
        y += 28 * len(wrap(r['note'], FC, W - 2 * pad)) + 6
    y += pad
O.save(sp['out'], quality=sp.get('quality', 84), optimize=True); print(sp['out'], O.size)
