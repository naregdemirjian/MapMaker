"""The third round's sheets (step 4, round 3): the same views of three skies side by side, the sky before (left), the
second round's (middle) and the sky now (right), each drawn by the kit as the app's eye camera shows it in the dark
(../../round2/kit/look2.py: the glow through the globe's own film, the stars as the globe draws them).
   python3 sheets.py <folder of the sky before> <the second round's files> <the sky now's files> <out folder> [<photograph> [<app shots>]]
The sky before's folder holds stars-glow-2k.webp and stars-points.bin (commit 9509e2b8~1); the two others hold the
app's four sky files. With a photograph of the whole sky unrolled (../../round2/kit/photo.py says which) a fourth
sheet sets the sky now beside cuts of it: to judge by only; with the app's own photographs of the sky now
(../../round2/kit/sky-views2.mjs <folder> <port> eye middle,orbit) a fifth shows them. Sheets 2,000 dots wide, JPEG
(QUALITY=82)."""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
KIT2 = os.path.join(HERE, '..', '..', 'round2', 'kit')
BEFORE, R2, NOW, OUT = (os.path.abspath(p) for p in sys.argv[1:5])
PHOTO = os.path.abspath(sys.argv[5]) if len(sys.argv) > 5 else None
APP = os.path.abspath(sys.argv[6]) if len(sys.argv) > 6 else None
QUALITY = int(os.environ.get('QUALITY', '82'))
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
os.makedirs(OUT, exist_ok=True)
TMP = tempfile.mkdtemp()

def font(size, bold=False):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf"):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def view(l, b, lens, source):
    """One sky's view, 1,250 by 681 dots (the globe's picture at the user's window)."""
    if source.startswith('app:'): return Image.open(os.path.join(APP, source[4:])).convert('RGB')
    out = os.path.join(TMP, f"{abs(hash((l, b, lens, source)))}.jpg")
    if not os.path.exists(out):
        if source == 'photo': subprocess.run([sys.executable, os.path.join(KIT2, 'photo.py'), out, PHOTO, str(l), str(b), str(lens)], check=True)
        else: subprocess.run([sys.executable, os.path.join(KIT2, 'look2.py'), out, str(l), str(b), str(lens), source], check=True, env={**os.environ, 'BEFORE': BEFORE})
    return Image.open(out).convert('RGB')

def sheet(name, title, heads, sources, rows):
    if ONLY and name.split('-')[0] not in ONLY: return
    W, pad = 2000, 16
    f1, f2, f3 = font(34, True), font(23, True), font(22)
    n = len(sources); cw = (W - (n + 1) * pad) // n
    done = []
    for l, b, lens, cap in rows:
        ims = [view(l, b, lens, s) for s in sources]
        done.append(([im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS) for im in ims], cap))
    top = 70 + 38
    H = top + sum(ims[0].height + 30 * len(cap) + 30 for ims, cap in done) + pad
    im = Image.new('RGB', (W, H), (22, 22, 22)); d = ImageDraw.Draw(im)
    d.text((pad, 18), title, font=f1, fill=(240, 240, 240))
    for i, h in enumerate(heads): d.text((pad + i * (cw + pad), 70), h, font=f2, fill=(200, 200, 200))
    y = top
    for ims, cap in done:
        for i, p in enumerate(ims): im.paste(p, (pad + i * (cw + pad), y))
        y += ims[0].height + 10
        for line in cap: d.text((pad, y), line, font=f3, fill=(215, 215, 215)); y += 30
        y += 20
    im.save(os.path.join(OUT, name + '.jpg'), quality=QUALITY, optimize=True)
    print(name, im.size, os.path.getsize(os.path.join(OUT, name + '.jpg')) // 1000, 'kB')

THREE = ['The sky before (NASA, from Gaia)', "The app's own sky, second round", "The app's own sky now"]
SKIES = ['before', 'files:' + R2, 'files:' + NOW]
sheet('1-the-middle', "The galaxy's middle: the same view of three skies", THREE, SKIES, [
    (0, 0, 58, ["The usual lens. Now: dark clouds as flecks, threads and veils where the second round had soft billows; the light between",
                "them mottled; the middle whiter and a little rose, no longer brown."]),
    (0, 0, 100, ["A wide lens. Still short of the sky before: the dark lane is an even bar where the real one is ragged masses."]),
])
sheet('2-close', 'Through a lens twice as long', THREE, SKIES, [
    (-4, 15, 29, ["Above the middle (the clouds of Ophiuchus). Threads and small dense flecks in thin veils; the real streamer of",
                  "Rho Ophiuchi stands at its place. Darkness of each cloud is not in the list, so the darkest masses can stand elsewhere."]),
    (3, -7, 30, ["South of the lane. The light is mottled at every size by thin dust in sheets, not by grain laid over it."]),
])
sheet('3-the-rift-and-carina', 'The great rift and Carina', THREE, SKIES, [
    (35, 2, 58, ["The great rift. North of it the light was 2.1 times the sky before's; now 1.5 times (the mark, 1.33, is not reached)."]),
    (-72, 0, 58, ["Toward Carina. Half the sky before's light in the second round; now two thirds (the mark, 0.8, is not reached):",
                  "the list gives no distances, so far clouds are still drawn too near. The Coalsack is at the right."]),
])
if PHOTO:
    sheet('4-beside-a-photograph', 'Beside a photograph of the real sky (to judge by only; nothing of it is in the app)',
          ['A photograph: ESO/S. Brunier (CC BY 4.0), cut to the view and reduced', "The app's own sky now"], ['photo', 'files:' + NOW], [
        (0, 0, 58, ["The middle at the usual lens."]),
        (0, 0, 100, ["A wide lens."]),
    ])
if APP:
    sheet('5-in-the-app', "The sky now in the app itself (the test browser, at the user's window)",
          ["The galaxy's middle, the usual lens", 'Low orbit over the night side'], ['app:sky-middle-eye.png', 'app:sky-orbit-eye.png'], [
        (0, 0, 0, ["Photographed in the app: the same sky as the kit draws on sheets 1 to 4. At the right the band rises over the dark Earth,",
                   "the Large Magellanic Cloud at the left."]),
    ])
