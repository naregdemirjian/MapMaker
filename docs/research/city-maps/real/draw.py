"""Draws the real samples at one scale with their numbers: fabrics (buildings black on the ground) and seafronts.

python3 draw.py [data folder] [numbers.json] [out folder: the design's figures 11, 12 and 13 are written there]
Map data © OpenStreetMap contributors (ODbL): the credit is written on every sheet.
"""
import json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from osmload import Sample
from samples import FABRICS, FRONTS

here = Path(__file__).parent
data = Path(sys.argv[1]) if len(sys.argv) > 1 else here / 'data'
nums = json.loads((Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'numbers.json').read_text())
outd = Path(sys.argv[3]) if len(sys.argv) > 3 else here / 'out'
outd.mkdir(parents=True, exist_ok=True)

K = 2  # drawn at twice the size, then made smaller (smooth edges)
FD = '/usr/share/fonts/opentype/inter/'
font = lambda w, s: ImageFont.truetype(f'{FD}Inter-{w}.otf', int(s * K))
BG, CARD, INK, SOFT, LINE = '#f3f1ed', '#ffffff', '#1f1d1b', '#6b6660', '#ddd8d0'
GROUND, BLD, WATER, GREEN, SAND, PARK, ROAD, CASE = '#f4f1ec', '#3f3b38', '#a8cbe3', '#cfe3bd', '#efe0ae', '#e2ddd5', '#ffffff', '#cfc8be'


def draw_map(S, size, view, look='fabric', centre=(0, 0)):
    """A square picture of the sample's middle: `view` metres across, `size` pixels (before K)."""
    W = int(size * K)
    im = Image.new('RGB', (W, W), GROUND)
    d = ImageDraw.Draw(im)
    s = W / view
    X = lambda p: ((p[0] - centre[0] + view / 2) * s, (view / 2 - (p[1] - centre[1])) * s)

    def fill(g, col):
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            if p.geom_type != 'Polygon':
                continue
            d.polygon([X(c) for c in p.exterior.coords], fill=col)
            for r in p.interiors:
                d.polygon([X(c) for c in r.coords], fill=GROUND)

    sea = S.sea()
    if sea is not None:
        fill(sea, WATER)
    for g in S.water:
        fill(g, WATER)
    for g in S.green:
        fill(g, GREEN)
    for g in S.beach:
        fill(g, SAND)
    for g in S.parking:
        fill(g, PARK)
    for g in S.piers:
        fill(g, '#d9d2c6')
    for g in S.footarea:
        fill(g, '#ebe5da')
    widths = {'main': 9, 'local': 6, 'service': 3}
    for pas, extra, col in ((0, 1.6, CASE), (1, 0, ROAD)):
        for st in S.streets:
            if st['cls'] not in widths or st['tunnel']:
                continue
            w = max(1, (widths[st['cls']] + extra) * s)
            d.line([X(c) for c in st['g'].coords], fill=col, width=int(round(w)), joint='curve')
    if look == 'front':
        for st in S.streets:
            if st['cls'] == 'foot' and st['h'] != 'steps':
                d.line([X(c) for c in st['g'].coords], fill='#b0553a', width=max(1, int(1.2 * K)))
    for l in S.rails:
        d.line([X(c) for c in l.coords], fill='#8d8780', width=max(1, int(1 * K)))
    for b in S.buildings:
        fill(b['g'], BLD)
    return im


def save(im, path):
    """The sheet as a figure: 1,800 pixels wide, JPEG quality 84 (as the other figures of the design)."""
    w, h = im.size
    im = im.resize((1800, round(h * 1800 / w)), Image.LANCZOS)
    im.save(path.with_suffix('.jpg'), quality=84, optimize=True, progressive=True)
    return im.size


def n0(v):
    return '–' if v is None else f'{v:,.0f}'


def squares(d, x, y, r, f_small):
    """The small, the usual, the big and the biggest footprint as squares at one scale (1 px = 2.2 m before K)."""
    k = K / 2.2
    vals = [('small', r['area_p10']), ('usual', r['area_p50']), ('big', r['area_p90']), ('biggest', r['area_max'])]
    base = y + 46 * K
    cx = x
    for lab, a in vals:
        side = min(math.sqrt(a) * k, 46 * K)
        clipped = math.sqrt(a) * k > 46 * K
        d.rectangle([cx, base - side, cx + side, base], fill=BLD if not clipped else '#8a3b2a')
        d.text((cx, base + 3 * K), f'{lab}', font=f_small, fill=SOFT)
        d.text((cx, base + 14 * K), f'{n0(a)} m²', font=f_small, fill=INK)
        cx += max(side, 44 * K) + 12 * K


