"""Draws the whole cities at one scale with their numbers: one row for each family of layout.

python3 citydraw.py [data folder] [citynumbers.json] [out folder: the design's figure 14 is written there]
Map data © OpenStreetMap contributors (ODbL): the credit is written on the sheet.
"""
import json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from cities import CITIES, HALF
from cityload import City

here = Path(__file__).parent
data = Path(sys.argv[1]) if len(sys.argv) > 1 else here / 'cdata'
nums = json.loads((Path(sys.argv[2]) if len(sys.argv) > 2 else here / 'citynumbers.json').read_text())
outd = Path(sys.argv[3]) if len(sys.argv) > 3 else here / 'out'
outd.mkdir(parents=True, exist_ok=True)

K = 2
FD = '/usr/share/fonts/opentype/inter/'
font = lambda w, s: ImageFont.truetype(f'{FD}Inter-{w}.otf', int(s * K))
BG, CARD, INK, SOFT, LINE = '#f3f1ed', '#ffffff', '#1f1d1b', '#6b6660', '#ddd8d0'
GROUND, WATER, GREEN, WORKS, AIR, RUNWAY = '#f6f3ee', '#a8cbe3', '#d5e5c4', '#ddd2e3', '#dedad3', '#4f4a45'
RAIL, SECOND, PRIMARY, MOTOR = '#8f8a84', '#c3bbb0', '#5d5750', '#d8702a'

ABOUT = {
    'One grid': 'Main roads in two directions, repeating at one distance; motorways and old diagonals cut across.',
    'Rings and spokes': 'Roads run out from the centre, and ring roads tie them together.',
    'Grown along old roads': 'No plan as a whole: the old roads to other towns became the spokes, and the gaps filled in.',
    'Shaped by the land': 'The shore, the water and the hills decide where the roads can run.',
    'Planned as a whole': 'Drawn in one go on empty land: a geometry of its own, wide green gaps, few main roads.',
    'Several forms at once': 'Most cities: a grid crossed by spokes, rings round an old middle, a mesh of motorways with many centres.',
}


def draw_city(C, size):
    W = int(size * K)
    im = Image.new('RGB', (W, W), GROUND)
    d = ImageDraw.Draw(im)
    s = W / (2 * C.half)
    X = lambda p: ((p[0] + C.half) * s, (C.half - p[1]) * s)

    def fill(g, col, hole=GROUND):
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            if p.geom_type != 'Polygon':
                continue
            d.polygon([X(c) for c in p.exterior.coords], fill=col)
            for r in p.interiors:
                if len(r.coords) > 3:
                    d.polygon([X(c) for c in r.coords], fill=hole)

    for a in C.woods:
        if a['area'] >= 3e5:
            fill(a['g'], GREEN)
    for a in C.parks:
        if a['area'] >= 1e5:
            fill(a['g'], GREEN)
    for a in C.industry:
        fill(a['g'], WORKS)
    for a in C.aero:
        fill(a['g'], AIR)
    sea = C.sea()
    if sea is not None:
        fill(sea, WATER)
    for a in C.water:
        fill(a['g'], WATER)
    for rv in C.rivers:
        d.line([X(p) for p in rv['pts']], fill=WATER, width=int((2.2 if rv['kind'] == 'river' else 1.2) * K))
    for rw in C.runways:
        if rw['len'] > 1200:
            d.line([X(p) for p in rw['pts']], fill=RUNWAY, width=int(1.6 * K))
    for rl in C.rails:
        if rl['kind'] == 'rail':
            d.line([X(p) for p in rl['pts']], fill=RAIL, width=max(1, int(0.6 * K)))
    for cls, col, w in (('secondary', SECOND, 0.9), ('primary', PRIMARY, 1.3), ('trunk', MOTOR, 2.3), ('motorway', MOTOR, 2.3)):
        for r in C.roads:
            if r['cls'] == cls:
                d.line([X(p) for p in r['pts']], fill=col, width=max(1, int(round(w * K))))
    # circles at 10 and 20 km, dotted; the centre
    for rad in (10000, 20000):
        n = int(2 * math.pi * rad * s / (5 * K))
        for i in range(0, n, 2):
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 0.9) / n
            d.line([X((rad * math.cos(a0), rad * math.sin(a0))), X((rad * math.cos(a1), rad * math.sin(a1)))], fill='#2b2724', width=max(1, int(0.5 * K)))
    c = X((0, 0))
    d.ellipse([c[0] - 4 * K, c[1] - 4 * K, c[0] + 4 * K, c[1] + 4 * K], outline='#1f1d1b', width=int(1.4 * K), fill='#ffffff')
    return im


