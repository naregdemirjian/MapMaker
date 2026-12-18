# The honest gap sheet (D903; the plan, step 4a): the studio's default spiral beside Hubble's four spirals at the same
# scale, with 1:1 pieces at the judging scale and the two plain-noise controls; then every measure with its band, where
# today's spirals fall and whether it gates. Two pages of HTML, photographed by sheet.mjs. Given a render of the spiral
# as it was before (D904: step 4a's), both pages show it beside the spiral now.
#   python3 -I sheet.py <out folder of run.py> [<before.png> <its label>]   (writes <out>/sheet/pictures.html and measures.html)
import html, json, os, sys
import numpy as np
from PIL import Image

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import measure as M

# The sheet's colours (the dataviz skill's dark steps, checked with its validator): today's default spiral, fractal
# noise, white grain; the twins in the secondary ink.
INK, INK2, SURFACE, PLANE, GRID, BASE = '#efefef', '#9c9c9c', '#191919', '#0b0b0b', '#303030', '#474747'
TODAY_C, FRACTAL_C, GRAIN_C, BEFORE_C = '#338ced', '#e76624', '#00a888', '#9c9c9c'
TODAY_NAMES = {'studio-default': 'Today\'s default spiral (the studio: 4 arms, winding 14°, a bar)', 'own-default': 'today\'s custom galaxy, the same six settings', 'own-two-arms': 'two arms, no bar', 'milkyway': 'the Milky Way'}
CSS = f'''
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: {PLANE}; color: {INK}; font: 15px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif; }}
.page {{ width: 1916px; padding: 22px 28px; }}
h1 {{ font-size: 24px; margin: 0 0 4px; font-weight: 650; }}
.sub {{ color: {INK2}; margin: 0 0 16px; }}
.row {{ display: flex; gap: 14px; align-items: flex-start; }}
.tile {{ background: {SURFACE}; border-radius: 8px; padding: 8px; }}
.tile img {{ display: block; border-radius: 4px; }}
.cap {{ color: {INK}; font-size: 14px; margin-top: 6px; }}
.cap small {{ color: {INK2}; font-size: 12px; display: block; }}
.label {{ color: {INK2}; font-size: 13px; text-transform: none; margin: 14px 0 6px; }}
.credits {{ color: {INK2}; font-size: 11.5px; margin-top: 12px; }}
table {{ border-collapse: collapse; width: 100%; }}
td, th {{ padding: 0 8px; height: 38px; }}
th {{ color: {INK2}; font-weight: 500; font-size: 13px; text-align: left; height: 26px; }}
tr.group td {{ color: {INK}; font-weight: 650; font-size: 15px; height: 34px; padding-top: 8px; border-bottom: 1px solid {BASE}; }}
tr.m td {{ border-bottom: 1px solid {GRID}; }}
.num {{ font-variant-numeric: tabular-nums; color: {INK2}; font-size: 13px; white-space: nowrap; }}
.in {{ color: {INK}; white-space: nowrap; }}
.legend {{ display: flex; gap: 22px; color: {INK2}; font-size: 13px; margin: 6px 0 10px; align-items: center; flex-wrap: wrap; }}
.legend svg {{ vertical-align: middle; margin-right: 6px; }}
.headline {{ font-size: 17px; margin: 4px 0 8px; }}
'''


def fmt(v):
    if v is None:
        return '–'
    a = abs(v)
    return f'{v:.0f}' if a >= 100 else f'{v:.1f}' if a >= 10 else f'{v:.2f}' if a >= 1 else f'{v:.3f}'


def crop_same_scale(src, dst, half=2.0, side=340):
    """A square of ±`half` half-light radii round the galaxy's middle (black past the picture), `side` px across."""
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float64) / 255.0
    g = M.geometry(a)
    r = int(round(half * g['rh']))
    out = Image.new('RGB', (2 * r, 2 * r))
    out.paste(Image.open(src).convert('RGB'), (r - g['cx'], r - g['cy']))
    out.resize((side, side), Image.LANCZOS).save(dst, quality=92)
    return g


