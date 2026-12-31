"""Step 1's tools (D4040): the sheet of numbered pictures for the user, from the app's own (app.e2e.ts, 1,916 x 1,118).

    python3 -I sheet.py <sheet.json> <folder of the app's pictures> <pictures/step1> <SHEET.html>

sheet.json: {"title", "lead", "parts": [{"title", "text", "pictures": [{"n", "caption", "of": [[file, label], ...], "at"}]}]}.
A picture of one file is that file whole; of two or three, a strip from the middle of each at its own pixels (none is made
smaller), so that what is beside each other is at the same scale; "at": where the strips are taken (shares of the width, in
their order; the middle if not said). Each gets its number and labels in its corner, and is written as <n>.jpg. The HTML
is made into the PDF by ../pdf.mjs.
"""
import html, json, os, sys
from PIL import Image, ImageDraw, ImageFont

src, shots, out, page = sys.argv[1:5]
sheet = json.load(open(src))
W, H, GAP = 1916, 1118, 6
FONTS = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf']
font = lambda size: next((ImageFont.truetype(f, size) for f in FONTS if os.path.exists(f)), ImageFont.load_default(size))
big, small = font(30), font(19)


def tag(d, x, y, text, f, fill=(16, 18, 20)):
    b = d.textbbox((0, 0), text, font=f)
    w, h = b[2] - b[0] + 20, b[3] - b[1] + 16
    d.rounded_rectangle((x, y, x + w, y + h), 5, fill=fill, outline=(120, 126, 132))
    d.text((x + 10 - b[0], y + 8 - b[1]), text, font=f, fill=(240, 242, 244))
    return x + w, h


os.makedirs(out, exist_ok=True)
total, body = 0, []
for part in sheet['parts']:
    cards = []
    for p in part['pictures']:
        files, k = p['of'], len(p['of'])
        im = Image.new('RGB', (W, H), (12, 13, 14))
        wide = (W - GAP * (k - 1)) // k
        d = ImageDraw.Draw(im)
        for i, (f, label) in enumerate(files):
            a = Image.open(os.path.join(shots, f)).convert('RGB')
            if k == 1 and a.size != (W, H):  # a picture of the whole window: made smaller to fit
                t = min(W / a.size[0], H / a.size[1])
                a = a.resize((round(a.size[0] * t), round(a.size[1] * t)), Image.LANCZOS)
                im.paste(a, ((W - a.size[0]) // 2, (H - a.size[1]) // 2))
                a = im.copy()
            assert a.size == (W, H), (f, a.size)
            if k > 1:
                mid = (p.get('at') or [0.5] * k)[i] * W
                x0 = int(max(0, min(W - wide, round(mid - wide / 2))))
                a = a.crop((x0, 0, x0 + wide, H))
            im.paste(a, (i * (wide + GAP), 0))
            x = i * (wide + GAP) + 54
            if i == 0:
                x, _ = tag(d, x, 9, str(p['n']), big, (47, 93, 138))
                x += 6
            if label:
                tag(d, x, 9, label, small)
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
table { border-collapse: collapse; font-size: 9.4pt; width: 100% } th { text-align: left; border-bottom: .35mm solid #1d1f21; padding: 1mm 2mm 1mm 0 } td { border-bottom: .2mm solid #d5d8db; padding: 1mm 2mm 1mm 0; vertical-align: top } td.n, th.n { text-align: right } td.n + td:not(.n), th.n + th:not(.n) { padding-left: 6mm }
h3 { font-size: 12pt; margin: 5mm 0 1.5mm } table + p { margin-top: 3mm }
"""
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
