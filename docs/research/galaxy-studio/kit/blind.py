# The blind sheet (D907; the plan, section 6, "Your eye and the blind sheet"): look-4 renders mixed with photographs the
# user has not seen, unlabelled, at the user's map size (1,916 × 1,118), on two pages: the whole galaxies, then a piece
# of each one pixel to one. Every picture is first brought to one frame (blind.json's, 1,490 × 1,118: 4:3 at the
# screen's full height), as it would fill the user's screen: a render is made at that size; a photograph (ESA/Hubble's
# full-size JPEG) is cut to 4:3 round its galaxy and made smaller (never larger) to it. The pieces are cut from those
# frames by one rule (0.8 half-light radii out along the galaxy's long axis, measure.py's geometry), so no hand chooses
# where. The order is shuffled from blind.json's seed. The key (which number is which, with the photographs' credits)
# is written apart, in <out>/key/: open it only after judging.
#   python3 -I blind.py <renders folder> <photographs folder (fetch-blind.sh's)> <out folder>
# Writes <out>/blind-1-whole.jpg, <out>/blind-2-one-to-one.jpg, <out>/key/blind-key.jpg and <out>/key/blind-key.md.
import json, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import measure as M

Image.MAX_IMAGE_PIXELS = None
PAGE = (1916, 1118)
BG, TILE_BG, INK, INK2 = (11, 11, 11), (25, 25, 25), (239, 239, 239), (156, 156, 156)
COLS, ROWS, GAP, MARGIN, TOP = 4, 3, 12, 16, 44


def font(size, bold=False):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def photo_frame(path, frame):
    """A photograph cut to the frame's shape round its galaxy (the brightest place of the light, much blurred) and made smaller to the frame."""
    im = Image.open(path).convert('RGB')
    small = im.copy()
    small.thumbnail((1024, 1024), Image.LANCZOS)
    g = M.geometry(np.asarray(small).astype(np.float64) / 255.0)
    k = im.width / small.width
    cx, cy = g['cx'] * k, g['cy'] * k
    fw, fh = frame
    w = min(im.width, im.height * fw / fh)
    h = w * fh / fw
    x0 = min(max(0, cx - w / 2), im.width - w)
    y0 = min(max(0, cy - h / 2), im.height - h)
    box = (int(round(x0)), int(round(y0)), int(round(x0 + w)), int(round(y0 + h)))
    cut = im.crop(box)
    if cut.width < fw:
        raise SystemExit(f'{path}: smaller than the frame; a photograph is never made larger')
    return cut.resize(frame, Image.LANCZOS), box


def piece_box(frame_im, side):
    """Where a frame's piece is cut: 0.8 half-light radii out from the galaxy's middle along its long axis (the side with more of it in the frame)."""
    a = np.asarray(frame_im).astype(np.float64) / 255.0
    g = M.geometry(a)
    W, H = frame_im.size
    sw, sh = side
    best = None
    for sgn in (1, -1):
        x = g['cx'] + sgn * 0.8 * g['rh'] * g['major'][0]
        y = g['cy'] + sgn * 0.8 * g['rh'] * g['major'][1]
        x0, y0 = int(round(x - sw / 2)), int(round(y - sh / 2))
        fits = x0 >= 0 and y0 >= 0 and x0 + sw <= W and y0 + sh <= H
        if best is None or (fits and not best[2]):
            best = (x0, y0, fits)
    x0, y0 = max(0, min(W - sw, best[0])), max(0, min(H - sh, best[1]))
    return (x0, y0, x0 + sw, y0 + sh)


def grid():
    tw = (PAGE[0] - 2 * MARGIN - (COLS - 1) * GAP) // COLS
    th = (PAGE[1] - TOP - MARGIN - (ROWS - 1) * GAP) // ROWS
    return tw, th