def sheet_fabrics(ids, path, title, sub):
    cols, mapsz, view = 4, 400, 600.0
    pad, gap, capt = 28, 16, 176
    cw = mapsz
    rows = math.ceil(len(ids) / cols)
    Wd = pad * 2 + cols * cw + (cols - 1) * gap
    head = 92
    Hd = head + rows * (mapsz + capt) + (rows - 1) * gap + 56
    im = Image.new('RGB', (Wd * K, Hd * K), BG)
    d = ImageDraw.Draw(im)
    d.text((pad * K, 24 * K), title, font=font('Bold', 23), fill=INK)
    d.text((pad * K, 56 * K), sub, font=font('Regular', 13.5), fill=SOFT)
    fT, fF, fN, fS = font('SemiBold', 13.5), font('Medium', 10.5), font('Regular', 11.5), font('Regular', 9.5)
    meta = {i: (name, fam) for i, name, fam, *_ in FABRICS}
    for k, i in enumerate(ids):
        r = nums['fabrics'][i]
        S = Sample(data / f'{i}.json')
        x = (pad + (k % cols) * (cw + gap)) * K
        y = (head + (k // cols) * (mapsz + capt + gap)) * K
        d.rectangle([x - 1, y - 1, x + cw * K, y + (mapsz + capt) * K], fill=CARD, outline=LINE)
        im.paste(draw_map(S, mapsz, view), (x, y))
        d = ImageDraw.Draw(im)
        if k == 0:  # a scale bar on the first map
            bx, by = x + 12 * K, y + (mapsz - 16) * K
            d.rectangle([bx - 5 * K, by - 16 * K, bx + (100 / view * mapsz + 46) * K, by + 8 * K], fill='#ffffff')
            d.rectangle([bx, by, bx + 100 / view * mapsz * K, by + 3 * K], fill=INK)
            d.text((bx, by - 14 * K), '100 m', font=fS, fill=INK)
        ty = y + (mapsz + 9) * K
        d.text((x + 10 * K, ty), meta[i][0], font=fT, fill=INK)
        d.text((x + 10 * K, ty + 19 * K), meta[i][1].upper(), font=fF, fill='#9a5b2e')
        if r.get('too_few'):
            d.text((x + 10 * K, ty + 40 * K), 'too few buildings mapped', font=fN, fill=SOFT)
            continue
        ph = r['per_ha']
        l1 = (f"{ph:.1f}" if ph < 3 else n0(ph)) + f" buildings a hectare · {n0(r['covered_pct'])} % built on"
        l2 = f"blocks {n0(r.get('block_short'))} × {n0(r.get('block_long'))} m" if r.get('block_short') else 'no closed blocks'
        f1, f9 = r.get('front_p10'), r.get('front_p90')
        if f1 and f9 and f9 >= f1 + 3:
            l3 = f"street fronts {n0(f1)} to {n0(f9)} m apart"
        elif f1:
            l3 = f"street fronts {n0(f1)} m apart"
        else:
            l3 = 'no street fronts'
        l4 = f"big ones {r['disparity_90_10']:.0f}× the small · {n0(r['attached_pct'])} % share a wall"
        for q, l in enumerate((l1, l2, l3, l4)):
            d.text((x + 10 * K, ty + (36 + 15 * q) * K), l, font=fN, fill=INK)
        squares(d, x + 10 * K, ty + 102 * K, r, fS)
    d.text((pad * K, (Hd - 34) * K), 'Each square is 600 m across, north up. Buildings black; streets white; water blue; green: parks. '
           'Fronts: from house front to house front across the street, narrow streets to wide. A red-brown square is bigger than drawn. Footprints under 30 m² (sheds, garages) are left out. '
           'Map data © OpenStreetMap contributors.', font=font('Regular', 11.5), fill=SOFT)
    return save(im, path)


def sheet_fronts(ids, path):
    cols, mapsz, view = 4, 400, 700.0
    pad, gap, capt = 28, 16, 132
    rows = math.ceil(len(ids) / cols)
    Wd = pad * 2 + cols * mapsz + (cols - 1) * gap
    head = 92
    Hd = head + rows * (mapsz + capt) + (rows - 1) * gap + 56
    im = Image.new('RGB', (Wd * K, Hd * K), BG)
    d = ImageDraw.Draw(im)
    d.text((pad * K, 24 * K), 'Real seafronts: from the water to the first buildings', font=font('Bold', 23), fill=INK)
    d.text((pad * K, 56 * K), 'Measured across the shore every 20 m. The bar under each map is the usual cross-section, to scale: sand, the strip with the walk and the road, then the first buildings.', font=font('Regular', 13.5), fill=SOFT)
    fT, fN, fS = font('SemiBold', 13.5), font('Regular', 11.5), font('Regular', 9.5)
    meta = {i: name for i, name, *_ in FRONTS}
    for k, i in enumerate(ids):
        r = nums['fronts'][i]
        S = Sample(data / f'{i}.json')
        x = (pad + (k % cols) * (mapsz + gap)) * K
        y = (head + (k // cols) * (mapsz + capt + gap)) * K
        d.rectangle([x - 1, y - 1, x + mapsz * K, y + (mapsz + capt) * K], fill=CARD, outline=LINE)
        im.paste(draw_map(S, mapsz, view, look='front'), (x, y))
        d = ImageDraw.Draw(im)
        if k == 0:
            bx, by = x + 12 * K, y + (mapsz - 16) * K
            d.rectangle([bx - 5 * K, by - 16 * K, bx + (100 / view * mapsz + 46) * K, by + 8 * K], fill='#ffffff')
            d.rectangle([bx, by, bx + 100 / view * mapsz * K, by + 3 * K], fill=INK)
            d.text((bx, by - 14 * K), '100 m', font=fS, fill=INK)
        ty = y + (mapsz + 9) * K
        d.text((x + 10 * K, ty), meta[i], font=fT, fill=INK)
        beach = (r.get('beach') or {}).get('p50')
        sand_in = (r.get('beach_in') or {}).get('p50')
        road = (r.get('road') or {}).get('p50')
        bld = (r.get('building') or {}).get('p50')
        # the cross-section bar: 1 px = 1 m before K, up to 380 m
        bx, by, bh = x + 10 * K, ty + 26 * K, 16 * K
        m = lambda v: bx + min(v, 370) * K
        d.rectangle([bx - 0, by, bx + 8 * K, by + bh], fill=WATER)
        x0 = bx + 8 * K
        segs = []
        r2f = (r.get('road_to_fronts') or {}).get('p50')
        road_first = road is not None and bld is not None and r2f is not None and r2f > 0
        what = 'walk and road' if road_first else 'walk'
        if beach:
            segs.append((beach, SAND, f'sand {n0(beach)} m'))
        s2f = (r.get('sand_to_fronts') or {}).get('p50')
        if bld and sand_in is not None:
            mid = max(0, s2f if s2f is not None else bld - max(sand_in, 0))
            segs.append((mid, '#e7e2da', f'then {n0(mid)} m of {what} to the first fronts'))
        elif bld:
            segs.append((bld, '#e7e2da', f'no sand · {n0(bld)} m of {what} to the first fronts'))
        cx = x0
        for wv, col, lab in segs:
            w = min(wv, 300) * K
            d.rectangle([cx, by, cx + w, by + bh], fill=col, outline='#c9c1b4')
            cx += w
        d.rectangle([cx, by - 6 * K, cx + 26 * K, by + bh], fill=BLD)
        lab = ' · '.join(s[2] for s in segs)
        d.text((x + 10 * K, by + bh + 6 * K), lab, font=fN, fill=INK)
        rc = (r.get('road_class') or [['?', 0]])[0][0] if r.get('road_class') else None
        rn = (r.get('road_name') or [['?', 0]])[0][0] if r.get('road_name') else None
        ln = (r.get('road_lanes') or [[None, 0]])[0][0] if r.get('road_lanes') else None
        if road_first:
            rn = rn.split(' (')[0] if rn else rn
            l2 = 'the road along the shore' + (f': {rn}' if rn and rn != '?' else '') + (f" ({ln} lane{'' if ln == '1' else 's'})" if ln else '')
        else:
            l2 = 'no road along the shore: the walk meets the buildings'
        d.text((x + 10 * K, by + bh + 22 * K), l2[:70], font=fN, fill=INK)
        if r.get('front_row_area') and r.get('behind_area'):
            l3 = f"first row {n0(r['front_row_area'])} m² each · behind {n0(r['behind_area'])} m²"
            if r.get('front_row_levels') and r.get('behind_levels'):
                l3 += f" · {n0(r['front_row_levels'])} against {n0(r['behind_levels'])} floors"
            d.text((x + 10 * K, by + bh + 38 * K), l3, font=fN, fill=INK)
    d.text((pad * K, (Hd - 34) * K), 'Each square is 700 m across, north up. Sand yellow; walks and cycle paths red-brown; buildings black. '
           'Map data © OpenStreetMap contributors.', font=font('Regular', 11.5), fill=SOFT)
    return save(im, path)


if __name__ == '__main__':
    which = sys.argv[4] if len(sys.argv) > 4 else 'all'
    ids = [i for i, *_ in FABRICS if i in nums['fabrics'] and (data / f'{i}.json').exists()]
    if which in ('all', 'fabrics'):
        half = (len(ids) + 1) // 2
        print(sheet_fabrics(ids[:16], outd / '11-real-cities-1', 'Real cities at one scale (1): grids, courtyards, old centres, rows, lanes',
                            'How buildings stand and how unequal they are, measured from the map. Under each: the small, the usual, the big and the biggest building, as squares at one scale.'))
        print(sheet_fabrics(ids[16:], outd / '12-real-cities-2', 'Real cities at one scale (2): houses, slabs and towers, sheds, big stores',
                            'The same measures. Open ground and car parks take most of the land here; the buildings stand free.'))
    if which in ('all', 'fronts'):
        fids = [i for i, *_ in FRONTS if i in nums['fronts'] and (data / f'{i}.json').exists() and not nums['fronts'][i].get('no_coast')]
        print(sheet_fronts(fids, outd / '13-real-seafronts'))
