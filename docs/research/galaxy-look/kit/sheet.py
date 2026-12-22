# Sheets of pieces with captions.  tiles: (source, caption[, note]); source = ('photo', id, scale, cx, cy) | ('file', path, box or None) | PIL image
import sys
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
PH = '/tmp/claude-0/s/220168993641/scratchpad/photos/'
def font(sz, bold=False):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if bold else ''), '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf']:
        try: return ImageFont.truetype(p, sz)
        except Exception: pass
    return ImageFont.load_default()
def piece(src, T):
    if isinstance(src, Image.Image): im = src
    elif src[0] == 'photo':
        _, id, sc, cx, cy = src
        im = Image.open(PH + id + '.jpg').convert('RGB'); W, H = im.size
        w = T[0] / sc; h = T[1] / sc
        im = im.crop((int(cx * W - w / 2), int(cy * H - h / 2), int(cx * W + w / 2), int(cy * H + h / 2)))
    else:
        im = Image.open(src[1]).convert('RGB')
        if len(src) > 2 and src[2]: im = im.crop(src[2])
    if im.size != tuple(T): im = im.resize(T, Image.LANCZOS)
    return im
def wrap(d, text, f, width):
    out = []; line = ''
    for w in text.split():
        t = (line + ' ' + w).strip()
        if d.textlength(t, font=f) > width and line: out.append(line); line = w
        else: line = t
    if line: out.append(line)
    return out
def sheet(out, title, sub, tiles, cols, T=(460, 460), cap=64, quality=86, foot=''):
    rows = (len(tiles) + cols - 1) // cols; pad = 12; top = 74
    W = cols * (T[0] + pad) + pad; H = top + rows * (T[1] + cap + pad) + (30 if foot else 0)
    sh = Image.new('RGB', (W, H), (12, 12, 12)); d = ImageDraw.Draw(sh)
    d.text((pad, 10), title, fill=(240, 240, 240), font=font(24, True)); d.text((pad, 44), sub, fill=(170, 170, 170), font=font(14))
    f1 = font(14, True); f2 = font(13)
    for i, t in enumerate(tiles):
        x = pad + (i % cols) * (T[0] + pad); y = top + (i // cols) * (T[1] + cap + pad)
        sh.paste(piece(t[0], T), (x, y))
        d.text((x, y + T[1] + 4), t[1], fill=(150, 220, 150) if len(t) > 3 and t[3] else (235, 235, 235), font=f1)
        if len(t) > 2 and t[2]:
            for k, ln in enumerate(wrap(d, t[2], f2, T[0])[:3]): d.text((x, y + T[1] + 22 + 15 * k), ln, fill=(165, 165, 165), font=f2)
    if foot: d.text((pad, H - 24), foot, fill=(120, 120, 120), font=font(11))
    sh.save(out, quality=quality); print(out, sh.size)