def page(cells, title, out, label=None, extra=0):
    """A page of numbered tiles (`cells`: number, picture already the tile's size, label or None)."""
    tw, th = grid()
    sheet = Image.new('RGB', (PAGE[0], PAGE[1] + extra), BG)
    d = ImageDraw.Draw(sheet)
    d.text((MARGIN, 12), title, font=font(19, True), fill=INK)
    lh = extra // ROWS
    for i, (n, pic, lab) in enumerate(cells):
        x = MARGIN + (i % COLS) * (tw + GAP)
        y = TOP + (i // COLS) * (th + GAP + lh)
        sheet.paste(pic, (x + (tw - pic.width) // 2, y + (th - pic.height) // 2))
        # (The number in a small dark chip in the tile's corner.)
        d.rounded_rectangle((x + 6, y + 6, x + 40, y + 34), 6, fill=(0, 0, 0))
        f = font(17, True)
        tx = x + 23 - d.textlength(str(n), font=f) / 2
        d.text((tx, y + 9), str(n), font=f, fill=INK)
        if lab:
            d.text((x, y + th + 4), lab[0], font=font(14, True), fill=INK)
            d.text((x, y + th + 22), lab[1], font=font(12), fill=INK2)
    sheet.save(out, quality=92, subsampling=0)
    return sheet


def main(renders, photos, out):
    cfg = json.load(open(os.path.join(KIT, 'blind.json')))
    frame = tuple(cfg['frame'])
    os.makedirs(os.path.join(out, 'frames'), exist_ok=True)
    os.makedirs(os.path.join(out, 'key'), exist_ok=True)
    items = []
    for p in cfg['photographs']:
        im, box = photo_frame(os.path.join(photos, p['id'] + '.jpg'), frame)
        items.append({'kind': 'photograph', 'name': p['name'], 'what': f"{p['galaxy']} · Hubble {p['id']}", 'im': im, 'p': p, 'box': box})
    for r in cfg['renders']:
        im = Image.open(os.path.join(renders, r['name'] + '.png')).convert('RGB')
        if im.size != frame:
            raise SystemExit(f"{r['name']}: {im.size}, not the frame {frame}")
        items.append({'kind': 'render', 'name': r['name'], 'what': r['what'], 'im': im})
    random.Random(cfg['seed']).shuffle(items)
    tw, th = grid()
    whole, pieces, keyed = [], [], []
    for n, it in enumerate(items, 1):
        it['im'].save(os.path.join(out, 'frames', f'{n:02d}.png'))
        k = min(tw / frame[0], th / frame[1])
        t = it['im'].resize((round(frame[0] * k), round(frame[1] * k)), Image.LANCZOS)
        whole.append((n, t, None))
        box = piece_box(it['im'], (tw, th))
        it['piece'] = box
        pieces.append((n, it['im'].crop(box), None))
        keyed.append((n, t, ('A photograph' if it['kind'] == 'photograph' else 'Made by the app (look 4)', it['what'][:78])))
    page(whole, f'{len(items)} galaxies: some are photographs, some made by the app. Which are which? (The key is kept apart.)', os.path.join(out, 'blind-1-whole.jpg'))
    page(pieces, f'The same {len(items)}, a piece of each one pixel to one, as on your screen (the same numbers)', os.path.join(out, 'blind-2-one-to-one.jpg'))
    page(keyed, 'The key to the blind sheet: what each number is', os.path.join(out, 'key', 'blind-key.jpg'), extra=3 * 40)
    lines = ['# The key to the blind sheet (step 5c, D907)', '',
             'Open this only after judging `blind-1-whole.jpg` and `blind-2-one-to-one.jpg`.', '',
             '| Number | What it is | Credit and licence |', '|---|---|---|']
    for n, it in enumerate(items, 1):
        if it['kind'] == 'photograph':
            p = it['p']
            lines.append(f"| {n} | A photograph: {p['galaxy']} (Hubble, [{p['id']}]({p['source']}), cut to 4:3 round the galaxy and made smaller to {frame[0]} × {frame[1]}) | {p['credit']} ({p['licence']}) |")
        else:
            lines.append(f"| {n} | Made by the app: {it['what']}; drawn at {frame[0]} × {frame[1]} by the app's own 3D in the test browser | — |")
    lines += ['', f"The pieces: {tw} × {th} px, one pixel to one, 0.8 half-light radii out along each galaxy's long axis. The photographs are for this sheet only, never in the app."]
    with open(os.path.join(out, 'key', 'blind-key.md'), 'w') as f:
        f.write('\n'.join(lines) + '\n')
    json.dump([{'n': n, 'kind': it['kind'], 'name': it['name'], 'piece': it['piece'], **({'box': it['box']} if 'box' in it else {})} for n, it in enumerate(items, 1)], open(os.path.join(out, 'key', 'order.json'), 'w'), indent=1)
    print('\n'.join(lines))


if __name__ == '__main__':
    main(*sys.argv[1:4])
