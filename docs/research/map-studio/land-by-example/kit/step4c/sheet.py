"""Step 4C's sheet (D4062): the round before beside now, the same places under the same numbers.

    python3 -I sheet.py <sheet.json> <folder of the app's pictures> <pictures/step4c> <SHEET.html> <pictures/step4b> <step4b/sheet.json>
    (ONLY=11,58 in the environment: only those pictures, no page.)

As step 4B's sheet.py (../step4b/sheet.py), but a panel of the round before's picture is found in the picture itself (its
panels were not always equally wide: the dark gaps between them are looked for), and a panel of a picture printed as a
grid can be taken too (made larger again, to stand in a grid or in a row).
"""
import html, json, os, sys
from PIL import Image, ImageDraw, ImageFont

src, shots, out, page, old_dir, old_src = sys.argv[1:7]
sheet = json.load(open(src))
old = {str(p['n']): p for part in json.load(open(old_src))['parts'] for p in part['pictures']}
W, H, GAP = 1916, 1118, 6
FONTS = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf']
font = lambda size: next((ImageFont.truetype(f, size) for f in FONTS if os.path.exists(f)), ImageFont.load_default(size))
big, small = font(30), font(19)
DARK = (16, 18, 20)
ONLY = set(os.environ.get('ONLY', '').split(',')) - {''}  # (for a look at some of the pictures before all are there)


def size_of(d, text, f):
    b = d.textbbox((0, 0), text, font=f)
    return b[2] - b[0] + 20, b[3] - b[1] + 16, b


def tag(d, x, y, text, f, fill=DARK):
    w, h, b = size_of(d, text, f)
    d.rounded_rectangle((x, y, x + w, y + h), 5, fill=fill, outline=(120, 126, 132))
    d.text((x + 10 - b[0], y + 8 - b[1]), text, font=f, fill=(240, 242, 244))
    return x + w, h


def panels_of(im, k):
    """Where the k panels of a printed row lie: between the dark gaps (equal widths if they are not found)."""
    g = im.convert('L').resize((W, 64), Image.BOX)
    px = g.load()
    dark = [all(px[x, y] < 40 for y in range(64)) for x in range(W)]
    gaps, x = [], 0
    while x < W:
        if dark[x]:
            e = x
            while e < W and dark[e]:
                e += 1
            if 3 <= e - x <= 12 and 40 < x < W - 40:
                gaps.append((x, e))
            x = e
        else:
            x += 1
    if len(gaps) != k - 1:
        wide = (W - GAP * (k - 1)) // k
        return [(i * (wide + GAP), i * (wide + GAP) + wide) for i in range(k)]
    edges = [0] + [v for gap in gaps for v in gap] + [W]
    return [(edges[2 * i], edges[2 * i + 1]) for i in range(k)]


def old_panel(n, i):
    """Panel i of the round before's picture n: the strip as printed, its tags painted over; and where its middle was."""
    p = old[str(n)]
    k = len(p['of'])
    whole = Image.open(os.path.join(old_dir, f'{n}.jpg')).convert('RGB')
    if p.get('grid'):
        rows = (k + 1) // 2
        cw, ch = (W - GAP) // 2, (H - GAP * (rows - 1)) // rows
        t = min(cw / W, ch / H)
        sw, sh = round(W * t), round(H * t)
        x0, y0 = (i % 2) * (cw + GAP) + (cw - sw) // 2, (i // 2) * (ch + GAP) + (ch - sh) // 2
        a = whole.crop((x0, y0, x0 + sw, y0 + sh))
        d = ImageDraw.Draw(a)
        x, low = 14, 0
        if i == 0:
            w, h, _ = size_of(d, str(p['n']), big)
            x, low = x + w + 6, h
        if p['of'][i][1]:
            w, h, _ = size_of(d, p['of'][i][1], small)
            x, low = x + w, max(low, h)
        if low:
            d.rectangle((13, 8, x + 1, 9 + low + 1), fill=DARK)
        return a.resize((W, H), Image.LANCZOS), 0
    x0, x1 = panels_of(whole, k)[i]
    a = whole.crop((x0, 0, x1, H))
    d = ImageDraw.Draw(a)
    x, low = 54, 0
    if i == 0:
        w, h, _ = size_of(d, str(p['n']), big)
        x, low = x + w + 6, h
    if p['of'][i][1]:
        w, h, _ = size_of(d, p['of'][i][1], small)
        x, low = x + w, max(low, h)
    if low:
        d.rectangle((53, 8, x + 1, 9 + low + 1), fill=DARK)
    return a, x + 1


