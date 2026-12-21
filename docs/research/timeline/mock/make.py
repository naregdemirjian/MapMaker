# The timeline overhaul's drawings (D658; part 2 of docs/TIMELINE_PLAN.md). A design: nothing here is built.
# HTML at the user's window size (1,916 x 1,118), then photographed:
#   python3 docs/research/timeline/mock/make.py <output folder>
#   DSF=2 node docs/research/workflow/mock/shoot.cjs <output folder> d1-tracks d2-periods d3-whole d4-outline d5-table d6-charts
# Built on the workflow drawings (research/workflow/mock2/make.py: its styles, helpers and the Mongols example's data).
# Every event, date, colour and count is the example's. Examples of what a user would add (the app keeps none of them
# today): the periods, the stars, the notes, the statuses and three undated events (two sieges and a council).
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
M2 = os.path.abspath(os.path.join(HERE, '..', '..', 'workflow', 'mock2', 'make.py'))
_src = open(M2).read()
_g = {'__file__': M2, '__name__': 'mock2'}
exec(compile(_src[:_src.index('# ---------------------------------------------------------------- 1. History')], M2, 'exec'), _g)
for _k, _v in _g.items():
    if not _k.startswith('__'): globals()[_k] = _v

CSS2 = CSS + '''
.box.off { background: none; border: 1px solid #5a5a5a; }
.sws { display: flex; gap: 7px; flex-wrap: wrap; padding: 4px 16px 2px; } .sws i { width: 20px; height: 20px; border-radius: 5px; display: inline-block; }
.sws i.on { box-shadow: 0 0 0 2px #232323, 0 0 0 4px #f2f2f2; } .sws i.add { border: 1px dashed #6a6a6a; color: #9a9a9a; font-style: normal; text-align: center; line-height: 18px; }
.opt { display: flex; align-items: center; gap: 8px; padding: 3px 16px; white-space: nowrap; min-height: 28px; }
.opt .r { margin-left: auto; }
.hint { color: #8d8d8d; font-size: 11.5px; padding: 2px 16px 4px; white-space: normal; line-height: 1.4; }
.prow { display: flex; align-items: center; gap: 8px; height: 25px; padding: 0 10px 0 22px; white-space: nowrap; color: #d9d9d9; }
.prow i { width: 16px; height: 4px; border-radius: 2px; flex: none; } .prow .c { margin-left: auto; color: #8a8a8a; font-size: 11.5px; }
.prow.on { background: #24384f; color: #fff; }
.kbd2 { font: 11px Inter; color: #bdbdbd; border: 1px solid #444; border-radius: 4px; padding: 1px 5px; background: #262626; }
'''
def page2(body): return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS2}</style></head><body>{body}</body></html>'
def out(n, body): open(os.path.join(D, n + '.html'), 'w').write(page2(body))

def sic(name, x, y, size=12, color='#cfcfcf', sw=1.8):
    """An icon inside an SVG."""
    return (f'<g transform="translate({x:.1f},{y:.1f}) scale({size / 24:.4f})" style="color:{color}" fill="none" stroke="{color}" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{ICON[name]}</g>')