def km(v):
    return f'{v:.0f}' if abs(v - round(v)) < 0.05 or v >= 10 else f'{v:.1f}'


# Found by the rule, left out by hand: chains of separate roads that happen to go round, not a ring road.
NOT_RINGS = {'london': (6.2,), 'melbourne': (2.5,)}


def ring_list(m, cid=None):
    """The rings worth naming. Motorways and trunk roads: a ring where three quarters of its land sectors hold it and it
    keeps its distance (a road that only passes by does not). Main streets: only close in, only unbroken, and only
    where the middle is not a grid (a grid's own streets close into squares)."""
    big = [x for x in m['rings'] if x['cover'] >= 0.75 and x['to'] <= 2.4 * x['from'] and x['km'] not in NOT_RINGS.get(cid, ())]
    whole = [x['km'] for x in big if x['of_circle'] >= 0.7]
    half = [x['km'] for x in big if x['of_circle'] < 0.7]
    inner = []
    if m['grid']['share_5km'] < 0.5:
        for x in m['rings_main']:
            if x['cover'] >= 0.9 and x['km'] < 6.5 and x['of_circle'] >= 0.85 and all(abs(x['km'] - k) > 0.22 * max(k, x['km']) for k in whole + half):
                inner.append(x['km'])
    return whole, half, inner


def said(v, unit=' km out'):
    v = [km(x) for x in v]
    return (', '.join(v[:-1]) + ' and ' + v[-1] if len(v) > 1 else v[0]) + unit


def caption(m, cid=None):
    g = m['grid']
    l1 = f"main roads on one grid: {round(g['share'] * 100)} %"
    rep = [x for x in g['repeat'] if x['strength'] >= 0.3 and x['m']]
    if g['share'] >= 0.55 and len(rep) == 2:
        a, b = sorted(x['m'] for x in rep)
        l1 += f" · repeating every {a / 1000:.1f} km" if abs(a - b) <= 0.15 * b else f" · repeating every {a / 1000:.1f} and {b / 1000:.1f} km"
    l2 = f"a main road every {m['spacing_m']['all'] / 1000:.1f} km · {round(m['outward'] * 100)} % run outward, {round(m['round'] * 100)} % round"
    whole, half, inner = ring_list(m, cid)
    bits = []
    if whole:
        bits.append(('ring roads ' if len(whole) > 1 else 'ring road ') + said(whole))
    if half:
        bits.append(('half rings ' if len(half) > 1 else 'half a ring ') + said(half))
    if inner:
        bits.append(('rings of streets ' if len(inner) > 1 else 'ring of streets ') + said(inner))
    l3 = ' · '.join(bits) if bits else 'no ring road'
    a = m['airports'][0] if m['airports'] else None
    if not a:
        l4 = 'no large airport in the square'
    elif a['cut']:  # partly outside the square: its runways may be missing, so their length is not given
        l4 = f"airport {km(a['out_km'])} km out, at the edge of the square: {km(a['km2'])} km²"
    else:
        l4 = f"airport {km(a['out_km'])} km out: {km(a['km2'])} km², longest runway {a['runway_m'] / 1000:.1f} km"
    mt = m['metro']
    l5 = f"railways out of the city: {m['rail_lines_8km']}"
    if mt.get('apart_m'):
        l5 += f" · metro stops {mt['apart_m'] / 1000:.1f} km apart"
    return l1, l2, l3, l4, l5