os.makedirs(out, exist_ok=True)
total, body = 0, []
for part in sheet['parts']:
    cards = []
    for p in part['pictures']:
        if ONLY and str(p['n']) not in ONLY:
            continue
        files, k = p['of'], len(p['of'])
        im = Image.new('RGB', (W, H), (12, 13, 14))
        d = ImageDraw.Draw(im)
        items = []
        for f, label in files:
            if f.startswith('old:'):
                _, n, i = f.split(':')
                a, covered = old_panel(n, int(i))
                items.append([a, label, True, covered])
            else:
                a = Image.open(os.path.join(shots, f)).convert('RGB')
                if a.size != (W, H):  # a picture of another size: made to fit
                    t = min(W / a.size[0], H / a.size[1])
                    b = Image.new('RGB', (W, H), (12, 13, 14))
                    a = a.resize((round(a.size[0] * t), round(a.size[1] * t)), Image.LANCZOS)
                    b.paste(a, ((W - a.size[0]) // 2, (H - a.size[1]) // 2))
                    a = b
                items.append([a, label, False, 0])
        if p.get('grid'):
            rows = (k + 1) // 2
            cw, ch = (W - GAP) // 2, (H - GAP * (rows - 1)) // rows
            for i, (a, label, was, covered) in enumerate(items):
                if was and a.size[0] != W:
                    raise SystemExit(f'{p["n"]}: a grid takes whole pictures')
                t = min(cw / W, ch / H)
                s = a.resize((round(W * t), round(H * t)), Image.LANCZOS)
                x0, y0 = (i % 2) * (cw + GAP) + (cw - s.size[0]) // 2, (i // 2) * (ch + GAP) + (ch - s.size[1]) // 2
                im.paste(s, (x0, y0))
                x = x0 + 14
                if i == 0:
                    x, _ = tag(d, x, y0 + 9, str(p['n']), big, (47, 93, 138))
                    x += 6
                if label:
                    tag(d, x, y0 + 9, label, small)
        else:
            equal = (W - GAP * (k - 1)) // k
            olds, news = [it for it in items if it[2]], [it for it in items if not it[2]]
            rest = (W - GAP * (k - 1) - sum(it[0].size[0] for it in olds)) // max(1, len(news))
            own = all(it[0].size[0] <= W for it in olds) and ((news and rest >= equal) or (not news and sum(it[0].size[0] for it in olds) + GAP * (k - 1) <= W))
            x0 = 0
            ats = p.get('at') or [0.5] * k
            for i, (a, label, was, covered) in enumerate(items):
                if k == 1:
                    wide = W
                elif was:
                    wide = a.size[0] if own else equal
                    if a.size[0] > wide:
                        c0 = (a.size[0] - wide) // 2
                        a = a.crop((c0, 0, c0 + wide, H))
                else:
                    wide = rest if own else equal
                    c0 = int(max(0, min(W - wide, round(ats[i] * W - wide / 2))))
                    a = a.crop((c0, 0, c0 + wide, H))
                im.paste(a, (x0, 0))
                x = x0 + 54
                if i == 0:
                    x, _ = tag(d, x, 9, str(p['n']), big, (47, 93, 138))
                    x += 6
                if label:
                    tag(d, x, 9, label, small)
                x0 += wide + GAP
        name = f"{p['n']}.jpg"
        im.save(os.path.join(out, name), quality=p.get('quality', 80), optimize=True, progressive=True)
        total += os.path.getsize(os.path.join(out, name))
        cards.append(f'<figure><img src="{html.escape(os.path.relpath(os.path.join(out, name), os.path.dirname(os.path.abspath(page))))}"><figcaption><b>{p["n"]}.</b> {html.escape(p["caption"])}</figcaption></figure>')
    body.append((part, cards))

css = """
@page { size: A4 landscape; margin: 0 }
* { box-sizing: border-box } html, body { margin: 0 }
body { font-family: Inter, "Helvetica Neue", Arial, sans-serif; color: #1d1f21; font-size: 10.5pt; line-height: 1.4; -webkit-print-color-adjust: exact }
.page { width: 297mm; height: 210mm; padding: 9mm 12mm; position: relative; page-break-after: always; overflow: hidden }
.foot { position: absolute; left: 12mm; right: 12mm; bottom: 4mm; font-size: 7.5pt; color: #8a8f94; display: flex; justify-content: space-between }
h1 { font-size: 24pt; margin: 0 0 3mm } h2 { font-size: 15pt; margin: 0 0 2mm } p { margin: 0 0 2mm } ul { margin: 0 0 2mm; padding-left: 5mm } li { margin: 0 0 1mm }
figure { margin: 0 } img { display: block; width: 100%; border-radius: 1mm } figcaption { font-size: 9.5pt; margin-top: 1.5mm }
.one img { width: auto; max-width: 100%; max-height: 158mm; margin: 0 auto } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm }
table { border-collapse: collapse; font-size: 9.4pt; width: 100% } th { text-align: left; border-bottom: .35mm solid #1d1f21; padding: 1mm 2mm 1mm 0 } td { border-bottom: .2mm solid #d5d8db; padding: 1mm 2mm 1mm 0; vertical-align: top } td.n, th.n { text-align: right }
h3 { font-size: 12pt; margin: 5mm 0 1.5mm } table + p { margin-top: 3mm }
"""
if ONLY:
    raise SystemExit(f'{sum(len(c) for _, c in body)} pictures made, no page written')
pages = []
add = lambda inner: pages.append(inner)
add(f'<h1>{html.escape(sheet["title"])}</h1>' + sheet['lead'])
for part, cards in body:
    for i, c in enumerate(cards):
        head = f'<h2>{html.escape(part["title"])}</h2>' + (f'<p>{part.get("text", "")}</p>' if i == 0 else '')
        add(f'{head}<div class="one">{c}</div>')
for t in sheet.get('after', []):
    add(t)
with open(page, 'w') as f:
    f.write(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>{html.escape(sheet["title"])}</title><style>{css}</style></head><body>')
    for i, inner in enumerate(pages):
        f.write(f'<div class="page">{inner}<div class="foot"><span>{html.escape(sheet["title"])}</span><span>{i + 1} of {len(pages)}</span></div></div>\n')
    f.write('</body></html>')
print(f'{sum(len(c) for _, c in body)} pictures, {total / 1e6:.1f} MB; {len(pages)} pages')