def mix(c, d, t):
    a = [int(c[i:i + 2], 16) for i in (1, 3, 5)]; b = [int(d[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(a, b))

BADGE_MIN = [1]
KEY = {'The fall of Kiev', 'Battle of Mohi', 'Ögedei dies', 'The empire divides', 'The Yuan dynasty proclaimed', 'Battle of Ain Jalut',
       'The sack of Baghdad', 'The Ilkhanate falls apart', 'The Ming drive out the Yuan', 'Timur takes power', 'Battle of Ankara',
       'The fall of the Jin', 'The great raid', 'Genghis Khan dies'}
NEST = {'Battle of Legnica': 'Into Poland and Hungary', 'Battle of Mohi': 'Into Poland and Hungary'}

# Periods: (row, name, start, end, colour, looks). Looks: edges ('dashed' / 'solid' / None), wash (0, .075 light, .16 strong),
# only (the chapters it is on; None = every track).
PERIODS = [
    ('Ages', 'The empire united', 1206.25, 1260.34, '#7d8fa6', dict()),
    ('Ages', 'The four khanates', 1260.5, 1368.06, '#a68f6b', dict()),
    ('Ages', "Timur's empire", 1370.27, 1405.13, '#5f9e8c', dict()),
    ('Great Khans', 'Ögedei', 1229.7, 1241.944, '#5b8fb9', dict()),
    ('Great Khans', 'Töregene, regent', 1241.944, 1246.646, '#9b7bb8', dict()),
    ('Great Khans', 'Güyük', 1246.646, 1248.302, '#4fa37a', dict()),
    ('Wars', 'The invasion of Europe', 1236.667, 1242.417, '#e0484f', dict(edges='dashed', wash=.075)),
    ('Working', 'Dates to check', 1237.958, 1239.0, '#e0a030', dict(wash=.16, only=['The western campaigns'])),
]
ROWS = ['Ages', 'Great Khans', 'Wars', 'Working']

def label_w(e, size=6.5):
    w = len(e['name']) * (6.95 if e['name'] in KEY else size) + (15 if e['name'] in KEY else 0)
    if e['changes'] >= BADGE_MIN[0]: w += 34 if e['changes'] >= 10 else 28
    return w

def place(evs, X, X0, X1, nest=NEST, pad=10, wfn=None):
    """Events into lanes so that no bar or name overlaps another; parts go in the lanes just under what holds them."""
    lanes, pos, laid = [], {}, []
    for e in sorted(evs, key=lambda e: e['start']):
        x0 = max(X(e['start']), X0 - 6); x1 = min(X(e['end']) if e['end'] else x0, X1)
        w = (wfn or label_w)(e)
        bar = bool(e['end']) and x1 - x0 > 3
        inside = bar and x1 - x0 > w + 14
        a, b = (x0, x1) if inside else (x0 - 9, (x1 if bar else x0) + 8 + w)
        left = not inside and b > X1 + 8
        if left: a, b = x0 - 14 - w, (x1 if bar else x0) + 9
        free = lambda l: all(b + pad < aa or a > bb + pad for aa, bb in lanes[l])
        l = pos[nest[e['name']]] + 1 if e['name'] in nest and nest[e['name']] in pos else 0
        while l < len(lanes) and not free(l): l += 1
        while len(lanes) <= l: lanes.append([])
        lanes[l].append((a, b)); pos[e['name']] = l
        laid.append((e, l, x0, x1, bar, inside, left))
    return laid, len(lanes)

def badge(x, y, n):
    w = 30 if n >= 10 else 24
    return (f'<rect x="{x:.1f}" y="{y}" width="{w}" height="15" rx="3" fill="#33373c"/>' + sic('map', x + 3, y + 2, 11, '#aab3bd', 2)
            + f'<text x="{x + 16:.1f}" y="{y + 11.5}" fill="#c8cfd6" font-size="10.5">{n}</text>')

def draw_event(s, e, yy, x0, x1, bar, inside, left=False, chosen=False):
    col, key = TYPE_COL[e['type']], e['name'] in KEY
    planned = e['changes'] == 0 and e['type'] in LAND
    stroke = ' stroke="#fff" stroke-width="2"' if chosen else (' stroke="#e8c46a" stroke-width="1.4" stroke-dasharray="4 3"' if planned else '')
    op = '.35' if planned else '1'
    if bar:
        s.append(f'<rect x="{x0:.1f}" y="{yy + 3}" width="{x1 - x0:.1f}" height="18" rx="3" fill="{col}" fill-opacity="{op}"{stroke}/>')
        lx = x0 + 7 if inside else x1 + 7
        if left: lx = x0 - 7 - label_w(e)
    else:
        s.append(f'<path d="M{x0:.1f},{yy + 3} l8,9 -8,9 -8,-9z" fill="{col}" fill-opacity="{op}"{stroke or " stroke=\"#ddd\" stroke-width=\".8\""}/>')
        lx = x0 - 12 - label_w(e) if left else x0 + 12
    t = ''
    if key: t += f'<tspan fill="#f2c94c">★ </tspan>'
    t += esc(e['name'])
    wt = ' font-weight="700"' if key else ''
    s.append(f'<text x="{lx:.1f}" y="{yy + 16}" fill="#f0f0f0" font-size="11.5"{wt}>{t}</text>')
    if e['changes'] >= BADGE_MIN[0]:
        bx = lx + len(e['name']) * (6.95 if key else 6.5) + (15 if key else 0) + 6
        s.append(badge(bx, yy + 4.5, e['changes']))
    return lx + label_w(e)

def ruler(s, y, X, V0, V1, step, minor, fmt=str, x0=0, w=1276):
    s.append(f'<rect x="{x0}" y="{y}" width="{w}" height="26" fill="#1d1d1d"/>')
    t = (int(V0 / minor) + 1) * minor
    while t < V1:
        big = abs(t / step - round(t / step)) < 1e-6
        s.append(f'<line x1="{X(t):.1f}" x2="{X(t):.1f}" y1="{y + (12 if big else 19)}" y2="{y + 26}" stroke="#555"/>')
        if big: s.append(f'<text x="{X(t) + 3:.1f}" y="{y + 15}" fill="#9a9a9a" font-size="11">{fmt(t)}</text>')
        t += minor

def periods_lane(s, y, X, V0, V1, X0, X1, rows=ROWS, chosen=None, hidden=(), w=1276, rowh=21, plist=PERIODS):
    s.append(f'<rect x="0" y="{y}" width="{w}" height="{len(rows) * rowh + 4}" fill="#1b1d20"/>')
    for i, r in enumerate(rows):
        yy = y + 2 + i * rowh
        s.append(f'<text x="14" y="{yy + 14}" fill="#8f969d" font-size="10.5" font-weight="700" letter-spacing=".05em">{r.upper()}</text>')
        s.append(sic('eye', 210, yy + 4, 13, '#7a7a7a'))
        for (row, name, a, b, col, lk) in plist:
            if row != r or b < V0 or a > V1: continue
            xa, xb = max(X(a), X0), min(X(b), X1)
            s.append(f'<rect x="{xa + 1:.1f}" y="{yy + 14}" width="{xb - xa - 2:.1f}" height="3.5" rx="1.5" fill="{col}"/>')
            lab = ('◂ ' if a < V0 else '') + name + f' · {int(a)}–{int(b)}' + (' ▸' if b > V1 else '')
            if (xb - xa) < len(lab) * 6.2 + 8: lab = ('◂ ' if a < V0 else '') + name + (' ▸' if b > V1 else '')
            if (xb - xa) < len(lab) * 6.2 + 8:
                nxt = min([X(q[2]) for q in plist if q[0] == r and q[2] > a] + [X1 + 40])
                if xa + len(lab) * 6.2 + 12 > nxt: lab = ''
            tx = xa + 4
            if lk.get('only'):
                s.append(f'<circle cx="{tx + 4:.1f}" cy="{yy + 7.5}" r="3.5" fill="{G[lk["only"][0]]["color"]}"/>'); tx += 11
            s.append(f'<text x="{tx:.1f}" y="{yy + 11.5}" fill="{mix(col, "#ffffff", .38)}" font-size="11" font-weight="600">{esc(lab)}</text>')
            if name == chosen:
                s.append(f'<rect x="{xa - 2:.1f}" y="{yy}" width="{xb - xa + 4:.1f}" height="{rowh - 1}" rx="4" fill="none" stroke="#f2f2f2" stroke-width="1.3"/>')
    return y + len(rows) * rowh + 4

def overview(s, V0, V1, W_=1276, plist=PERIODS):
    O0, O1, ox0, ox1 = 1200, 1410, 12, W_ - 12
    OX = lambda y: ox0 + (y - O0) / (O1 - O0) * (ox1 - ox0)
    s.append(f'<rect x="0" y="0" width="{W_}" height="52" fill="#1a1a1a"/>')
    for (row, name, a, b, col, lk) in plist:
        if row == 'Ages': s.append(f'<rect x="{OX(a):.1f}" y="2" width="{OX(b) - OX(a) - 1:.1f}" height="40" fill="{col}" fill-opacity=".13"/><rect x="{OX(a):.1f}" y="2" width="{OX(b) - OX(a) - 1:.1f}" height="2.5" fill="{col}"/>')
    for i, g in enumerate(DATA['groups']):
        s.append(f'<rect x="{OX(g["from"]):.1f}" y="{9 + i * 5.5:.1f}" width="{OX(g["to"]) - OX(g["from"]):.1f}" height="3.5" rx="1.7" fill="{g["color"]}"/>')
    for y in range(1200, 1411, 25):
        s.append(f'<text x="{OX(y) + 3:.1f}" y="50" fill="#7a7a7a" font-size="10">{y}</text>')
    if V1 - V0 < 200:
        s.append(f'<rect x="{OX(V0):.1f}" y="3" width="{OX(V1) - OX(V0):.1f}" height="40" rx="3" fill="#ffffff" fill-opacity=".07" stroke="#e6e6e6" stroke-width="1.4"/>')
    s.append(f'<line x1="{OX(NOW):.1f}" x2="{OX(NOW):.1f}" y1="3" y2="44" stroke="#ff5a5f" stroke-width="1.5"/>')

def head_row(on, extra=''):
    tabs = ''.join(f'<span class="{"on" if t == on else ""}">{t}</span>' for t in ['Tracks', 'Outline', 'Table', 'Story line'])
    return f'<div class="trow" style="height:40px"><span class="seg">{tabs}</span>{extra}</div>'

def play_bits(date='6 December 1240', period=('The invasion of Europe', '#e0484f')):
    p = f'<span class="chip" style="height:22px;background:#3a2326;color:#ffc9cc"><span class="dot" style="background:{period[1]}"></span>{period[0]}</span>' if period else ''
    return (f'<span class="btn sm"><span class="rdot"></span>Record</span><span class="iconbtn">{ic("first", 13)}</span><span class="iconbtn">{ic("play", 13)}</span>'
            f'<span class="iconbtn">{ic("last", 13)}</span><span class="date">{date}</span>{p}')

def mini_map(LW=300, MINI_H=170, date='6 Dec 1240', img='mini.jpg'):
    return f'''<div class="map" style="left:0;top:40px;width:{LW}px;height:{MINI_H}px;background-image:url({IMG(img)});border-right:1px solid #2f2f2f;border-bottom:1px solid #2f2f2f">
      <span class="chip" style="position:absolute;left:8px;bottom:8px;height:20px;background:rgba(20,20,20,.85);font-size:11px">{date}</span>
      <span class="chip" style="position:absolute;right:8px;top:8px;height:20px;background:rgba(20,20,20,.85);font-size:11px">⤢</span></div>'''

def organiser(x, y, w, h, chosen_period=None, open_ch='The western campaigns', chosen_ev=None, kids=4, periods_open=True):
    out = otabs('Story') + f'<div class="filter">{ic("search", 14)}Filter the story<span class="chip">Everything ▾</span></div>'
    out += f'<div class="sec">The Mongol Empire <span class="n">116 events</span><span class="r">1206–1405</span></div>'
    def chap(g, open_=False):
        c = G[g]
        ring = f'<span class="bar" style="width:26px;flex:none"><i style="width:{100 * c["drawn"] / c["events"]:.0f}%;background:{c["color"]}"></i></span>'
        return f'''<div class="row" style="padding-left:10px;gap:6px;{"background:#2a2a2a" if open_ else ""}">{ic("down" if open_ else "chev", 11)}<span class="dot" style="background:{c["color"]}"></span><b style="font-weight:600">{g}</b>
          <span class="c">{int(c["from"])}–{int(c["to"])}</span>{ring}</div>'''
    for g in ['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur']:
        out += chap(g, g == open_ch)
        if g == open_ch:
            evs = [e for e in DATA['events'] if e['group'] == g and e['start'] >= 1236][:kids]
            for e in evs:
                out += f'<div class="row {"on" if e["name"] == chosen_ev else ""}" style="padding-left:44px">{esc(e["name"])}<span class="c">{int(e["start"])}</span></div>'
            out += f'<div class="row faded" style="padding-left:44px">and {G[g]["events"] - len(evs)} more</div>'
    out += f'<div class="sec" style="margin-top:6px">Periods <span class="n">8</span><span class="r">{ic("plus", 13)}</span></div>'
    for r in ROWS:
        ps = [p for p in PERIODS if p[0] == r]
        opened = periods_open and r != 'Great Khans'
        out += f'<div class="row" style="padding-left:10px;gap:6px">{ic("down" if opened else "chev", 11)}<span style="color:#bdbdbd">{r}</span><span class="c">{len(ps)}</span></div>'
        if opened:
            for p in ps:
                only = f'<span class="dot" style="width:7px;height:7px;background:{G[p[5]["only"][0]]["color"]}"></span>' if p[5].get('only') else ''
                out += f'<div class="prow {"on" if p[1] == chosen_period else ""}" style="padding-left:30px"><i style="background:{p[4]}"></i>{esc(p[1])}{only}<span class="c">{int(p[2])}–{int(p[3])}</span></div>'
    out += f'<div class="sec" style="margin-top:6px">Themes <span class="n">1</span><span class="r">{ic("plus", 13)}</span></div>'
    out += f'<div class="row" style="padding-left:12px"><span class="dot" style="background:{G["Travellers"]["color"]}"></span>Travellers<span class="c">8</span></div>'
    out += f'<div class="sec" style="margin-top:6px">Smart lists <span class="r">{ic("plus", 13)}</span></div>'
    for n, k in [('Still to draw', 34), ('To check', 2), ('Date to set', 3), ('Wars', 39)]:
        out += f'<div class="row" style="padding-left:12px">{ic("filter", 12)}{n}<span class="c">{k}</span></div>'
    return f'<div class="org" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{out}</div>'

def in_period(a, b):
    return [e for e in DATA['events'] if a <= e['start'] <= b]

# ---------------------------------------------------------------- 1. Tracks, 1234 to 1248, with periods
def tracks_close():
    MX, MW = 300, W - 300 - 340
    V0, V1 = 1234.25, 1248.25
    HX, X0, X1 = 236, 244, MW - 14
    X = lambda y: X0 + (y - V0) / (V1 - V0) * (X1 - X0)
    s = []
    overview(s, V0, V1)
    ruler(s, 54, X, V0, V1, 1, .25, lambda t: str(int(round(t))))
    s.append(f'<text x="14" y="71" fill="#8f969d" font-size="10.5" font-weight="700" letter-spacing=".05em">PERIODS</text>' + sic('plus', 208, 59, 15, '#6fa8ee', 2))
    ty0 = periods_lane(s, 80, X, V0, V1, X0, X1, chosen='The invasion of Europe') + 2
    under = []   # washes and edges, drawn under the events once the tracks' places are known
    ty = ty0
    covers = {g: f'cover-{i}.jpg' for i, g in enumerate(['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur', 'Travellers'])}
    bands, notes = {}, []
    fg = []
    def track(g, theme=False):
        nonlocal ty
        c = G[g]
        evs = [e for e in DATA['events'] if e['group'] == g and (e['end'] or e['start']) >= V0 and e['start'] <= V1]
        if not evs:
            nxt = next((e for e in DATA['events'] if e['group'] == g and e['start'] > V1), None)
            s.append(f'<rect x="0" y="{ty}" width="{MW}" height="30" fill="#1e1e1e"/><line x1="0" x2="{MW}" y1="{ty + 30}" y2="{ty + 30}" stroke="#333"/><rect x="0" y="{ty}" width="4" height="30" fill="{c["color"]}"/>')
            s.append(sic('chev', 12, ty + 9, 12, '#9a9a9a') + f'<text x="30" y="{ty + 19}" fill="#cfcfcf" font-size="12" font-weight="700">{esc(g)}</text>'
                     f'<text x="{36 + len(g) * 7.2:.0f}" y="{ty + 19}" fill="#8a8a8a" font-size="11.5">{int(c["from"])}–{int(c["to"])} · {c["events"]} events · nothing in these years · next: {esc(nxt["name"])}, {int(nxt["start"])} ›</text>')
            ty += 30; return
        laid, nl = place(evs, X, X0, X1)
        th = max(62, nl * 24 + 14)
        on = g == 'The western campaigns'
        s.append(f'<rect x="0" y="{ty}" width="{MW}" height="{th}" fill="{"#252a30" if on else "#212121"}"/><line x1="0" x2="{MW}" y1="{ty + th}" y2="{ty + th}" stroke="#333"/>')
        if c['to'] < V1: s.append(f'<rect x="{X(c["to"]):.1f}" y="{ty}" width="{X1 + 14 - X(c["to"]):.1f}" height="{th}" fill="#000" fill-opacity=".22"/><text x="{X(c["to"]) + 6:.1f}" y="{ty + th - 8}" fill="#6a6a6a" font-size="10.5">the chapter ends</text>')
        s.append(f'<rect x="0" y="{ty}" width="4" height="{th}" fill="{c["color"]}"/>')
        s.append(f'<image href="{IMG(covers[g])}" x="12" y="{ty + 10}" width="64" height="36" preserveAspectRatio="xMidYMid slice"/><rect x="12" y="{ty + 10}" width="64" height="36" fill="none" stroke="#444"/>')
        s.append(f'<text x="84" y="{ty + 22}" fill="#fff" font-size="12.5" font-weight="700">{esc(g)}</text>')
        sub = f'theme · {c["events"]} events' if theme else f'{int(c["from"])}–{int(c["to"])} · {c["events"]} events'
        s.append(f'<text x="84" y="{ty + 37}" fill="#9a9a9a" font-size="11">{sub}</text>')
        if not theme:
            s.append(f'<rect x="84" y="{ty + 44}" width="110" height="5" rx="2.5" fill="#3a3a3a"/><rect x="84" y="{ty + 44}" width="{110 * c["drawn"] / c["events"]:.0f}" height="5" rx="2.5" fill="{c["color"]}"/>')
            s.append(f'<text x="200" y="{ty + 50}" fill="#8a8a8a" font-size="10">{c["drawn"]}/{c["events"]}</text>')
        s.append(sic('down', 214, ty + 10, 12, '#9a9a9a'))
        bands[g] = (ty, th)
        rows = {}
        for e, lane, x0, x1, bar, inside, left in laid:
            yy = ty + 7 + lane * 24
            rows[e['name']] = (yy, x0)
            end = draw_event(fg, e, yy, x0, x1, bar, inside, left)
            if e['name'] in NEST and NEST[e['name']] in rows:
                py, px = rows[NEST[e['name']]]
                fg.append(f'<path d="M{px + 2:.1f},{py + 21} V{yy + 12} H{x0 - 10:.1f}" fill="none" stroke="#8a8a8a" stroke-width="1.2"/>')
            if e['name'] == 'Battle of Mohi': notes.append((end, yy))
        ty += th
    for g in ['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur']: track(g)
    s.append(f'<rect x="0" y="{ty}" width="{MW}" height="22" fill="#1b1b1b"/><text x="14" y="{ty + 15}" fill="#8f969d" font-size="10.5" font-weight="700" letter-spacing=".05em">THEMES</text>')
    ty += 22
    track('Travellers', theme=True)
    tracks_end = ty
    # The tray: events with no date yet (typed in the Outline); drag one onto a track to give it its dates.
    s.append(f'<rect x="0" y="{ty + 10}" width="{MW}" height="46" fill="#1c1c1c"/><line x1="0" x2="{MW}" y1="{ty + 10}" y2="{ty + 10}" stroke="#333"/>')
    s.append(f'<text x="14" y="{ty + 30}" fill="#e8c46a" font-size="10.5" font-weight="700" letter-spacing=".05em">DATE TO SET  3</text><text x="14" y="{ty + 46}" fill="#8a8a8a" font-size="11">drag one onto a track to date it</text>')
    xx = X0
    for n, part in [('The kurultai of 1235', 'The western campaigns'), ('The siege of Kozelsk', "in The Rus' of the northeast"), ('The siege of Torzhok', "in The Rus' of the northeast")]:
        wdt = len(n) * 6.6 + len(part) * 5.9 + 34
        s.append(f'<rect x="{xx}" y="{ty + 21}" width="{wdt:.0f}" height="24" rx="12" fill="#2a2620" stroke="#e8c46a" stroke-width="1.2" stroke-dasharray="4 3"/>'
                 f'<text x="{xx + 12}" y="{ty + 37}" fill="#f0e2bd" font-size="11.5">{esc(n)} <tspan fill="#a8987a" font-size="10.5">· {esc(part)}</tspan></text>')
        xx += wdt + 10
    # Land changes, under all.
    sh = H - 24 - 80
    s.append(f'<rect x="0" y="{sh - 76}" width="{MW}" height="76" fill="#1a1a1a"/><line x1="0" x2="{MW}" y1="{sh - 76}" y2="{sh - 76}" stroke="#333"/><text x="14" y="{sh - 50}" fill="#9fa6ad" font-size="10.5" font-weight="700" letter-spacing=".05em">LAND CHANGES</text><text x="14" y="{sh - 34}" fill="#7a7a7a" font-size="10.5">regions that changed hands,</text><text x="14" y="{sh - 20}" fill="#7a7a7a" font-size="10.5">by the event that changed them</text>')
    for e in DATA['events']:
        if e['changes'] and V0 <= e['start'] <= V1 and e['group'] in G:
            hh = min(52, 4 + e['changes'] ** .5 * 7)
            s.append(f'<rect x="{X(e["start"]) - 2:.1f}" y="{sh - 6 - hh:.1f}" width="4" height="{hh:.1f}" fill="{G[e["group"]]["color"]}"/>')
            if e['changes'] >= 10: s.append(f'<text x="{X(e["start"]) + 5:.1f}" y="{sh - hh + 4:.1f}" fill="#b8b8b8" font-size="10.5">{e["changes"]}</text>')
    # The periods on the tracks: a wash, and lines at the ends.
    for (row, name, a, b, col, lk) in PERIODS:
        if b < V0 or a > V1: continue
        xa, xb = max(X(a), X0), min(X(b), X1)
        targets = [bands[g] for g in lk['only']] if lk.get('only') else [(ty0, tracks_end - ty0)]
        for (y0, hh) in targets:
            if lk.get('wash'): under.append(f'<rect x="{xa:.1f}" y="{y0}" width="{xb - xa:.1f}" height="{hh}" fill="{col}" fill-opacity="{lk["wash"]}"/>')
            if lk.get('edges'):
                da = ' stroke-dasharray="5 4"' if lk['edges'] == 'dashed' else ''
                for xe in (X(a), X(b)):
                    if X0 <= xe <= X1: under.append(f'<line x1="{xe:.1f}" x2="{xe:.1f}" y1="{y0 - (ty0 - 80 - ROWS.index(row) * 21 - 20) if not lk.get("only") else y0}" y2="{y0 + hh}" stroke="{col}" stroke-width="1.4" stroke-opacity=".85"{da}/>')
    s += under + fg
    s.append(f'<line x1="{X(NOW):.1f}" x2="{X(NOW):.1f}" y1="54" y2="{sh}" stroke="#ff5a5f" stroke-width="1.6"/><rect x="{X(NOW) - 4:.1f}" y="66" width="8" height="10" rx="2" fill="#ff5a5f"/>')
    svg = f'<svg width="{MW}" height="{sh}" style="display:block;font-family:Inter,Arial">{"".join(s)}</svg>'
    nx, ny = notes[0]
    tx, tyy = MX + X1 - 262, 80 + ny - 4 - 3 * 24
    note = (f'<svg class="abs" style="left:0;top:0" width="{W}" height="{H}"><path d="M{MX + nx + 40:.0f},{80 + ny + 12:.0f} L{tx:.0f},{tyy + 18:.0f}" stroke="#f2d36b" stroke-width="1.5" stroke-dasharray="3 3" fill="none"/></svg>'
            f'<div class="note abs" style="left:{tx:.0f}px;top:{tyy:.0f}px;width:250px">Check the night crossing of the Sajó: the sources give two dates.<div class="by">{ic("note", 11)}Note on Battle of Mohi · to check</div></div>')
    extra = (play_bits() + '<span class="spacer"></span><span class="muted small">Tracks</span><span class="val">By chapter ▾</span><span class="muted small">Colour</span>'
             '<span class="val">By type ▾</span><span class="btn quiet sm">View ▾</span><span class="iconbtn">−</span><span class="iconbtn">+</span><span class="btn quiet sm">Fit</span>')
    mid = f'<div class="time" style="left:{MX}px;top:40px;width:{MW}px;height:{H - 64}px;border-top:0">{head_row("Tracks", extra)}{svg}</div>' + note
    return mid, in_period(1236.667, 1242.417)

def period_page(x, y, w, h):
    inn = in_period(1236.667, 1242.417)
    by = {}
    for e in inn: by[e['group']] = by.get(e['group'], 0) + 1
    regions = sum(e['changes'] for e in inn)
    sw = ['#e0484f', '#e8833a', '#e0a030', '#4fa37a', '#3c9a95', '#5b8fb9', '#7d8fa6', '#9b7bb8', '#c06c84', '#8a8a8a']
    chs = ''.join(f'<div class="ln"><span class="dot" style="background:{G[g]["color"]}"></span>{esc(g)}<span class="r">{k}</span></div>' for g, k in sorted(by.items(), key=lambda t: -t[1]))
    return f'''<div class="right" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span style="width:14px;height:14px;border-radius:3px;background:#e0484f;flex:none"></span>The invasion of Europe<span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div>
        <div class="kind">Period · in the row <b style="color:#e6e6e6">Wars</b> · changes nothing on the map</div>
        <div class="acts"><span class="btn sm">{ic('search', 12)}Zoom to it</span><span class="btn sm">{ic('play', 12)}Play it</span><span class="btn sm">{ic('film', 14)}Make a shot</span></div></div>
      <div class="isec"><div class="t">When</div>
        <div class="f"><span class="l">From – to</span><span class="val">1 Sep 1236 – 1 Jun 1242</span></div>
        <div class="f"><span class="l">Its dates</span><span class="seg"><span>Its own</span><span class="on">Follow two events</span></span></div>
        <div class="hint">From the start of Volga Bulgaria destroyed to the end of The Mongols leave Hungary: if they move, it moves.</div></div>
      <div class="isec"><div class="t">Colour</div><div class="sws">{''.join(f'<i class="{"on" if c == "#e0484f" else ""}" style="background:{c}"></i>' for c in sw)}<i class="add">+</i></div></div>
      <div class="isec"><div class="t">Shown on</div>
        <div class="f"><span class="l">Tracks</span><span class="seg"><span class="on">Every track</span><span>Only some</span></span></div>
        <div class="hint">With "Only some" you choose chapters or themes: the colour and the lines go on those tracks only, the name stays at the top.</div></div>
      <div class="isec"><div class="t">Looks</div>
        <div class="opt"><span class="box">{ic('check', 11)}</span>Its name at the top</div>
        <div class="opt"><span class="box">{ic('check', 11)}</span>A line along the top<span class="r seg"><span>Thin</span><span class="on">Thick</span></span></div>
        <div class="opt"><span class="box">{ic('check', 11)}</span>Lines at its two ends<span class="r seg"><span>Solid</span><span class="on">Dashed</span></span></div>
        <div class="opt"><span style="width:14px"></span>Background colour<span class="r seg"><span>Off</span><span class="on">Light</span><span>Strong</span></span></div>
        <div class="hint" style="margin-top:-2px">The lines at its ends run down through the tracks and part it from the periods beside it.</div></div>
      <div class="isec"><div class="t">Also shown</div>
        <div class="opt"><span class="box">{ic('check', 11)}</span>On History's timeline</div>
        <div class="opt"><span class="box">{ic('check', 11)}</span>On the story line, as a section</div>
        <div class="opt"><span class="box">{ic('check', 11)}</span>Beside the date, while in it</div>
        <div class="opt"><span class="box off"></span>In the captions of shots</div></div>
      <div class="isec"><div class="t">In it<span class="more">choose them</span></div>
        <div class="ln">{len(inn)} events · {regions} regions changed hands</div>{chs}</div>
      <div class="isec" style="border:0"><div class="t">Notes<span class="more">+ note</span></div><div class="ln m">none</div></div></div>'''

mid, _ = tracks_close()
out('d1-tracks', top('Timeline') + mini_map() + organiser(0, 210, 300, H - 64 - 170, chosen_period='The invasion of Europe') + mid
    + period_page(W - 340, 40, 340, H - 64)
    + status('<b>Tracks</b> · drag along the periods at the top to make one; a period changes nothing on the map', '34 still to draw · Saved'))

# ---------------------------------------------------------------- 2. A period's looks: the user's own example
def period_looks():
    PW, PH = 718, 468
    P = [('The long peace', 2012, 2030, '#7d8fa6'), ('World War 3', 2030, 2040, '#e0484f'), ('After the war', 2040, 2060, '#5f9e8c')]
    BARS = {'Europe': [(2014, 2017), (2019.5, None), (2023, 2026.5), (2031, 2035), (2033.5, None), (2036, 2039.5), (2042, 2046), (2049, None), (2053, 2057)],
            'Asia': [(2013, 2016), (2020, 2024), (2027.5, None), (2029, 2032), (2034, None), (2038, 2044), (2047, 2052), (2056, None)],
            'The Americas': [(2016, None), (2021, 2023), (2025, None), (2030.5, 2033), (2037, None), (2041, 2043), (2045.5, None), (2050, 2054)]}
    def panel(n, title, sub, edges=None, wash=0, only=None, dash=False):
        V0, V1, X0, X1 = 2011, 2061, 132, PW - 14
        X = lambda y: X0 + (y - V0) / (V1 - V0) * (X1 - X0)
        s = [f'<rect width="{PW}" height="{PH}" rx="10" fill="#1f1f1f" stroke="#353535"/>']
        s.append(f'<circle cx="26" cy="26" r="13" fill="#e0484f"/><text x="26" y="31" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">{n}</text>')
        s.append(f'<text x="48" y="31" fill="#fff" font-size="15" font-weight="700">{esc(title)}</text><text x="48" y="50" fill="#9a9a9a" font-size="12">{esc(sub)}</text>')
        y = 66
        s.append(f'<rect x="1" y="{y}" width="{PW - 2}" height="24" fill="#1a1a1a"/>')
        for t in range(2015, 2061, 5):
            s.append(f'<line x1="{X(t):.1f}" x2="{X(t):.1f}" y1="{y + 12}" y2="{y + 24}" stroke="#555"/><text x="{X(t) + 3:.1f}" y="{y + 15}" fill="#9a9a9a" font-size="11">{t}</text>')
        y += 26
        s.append(f'<rect x="1" y="{y}" width="{PW - 2}" height="26" fill="#1b1d20"/><text x="14" y="{y + 17}" fill="#8f969d" font-size="10.5" font-weight="700" letter-spacing=".05em">WARS</text>')
        for name, a, b, col in P:
            xa, xb = max(X(a), X0), min(X(b), X1)
            on = name == 'World War 3'
            s.append(f'<rect x="{xa + 1:.1f}" y="{y + 18}" width="{xb - xa - 2:.1f}" height="3.5" rx="1.5" fill="{col}" fill-opacity="{1 if on else .55}"/>')
            lab = name
            tx = xa + 5
            if on and only: s.append(f'<circle cx="{tx + 4:.1f}" cy="{y + 9.5}" r="3.5" fill="#c0392b"/>'); tx += 11
            s.append(f'<text x="{tx:.1f}" y="{y + 14}" fill="{mix(col, "#ffffff", .38)}" fill-opacity="{1 if on else .7}" font-size="11.5" font-weight="{700 if on else 500}">{esc(lab)}</text>')
        y += 28
        ty0 = y
        bands = {}
        for tn, bars in BARS.items():
            th = 112
            s.append(f'<rect x="1" y="{y}" width="{PW - 2}" height="{th}" fill="#222"/><line x1="1" x2="{PW - 1}" y1="{y + th}" y2="{y + th}" stroke="#333"/>')
            s.append(f'<text x="14" y="{y + 22}" fill="#fff" font-size="12.5" font-weight="700">{tn}</text><text x="14" y="{y + 38}" fill="#8a8a8a" font-size="11">chapter</text>')
            bands[tn] = (y, th)
            y += th
        a, b = X(2030), X(2040)
        tg = [bands[only]] if only else [(ty0, y - ty0)]
        for (y0, hh) in tg:
            if wash: s.append(f'<rect x="{a:.1f}" y="{y0}" width="{b - a:.1f}" height="{hh}" fill="#e0484f" fill-opacity="{wash}"/>')
            if edges:
                da = ' stroke-dasharray="5 4"' if dash else ''
                top = y0 if only else ty0 - 10
                for xe in (a, b): s.append(f'<line x1="{xe:.1f}" x2="{xe:.1f}" y1="{top}" y2="{y0 + hh}" stroke="#e0484f" stroke-width="1.6"{da}/>')
        for i, (tn, bars) in enumerate(BARS.items()):
            y0, th = bands[tn]
            for j, (a2, b2) in enumerate(bars):
                yy = y0 + 16 + (j % 3) * 30
                if b2: s.append(f'<rect x="{X(a2):.1f}" y="{yy}" width="{X(b2) - X(a2):.1f}" height="18" rx="3" fill="#62788c"/>')
                else: s.append(f'<path d="M{X(a2):.1f},{yy} l8,9 -8,9 -8,-9z" fill="#62788c" stroke="#ddd" stroke-width=".8"/>')
        return f'<svg width="{PW}" height="{PH}" style="display:block;font-family:Inter,Arial">{"".join(s)}</svg>'
    panels = [panel(1, 'Its name and a line along the top', 'The start: nothing else on the timeline changes.'),
              panel(2, 'Lines at its two ends', 'They run down through the tracks and part it from the periods beside it.', edges=True),
              panel(3, 'The background coloured too', 'Light (here) or strong; or dashed lines at the ends.', edges=True, wash=.11, dash=True),
              panel(4, 'Only on some chapters', 'Here Europe only: the name stays at the top, with Europe\'s dot.', edges=True, wash=.13, only='Europe')]
    grid = ''.join(f'<div class="abs" style="left:{24 + (i % 2) * (PW + 20)}px;top:{112 + (i // 2) * (PH + 18)}px">{p}</div>' for i, p in enumerate(panels))
    sw = ['#e0484f', '#e8833a', '#e0a030', '#4fa37a', '#3c9a95', '#5b8fb9', '#7d8fa6', '#9b7bb8', '#c06c84', '#8a8a8a']
    box = f'''<div class="abs card" style="left:1514px;top:112px;width:378px;padding:0 0 14px;box-shadow:0 10px 30px rgba(0,0,0,.6);border-color:#4a4a4a">
      <div style="padding:14px 16px 6px;font-weight:700;font-size:15px">A new period</div>
      <div class="f"><span class="l">Name</span><span class="val" style="border-color:#1473e6">World War 3<span style="width:1px;height:14px;background:#fff;margin-left:-6px"></span></span></div>
      <div class="f"><span class="l">From – to</span><span style="display:flex;gap:6px;align-items:center"><span class="val">2030</span>–<span class="val">2040</span></span></div>
      <div class="f"><span class="l">Row</span><span class="val">Wars ▾</span></div>
      <div class="f" style="align-items:start"><span class="l" style="padding-top:4px">Colour</span><div class="sws" style="padding:4px 0">{''.join(f'<i class="{"on" if c == "#e0484f" else ""}" style="background:{c}"></i>' for c in sw[:8])}<i class="add">+</i></div></div>
      <div class="f"><span class="l">Shown on</span><span class="seg"><span class="on">Every track</span><span>Only some</span></span></div>
      <div style="height:6px"></div>
      <div class="opt"><span class="box">{ic('check', 11)}</span>Its name at the top</div>
      <div class="opt"><span class="box">{ic('check', 11)}</span>A line along the top</div>
      <div class="opt"><span class="box off"></span>Lines at its ends<span class="r seg"><span>Solid</span><span>Dashed</span></span></div>
      <div class="opt"><span style="width:14px"></span>Background<span class="r seg"><span class="on">Off</span><span>Light</span><span>Strong</span></span></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;padding:12px 16px 0"><span class="btn">Cancel</span><span class="btn main">Make it</span></div></div>
      <div class="abs" style="left:1514px;top:590px;width:378px;font-size:13px;line-height:1.55;color:#cfcfcf">
        <div class="h2" style="margin-bottom:8px">Three ways to make one</div>
        <div>1. Drag along the top of the timeline from 2030 to 2040: this box opens.</div>
        <div style="margin-top:6px">2. Choose events, right-click: <b>Make a period from them</b> (it can follow their dates).</div>
        <div style="margin-top:6px">3. <b>+</b> beside Periods in the Story list.</div>
        <div class="h2" style="margin:18px 0 8px">What it changes</div>
        <div>Nothing on the map. It is only for finding your way: a name, a colour, a stretch of time.</div>
        <div class="h2" style="margin:18px 0 8px">Where it also shows</div>
        <div>History's timeline · the story line (as a section) · beside the date while in it · Find ("in World War 3") · the Table (a column) · the Outline (a divider) · captions of shots if wished.</div></div>'''
    head = '''<div class="abs" style="left:24px;top:22px"><div class="h1">A period: World War 3, 2030 to 2040, in red</div>
      <div class="muted" style="margin-top:6px;font-size:14px">Your example, drawn four ways. The periods beside it and the tracks are made up for the picture; the events are left plain.</div></div>'''
    return head + grid + box

out('d2-periods', period_looks())

# ---------------------------------------------------------------- 3. Tracks over the whole story: every event named or counted
def yrs(a, b): return f'{int(a)}' if int(a) == int(b) else f'{int(a)}–{int(b)}'

def cl_w(c):
    if c.get('type') != 'cluster': return label_w(c) if c['changes'] < 10 or True else 0
    return len(f'{c["n"]} events') * 6.9 + len(' · ' + yrs(c['start'], c['end'])) * 6.1 + sum(len(k) * 6.95 + 18 for k in c['keys']) + 6

def tracks_whole():
    MX, MW = 300, W - 300 - 340
    V0, V1 = 1198, 1412
    HX, X0, X1 = 236, 244, MW - 14
    X = lambda y: X0 + (y - V0) / (V1 - V0) * (X1 - X0)
    s, fg, under = [], [], []
    overview(s, V0, V1)
    ruler(s, 54, X, V0, V1, 25, 5, lambda t: str(int(round(t))))
    s.append(f'<text x="14" y="71" fill="#8f969d" font-size="10.5" font-weight="700" letter-spacing=".05em">PERIODS</text><text x="84" y="71" fill="#6a6a6a" font-size="10.5">1 row hidden</text>' + sic('plus', 208, 59, 15, '#6fa8ee', 2))
    rows3 = ['Ages', 'Great Khans', 'Wars']
    ty0 = periods_lane(s, 80, X, V0, V1, X0, X1, rows=rows3) + 2
    BADGE_MIN[0] = 10
    ty, bands, spots = ty0, {}, {}
    covers = {g: f'cover-{i}.jpg' for i, g in enumerate(['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur', 'Travellers'])}
    def track(g, theme=False):
        nonlocal ty
        c = G[g]
        evs = [e for e in DATA['events'] if e['group'] == g]
        longs = [e for e in evs if e['end'] and e['end'] - e['start'] >= 8]
        rest = sorted([e for e in evs if e not in longs], key=lambda e: e['start'])
        groups = []
        for e in rest:
            a, b = X(e['start']), X(e['end'] or e['start'])
            if groups and a - groups[-1]['x1'] < 15: groups[-1]['evs'].append(e); groups[-1]['x1'] = max(groups[-1]['x1'], b)
            else: groups.append({'evs': [e], 'x1': b})
        items = []
        for gr in groups:
            es = gr['evs']
            if len(es) == 1: items.append(es[0]); continue
            items.append({'name': f'{len(es)} events', 'start': es[0]['start'], 'end': max(e['end'] or e['start'] for e in es), 'type': 'cluster',
                          'changes': sum(e['changes'] for e in es), 'n': len(es), 'keys': [e['name'] for e in es if e['name'] in KEY], 'evs': es})
        items += longs
        laid, nl = place(items, X, X0, X1, nest={}, wfn=cl_w, pad=12)
        th = max(62, nl * 24 + 14)
        s.append(f'<rect x="0" y="{ty}" width="{MW}" height="{th}" fill="#1c1c1c"/><rect x="{X(c["from"]):.1f}" y="{ty}" width="{X(c["to"]) - X(c["from"]):.1f}" height="{th}" fill="#232323"/><line x1="0" x2="{MW}" y1="{ty + th}" y2="{ty + th}" stroke="#333"/>')
        s.append(f'<rect x="0" y="{ty}" width="{HX}" height="{th}" fill="#212121"/><rect x="0" y="{ty}" width="4" height="{th}" fill="{c["color"]}"/>')
        s.append(f'<image href="{IMG(covers[g])}" x="12" y="{ty + 10}" width="64" height="36" preserveAspectRatio="xMidYMid slice"/><rect x="12" y="{ty + 10}" width="64" height="36" fill="none" stroke="#444"/>')
        s.append(f'<text x="84" y="{ty + 22}" fill="#fff" font-size="12.5" font-weight="700">{esc(g)}</text>')
        sub = f'theme · {c["events"]} events' if theme else f'{int(c["from"])}–{int(c["to"])} · {c["events"]} events'
        s.append(f'<text x="84" y="{ty + 37}" fill="#9a9a9a" font-size="11">{sub}</text>')
        if not theme:
            s.append(f'<rect x="84" y="{ty + 44}" width="110" height="5" rx="2.5" fill="#3a3a3a"/><rect x="84" y="{ty + 44}" width="{110 * c["drawn"] / c["events"]:.0f}" height="5" rx="2.5" fill="{c["color"]}"/><text x="200" y="{ty + 50}" fill="#8a8a8a" font-size="10">{c["drawn"]}/{c["events"]}</text>')
        bands[g] = (ty, th)
        for it, lane, x0, x1, bar, inside, left in laid:
            yy = ty + 7 + lane * 24
            if it.get('type') == 'cluster':
                xa, xb = x0 - 5, max(x1, x0) + 5
                fg.append(f'<rect x="{xa:.1f}" y="{yy + 3}" width="{xb - xa:.1f}" height="18" rx="9" fill="{c["color"]}" fill-opacity=".30" stroke="{c["color"]}" stroke-width="1.2"/>')
                for e in it['evs']:
                    big = e['name'] == 'The empire divides'
                    fg.append(f'<line x1="{X(e["start"]):.1f}" x2="{X(e["start"]):.1f}" y1="{yy + (1 if big else 7)}" y2="{yy + (23 if big else 17)}" stroke="#fff" stroke-width="{3 if big else 1}" stroke-opacity="{1 if big else .75}"/>')
                lx = xb + 6 if not left else xa - 6 - cl_w(it)
                t = f'<tspan font-weight="700">{it["n"]} events</tspan><tspan fill="#9a9a9a"> · {yrs(it["start"], it["end"])}</tspan>'
                for k in it['keys']: t += f'<tspan fill="#f2c94c">  ★ </tspan><tspan font-weight="700"{" text-decoration=\"underline\" fill=\"#ffffff\"" if k == "The empire divides" else ""}>{esc(k)}</tspan>'
                fg.append(f'<text x="{lx:.1f}" y="{yy + 16}" fill="#f0f0f0" font-size="11.5">{t}</text>')
                spots[(g, int(it['start']))] = (xa, xb, yy)
            else:
                draw_event(fg, it, yy, x0, x1, bar, inside, left, chosen=it['name'] == 'The empire divides')
        ty += th
    for g in ['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur']: track(g)
    s.append(f'<rect x="0" y="{ty}" width="{MW}" height="22" fill="#1b1b1b"/><text x="14" y="{ty + 15}" fill="#8f969d" font-size="10.5" font-weight="700" letter-spacing=".05em">THEMES</text>')
    ty += 22
    track('Travellers', theme=True)
    tracks_end = ty
    sh = H - 24 - 80
    s.append(f'<rect x="0" y="{sh - 76}" width="{MW}" height="76" fill="#1a1a1a"/><line x1="0" x2="{MW}" y1="{sh - 76}" y2="{sh - 76}" stroke="#333"/><text x="14" y="{sh - 50}" fill="#9fa6ad" font-size="10.5" font-weight="700" letter-spacing=".05em">LAND CHANGES</text><text x="14" y="{sh - 34}" fill="#7a7a7a" font-size="10.5">regions that changed hands,</text><text x="14" y="{sh - 20}" fill="#7a7a7a" font-size="10.5">by the event that changed them</text>')
    for e in DATA['events']:
        if e['changes'] and e['group'] in G:
            hh = min(56, 3 + e['changes'] ** .5 * 3)
            s.append(f'<rect x="{X(e["start"]) - 1.5:.1f}" y="{sh - 6 - hh:.1f}" width="3" height="{hh:.1f}" fill="{G[e["group"]]["color"]}"/>')
            if e['changes'] >= 100: s.append(f'<text x="{X(e["start"]) + 4:.1f}" y="{sh - hh + 3:.1f}" fill="#b8b8b8" font-size="10.5">{e["changes"]}</text>')
    for (row, name, a, b, col, lk) in PERIODS:
        if row != 'Ages': continue
        for xe in (X(a), X(b)): under.append(f'<line x1="{xe:.1f}" x2="{xe:.1f}" y1="{80 + 20}" y2="{tracks_end}" stroke="{col}" stroke-width="1.4" stroke-opacity=".9"/>')
        if name == 'The four khanates': under.append(f'<rect x="{X(a):.1f}" y="{ty0}" width="{X(b) - X(a):.1f}" height="{tracks_end - ty0}" fill="{col}" fill-opacity=".07"/>')
    s += under + fg
    s.append(f'<line x1="{X(NOW):.1f}" x2="{X(NOW):.1f}" y1="54" y2="{sh}" stroke="#ff5a5f" stroke-width="1.6"/><rect x="{X(NOW) - 4:.1f}" y="66" width="8" height="10" rx="2" fill="#ff5a5f"/>')
    svg = f'<svg width="{MW}" height="{sh}" style="display:block;font-family:Inter,Arial">{"".join(s)}</svg>'
    # The card a group of events shows under the pointer.
    xa, xb, yy = spots[('Timur', 1398)]
    es = [e for e in DATA['events'] if e['group'] == 'Timur' and e['start'] >= 1398]
    rows = ''.join(f'<div style="display:flex;gap:8px;height:19px;align-items:center">{"<span style=color:#f2c94c>★</span>" if e["name"] in KEY else "<span style=width:9px></span>"}<span style="{"font-weight:700" if e["name"] in KEY else ""}">{esc(e["name"])}</span><span style="margin-left:auto;color:#9a9a9a">{e["sdate"].split(" ", 1)[-1] if e["sdate"].count(" ") == 2 else e["sdate"]}</span><span style="width:26px;text-align:right;color:#aab3bd">{e["changes"] or ""}</span></div>' for e in es)
    card = (f'<div class="tip" style="left:{MX + xb - 330:.0f}px;top:{80 + yy + 26:.0f}px;width:330px;white-space:normal;z-index:3"><b>{len(es)} events · Dec 1398 – Feb 1405</b>'
            f'<div class="muted" style="margin:2px 0 6px">Timur · {sum(e["changes"] for e in es)} regions changed hands · under the pointer</div>{rows}'
            f'<div class="muted" style="margin-top:6px;border-top:1px solid #3a3a3a;padding-top:6px">Click: zoom in to them · Ctrl+click: choose them all</div></div>')
    extra = (play_bits() + '<span class="spacer"></span><span class="muted small">Tracks</span><span class="val">By chapter ▾</span><span class="muted small">Colour</span>'
             '<span class="val">By type ▾</span><span class="btn quiet sm">View ▾</span><span class="iconbtn">−</span><span class="iconbtn">+</span><span class="btn quiet sm" style="background:#343434">Fit</span>')
    return f'<div class="time" style="left:{MX}px;top:40px;width:{MW}px;height:{H - 64}px;border-top:0">{head_row("Tracks", extra)}{svg}</div>' + card

def divides_page(x, y, w, h):
    e = E['The empire divides']
    return f'''<div class="right" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span class="dot" style="width:12px;height:12px;background:{TYPE_COL["revolution"]}"></span><span style="color:#f2c94c">★</span>The empire divides<span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div>
        <div class="kind">Revolution · in <b style="color:#e6e6e6">Four khanates</b> · a key event (starred by you)</div>
        <div class="acts"><span class="btn sm"><span class="rdot"></span>Record into it</span><span class="btn sm">{ic('play', 12)}Play it</span><span class="btn sm">{ic('film', 14)}Make a shot</span></div></div>
      <div class="isec"><div class="t">Before and after<span class="more">1259 → 1280</span></div><div class="thumbs">
        <div class="thumb"><img src="{IMG('wide-1259.jpg')}"><div class="cap">before</div></div><div class="thumb on"><img src="{IMG('wide-1280.jpg')}"><div class="cap">after</div></div></div></div>
      <div class="isec"><div class="t">When</div><div class="f"><span class="l">From – to</span><span class="val">{e["sdate"]} – {e["edate"]}</span></div>
        <div class="f"><span class="l">Periods</span><span>ends <span class="chip dark" style="height:20px"><i style="width:12px;height:3px;background:#7d8fa6;display:inline-block"></i>The empire united</span></span></div>
        <div class="f"><span class="l"></span><span>begins <span class="chip dark" style="height:20px"><i style="width:12px;height:3px;background:#a68f6b;display:inline-block"></i>The four khanates</span></span></div></div>
      <div class="isec"><div class="t">Where it belongs</div>
        <div class="f"><span class="l">Chapter</span><span class="val"><span class="dot" style="background:{G["Four khanates"]["color"]}"></span>Four khanates ▾</span></div>
        <div class="f"><span class="l">Status</span><span class="seg"><span>Draft</span><span>To check</span><span class="on">Done</span></span></div></div>
      <div class="isec"><div class="t">What changes<span class="more">332 regions</span></div>
        <div class="ln"><span class="sw" style="background:{C["Mongol Empire"]["color"]}"></span>Mongol Empire →</div>
        <div class="ln" style="padding-left:32px"><span class="sw" style="background:{C["Golden Horde"]["color"]}"></span>Golden Horde · <span class="sw" style="background:{C["Chagatai Khanate"]["color"]}"></span>Chagatai Khanate</div>
        <div class="ln" style="padding-left:32px"><span class="sw" style="background:{C["Ilkhanate"]["color"]}"></span>Ilkhanate · <span class="sw" style="background:#3e6db3"></span>Great Khanate</div></div>
      <div class="isec" style="border:0"><div class="t">Text</div><div class="ln" style="white-space:normal;color:#cfcfcf">{esc(e["text"])}</div></div></div>'''

out('d3-whole', top('Timeline', chapter=None) + mini_map(date='6 Dec 1240') + organiser(0, 210, 300, H - 64 - 170, open_ch=None)
    + tracks_whole() + divides_page(W - 340, 40, 340, H - 64)
    + status('<b>Tracks</b> · the whole story: crowded years gather into groups with their count and their starred events; click one to zoom in', '34 still to draw · Saved'))

# ---------------------------------------------------------------- 4. The Outline: where the story is written
def outline():
    MX, MW = 300, W - 300 - 340
    rows = []
    def r(name, depth=0, kind='ev', **k): rows.append(dict(name=name, depth=depth, kind=kind, **k))
    for n in ['The great raid', 'Battle of the Kalka River', 'Jalal ad-Din killed']: r(n)
    r('The kurultai of 1235', undated=True, text='The princes meet at Karakorum and send Batu west with Subutai.')
    r('The invasion of Europe', kind='period')
    r('Volga Bulgaria destroyed', text=True)
    r("The Rus' of the northeast", fold=True)
    r('The siege of Kozelsk', 1, undated=True)
    r('The siege of Torzhok', 1, undated=True, typing=True)
    r('The Cumans broken')
    r('The fall of Kiev', text=True, thumb='kiev-1240-12-07.jpg')
    r('Into Poland and Hungary', fold=True)
    r('Battle of Legnica', 1)
    r('Battle of Mohi', 1, text=True, note=True, check=True, thumb='hun-1241-04-12.jpg')
    r('Ögedei dies')
    r('The Mongols leave Hungary', text=True)
    r('end', kind='pend')
    for n in ['Sarai founded', 'Georgia submits', 'Battle of Köse Dağ', 'The Mamluks take Egypt']: r(n)
    html_rows = ''
    for x in rows:
        if x['kind'] == 'period':
            html_rows += (f'<div style="display:flex;align-items:center;gap:10px;height:34px;margin:4px 0 0;padding-left:16px"><span style="width:26px;height:3px;background:#e0484f;border-radius:2px"></span>'
                          f'<b style="color:#ff9ea2;font-size:12.5px">The invasion of Europe</b><span style="color:#b07a7d;font-size:12px">period · Sep 1236 – Jun 1242</span><span style="flex:1;height:1px;background:#5a2a2e"></span></div>')
            continue
        if x['kind'] == 'pend':
            html_rows += f'<div style="display:flex;align-items:center;gap:10px;height:22px;margin-bottom:4px;padding-left:16px"><span style="flex:1;height:1px;background:#5a2a2e"></span><span style="color:#b07a7d;font-size:11.5px">end of The invasion of Europe</span><span style="width:40px;height:1px;background:#5a2a2e"></span></div>'
            continue
        e = E.get(x['name'])
        key = x['name'] in KEY
        ind = 16 + x['depth'] * 28
        if e:
            dates = e['sdate'] + (f' – {e["edate"]}' if e['edate'] else '')
            mark = f'<span style="color:#5fbf7f">{ic("check", 14)}</span>' if e['changes'] or e['type'] not in LAND else '<span style="width:14px;height:14px;border:1.4px dashed #e8c46a;border-radius:50%;display:inline-block"></span>'
            typ = f'<span class="tag" style="background:{TYPE_COL[e["type"]]}33;color:{mix(TYPE_COL[e["type"]], "#ffffff", .45)}">{e["type"].capitalize()}</span>'
            land = f'<span class="chip dark" style="height:20px;font-size:11px;color:#c8cfd6">{ic("map", 11)}{e["changes"]}</span>' if e['changes'] else ''
            text = e['text'] if x.get('text') is True else ''
        else:
            dates = '<span style="color:#e8c46a">date to set</span>'
            mark = '<span style="width:14px;height:14px;border:1.4px dashed #e8c46a;border-radius:50%;display:inline-block"></span>'
            typ, land, text = '', '', x.get('text') if isinstance(x.get('text'), str) else ''
        fold = ic('down', 11) if x.get('fold') else '<span style="width:11px"></span>'
        star = '<span style="color:#f2c94c">★</span>' if key else ''
        nm = esc(x['name'])
        if x.get('typing'): nm = esc(x['name']) + '<span style="display:inline-block;width:1.5px;height:15px;background:#fff;margin-left:1px;vertical-align:-2px"></span>'
        extra = ''
        if x.get('note'): extra += f'<span style="color:#f2d36b;display:inline-flex;gap:3px;align-items:center;font-size:11.5px">{ic("note", 13)}1</span>'
        if x.get('check'): extra += '<span class="tag" style="background:#3a3326;color:#e8c46a">to check</span>'
        on = x.get('typing')
        thumb = f'<img src="{IMG(x["thumb"])}" style="width:84px;height:45px;object-fit:cover;border-radius:4px;border:1px solid #3a3a3a;margin-left:8px">' if x.get('thumb') else ''
        body = f'<div style="display:flex;align-items:center;gap:8px;height:28px">{fold}{mark}{star}<span style="font-weight:{700 if key else 500};font-size:13.5px;{"color:#e8dcc0" if not e else ""}">{nm}</span>{extra}<span class="spacer"></span>{land}{typ}<span style="width:200px;text-align:right;color:#a8a8a8;font-size:12px">{dates}</span></div>'
        if text: body += f'<div style="color:#9a9a9a;font-size:12.5px;line-height:1.45;padding:0 210px 6px 41px">{esc(text)}</div>'
        if x.get('thumb'): body = f'<div style="display:flex;align-items:flex-start"><div style="flex:1;min-width:0">{body}</div>{thumb}</div>'
        bg = 'background:#24384f;border-radius:6px;' if on else ''
        html_rows += f'<div style="padding:3px 14px 3px {ind}px;{bg}">{body}</div>'
    head = (f'<div style="padding:18px 20px 10px 16px;display:flex;align-items:center;gap:10px"><span class="dot" style="width:12px;height:12px;background:{G["The western campaigns"]["color"]}"></span>'
            f'<span style="font-size:19px;font-weight:700">The western campaigns</span><span class="muted">1221–1260 · 20 events · 3 with no date yet</span><span class="spacer"></span>'
            f'<span class="bar" style="width:120px"><i style="width:90%;background:{G["The western campaigns"]["color"]}"></i></span><span class="muted small">18 of 20 drawn</span></div>')
    keys = ''.join(f'<span style="display:inline-flex;gap:6px;align-items:center"><span class="kbd2">{k}</span>{v}</span>' for k, v in [('Enter', 'a new event'), ('Tab', 'put it inside the one above'), ('Shift Tab', 'take it out'), ('Alt ↑↓', 'move it'), ('Ctrl D', 'give it dates')])
    foot = f'<div class="abs" style="left:0;right:0;bottom:0;height:40px;border-top:1px solid #2f2f2f;background:#1d1d1d;display:flex;align-items:center;gap:18px;padding:0 16px;font-size:12px;color:#a8a8a8">{keys}</div>'
    extra = ('<span class="seg" style="margin-left:6px"><span class="on">Write</span><span>Read</span></span><span class="btn sm">+ Event</span><span class="spacer"></span>'
             f'<span class="muted small">Show</span><span class="chip dark" style="height:22px"><span class="box" style="width:12px;height:12px">{ic("check", 9)}</span>Texts</span>'
             f'<span class="chip dark" style="height:22px"><span class="box" style="width:12px;height:12px">{ic("check", 9)}</span>Pictures</span><span class="chip dark" style="height:22px"><span class="box" style="width:12px;height:12px">{ic("check", 9)}</span>Periods</span>'
             f'<span class="filter" style="width:200px;margin:0">{ic("search", 13)}Find in the outline</span>')
    return (f'<div class="time" style="left:{MX}px;top:40px;width:{MW}px;height:{H - 64}px;border-top:0;overflow:hidden">{head_row("Outline", extra)}'
            f'<div style="position:absolute;left:0;right:0;top:40px;bottom:40px;overflow:hidden;padding:0 18px 0 4px">{head}{html_rows}</div>{foot}</div>')

def torzhok_page(x, y, w, h):
    return f'''<div class="right" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span style="width:12px;height:12px;border:1.5px dashed #e8c46a;border-radius:50%;display:inline-block"></span>The siege of Torzhok<span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div>
        <div class="kind">Planned · nothing drawn yet · no date yet</div>
        <div class="acts"><span class="btn sm main">Give it dates</span><span class="btn sm">{ic('note', 13)}Note</span></div></div>
      <div class="isec"><div class="t">When</div>
        <div class="f"><span class="l">From – to</span><span class="val" style="color:#e8c46a">date to set</span></div>
        <div class="hint">Until it has dates it keeps its place here and waits in the tray under the tracks. It is part of The Rus' of the northeast, so it lies somewhere in 16 Dec 1237 – 4 Mar 1238.</div></div>
      <div class="isec"><div class="t">Where it belongs</div>
        <div class="f"><span class="l">Chapter</span><span class="val"><span class="dot" style="background:{G["The western campaigns"]["color"]}"></span>The western campaigns ▾</span></div>
        <div class="f"><span class="l">Part of</span><span class="val">The Rus' of the northeast ▾</span></div>
        <div class="f"><span class="l">Type</span><span class="val"><span class="dot" style="background:{TYPE_COL["war"]}"></span>War ▾</span></div>
        <div class="f"><span class="l">Themes</span><span><span class="chip dark" style="height:22px">Sieges ×</span> <span class="chip dark" style="height:22px">+</span></span></div>
        <div class="f"><span class="l">Status</span><span class="seg"><span class="on">Draft</span><span>To check</span><span>Done</span></span></div></div>
      <div class="isec"><div class="t">Text</div><div style="margin:2px 16px;height:92px;border:1px solid #3a3a3a;border-radius:6px;background:#1a1a1a;padding:8px;color:#7a7a7a">Write what happens…</div></div>
      <div class="isec"><div class="t">Who takes part<span class="more">+ add</span></div><div class="ln m">nobody yet</div></div>
      <div class="isec" style="border:0"><div class="t">Its history</div><div class="ln m">Made just now, in the outline</div></div></div>'''

out('d4-outline', top('Timeline') + mini_map() + organiser(0, 210, 300, H - 64 - 170, periods_open=False) + outline() + torzhok_page(W - 340, 40, 340, H - 64)
    + status('<b>Outline</b> · write the story as a list; Tab puts an event inside the one above it', '34 still to draw · Saved'))

# ---------------------------------------------------------------- 5. The Table: facts, and many changed at once
def table():
    MX, MW = 300, W - 300 - 340
    cols = [('', 34), ('', 34), ('Name', 232), ('From ▲', 104), ('To', 104), ('Length', 92), ('Type', 104), ('Period', 168), ('Status', 88), ('Land', 56), ('Notes', 52), ('Who', 100)]
    tw = sum(w for _, w in cols)
    def cell(t, w, st=''): return f'<div style="width:{w}px;flex:none;padding:0 8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;{st}">{t}</div>'
    hdr = ''.join(cell(f'<b style="color:#bdbdbd;font-size:11.5px">{t}</b>' + (f' <span style="color:#6fa8ee">{ic("filter", 11)}</span>' if t == 'Type' else ''), w) for t, w in cols)
    rows_html = f'<div style="display:flex;align-items:center;height:32px;border-bottom:1px solid #3a3a3a;background:#232323;position:sticky;top:0">{hdr}</div>'
    def period_of(e):
        for (row, name, a, b, col, lk) in PERIODS:
            if row == 'Wars' and a <= e['start'] <= b: return f'<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:12px;height:3px;background:{col};display:inline-block"></i>{name}</span>'
        for (row, name, a, b, col, lk) in PERIODS:
            if row == 'Ages' and a <= e['start'] <= b: return f'<span style="display:inline-flex;align-items:center;gap:6px;color:#9a9a9a"><i style="width:12px;height:3px;background:{col};display:inline-block"></i>{name}</span>'
        return ''
    def length(e):
        if not e['end']: return '1 day'
        d = (e['end'] - e['start']) * 365.25
        if d <= 45: return f'{d:.0f} days'
        return f'{d / 30.4:.0f} months' if d / 30.4 < 24 else f'{d / 365.25:.0f} years'
    chosen = {'Volga Bulgaria destroyed', "The Rus' of the northeast", 'The fall of Kiev'}
    status_of = {'Battle of Mohi': ('To check', '#e8c46a'), 'Battle of Köse Dağ': ('Draft', '#9a9a9a'), 'Georgia submits': ('Draft', '#9a9a9a')}
    def grp(g, a=1200, b=1500, more=0):
        nonlocal rows_html
        c = G[g]
        es = [e for e in DATA['events'] if e['group'] == g and e['type'] in ('conquest', 'war') and a <= e['start'] <= b]
        tot = sum(e['changes'] for e in es)
        rows_html += (f'<div style="display:flex;align-items:center;gap:8px;height:34px;padding-left:12px;background:#1d1f22;border-bottom:1px solid #2c2c2c">{ic("down", 11)}<span class="dot" style="background:{c["color"]}"></span>'
                      f'<b>{g}</b><span class="muted small">{len(es)} shown of {c["events"]} · {int(c["from"])}–{int(c["to"])}</span></div>')
        for e in es:
            on = e['name'] in chosen
            st, sc = status_of.get(e['name'], ('Done', '#5fbf7f'))
            box = f'<span class="box" style="width:14px;height:14px">{ic("check", 10)}</span>' if on else '<span class="box off" style="width:14px;height:14px"></span>'
            mark = f'<span style="color:#5fbf7f">{ic("check", 13)}</span>' if e['changes'] else '<span style="width:12px;height:12px;border:1.4px dashed #e8c46a;border-radius:50%;display:inline-block"></span>'
            key = e['name'] in KEY
            nm = (f'<span style="color:#f2c94c">★ </span>' if key else '') + f'<span style="font-weight:{700 if key else 400}">{esc(e["name"])}</span>'
            typ = f'<span class="tag" style="background:{TYPE_COL[e["type"]]}33;color:{mix(TYPE_COL[e["type"]], "#ffffff", .45)}">{e["type"].capitalize()} ▾</span>'
            note = f'<span style="color:#f2d36b">{ic("note", 13)}</span> 1' if e['name'] == 'Battle of Mohi' else ''
            cells = [box, mark, nm, e['sdate'], e['edate'] or '', length(e), typ, period_of(e), f'<span style="color:{sc}">● {st}</span>', str(e['changes'] or ''), note, '<span style="color:#7a7a7a">—</span>']
            st2 = 'background:#24384f;' if on else ''
            rows_html += f'<div style="display:flex;align-items:center;height:30px;border-bottom:1px solid #2a2a2a;{st2}">' + ''.join(cell(t, w, 'text-align:right' if i == 9 else '') for i, (t, (_, w)) in enumerate(zip(cells, cols))) + '</div>'
        rows_html += (f'<div style="display:flex;align-items:center;height:30px;border-bottom:1px solid #333;color:#9a9a9a;font-size:12px;background:#1f1f1f">' + cell('', 34) + cell('', 34) + cell(f'<b style="color:#bdbdbd">{len(es)} events</b>', 232)
                      + cell(es[0]['sdate'], 104) + cell(es[-1]['edate'] or es[-1]['sdate'], 104) + cell('', 92) + cell('', 104) + cell('', 168) + cell('', 88) + cell(f'<b style="color:#bdbdbd">{tot}</b>', 56, 'text-align:right') + '</div>')
    grp('The western campaigns')
    grp('China and the east', 1229, 1262)
    grp('Four khanates', 1255, 1290)
    tools_ = (f'<span class="btn sm">{ic("layers", 13)}Columns ▾</span><span class="muted small">Group by</span><span class="val">Chapter ▾</span>'
              f'<span class="chip" style="height:24px;background:#1d3150;color:#cfe3ff">{ic("filter", 12)}Type: conquest, war <b>×</b></span><span class="btn sm quiet" style="color:#6fa8ee">Save as a smart list</span><span class="spacer"></span>'
              f'<span class="filter" style="width:190px;margin:0">{ic("search", 13)}Find in the table</span><span class="btn sm">CSV ▾</span>')
    return (f'<div class="time" style="left:{MX}px;top:40px;width:{MW}px;height:{H - 64}px;border-top:0;overflow:hidden">{head_row("Table", tools_)}'
            f'<div style="position:absolute;left:0;right:0;top:40px;bottom:0;overflow:hidden">{rows_html}</div></div>')

def chosen3_page(x, y, w, h):
    es = [E[n] for n in ['Volga Bulgaria destroyed', "The Rus' of the northeast", 'The fall of Kiev']]
    lst = ''.join(f'<div class="ln">{esc(e["name"])}<span class="r">{e["sdate"].split(" ", 1)[-1]}</span></div>' for e in es)
    return f'''<div class="right" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
      <div class="head"><div class="name">3 events chosen<span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div>
        <div class="kind">The western campaigns · Sep 1236 – Dec 1240</div>
        <div class="acts"><span class="btn sm">{ic('search', 12)}Zoom to them</span><span class="btn sm">Make a period from them</span></div></div>
      <div class="isec"><div class="t">Change all three</div>
        <div class="f"><span class="l">Chapter</span><span class="val"><span class="dot" style="background:{G["The western campaigns"]["color"]}"></span>The western campaigns ▾</span></div>
        <div class="f"><span class="l">Type</span><span class="val"><span class="dot" style="background:{TYPE_COL["conquest"]}"></span>Conquest ▾</span></div>
        <div class="f"><span class="l">Status</span><span class="seg"><span>Draft</span><span>To check</span><span class="on">Done</span></span></div>
        <div class="f"><span class="l">Themes</span><span><span class="chip dark" style="height:22px;border-color:#1473e6;color:#cfe3ff">+ Sieges</span> <span class="chip dark" style="height:22px">+</span></span></div>
        <div class="f"><span class="l">Part of</span><span class="val" style="color:#9a9a9a">nothing ▾</span></div>
        <div class="f"><span class="l">Key event</span><span class="val" style="color:#9a9a9a">1 of 3 ★ ▾</span></div>
        <div class="f"><span class="l">Dates</span><span class="btn sm">Move them all by…</span></div>
        <div class="hint">One change for all three, undone in one step.</div></div>
      <div class="isec"><div class="t">What they change<span class="more">33 regions</span></div>
        <div class="ln"><span class="sw" style="background:{C["Volga Bulgaria"]["color"]}"></span>Volga Bulgaria<span class="r">2</span></div>
        <div class="ln"><span class="sw" style="background:{C["Rus' principalities"]["color"]}"></span>Rus' principalities<span class="r">31</span></div>
        <div class="ln m">all to <span class="sw" style="background:{C["Mongol Empire"]["color"]};display:inline-block;vertical-align:-1px"></span> Mongol Empire</div></div>
      <div class="isec" style="border:0"><div class="t">They are</div>{lst}</div></div>'''

out('d5-table', top('Timeline') + mini_map() + organiser(0, 210, 300, H - 64 - 170, periods_open=False) + table() + chosen3_page(W - 340, 40, 340, H - 64)
    + status('<b>Table</b> · every cell can be changed in place; choose rows to change them together', '34 still to draw · Saved'))

# ---------------------------------------------------------------- 6. Presentation › Charts: the story line's design studio, moved
def charts(photos):
    from PIL import Image
    im = Image.open(os.path.join(photos, '3-storyline.png'))
    im.crop((330, 95, 1590, 1090)).save(os.path.join(D, 'c-chart.png'))
    im.crop((1597, 62, 1916, 800)).save(os.path.join(D, 'c-design.png'))
    MX, MW = 300, W - 300 - 340
    left = otabs('Shots')
    left += f'<div class="filter">{ic("search", 14)}Filter the shots</div>'
    left += f'<div class="sec">Shots <span class="n">9</span><span class="r">{ic("plus", 13)}</span></div>'
    for n, d in [('Into Europe, 1236 to 1242', '0:42'), ('The empire at its height', '0:18'), ('The four khanates', '0:30')]:
        left += f'<div class="row" style="padding-left:12px">{ic("film", 13)}{n}<span class="c">{d}</span></div>'
    left += '<div class="row faded" style="padding-left:12px">and 6 more</div>'
    left += f'<div class="sec" style="margin-top:6px">Charts <span class="n">2</span><span class="r">{ic("plus", 13)}</span></div>'
    left += f'<div class="row on" style="padding-left:12px">{ic("layers", 13)}The whole story<span class="c">story line</span></div>'
    left += f'<div class="row" style="padding-left:12px">{ic("layers", 13)}The western campaigns<span class="c">tracks</span></div>'
    left += '<div class="hint" style="margin-top:8px">A chart is a picture of the story to show others: a story line, or the tracks with their periods. Each keeps its own design.</div>'
    org = f'<div class="org" style="left:0;top:40px;width:300px;height:{H - 64}px">{left}</div>'
    pw = MW - 120; ph = int(pw / 1.414)
    head = (f'<div class="trow" style="height:40px"><span class="muted small">Chart</span><span class="val">The whole story ▾</span><span class="muted small">Kind</span><span class="seg"><span class="on">Story line</span><span>Tracks</span></span>'
            f'<span class="muted small">Page</span><span class="val">A3 across ▾</span><span class="spacer"></span><span class="btn sm">Print</span><span class="btn sm main">Save as a picture</span></div>')
    pg = (f'<div class="abs" style="left:60px;top:{40 + (H - 64 - 40 - ph) // 2}px;width:{pw}px;height:{ph}px;background:#0f1624;box-shadow:0 8px 30px rgba(0,0,0,.6);border:1px solid #3a3a3a;overflow:hidden">'
          f'<div style="text-align:center;padding:16px 0 4px;font-size:22px;font-weight:700;color:#e8eef8">The Mongol Empire, 1206 to 1405</div>'
          f'<img src="file://{os.path.join(D, "c-chart.png")}" style="display:block;margin:0 auto;width:{pw - 40}px;height:{ph - 62}px;object-fit:contain"></div>')
    mid = f'<div class="time" style="left:{MX}px;top:40px;width:{MW}px;height:{H - 64}px;border-top:0;background:#181818">{head}{pg}</div>'
    right = (f'<div class="right" style="left:{W - 340}px;top:40px;width:340px;height:{H - 64}px"><div class="head" style="padding-bottom:10px"><div class="name">Chart design</div>'
             f'<div class="kind">the story line\'s design, unchanged: its looks, sections, names, cards, saving</div></div>'
             f'<img src="file://{os.path.join(D, "c-design.png")}" style="display:block;width:319px;margin:8px 0 0 10px"></div>')
    return top('Presentation', chapter=None) + org + mid + right + status('<b>Presentation › Charts</b> · the story line made to show others: it moved here from the Timeline room; nothing of it is lost', 'Saved')

if len(sys.argv) > 2: out('d6-charts', charts(os.path.abspath(sys.argv[2])))