def save(im, path):
    w, h = im.size
    im = im.resize((1800, round(h * 1800 / w)), Image.LANCZOS)
    im.save(path.with_suffix('.jpg'), quality=84, optimize=True, progressive=True)
    return im.size


def sheet(path):
    cols, mapsz, pad, gap, capt, strip, head = 4, 420, 28, 16, 110, 46, 92
    fams = []
    for cid, name, fam, la, lo in CITIES:
        if cid in nums and (data / f'{cid}.lines.json').exists():
            if not fams or fams[-1][0] != fam:
                fams.append((fam, []))
            fams[-1][1].append((cid, name, la, lo))
    Wd = pad * 2 + cols * mapsz + (cols - 1) * gap
    Hd = head + sum(strip + math.ceil(len(c) / cols) * (mapsz + capt + gap) for _, c in fams) + 62
    im = Image.new('RGB', (Wd * K, Hd * K), BG)
    d = ImageDraw.Draw(im)
    d.text((pad * K, 24 * K), 'Whole cities at one scale: how the main roads are laid out', font=font('Bold', 23), fill=INK)
    d.text((pad * K, 56 * K), 'Each square is 50 km across, the largest city map of the design, with the old or business centre in the middle. Twenty-four cities in six families, measured from the map.', font=font('Regular', 13.5), fill=SOFT)
    fT, fF, fN, fS = font('SemiBold', 13.5), font('SemiBold', 14.5), font('Regular', 11.5), font('Regular', 9.5)
    y = head
    for fam, cs in fams:
        d.text((pad * K, (y + 10) * K), fam, font=fF, fill='#9a5b2e')
        d.text(((pad + 12) * K + d.textlength(fam, font=fF), (y + 12) * K), ABOUT[fam], font=font('Regular', 12.5), fill=SOFT)
        y += strip
        for k, (cid, name, la, lo) in enumerate(cs):
            C = City(data, cid, la, lo, HALF)
            x = (pad + (k % cols) * (mapsz + gap)) * K
            yy = (y + (k // cols) * (mapsz + capt + gap)) * K
            d.rectangle([x - 1, yy - 1, x + mapsz * K, yy + (mapsz + capt) * K], fill=CARD, outline=LINE)
            im.paste(draw_city(C, mapsz), (x, yy))
            d = ImageDraw.Draw(im)
            if fam == fams[0][0] and k == 0:
                bx, by = x + 12 * K, yy + (mapsz - 16) * K
                wpx = 10000 / (2 * HALF) * mapsz
                d.rectangle([bx - 5 * K, by - 16 * K, bx + (wpx + 12) * K, by + 8 * K], fill='#ffffff')
                d.rectangle([bx, by, bx + wpx * K, by + 3 * K], fill=INK)
                d.text((bx, by - 14 * K), '10 km', font=fS, fill=INK)
            ty = yy + (mapsz + 9) * K
            d.text((x + 10 * K, ty), name, font=fT, fill=INK)
            for q, l in enumerate(caption(nums[cid], cid)):
                d.text((x + 10 * K, ty + (21 + 15 * q) * K), l, font=fN, fill=INK)
            print(name, flush=True)
        y += math.ceil(len(cs) / cols) * (mapsz + capt + gap)
    d.text((pad * K, (Hd - 52) * K), 'North up. Orange: motorways and trunk roads; dark: main roads; pale: lesser main roads; thin grey: railways; grey with dark lines: airports and runways; violet: industry; '
           'green: parks and woods. Dotted circles: 10 and 20 km from the centre.', font=font('Regular', 11.5), fill=SOFT)
    d.text((pad * K, (Hd - 34) * K), 'A ring road is named where motorways or trunk roads go round the centre at that distance over three quarters of the land there (half a ring: where water or hills take the rest); '
           'a main road every: twice the land over the length of main roads. Map data © OpenStreetMap contributors.', font=font('Regular', 11.5), fill=SOFT)
    return save(im, path)


if __name__ == '__main__':
    print(sheet(outd / '14-real-city-layouts'))
