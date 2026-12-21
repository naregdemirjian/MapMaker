# The look sheet (D907; the plan, step 5: "the new spiral beside M51, M101, NGC 1300, NGC 4414"): the studio's new
# default spiral (look 4) beside Hubble's four twins at the same scale, at the user's map size (1,916 × 1,118): every
# picture as the kit measures it (run.py's judged pictures: half-light radius 220 px, one JPEG at 85); above, whole at
# 0.42 of that scale; below, a piece of each one pixel to one, 0.85 half-light radii out along its long axis.
#   python3 -I look.py <run.py's out folder> <out .jpg>
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import measure as M

PAGE = (1916, 1118)
BG, TILE, INK, INK2 = (11, 11, 11), (0, 0, 0), (239, 239, 239), (156, 156, 156)


def font(size, bold=False):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def whole(im, g, side, half=2.0):
    """±`half` half-light radii round the middle (black past the picture), `side` px across."""
    r = int(round(half * g['rh']))
    out = Image.new('RGB', (2 * r, 2 * r), TILE)
    out.paste(im, (r - g['cx'], r - g['cy']))
    return out.resize((side, side), Image.LANCZOS)


def piece(im, g, w, h, at=0.85):
    """A piece w × h one pixel to one, `at` half-light radii out along the long axis (the side with more of the galaxy in the picture)."""
    best = None
    for sgn in (1, -1):
        x = g['cx'] + sgn * at * g['rh'] * g['major'][0]
        y = g['cy'] + sgn * at * g['rh'] * g['major'][1]
        x0, y0 = int(round(x - w / 2)), int(round(y - h / 2))
        fits = x0 >= 0 and y0 >= 0 and x0 + w <= im.width and y0 + h <= im.height
        if best is None or (fits and not best[2]):
            best = (x0, y0, fits)
    x0, y0 = max(0, min(im.width - w, best[0])), max(0, min(im.height - h, best[1]))
    return im.crop((x0, y0, x0 + w, y0 + h))


def main(run_out, out_jpg):
    twins = json.load(open(os.path.join(KIT, 'twins.json')))
    tiles = [('today-studio-default.jpg', 'The new default spiral', 'made by the app: look 4, face on (4 arms, winding 14°, a bar)')]
    tiles += [(f"twin-{t['name'].replace(' ', '')}.jpg", t['name'], f"{t['galaxy'].split(', ', 1)[1]} · Hubble {t['source'].rstrip('/').split('/')[-1]}") for t in twins]
    side, gap, x0 = 368, 11, 16
    sheet = Image.new('RGB', PAGE, BG)
    d = ImageDraw.Draw(sheet)
    d.text((x0, 10), "The new default spiral beside Hubble's M51, M101, NGC 1300 and NGC 4414, at the same scale", font=font(19, True), fill=INK)
    d.text((x0, 36), 'Each brought to the judging scale (half-light radius 220 px, one JPEG at 85, as the kit measures it). Above: whole, at 0.42 of that scale. Below: a piece of each, one pixel to one.', font=font(14), fill=INK2)
    for i, (f, name, small) in enumerate(tiles):
        im = Image.open(os.path.join(run_out, 'judged', f)).convert('RGB')
        g = M.geometry(np.asarray(im).astype(np.float64) / 255.0)
        x = x0 + i * (side + gap)
        sheet.paste(whole(im, g, side), (x, 64))
        d.text((x, 64 + side + 6), name, font=font(15, True), fill=INK)
        d.text((x, 64 + side + 26), small, font=font(12), fill=INK2)
        sheet.paste(piece(im, g, side, 560), (x, 64 + side + 56))
    credits = ' · '.join(f"{t['name']}: {t['credit']} ({t['licence'].split(';')[0].split(' (')[0]})" for t in twins)
    y = 64 + side + 56 + 560 + 6
    words, line = credits.split(' '), ''
    for wd in ['Photographs', 'for', 'this', 'sheet', 'only.'] + words:
        if d.textlength(line + ' ' + wd, font=font(11)) > PAGE[0] - 2 * x0:
            d.text((x0, y), line, font=font(11), fill=INK2)
            y += 15
            line = wd
        else:
            line = (line + ' ' + wd).strip()
    d.text((x0, y), line, font=font(11), fill=INK2)
    sheet.save(out_jpg, quality=92, subsampling=0)
    print(out_jpg, 'text ends at', y + 15)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
