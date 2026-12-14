"""The test of the app's fill templates (D400): what each makes (written by `made.ts`), measured by the tool that
measured the real places, beside the range of its real examples in `numbers.json`.

    node --experimental-strip-types made.ts <folder> && python3 made.py <folder> [sheet.jpg]

With a second name, a sheet is drawn too: each template's square as the real places are drawn in figures 11 and 12
(600 m across), its numbers under it beside the range of the real ones.
"""
import json, sys
from pathlib import Path
here = Path(__file__).parent
folder = Path(sys.argv[1])
sheet = Path(sys.argv[2]) if len(sys.argv) > 2 else None
# (The drawing and measuring tools read their folders from the command line: the made squares' folder for all.)
sys.argv = [sys.argv[0], str(folder), str(here / 'numbers.json'), str(folder)]
from osmload import Sample
from measure import fabric

real = json.loads((here / 'numbers.json').read_text())['fabrics']
# What a template must match, and how far outside the real range it may fall (a share of the range's ends).
KEYS = [('per_ha', 'buildings a hectare'), ('covered_pct', 'ground built on, %'), ('area_p50', 'the usual footprint, m²'),
        ('disparity_90_10', 'the big against the small'), ('attached_pct', 'sharing a wall, %'), ('front_common', 'fronts apart, m'),
        ('block_short', 'a block, short side, m'), ('block_long', 'a block, long side, m'), ('aligned_pct', 'square to the street, %')]
bad = 0
cards = []
for f in sorted(folder.glob('*.json')):
    d = json.loads(f.read_text())
    r = fabric(Sample(f))
    fam = [v for v in real.values() if v['family'] == d['family']]
    lines = []
    print(f"\n{d['name']}  (beside {len(fam)} real: {', '.join(v['name'] for v in fam)})")
    for k, what in KEYS:
        vals = [v[k] for v in fam if v.get(k) is not None]
        if not vals or r.get(k) is None:
            print(f"  {what:32s} {r.get(k)!s:>8}   (not measured)")
            continue
        lo, hi = min(vals), max(vals)
        # (The commonest street width is read within 3 m either way, and of streets all alike it reads the low end:
        # the app's is taken by its middle value.)
        mine = r['front_p50'] if k == 'front_common' else r[k]
        # Inside the range of the real places, by a tenth; a share in per cent by three points.
        ok = lo * 0.9 <= mine <= hi * 1.1 or (k.endswith('_pct') and lo - 3 <= mine <= hi + 3)
        r = dict(r); r[k] = mine
        bad += 0 if ok else 1
        print(f"  {what:32s} {r[k]:>8}   real {lo} to {hi}   {'' if ok else '<-- outside'}")
        lines.append((what, r[k], lo, hi, ok))
    cards.append((f, d, fam, lines))
print(f"\n{bad} outside the real range (by more than a tenth)")
if sheet:
    import draw
    from PIL import Image, ImageDraw
    K, mapsz, view, pad, gap, capt, head = draw.K, 560, 600.0, 28, 16, 236, 92
    cols = 3
    rows = -(-len(cards) // cols)
    Wd, Hd = pad * 2 + cols * mapsz + (cols - 1) * gap, head + rows * (mapsz + capt) + (rows - 1) * gap + 56
    im = Image.new('RGB', (Wd * K, Hd * K), draw.BG)
    dr = ImageDraw.Draw(im)
    dr.text((pad * K, 24 * K), 'What the app\'s templates make, drawn as the real places are', font=draw.font('Bold', 23), fill=draw.INK)
    dr.text((pad * K, 56 * K), 'Each filled into a square of open land by the Fill tool\'s own routine, then measured by the tool that measured the real places (figures 11 and 12).', font=draw.font('Regular', 13.5), fill=draw.SOFT)
    for k, (f, d, fam, lines) in enumerate(cards):
        x, y = (pad + (k % cols) * (mapsz + gap)) * K, (head + (k // cols) * (mapsz + capt + gap)) * K
        dr.rectangle([x - 1, y - 1, x + mapsz * K, y + (mapsz + capt) * K], fill=draw.CARD, outline=draw.LINE)
        im.paste(draw.draw_map(Sample(f), mapsz, view), (x, y))
        dr = ImageDraw.Draw(im)
        if k == 0:
            bx, by = x + 12 * K, y + (mapsz - 16) * K
            dr.rectangle([bx - 5 * K, by - 16 * K, bx + (100 / view * mapsz + 46) * K, by + 8 * K], fill='#ffffff')
            dr.rectangle([bx, by, bx + 100 / view * mapsz * K, by + 3 * K], fill=draw.INK)
            dr.text((bx, by - 14 * K), '100 m', font=draw.font('Regular', 9.5), fill=draw.INK)
        ty = y + (mapsz + 9) * K
        dr.text((x + 10 * K, ty), d['name'], font=draw.font('SemiBold', 15), fill=draw.INK)
        dr.text((x + 10 * K, ty + 22 * K), ('measured beside ' + ', '.join(v['name'].split(',')[0] for v in fam)).upper(), font=draw.font('Medium', 9.5), fill='#9a5b2e')
        for q, (what, mine, lo, hi, ok) in enumerate(lines):
            yy = ty + (44 + 19 * q) * K
            dr.text((x + 10 * K, yy), what, font=draw.font('Regular', 12), fill=draw.INK)
            dr.text((x + 250 * K, yy), f'{mine:g}', font=draw.font('SemiBold', 12), fill=draw.INK if ok else '#b3261e')
            dr.text((x + 320 * K, yy), f'real {lo:g} to {hi:g}', font=draw.font('Regular', 12), fill=draw.SOFT)
    dr.text((pad * K, (Hd - 34) * K), 'Each square is 600 m across, north up. Buildings black; streets white. "Real": the lowest and the highest of the real places of that kind. The made squares are the app\'s own; no map data is in them.', font=draw.font('Regular', 11.5), fill=draw.SOFT)
    print(draw.save(im, sheet))
sys.exit(1 if bad else 0)