def crop_one_to_one(src, dst, g, at=0.85, side=300):
    """A piece `side` px square at the judging scale (one pixel each), centred `at` radii out along the long axis."""
    im = Image.open(src).convert('RGB')
    best = None
    # (The side of the long axis with more of the galaxy in the picture.)
    for sgn in (1, -1):
        x = g['cx'] + sgn * at * g['rh'] * g['major'][0]
        y = g['cy'] + sgn * at * g['rh'] * g['major'][1]
        x0, y0 = int(round(x - side / 2)), int(round(y - side / 2))
        fits = x0 >= 0 and y0 >= 0 and x0 + side <= im.width and y0 + side <= im.height
        if best is None or (fits and not best[2]):
            best = (x0, y0, fits)
    x0, y0, _ = best
    x0, y0 = max(0, min(im.width - side, x0)), max(0, min(im.height - side, y0))
    im.crop((x0, y0, x0 + side, y0 + side)).save(dst, quality=92)


def pictures_page(out, res, twins, before=None):
    sd = os.path.join(out, 'sheet')
    J = lambda n: os.path.join(out, 'judged', n)
    tiles = [('before.jpg', before[1], 'the studio\'s new galaxy, face on, as it was')] if before else []
    tiles += [('today-studio-default.jpg', 'Now' if before else 'Today\'s default spiral', 'the studio\'s new galaxy, face on (4 arms, winding 14°, a bar)')]
    tiles += [(f"twin-{t['name'].replace(' ', '')}.jpg", t['name'], f"{t['galaxy'].split(', ', 1)[1] if ', ' in t['galaxy'] else ''} · Hubble {t['source'].rstrip('/').split('/')[-1]}") for t in twins]
    side = 280 if before else 344
    cells, pieces = [], []
    for f, name, small in tiles:
        g = crop_same_scale(J(f), os.path.join(sd, 'whole-' + f), half=2.0, side=side)
        crop_one_to_one(J(f), os.path.join(sd, 'piece-' + f), g, side=side)
        cells.append(f'<div class="tile"><img src="whole-{f}" width="{side}" height="{side}"><div class="cap">{html.escape(name)}<small>{html.escape(small)}</small></div></div>')
        pieces.append(f'<div class="tile"><img src="piece-{f}" width="{side}" height="{side}"><div class="cap">{html.escape(name)}<small>0.85 half-light radii out, one pixel to one</small></div></div>')
    ctrl = []
    for f, name, small in (('control-fractal-grey-x1-seed1.jpg', 'Plain fractal noise', 'grey, as much texture as Hubble\'s spirals: the gate must refuse it'), ('control-grain-colour-x1-seed1.jpg', 'Plain white grain', 'in each colour, as much texture: refused too')):
        g = crop_same_scale(J(f), os.path.join(sd, 'whole-' + f), half=2.0, side=200)
        crop_one_to_one(J(f), os.path.join(sd, 'piece-' + f), g, side=200)
        ctrl.append(f'<div class="tile" style="display:flex;gap:10px;align-items:center"><img src="whole-{f}" width="200" height="200"><img src="piece-{f}" width="200" height="200"><div class="cap" style="width:200px">{html.escape(name)}<small>{html.escape(small)}; left whole, right one pixel to one</small></div></div>')
    credits = ' · '.join(f"{t['name']}: {html.escape(t['credit'])} ({html.escape(t['licence'].split(';')[0].split(' (')[0])})" for t in twins)
    body = f'''<div class="page">
<h1>{'The studio\'s default spiral, before and now, beside Hubble\'s' if before else 'Today\'s default spiral beside Hubble\'s'}, at the same scale</h1>
<p class="sub">Every picture brought to the judging scale: its half-light radius 220 px, then one JPEG at quality 85, as the kit measures it. Whole galaxies at 0.39 of that scale; below, pieces one pixel to one.</p>
<div class="row">{''.join(cells)}</div>
<div class="label">Pieces at the judging scale, one pixel to one</div>
<div class="row">{''.join(pieces)}</div>
<div class="label">The controls: plain noise on a disc with the twins' light, as much texture as theirs</div>
<div class="row">{''.join(ctrl)}</div>
<div class="credits">Photographs for measuring and this sheet only, not in the app. {credits}. M51 cropped to its left 72 % (its companion left out).</div>
</div>'''
    with open(os.path.join(sd, 'pictures.html'), 'w') as f:
        f.write(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>')


MARK = 7


def dotplot(row, controls, width=860, height=38, before=None):
    """One measure on its own scale: the twins' band (filled), widened (outline), the twins (ticks), the controls at the
    twins' texture (a line over their range, a mark at each kind's middle), today's other spirals (rings), the default (dot)."""
    lo, hi = row['band']
    wlo, whi = row['widened']
    today = [v for v in row['today'].values() if v is not None]
    cv = {k: [c[row['key']] for c in controls if c['kind'] == k and c.get(row['key']) is not None] for k in ('fractal', 'grain')}
    vals = [wlo, whi] + today + cv['fractal'] + cv['grain'] + ([before] if before is not None else [])
    a, b = min(vals), max(vals)
    pad = (b - a) * 0.06 or 1
    a, b = a - pad, b + pad
    X = lambda v: 14 + (v - a) / (b - a) * (width - 28)
    y = height / 2
    s = [f'<svg width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
         f'<line x1="14" y1="{y}" x2="{width - 14}" y2="{y}" stroke="{BASE}" stroke-width="1"/>',
         f'<rect x="{X(wlo):.1f}" y="{y - 11}" width="{max(1, X(whi) - X(wlo)):.1f}" height="22" rx="4" fill="none" stroke="#6a6a6a" stroke-width="1" stroke-dasharray="3 3"/>',
         f'<rect x="{X(lo):.1f}" y="{y - 9}" width="{max(2, X(hi) - X(lo)):.1f}" height="18" rx="4" fill="#3d3d3d"/>']
    for v in row['twins']:
        s.append(f'<line x1="{X(v):.1f}" y1="{y - 9}" x2="{X(v):.1f}" y2="{y + 9}" stroke="{INK2}" stroke-width="2"/>')
    for k, colour, dy in (('fractal', FRACTAL_C, -12), ('grain', GRAIN_C, 12)):
        if cv[k]:
            m = float(np.median(cv[k]))
            s.append(f'<line x1="{X(min(cv[k])):.1f}" y1="{y + dy}" x2="{X(max(cv[k])):.1f}" y2="{y + dy}" stroke="{colour}" stroke-width="2"/>')
            if k == 'fractal':
                s.append(f'<path d="M{X(m):.1f},{y + dy - 5} l5,8 l-10,0 z" fill="{colour}" stroke="{SURFACE}" stroke-width="1.5"/>')
            else:
                s.append(f'<path d="M{X(m):.1f},{y + dy - 5} l5,5 l-5,5 l-5,-5 z" fill="{colour}" stroke="{SURFACE}" stroke-width="1.5"/>')
    for n, v in row['today'].items():
        if n not in ('studio-default', 'studio-default-s4') and v is not None:
            s.append(f'<circle cx="{X(v):.1f}" cy="{y}" r="4" fill="none" stroke="{TODAY_C}" stroke-width="2"/>')
    v = row['today'].get('studio-default')
    if before is not None:
        if v is not None:
            s.append(f'<line x1="{X(before):.1f}" y1="{y}" x2="{X(v):.1f}" y2="{y}" stroke="{BEFORE_C}" stroke-width="1.5" stroke-dasharray="2 3"/>')
        s.append(f'<circle cx="{X(before):.1f}" cy="{y}" r="5" fill="{SURFACE}" stroke="{BEFORE_C}" stroke-width="2"/>')
    if v is not None:
        s.append(f'<circle cx="{X(v):.1f}" cy="{y}" r="{MARK}" fill="{TODAY_C}" stroke="{SURFACE}" stroke-width="2"/>')
    s.append('</svg>')
    return ''.join(s)


def measures_page(out, res, before=None):
    sd = os.path.join(out, 'sheet')
    controls = [c for c in res['controls'].values() if c['strength'] == 1.0]
    rows = [r for r in res['measures'] if r.get('band')]
    gating = [r for r in rows if r['standing'] == 'gates']
    informing = [r for r in rows if r['standing'] != 'gates']
    ins = lambda rs: sum(1 for r in rs if r.get('today_in', {}).get('studio-default'))
    head = (f"Today's default spiral lies inside the real range on {ins(gating)} of the {len(gating)} measures that gate, "
            f"and on {ins(informing)} of the {len(informing)} that inform.")
    if before:
        was = lambda rs: sum(1 for r in rs if before[0].get(r['key']) is not None and r['widened'][0] <= before[0][r['key']] <= r['widened'][1])
        head = (f"The studio's default spiral now lies inside the real range on {ins(gating)} of the {len(gating)} measures that gate "
                f"({was(gating)} before), and on {ins(informing)} of the {len(informing)} that inform ({was(informing)} before).")
    leg = (f'<div class="legend">'
           f'<span><svg width="36" height="18"><rect x="2" y="3" width="32" height="12" rx="3" fill="#3d3d3d"/></svg>Hubble\'s four spirals: their range</span>'
           f'<span><svg width="36" height="18"><rect x="1" y="1" width="34" height="16" rx="3" fill="none" stroke="#6a6a6a" stroke-dasharray="3 3"/></svg>widened by a quarter: the pass mark</span>'
           f'<span><svg width="14" height="18"><line x1="7" y1="2" x2="7" y2="16" stroke="{INK2}" stroke-width="2"/></svg>each Hubble spiral</span>'
           f'<span><svg width="18" height="18"><circle cx="9" cy="9" r="7" fill="{TODAY_C}"/></svg>{"the studio\'s default spiral now" if before else "today\'s default spiral"}</span>'
           + (f'<span><svg width="18" height="18"><circle cx="9" cy="9" r="5" fill="{SURFACE}" stroke="{BEFORE_C}" stroke-width="2"/></svg>{html.escape(before[1].lower())}</span>' if before else '') +
           f'<span><svg width="18" height="18"><circle cx="9" cy="9" r="4" fill="none" stroke="{TODAY_C}" stroke-width="2"/></svg>today\'s other spirals (the same six settings, two arms, the Milky Way)</span>'
           f'<span><svg width="30" height="18"><line x1="1" y1="9" x2="29" y2="9" stroke="{FRACTAL_C}" stroke-width="2"/><path d="M15,4 l5,8 l-10,0 z" fill="{FRACTAL_C}"/></svg>fractal noise (range, middle)</span>'
           f'<span><svg width="30" height="18"><line x1="1" y1="9" x2="29" y2="9" stroke="{GRAIN_C}" stroke-width="2"/><path d="M15,4 l5,5 l-5,5 l-5,-5 z" fill="{GRAIN_C}"/></svg>white grain (range, middle)</span>'
           f'</div>')
    trs = []
    for title, rs in (('Gate: each must lie inside its widened range', gating), ('Inform: shown against the real range, but plain noise can pass them, or the photographs show too little', informing)):
        trs.append(f'<tr class="group"><td colspan="4">{html.escape(title)}</td></tr>')
        for r in rs:
            v = r['today'].get('studio-default')
            inside = r.get('today_in', {}).get('studio-default')
            mark = '✓ inside' if inside else ('✗ below' if v is not None and v < r['widened'][0] else '✗ above' if v is not None else '–')
            why = r.get('why', '')
            trs.append(f'<tr class="m"><td style="width:520px">{html.escape(r["name"])}<div class="num" style="font-size:11.5px">{html.escape(why)}</div></td>'
                       f'<td>{dotplot(r, controls, before=before[0].get(r["key"]) if before else None)}</td>'
                       f'<td class="num" style="width:190px">real {fmt(r["band"][0])} to {fmt(r["band"][1])}<br>{"now" if before else "today"} {fmt(v)}' + (f' (before {fmt(before[0].get(r["key"]))})' if before else '') + '</td>'
                       f'<td class="in" style="width:96px">{mark}</td></tr>')
    body = f'''<div class="page">
<h1>{'The gap now: the studio\'s default spiral before and now' if before else 'The honest gap: today\'s default spiral'}, measure by measure, against Hubble's</h1>
<p class="headline">{html.escape(head)}</p>
<p class="sub">Every picture at the judging scale (half-light radius 220 px, one JPEG at quality 85), face on. The controls are plain noise with as much texture as the Hubble spirals; a measure they pass cannot tell a galaxy from noise, so it only informs.</p>
{leg}
<table><tr><th>Measure</th><th>Where each lies (each measure on its own scale)</th><th>Numbers</th><th>Today</th></tr>{''.join(trs)}</table>
</div>'''
    with open(os.path.join(sd, 'measures.html'), 'w') as f:
        f.write(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>')


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(os.path.join(out, 'sheet'), exist_ok=True)
    res = json.load(open(os.path.join(out, 'results.json')))
    twins = json.load(open(os.path.join(KIT, 'twins.json')))
    before = None
    if len(sys.argv) > 3:
        # (The spiral as it was: brought to the judging scale and measured as the rest.)
        before = (M.judge(sys.argv[2], None, os.path.join(out, 'judged', 'before.jpg')), sys.argv[3])
    pictures_page(out, res, twins, before)
    measures_page(out, res, before)
    print('written', os.path.join(out, 'sheet'))
