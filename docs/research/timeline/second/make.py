# The timeline page, second design attempt (D659): pictures of a design, nothing built.
# python3 docs/research/timeline/second/make.py <out> ; then DSF=2 node docs/research/workflow/mock/shoot.cjs <out> <names...>
#
# One idea carries the design: every event shows as much as its room allows (a card, a name, a dot), as places on a
# map do; the view fits the story; a chapter is one row with a line through its life; periods are the columns.
# The same page is drawn empty, with 7 events, with the Mongols' 116 and with 600.
import re, os, sys, json, math, random, html

HERE = os.path.dirname(os.path.abspath(__file__))
M2 = os.path.abspath(os.path.join(HERE, '..', '..', 'workflow', 'mock2', 'make.py'))
_src = open(M2).read()
_g = {'__file__': M2, '__name__': 'mock2'}
exec(compile(_src[:_src.index('# ---------------------------------------------------------------- 1. History')], M2, 'exec'), _g)
for _k, _v in _g.items():
    if not _k.startswith('__'): globals()[_k] = _v
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', '.tmp', 'timeline-second')
os.makedirs(OUT, exist_ok=True)

W, H = 1916, 1118
LX, HY, SB, INSP = 300, 210, 24, 360      # the left column, where the rows start, the status bar, the inspector
BOT = H - SB
DATE_C = '#f2f2f2'                         # the date line: white, so no chapter's or period's colour is taken for it
esc2 = html.escape
ME = os.path.dirname(os.path.abspath(__file__))
def LOCAL(n): return 'file://' + os.path.join(ME, n)

CSS3 = CSS + '''
body { background: #16171a; }
.lcol { position: absolute; left: 0; top: 40px; width: 300px; bottom: 24px; background: #1a1b1e; border-right: 1px solid #2b2c31; }
.hdr { position: absolute; left: 300px; top: 40px; height: 170px; background: #1a1b1e; border-bottom: 1px solid #2b2c31; }
.cmap { position: absolute; left: 0; top: 40px; width: 300px; height: 170px; overflow: hidden; border-bottom: 1px solid #2b2c31; border-right: 1px solid #2b2c31; }
.cmap img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cmap .when { position: absolute; left: 8px; bottom: 8px; background: #000000b0; color: #f2f2f2; font-size: 12px; padding: 2px 9px; border-radius: 10px; }
.cmap .grow { position: absolute; right: 8px; top: 8px; width: 26px; height: 26px; border-radius: 7px; background: #000000a0; display: flex; align-items: center; justify-content: center; color: #e6e6e6; }
.tb { position: absolute; top: 40px; height: 46px; display: flex; align-items: center; gap: 8px; padding: 0 14px; }
.ib { width: 30px; height: 30px; border-radius: 7px; display: flex; align-items: center; justify-content: center; color: #d0d2d6; flex: none; }
.ib.play { background: #2a2c31; }
.datepill { height: 30px; padding: 0 12px; border-radius: 8px; background: #26282d; display: flex; align-items: center; gap: 8px; font-weight: 600; color: #f0f0f0; white-space: nowrap; }
.crumbs2 { display: flex; align-items: center; gap: 7px; margin-left: 12px; color: #9a9ea6; font-size: 13px; white-space: nowrap; }
.crumbs2 b { color: #f0f0f0; font-weight: 600; } .crumbs2 .sep { color: #5c6068; } .crumbs2 .lnk { color: #c9ccd2; }
.crumbs2 .backb { width: 26px; height: 26px; border-radius: 7px; background: #26282d; display: flex; align-items: center; justify-content: center; color: #d6d6d6; }
.seg3 { display: flex; background: #232529; border-radius: 8px; padding: 2px; flex: none; }
.seg3 span { padding: 5px 13px; border-radius: 6px; color: #a6aab2; } .seg3 span.on { background: #3a3d44; color: #f3f3f3; }
.find2 { width: 200px; height: 30px; border-radius: 8px; background: #232529; color: #80848c; display: flex; align-items: center; gap: 7px; padding: 0 10px; flex: none; }
.find2 kbd { margin-left: auto; font: 11px Inter, Arial; color: #80848c; border: 1px solid #3a3d44; border-radius: 4px; padding: 0 4px; }
.addbtn { height: 30px; padding: 0 13px; border-radius: 8px; background: #2f6fdf; color: #fff; display: flex; align-items: center; gap: 6px; font-weight: 600; flex: none; }
.chlab { position: absolute; left: 0; width: 300px; padding: 0 14px 0 10px; }
.chlab .nm { display: flex; align-items: center; gap: 8px; font-size: 14px; color: #eceef1; font-weight: 600; white-space: nowrap; }
.chlab .nm .n { margin-left: auto; color: #8b9098; font-weight: 400; font-size: 12px; }
.chlab .sub { color: #8b9098; font-size: 12px; margin: 2px 0 0 38px; white-space: nowrap; }
.chlab .chev { color: #6f737b; width: 14px; display: inline-flex; }
.chlab.fold .nm { color: #b9bdc4; font-weight: 500; }
.card3 { position: absolute; background: #212328; border: 1px solid #30333a; border-radius: 8px; overflow: hidden; }
.card3 .cbar { position: absolute; left: 0; top: 0; bottom: 0; width: 3px; }
.card3 .in { position: absolute; left: 12px; top: 8px; }
.card3 .t { font-size: 13.5px; font-weight: 600; color: #f1f2f4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card3 .t .star { color: #e8b64c; margin-right: 4px; }
.card3 .d { font-size: 12px; color: #9097a1; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.card3 .x { font-size: 12px; color: #b4b9c1; margin-top: 4px; line-height: 1.38; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.card3 .parts { font-size: 12px; color: #c9ccd2; margin-top: 5px; line-height: 1.5; }
.card3 .parts i { font-style: normal; color: #7d828b; }
.card3 .pic { position: absolute; right: 8px; top: 8px; width: 78px; height: 58px; border-radius: 5px; overflow: hidden; }
.card3 .pic img { width: 100%; height: 100%; object-fit: cover; }
.card3 .pic span { position: absolute; left: 4px; bottom: 3px; font-size: 10.5px; color: #fff; background: #000000a0; padding: 0 5px; border-radius: 7px; }
.card3 .draw { position: absolute; right: 8px; top: 8px; width: 62px; height: 58px; border-radius: 5px; border: 1px dashed #4a4e57; color: #8b9098; font-size: 11.5px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; }
.card3 .t2 { font-size: 13px; font-weight: 600; color: #f1f2f4; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.card3 .t2 .star { color: #e8b64c; margin-right: 3px; }
.card3 .pic.sm { width: 54px; height: 48px; }
.card3.on { border-color: #e9e9e9; box-shadow: 0 0 0 1px #e9e9e9; background: #262930; }
.card3.ghost { border: 1.5px dashed #6f95e0; background: #1d2230; }
.card3 .typing { font-size: 13.5px; font-weight: 600; color: #f1f2f4; border-bottom: 1.5px solid #6f95e0; padding-bottom: 2px; }
.card3 .typing i { display: inline-block; width: 1.5px; height: 15px; background: #f1f2f4; vertical-align: -2px; margin-left: 1px; }
.card3 .fld { display: inline-block; font-size: 12px; color: #dfe3ea; background: #2b3040; border-radius: 5px; padding: 1px 7px; margin-top: 6px; margin-right: 4px; }
.card3 .hint3 { font-size: 11.5px; color: #8e96a8; margin-top: 7px; }
.pop2 { position: absolute; background: #24262b; border: 1px solid #3a3d45; border-radius: 10px; box-shadow: 0 14px 36px #000000a0; }
.pop2 .ph { padding: 12px 14px 8px; display: flex; align-items: center; gap: 9px; }
.pop2 .ph b { font-size: 15px; }
.pop2 .pr { padding: 6px 14px; display: flex; align-items: center; gap: 10px; }
.pop2 .pr .k { width: 104px; color: #9aa0a8; flex: none; }
.pop2 .seg { display: flex; background: #1c1d21; border-radius: 7px; padding: 2px; } .pop2 .seg span { padding: 3px 10px; border-radius: 5px; color: #a6aab2; } .pop2 .seg span.on { background: #3a3d44; color: #f3f3f3; }
.pop2 .fbox { background: #1c1d21; border: 1px solid #34373e; border-radius: 6px; padding: 4px 9px; color: #eceef1; white-space: nowrap; }
.pop2 .note2 { padding: 4px 14px 12px; color: #8b9098; font-size: 12px; line-height: 1.45; }
.pop2 .sw { width: 20px; height: 20px; border-radius: 6px; display: inline-block; }
.pop2 .sw.on { box-shadow: 0 0 0 2px #24262b, 0 0 0 4px #f2f2f2; }
.pop2 .ck { display: inline-flex; width: 16px; height: 16px; border-radius: 4px; background: #2f6fdf; align-items: center; justify-content: center; color: #fff; flex: none; }
.pop2 .ck.off { background: none; border: 1.5px solid #5a5e66; }
.pop2 hr { border: 0; border-top: 1px solid #33363d; margin: 6px 0; }
.pop2 .li { padding: 4px 14px; display: flex; gap: 8px; align-items: center; white-space: nowrap; }
.pop2 .li .yr { margin-left: auto; color: #8b9098; font-size: 12px; }
.insp2 { position: absolute; right: 0; top: 40px; bottom: 24px; width: 360px; background: #1d1e22; border-left: 1px solid #2b2c31; }
.insp2 .ih { padding: 14px 16px 6px; }
.insp2 .ih .ch { display: flex; align-items: center; gap: 7px; color: #9aa0a8; font-size: 12px; }
.insp2 .ih h2 { margin: 6px 0 2px; font-size: 19px; font-weight: 650; color: #f3f4f6; }
.insp2 .ih .when { color: #b9bdc4; }
.insp2 .sec2 { padding: 10px 16px; border-top: 1px solid #2a2b30; }
.insp2 .sec2 .sh { font-size: 11.5px; letter-spacing: .04em; color: #8b9098; font-weight: 600; margin-bottom: 7px; text-transform: uppercase; }
.insp2 .ba { display: flex; gap: 8px; } .insp2 .ba div { flex: 1; } .insp2 .ba img { width: 100%; height: 88px; object-fit: cover; border-radius: 6px; display: block; }
.insp2 .ba small { color: #9aa0a8; font-size: 11.5px; }
.insp2 .acts { display: flex; gap: 8px; margin-top: 9px; } .insp2 .acts span { flex: 1; text-align: center; padding: 6px 0; border-radius: 7px; background: #2a2c31; color: #e6e6e6; font-size: 12.5px; }
.insp2 .acts span.pri { background: #2f6fdf; color: #fff; }
.insp2 p { margin: 0; color: #c3c7ce; line-height: 1.5; }
.insp2 .kv { display: flex; gap: 8px; padding: 3px 0; } .insp2 .kv .k { width: 84px; color: #8b9098; flex: none; }
.insp2 .tagp { display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px; border-radius: 10px; background: #2a2c31; margin: 0 5px 5px 0; font-size: 12px; }
.welcome { position: absolute; background: #1d1e22; border: 1px solid #2f3238; border-radius: 14px; padding: 26px 30px 24px; box-shadow: 0 18px 44px #00000070; }
.welcome h1 { margin: 0 0 6px; font-size: 22px; font-weight: 650; color: #f3f4f6; }
.welcome .lead { color: #aeb3bb; font-size: 14px; }
.welcome .big { margin-top: 18px; height: 46px; border-radius: 10px; background: #15161a; border: 1.5px solid #4b6fbf; display: flex; align-items: center; padding: 0 14px; font-size: 15px; color: #747a84; gap: 10px; }
.welcome .big kbd { margin-left: auto; font: 12px Inter, Arial; color: #a6aab2; border: 1px solid #3a3d44; border-radius: 5px; padding: 1px 7px; }
.welcome .eg { margin-top: 9px; color: #8b9098; font-size: 12.5px; }
.welcome .eg b { color: #c9ccd2; font-weight: 500; }
.welcome .ways { display: flex; gap: 12px; margin-top: 22px; }
.welcome .way { flex: 1; background: #232529; border-radius: 10px; padding: 12px 14px; color: #c3c7ce; font-size: 12.5px; line-height: 1.45; }
.welcome .way b { display: flex; align-items: center; gap: 7px; color: #eceef1; font-size: 13px; margin-bottom: 3px; }
.listhead { position: absolute; display: flex; align-items: center; color: #8b9098; font-size: 12px; font-weight: 600; letter-spacing: .02em; }
.lrow { position: absolute; display: flex; align-items: center; white-space: nowrap; font-size: 13px; color: #dfe1e5; }
.lrow.ch { color: #eceef1; font-weight: 600; font-size: 13.5px; }
.lrow.on { background: #4a78d22e; }
.lrow .c { overflow: hidden; text-overflow: ellipsis; }
.lrow .muted2 { color: #8b9098; }
.okdot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; }
.qadd { position: absolute; display: flex; align-items: center; gap: 9px; color: #7d828b; font-size: 13px; }
.qadd .plus { width: 22px; height: 22px; border-radius: 6px; border: 1px dashed #4a4e57; display: flex; align-items: center; justify-content: center; color: #8b9098; }
'''
def page3(body): return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS3}</style></head><body>{body}</body></html>'
def out(n, body): open(os.path.join(OUT, n + '.html'), 'w').write(page3(body))

def mix(c, d, t):
    a = [int(c[i:i + 2], 16) for i in (1, 3, 5)]; b = [int(d[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(a, b))

def tw(s, size=13, bold=False):
    """A text's width estimated (Inter and Arial alike, near enough to keep names apart)."""
    n = 0.0
    for ch in s:
        if ch in "ijlI.,:;'|!’": n += 0.27
        elif ch in 'frt()- ': n += 0.35
        elif ch in 'mwMW': n += 0.84
        elif ch == '★': n += 0.8
        elif ch.isupper(): n += 0.67
        elif ch.isdigit(): n += 0.56
        else: n += 0.555
    return n * size * (1.07 if bold else 1.0)

def top2(project):
    tabs = f'<span class="home">{ic("home", 15)}Project</span>' + ''.join(
        f'<span class="{"on" if r == "Timeline" else ""}">{r}</span>' for r in ['Map Studio', 'History', 'Timeline', 'Looks', 'Presentation'])
    return f'''<div class="top"><div class="menus">{''.join(f'<span>{m}</span>' for m in ['File', 'Edit', 'View', 'Map', 'Events', 'Window', 'Help'])}</div>
      <div class="nav"><span>{ic('back', 15)}</span><span style="transform:scaleX(-1)">{ic('back', 15)}</span></div>
      <div class="crumb"><span>{esc2(project)}</span></div><div class="rooms">{tabs}</div><div class="spacer"></div>
      <div class="search">{ic('search')}Find anything<kbd>Ctrl K</kbd></div>
      <span class="iconbtn">{ic('undo', 18)}</span><span class="iconbtn">{ic('redo', 18)}</span><span class="btn">{ic('export')}Export</span></div>'''

# ---------------------------------------------------------------- time, ruler, grid
def Xf(V0, V1, x0, x1): return lambda t: x0 + (t - V0) / (V1 - V0) * (x1 - x0)
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

def ticks(V0, V1, x0, x1):
    ppy = (x1 - x0) / (V1 - V0)
    for step in (1 / 12, 0.25, 1, 2, 5, 10, 20, 25, 50, 100):
        if step * ppy >= 64: break
    out_, t = [], math.ceil(V0 / step - 1e-9) * step
    while t <= V1 + 1e-9:
        if step < 1:
            m = int(round((t % 1) * 12)) % 12
            lab = str(int(round(t))) if m == 0 else MON[m]
            out_.append((t, lab, m == 0))
        else:
            y = int(round(t)); out_.append((t, str(y), y % (step * 5 if step < 50 else 500) == 0))
        t += step
    return out_, step

def ruler(V0, V1, x0, x1, y=184):
    X = Xf(V0, V1, x0, x1); tk, step = ticks(V0, V1, x0, x1); s = []
    for t, lab, major in tk:
        x = X(t)
        s.append(f'<line x1="{x:.1f}" y1="{y + 14}" x2="{x:.1f}" y2="{y + 22}" stroke="#5a5e66"/>')
        if x + 4 + tw(lab, 12) <= x1 + 22: s.append(f'<text x="{x + 4:.1f}" y="{y + 11}" font-size="12" fill="{"#c9ccd2" if major else "#8d9199"}">{lab}</text>')
    # minor marks between labels
    sub = step / (12 if step == 1 else 4 if step < 1 else 5 if step in (5, 50) else 2 if step in (2, 10, 20, 100) else 5)
    if step == 1 / 12: sub = None
    if sub:
        t = math.ceil(V0 / sub) * sub
        while t <= V1:
            s.append(f'<line x1="{X(t):.1f}" y1="{y + 18}" x2="{X(t):.1f}" y2="{y + 22}" stroke="#3e4148"/>'); t += sub
    return ''.join(s), tk

def grid(tk, V0, V1, x0, x1, y0, y1):
    X = Xf(V0, V1, x0, x1)
    return ''.join(f'<line x1="{X(t):.1f}" y1="{y0}" x2="{X(t):.1f}" y2="{y1}" stroke="#ffffff" stroke-opacity="{.07 if major else .035}"/>' for t, lab, major in tk)

def date_line(t, label, V0, V1, x0, x1, y=184):
    x = Xf(V0, V1, x0, x1)(t); w = tw(label, 12, True) + 16
    return (f'<line x1="{x:.1f}" y1="{y + 20}" x2="{x:.1f}" y2="{BOT}" stroke="{DATE_C}" stroke-width="1.5" stroke-opacity=".85"/>'
            f'<rect x="{x - w / 2:.1f}" y="{y - 3}" width="{w:.1f}" height="20" rx="10" fill="{DATE_C}"/>'
            f'<text x="{x:.1f}" y="{y + 11}" font-size="12" font-weight="700" fill="#16171a" text-anchor="middle">{label}</text>'
            f'<path d="M{x - 5:.1f} {y + 16} L{x + 5:.1f} {y + 16} L{x:.1f} {y + 22} Z" fill="{DATE_C}"/>')

# ---------------------------------------------------------------- the whole story in one strip (always all of it)
def strip(x0, x1, y, Va0, Va1, marks, view=None, bars=None, label='', ends=None):
    """Each event a tick; the land that changed hands as bars; the part in view framed."""
    X = Xf(Va0, Va1, x0 + 46, x1 - 46); s = [f'<rect x="{x0}" y="{y}" width="{x1 - x0}" height="26" rx="6" fill="#141518"/>']
    e0, e1 = ends or (int(Va0), int(Va1))
    s.append(f'<text x="{x0 + 8}" y="{y + 17}" font-size="11.5" fill="#8b9098">{e0}</text><text x="{x1 - 8}" y="{y + 17}" font-size="11.5" fill="#8b9098" text-anchor="end">{e1}</text>')
    if bars:
        m = max(v for _, v in bars) or 1
        for t, v in bars:
            h = 3 + 15 * (v / m) ** .6
            s.append(f'<rect x="{X(t) - 1:.1f}" y="{y + 22 - h:.1f}" width="2.4" height="{h:.1f}" fill="#6e7380"/>')
    for t, c in marks:
        s.append(f'<line x1="{X(t):.1f}" y1="{y + 20}" x2="{X(t):.1f}" y2="{y + 24}" stroke="{c}" stroke-opacity=".9"/>')
    if view:
        a, b = X(max(view[0], Va0)), X(min(view[1], Va1))
        s.append(f'<rect x="{a:.1f}" y="{y + 1}" width="{max(6, b - a):.1f}" height="24" rx="4" fill="#ffffff" fill-opacity=".08" stroke="#e9e9e9" stroke-width="1.5"/>')
    if label: s.append(f'<text x="{(x0 + x1) / 2:.1f}" y="{y + 17}" font-size="11.5" fill="#6f747d" text-anchor="middle">{label}</text>')
    return ''.join(s)

# ---------------------------------------------------------------- periods (the user's: a name and a line at the top)
def periods(rows, V0, V1, x0, x1, y0, chapter_y=None):
    """rows: [[(name, start, end, colour, looks)]]; looks: line ('thick'/'thin'), edges (None/'solid'/'dashed'),
    wash (0, .07, .15), only (chapters). Returns (band svg, under-rows svg)."""
    X = Xf(V0, V1, x0, x1); band, under = [], []
    for r, row in enumerate(rows):
        y = y0 + r * 24
        row = sorted(row, key=lambda p: p[1])
        for i, (name, a, b, c, lk) in enumerate(row):
            if b < V0 or a > V1: continue
            xa, xb = max(X(a), x0 - 6), min(X(b), x1 + 6)
            nxt = X(row[i + 1][1]) if i + 1 < len(row) else x1 + 40
            lw = 3 if lk.get('line', 'thick') == 'thick' else 1.5
            band.append(f'<rect x="{xa:.1f}" y="{y + 15}" width="{xb - xa:.1f}" height="{lw}" rx="1.5" fill="{c}"/>')
            if X(a) >= x0 - 6: band.append(f'<rect x="{X(a):.1f}" y="{y + 11}" width="2" height="{lw + 4}" fill="{c}"/>')
            if X(b) <= x1 + 6: band.append(f'<rect x="{X(b) - 2:.1f}" y="{y + 11}" width="2" height="{lw + 4}" fill="{c}"/>')
            only = lk.get('only')
            pre = f'● ' if only else ''
            label = ('◂ ' if a < V0 else '') + pre + name + (' ▸' if b > V1 else '')
            room = min(nxt, x1 + 6) - (xa + 4) - 8
            while tw(label, 12, True) > room and len(label) > 3: label = label[:-2].rstrip() + '…'
            col = mix(c, '#ffffff', .35)
            if only:
                oc = only[1]
                band.append(f'<text x="{xa + 5:.1f}" y="{y + 10}" font-size="12" font-weight="600" fill="{col}"><tspan fill="{oc}">●</tspan>{esc2(label[2:])}</text>')
            else:
                band.append(f'<text x="{xa + 5:.1f}" y="{y + 10}" font-size="12" font-weight="600" fill="{col}">{esc2(label)}</text>')
            spans = [chapter_y[n] for n in only[0]] if (only and chapter_y) else [(HY, BOT)]
            for (ya, yb) in spans:
                if lk.get('wash'): under.append(f'<rect x="{xa:.1f}" y="{ya}" width="{xb - xa:.1f}" height="{yb - ya}" fill="{c}" fill-opacity="{lk["wash"]}"/>')
                if lk.get('edges'):
                    dash = ' stroke-dasharray="5 4"' if lk['edges'] == 'dashed' else ''
                    for xe, inside in ((X(a), a >= V0), (X(b), b <= V1)):
                        if inside: under.append(f'<line x1="{xe:.1f}" y1="{ya}" x2="{xe:.1f}" y2="{yb}" stroke="{c}" stroke-opacity=".75" stroke-width="1.3"{dash}/>')
    return ''.join(band), ''.join(under)

# ---------------------------------------------------------------- a chapter's row
def prio(e):
    return (0 if e.get('key') else 1, -e.get('changes', 0), -((e['end'] or e['start']) - e['start']), e['start'])

def lay_names(evs, X, x0, x1, max_rows, size=13):
    """Names stack in up to max_rows lanes below the chapter's line, the most important first; each name has its own
    dot at its date. Events left without a name are counted: '+5' after a neighbour's name, or a pill of their own."""
    rows = [[] for _ in range(max_rows)]
    def free(r, a, b, gap=12): return all(b + gap <= p or a >= q + gap for p, q in rows[r])
    for e in sorted(evs, key=prio):
        x = X(e['start']); e['x'] = x; e['row'] = None
        text = ('★ ' if e.get('key') else '') + e['name']; w = 9 + tw(text, size, bool(e.get('key')))
        a, b, anchor = (x - 4, x - 4 + w, 'start') if x - 4 + w <= x1 + 6 else (x + 4 - w, x + 4, 'end')
        for r in range(max_rows):
            if free(r, a, b):
                rows[r].append((a, b)); e.update(row=r, a=a, b=b, anchor=anchor, text=text); break
    left = sorted([e for e in evs if e['row'] is None], key=lambda e: e['x'])
    groups, cur = [], []
    for e in left:
        if cur and e['x'] - cur[-1]['x'] > 30: groups.append(cur); cur = []
        cur.append(e)
    if cur: groups.append(cur)
    pills, lost = [], []
    named = [e for e in evs if e['row'] is not None]
    for g in groups:
        ga, gb = g[0]['x'], g[-1]['x']
        near = sorted([e for e in named if e['anchor'] == 'start' and ga - 90 <= e['x'] <= gb + 20], key=lambda e: (abs(e['x'] - ga), e['row']))
        txt = f'+{len(g)}'; pw = tw(txt, 11.5, True) + 12; done = False
        for e in near:
            if e['b'] + 6 + pw <= x1 + 8 and free(e['row'], e['b'] + 6, e['b'] + 6 + pw, 2):
                rows[e['row']].append((e['b'] + 6, e['b'] + 6 + pw)); pills.append(dict(x=e['b'] + 6, row=e['row'], text=txt, g=g)); done = True; break
        if not done:
            txt = f'{len(g)} more' if len(g) > 1 else g[0]['name']
            pw = tw(txt, 11.5, True) + 12 if len(g) > 1 else 9 + tw(txt, size)
            for r in range(max_rows):
                if free(r, ga - 4, ga - 4 + pw):
                    rows[r].append((ga - 4, ga - 4 + pw))
                    if len(g) > 1: pills.append(dict(x=ga - 4, row=r, text=txt, g=g))
                    else: g[0].update(row=r, a=ga - 4, b=ga - 4 + pw, anchor='start', text=txt)
                    done = True
                    break
        if not done: lost.append(g)
    # no room for a count of its own: the group joins the nearest count, so every event is named or counted
    for g in lost:
        gc = (g[0]['x'] + g[-1]['x']) / 2
        for p in sorted(pills, key=lambda p: abs(p['x'] - gc)):
            n = len(p['g']) + len(g); txt = f'+{n}' if p['text'].startswith('+') else f'{n} more'
            ow, nw = tw(p['text'], 11.5, True) + 12, tw(txt, 11.5, True) + 12
            others = [iv for iv in rows[p['row']] if not (abs(iv[0] - p['x']) < .01 and abs(iv[1] - p['x'] - ow) < .01)]
            if p['x'] + nw <= x1 + 8 and all(p['x'] + nw + 3 <= a or p['x'] >= b + 3 for a, b in others):
                rows[p['row']] = others + [(p['x'], p['x'] + nw)]; p.update(text=txt, g=p['g'] + g); break
        else:
            print('  lost', len(g), 'events near x', round(gc))
    used = max([e['row'] + 1 for e in evs if e['row'] is not None] + [p['row'] + 1 for p in pills] + [0])
    return used, pills

def lay_cards(evs, X, x0, x1, max_rows, cw):
    rows = [[] for _ in range(max_rows)]
    for e in sorted(evs, key=lambda e: e['start']):
        x = X(e['start']); e['x'] = x; e['row'] = None
        a = min(max(x - 1, x0 - 14), x1 - cw)
        for r in range(max_rows):
            if all(a + cw + 10 <= p or a >= q + 10 for p, q in rows[r]):
                rows[r].append((a, a + cw)); e.update(row=r, a=a); break
    return max([e['row'] + 1 for e in evs if e['row'] is not None] + [0])

LINE_DY = 20
def chapter_row(ch, evs, V0, V1, x0, x1, y0, mode='names', max_rows=3, cw=250, chh=92, pics=None, chosen=None, ghost=None, size=13, step=19, ldy=None, compact=False):
    """Draws one chapter: its line, every event's mark on it, and names or cards. Returns (svg, html, height)."""
    X = Xf(V0, V1, x0, x1); c = ch['color']; svg, htm = [], []
    vis = [e for e in evs if (e['end'] or e['start']) >= V0 and e['start'] <= V1]
    LDY = ldy or LINE_DY
    LY = y0 + LDY
    if vis:
        s0, s1 = min(e['start'] for e in evs), max((e['end'] or e['start']) for e in evs)
        svg.append(f'<line x1="{max(X(s0), x0 - 20):.1f}" y1="{LY}" x2="{min(X(s1), x1 + 20):.1f}" y2="{LY}" stroke="{c}" stroke-opacity=".38" stroke-width="2"/>')
    if mode == 'names':
        used, pills = lay_names(vis, X, x0, x1, max_rows, size)
        height = 44 if not used else (LDY + step + 3 + (used - 1) * step + (14 if step > 17 else 9))
        for e in vis:
            if e['row'] is None: continue
            ty = LY + step + 3 + e['row'] * step; key = e.get('key')
            fill = '#f5f6f8' if key or e['name'] == chosen else '#d3d6db'
            if e.get('changes', 0) or not e.get('planned', True): dot = f'<circle cx="{e["x"]:.1f}" cy="{ty - 4}" r="3" fill="{c}"/>'
            else: dot = f'<circle cx="{e["x"]:.1f}" cy="{ty - 4}" r="2.6" fill="#16171a" stroke="{c}" stroke-width="1.3"/>'
            svg.append(dot)
            txt = esc2(e['text']).replace('★', '<tspan fill="#e8b64c">★</tspan>')
            tx = e['x'] + 7 if e['anchor'] == 'start' else e['x'] - 7
            svg.append(f'<text x="{tx:.1f}" y="{ty}" font-size="{size}" font-weight="{650 if key else 400}" fill="{fill}" {HALO} text-anchor="{e["anchor"]}">{txt}</text>')
        for p in pills:
            ty = LY + step + 3 + p['row'] * step; pw = tw(p['text'], 11.5, True) + 12
            p['ty'] = ty; p['w'] = pw
            svg.append(f'<rect x="{p["x"]:.1f}" y="{ty - 13}" width="{pw:.1f}" height="18" rx="9" fill="#2b2e35"/><text x="{p["x"] + pw / 2:.1f}" y="{ty}" font-size="11.5" font-weight="600" fill="#b4b9c1" text-anchor="middle">{p["text"]}</text>')
        ch['_pills'] = pills
    else:
        used = lay_cards(vis, X, x0, x1, max_rows, cw)
        height = LINE_DY + 16 + used * (chh + 10) + 8
        rest = [e for e in vis if e['row'] is None]
        if rest:
            nused, _ = lay_names(rest, X, x0, x1, 2)
            base = LY + 14 + used * (chh + 10) + 14
            for e in rest:
                if e['row'] is None: continue
                ty = base + e['row'] * 19
                svg.append(f'<line x1="{e["x"]:.1f}" y1="{LY + 5}" x2="{e["x"]:.1f}" y2="{ty - 8}" stroke="#ffffff" stroke-opacity=".16"/>')
                svg.append(f'<circle cx="{e["x"]:.1f}" cy="{ty - 4}" r="3" fill="{c if e.get("changes") else "#16171a"}" stroke="{c}" stroke-width="1.3"/>')
                svg.append(f'<text x="{e["x"] + 7:.1f}" y="{ty}" font-size="13" fill="#d3d6db" {HALO}>{esc2(e["text"])}</text>')
                e['row'] = None
            height += 8 + nused * 19
        for e in vis:
            if e['row'] is None: continue
            cy = LY + 14 + e['row'] * (chh + 10)
            svg.append(f'<line x1="{e["x"]:.1f}" y1="{LY + 5}" x2="{e["x"]:.1f}" y2="{cy}" stroke="#ffffff" stroke-opacity=".16"/>')
            on = ' on' if e['name'] == chosen else ''
            pic = (pics or {}).get(e['name'])
            if pic: right = f'<div class="pic"><img src="{pic}"><span>{e["changes"]} {"region" if e["changes"] == 1 else "regions"}</span></div>'
            elif e.get('changes'): right = f'<div class="draw" style="border-style:solid;border-color:#3a3d45;color:#b4b9c1">{e["changes"]}<br>{"region" if e["changes"] == 1 else "regions"}</div>'
            elif e.get('planned', True) and not e.get('nopic'): right = f'<div class="draw">{ic("pen", 15)}Draw it</div>'
            else: right = ''
            if compact:
                parts = ''
                right = (f'<div class="pic sm"><img src="{pic}">' + (f'<span>{len(e["parts"])} parts</span>' if e.get('parts') else '') + '</div>') if pic else ''
                star = '<span class="star">★</span>' if e.get('key') else ''
                htm.append(f'<div class="card3{on}" style="left:{e["a"]:.1f}px;top:{cy:.1f}px;width:{cw}px;height:{chh}px"><div class="cbar" style="background:{c}"></div>'
                           f'<div class="in" style="width:{cw - 24 - (62 if pic else 0)}px"><div class="t2">{star}{esc2(e["name"])}</div><div class="d" style="margin-top:3px">{esc2(e.get("month", e["when"]))}{parts}</div></div>{right}</div>')
                continue
            inner_w = cw - 24 - ((86 if pic else 70) if right else 0)
            star = '<span class="star">★</span>' if e.get('key') else ''
            body = f'<div class="t">{star}{esc2(e["name"])}</div><div class="d">{esc2(e["when"])}</div>'
            if e.get('parts'): body += '<div class="parts">' + '<br>'.join(f'<i>└</i> {esc2(p)}' for p in e['parts']) + '</div>'
            else: body += f'<div class="x">{esc2(e.get("text_", ""))}</div>'
            htm.append(f'<div class="card3{on}" style="left:{e["a"]:.1f}px;top:{cy:.1f}px;width:{cw}px;height:{chh}px"><div class="cbar" style="background:{c}"></div>'
                       f'<div class="in" style="width:{inner_w}px">{body}</div>{right}</div>')
    # every event's mark on the line (drawn last, over the stems)
    for e in vis:
        x = X(e['start'])
        if x < x0 - 24 and not e['end']: continue
        if e['end'] and e['end'] > e['start']:
            xa_, xb_ = max(x, x0 - 20), min(max(X(e['end']), x + 2), x1 + 20)
            longs = (e['end'] - e['start']) > (V1 - V0) / 4
            svg.append(f'<line x1="{xa_:.1f}" y1="{LY}" x2="{xb_:.1f}" y2="{LY}" stroke="{c}" stroke-width="{3 if longs else 5}" stroke-opacity="{.6 if longs else 1}" stroke-linecap="round"/>')
        r = 5 if e.get('key') else 4
        if x < x0 - 24: continue
        if e.get('changes', 0) or not e.get('planned', True):
            svg.append(f'<circle cx="{x:.1f}" cy="{LY}" r="{r}" fill="{c}" stroke="#16171a" stroke-width="1.5"/>')
        else:
            svg.append(f'<circle cx="{x:.1f}" cy="{LY}" r="{r - .5}" fill="#16171a" stroke="{c}" stroke-width="1.6"/>')
        if e['name'] == chosen: svg.append(f'<circle cx="{x:.1f}" cy="{LY}" r="{r + 4}" fill="none" stroke="#f2f2f2" stroke-width="1.6"/>')
    if ghost:
        gx = X(ghost['start']); gy = LY + 14 + ghost['row'] * (chh + 10)
        svg.append(f'<line x1="{gx:.1f}" y1="{LY + 5}" x2="{gx:.1f}" y2="{gy}" stroke="#6f95e0" stroke-dasharray="3 3"/><circle cx="{gx:.1f}" cy="{LY}" r="5" fill="#16171a" stroke="#6f95e0" stroke-width="2"/>')
        htm.append(f'<div class="card3 ghost" style="left:{gx - 1:.1f}px;top:{gy:.1f}px;width:{cw}px;height:{chh}px"><div class="cbar" style="background:{c}"></div>'
                   f'<div class="in" style="width:{cw - 24}px"><div class="typing">{esc2(ghost["typed"])}<i></i></div>'
                   f'<span class="fld">{ic("clock", 12)} {esc2(ghost["when"])}</span><span class="fld"><span class="okdot" style="background:{c}"></span> {esc2(ch["name"])}</span>'
                   f'<div class="hint3">Enter adds it · Tab: the next box · Esc: leave it</div></div></div>')
        height = max(height, LINE_DY + 16 + (ghost['row'] + 1) * (chh + 10) + 8)
    return ''.join(svg), ''.join(htm), height

def chapter_label(ch, y, h, sub, fold=False, n=None, ldy=None):
    chev = ic('chev', 12) if fold else ic('down', 12)
    return (f'<div class="chlab{" fold" if fold else ""}" style="top:{y + (ldy or LINE_DY) - 11}px">'
            f'<div class="nm"><span class="chev">{chev}</span><span class="dot" style="width:10px;height:10px;background:{ch["color"]}"></span>{esc2(ch["name"])}'
            f'{f"<span class=n>{n}</span>" if n is not None else ""}</div><div class="sub">{sub}</div></div>')

def folded_row(ch, y, text, x0, x1):
    return (f'<text x="{x0}" y="{y + 26}" font-size="12.5" fill="#7d828b">{esc2(text)}</text>', 38)

# ---------------------------------------------------------------- the page around it
def toolbar(x0, x1, date, crumbs, arr='Story'):
    cr = ''
    if len(crumbs) > 1: cr += f'<span class="backb">{ic("back", 14)}</span>'
    for i, (t, sub) in enumerate(crumbs):
        last = i == len(crumbs) - 1
        cr += (f'<b>{esc2(t)}</b>' if last else f'<span class="lnk">{esc2(t)}</span>') + (f'<span>{sub}</span>' if sub else '')
        if not last: cr += f'<span class="sep">›</span>'
    seg = ''.join(f'<span class="{"on" if a == arr else ""}">{a}</span>' for a in ('Story', 'List'))
    return (f'<div class="tb" style="left:{x0}px;width:{x1 - x0}px">'
            f'<span class="ib">{ic("first", 15)}</span><span class="ib play">{ic("play", 15)}</span><span class="ib">{ic("last", 15)}</span>'
            f'<span class="datepill">{ic("clock", 14)}{date}</span><div class="crumbs2">{cr}</div><div style="flex:1"></div>'
            f'<div class="seg3">{seg}</div><div class="find2">{ic("search", 14)}Find an event<kbd>Ctrl F</kbd></div>'
            f'<span class="addbtn">{ic("plus", 14)}Event</span><span class="ib">{ic("menu", 16)}</span></div>')

HALO = 'stroke="#16171a" stroke-width="4" stroke-linejoin="round" paint-order="stroke"'
def frame(project, mapimg, mapdate, inner_svg, over_svg, htm, lab, insp='', pops='', status_left='', right_x=W):
    # the date line runs under the names (they have a dark edge) and under the cards; its flag stays on top
    pat = re.compile(r'<line [^>]*stroke="' + re.escape(DATE_C) + r'"[^>]*/>')
    line_svg = ''.join(pat.findall(over_svg)); over_svg = pat.sub('', over_svg)
    return (top2(project)
            + f'<div class="lcol"></div><div class="hdr" style="width:{right_x - LX}px"></div>'
            + f'<div class="cmap"><img src="{mapimg}"><span class="when">{mapdate}</span><span class="grow">{ic("map", 14)}</span></div>'
            + f'<svg class="abs" style="left:0;top:0" width="{W}" height="{H}">{line_svg}</svg>'
            + f'<svg class="abs" style="left:0;top:0" width="{W}" height="{H}">{inner_svg}</svg>'
            + lab
            + f'<svg class="abs" style="left:0;top:0;pointer-events:none" width="{W}" height="{H}">{over_svg}</svg>'
            + htm + insp + pops + status(status_left))

def chapter_lines(ys, x_right):
    return ''.join(f'<line x1="0" y1="{y}" x2="{x_right}" y2="{y}" stroke="#26272c"/>' for y in ys)

# ---------------------------------------------------------------- 1, 2. A few events: the user's own example, a war from 2030 to 2040
def dy(y, m=1, d=1): return y + (sum([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][:m - 1]) + d - 1) / 365
WW_CH = [dict(name='Politics', color='#4f8fd9'), dict(name='The war', color='#e2873b'), dict(name='Other events', color='#8b929c')]
WW = [
    ('The Northern Pact signed', dy(2029, 3, 14), None, 'Politics', '14 March 2029', 'Five northern states sign a pact to defend one another.'),
    ('The war begins', dy(2030, 6, 1), None, 'The war', '1 June 2030', 'The Pact’s border is crossed at dawn: the war begins.'),
    ('The siege of the capital', dy(2031, 1, 10), dy(2031, 9, 2), 'The war', '10 Jan – 2 Sep 2031 · 8 months', 'Eight months under siege; the city holds.'),
    ('The great flood', dy(2033, 4, 20), dy(2033, 5, 10), 'Other events', '20 Apr – 10 May 2033 · 3 weeks', 'The spring floods drown the lowlands.'),
    ('The ceasefire', dy(2036, 11, 11), None, 'The war', '11 November 2036', 'Both sides agree to stop where they stand.'),
    ('A new capital', dy(2038, 5, 1), None, 'Politics', '1 May 2038', 'The government moves north, to a new capital.'),
    ('The Pact dissolves', dy(2041, 2, 1), None, 'Politics', '1 February 2041', 'With the war over, the Pact is dissolved.'),
]
def ww_events():
    out_ = {c['name']: [] for c in WW_CH}
    for n, a, b, ch, when, text in WW: out_[ch].append(dict(name=n, start=a, end=b, when=when, text_=text, changes=0, planned=True))
    return out_
WW_PERIOD = [[('World War 3', 2030.0, 2040.0, '#e5484d', dict(line='thick', edges='dashed', wash=.07))]]

def few(working=False):
    V0, V1 = 2028.45, 2041.95
    x0, x1 = LX + 26, W - 26
    X = Xf(V0, V1, x0, x1)
    evs = ww_events(); svg, htm, lab, ys = [], [], [], []
    y = HY; chy = {}
    for ch in WW_CH:
        g = None
        if working and ch['name'] == 'Politics':
            g = dict(start=dy(2034, 3, 3), typed='Treaty of Riga', when='3 March 2034', row=0)
        s, h_, hh = chapter_row(ch, evs[ch['name']], V0, V1, x0, x1, y, mode='cards', max_rows=3, cw=292, chh=96, ghost=g)
        n = len(evs[ch['name']])
        lab.append(chapter_label(ch, y, hh, f'{n} {"event" if n == 1 else "events"} · {int(min(e["start"] for e in evs[ch["name"]]))}–{int(max((e["end"] or e["start"]) for e in evs[ch["name"]]))}'))
        svg.append(s); htm.append(h_); chy[ch['name']] = (y, y + hh); y += hh; ys.append(y)
    # adding: a quiet line under the last chapter
    htm.append(f'<div class="qadd" style="left:{x0 - 6}px;top:{y + 18}px"><span class="plus">{ic("plus", 13)}</span>Add an event: write its name and date, for example <span style="color:#b4b9c1">&nbsp;Peace talks, 1 June 2039</span></div>')
    lab.append(f'<div class="qadd" style="left:14px;top:{y + 18}px"><span class="plus">{ic("plus", 13)}</span>Chapter</div>')
    rul, tk = ruler(V0, V1, x0, x1)
    band, under = periods(WW_PERIOD, V0, V1, x0, x1, 128)
    st = strip(x0 - 12, x1 + 12, 92, V0, V1, [(e[1], dict((c['name'], c['color']) for c in WW_CH)[e[3]]) for e in WW], label='All 7 events are in view', ends=(2029, 2041))
    inner = grid(tk, V0, V1, x0, x1, HY, BOT) + under + chapter_lines(ys, W) + ''.join(svg) + band + rul + st
    over = date_line(dy(2034, 3, 1) if not working else dy(2034, 3, 1), '1 Mar 2034', V0, V1, x0, x1)
    pops = ''
    if working:
        px = X(2030.0) - 4
        pops = f'''<div class="pop2" style="left:{px:.0f}px;top:150px;width:448px">
          <div class="ph"><span class="sw" style="background:#e5484d"></span><div><b>World War 3</b><div style="color:#8b9098;font-size:12px">a period: it marks time and changes nothing on the map</div></div></div>
          <div class="pr"><span class="k">From – to</span><span class="fbox">1 January 2030</span>–<span class="fbox">1 January 2040</span></div>
          <div class="pr"><span class="k">Its dates</span><div class="seg"><span class="on">Its own</span><span>Follow two events</span></div></div>
          <div class="pr"><span class="k">Colour</span>{''.join(f'<span class="sw{" on" if c == "#e5484d" else ""}" style="background:{c}"></span>' for c in ['#e5484d', '#e2873b', '#e0b43a', '#4fa36b', '#3e9b9b', '#4f8fd9', '#7d6bd0', '#b45fb0', '#8b929c'])}</div>
          <hr><div class="pr"><span class="k">At the top</span><span class="ck">{ic("check", 12)}</span>its name<span style="flex:1"></span><div class="seg"><span>Thin line</span><span class="on">Thick</span></div></div>
          <div class="pr"><span class="k">At its ends</span><div class="seg"><span>No lines</span><span>Solid</span><span class="on">Dashed</span></div></div>
          <div class="pr"><span class="k">Behind events</span><div class="seg"><span>Nothing</span><span class="on">Light colour</span><span>Strong</span></div></div>
          <div class="pr"><span class="k">On</span><div class="seg"><span class="on">Every chapter</span><span>Only some…</span></div></div>
          <hr><div class="pr"><span class="ck">{ic("check", 12)}</span>Also on History’s timeline</div>
          <div class="pr"><span class="ck">{ic("check", 12)}</span>Its name beside the date while the date is in it</div>
          <div class="note2">Drag its ends at the top to change its dates. Periods in a row never overlap; a new row (“Wars”, “Reigns”) holds another set.</div></div>'''
    mapimg = LOCAL('earth-2034.jpg')
    status_left = 'Timeline · 7 events in 2 chapters · nothing drawn on the map yet' if not working else 'Timeline · writing a new event in Politics'
    return frame('A world war', mapimg, '1 Mar 2034', inner, over, ''.join(htm) + toolbar(LX, W, '1 March 2034', [('All events', '&nbsp;· 7 events · 2029–2041')]),
                 ''.join(lab), pops=pops, status_left=status_left)

# ---------------------------------------------------------------- 3. No events yet
def empty():
    V0, V1 = 2023.5, 2035.0
    x0, x1 = LX + 26, W - 26
    rul, tk = ruler(V0, V1, x0, x1)
    st = strip(x0 - 12, x1 + 12, 92, V0, V1, [], label='No events yet')
    hint = f'<rect x="{x0}" y="128" width="{x1 - x0}" height="30" rx="7" fill="none" stroke="#33363d" stroke-dasharray="4 4"/><text x="{(x0 + x1) / 2}" y="148" font-size="12.5" fill="#7d828b" text-anchor="middle">Periods: drag along here to mark a stretch of time (an age, a war, a reign), with a name and a colour</text>'
    inner = grid(tk, V0, V1, x0, x1, HY, BOT) + rul + st + hint
    over = date_line(2029.0, '1 Jan 2029', V0, V1, x0, x1)
    wx, wy, ww = 600, 330, 860
    pops = f'''<div class="welcome" style="left:{wx}px;top:{wy}px;width:{ww}px">
      <h1>Start the story</h1><div class="lead">Write an event’s name and its date, and press Enter. It appears here, on its date; the next one goes beside it.</div>
      <div class="big">{ic("plus", 16)}The war begins, 1 June 2030<kbd>Enter</kbd></div>
      <div class="eg">Also understood: <b>1 June 2030 – 1 June 2031</b> for an event that lasts · <b>in The war</b> to put it in a chapter (made if new) · <b>2030</b> alone for a year</div>
      <div class="ways"><div class="way"><b>{ic("clock", 15)}Or double-click the time line</b>An event on that day, its name ready to write.</div>
      <div class="way"><b>{ic("map", 15)}Or start on the map</b>Draw a change in History (a border, a city): it becomes an event here.</div>
      <div class="way"><b>{ic("book", 15)}Or read a list</b>A spreadsheet of names and dates (CSV), each line an event.</div></div></div>'''
    lab = (f'<div class="chlab" style="top:{HY + 18}px"><div class="nm" style="color:#b9bdc4;font-weight:500">No chapters yet</div>'
           f'<div class="sub" style="margin-left:0;white-space:normal;line-height:1.45;margin-top:6px">A chapter is a strand of the story (a war, a reign, a family), one row here. An event can be in several.</div></div>'
           f'<div class="qadd" style="left:12px;top:{HY + 104}px"><span class="plus">{ic("plus", 13)}</span>Chapter</div>')
    return frame('A world war', LOCAL('earth-2034.jpg'), '1 Jan 2029', inner, over, toolbar(LX, W, '1 January 2029', [('All events', '&nbsp;· none yet')]), lab,
                 pops=pops, status_left='Timeline · a new project: no events yet')

# ---------------------------------------------------------------- 4, 5, 7. The Mongols: 116 events in 6 chapters
KEY = {'The fall of Kiev', 'Battle of Mohi', 'Ögedei dies', 'The empire divides', 'The Yuan dynasty proclaimed', 'Battle of Ain Jalut',
       'The sack of Baghdad', 'The Ilkhanate falls apart', 'The Ming drive out the Yuan', 'Timur takes power', 'Battle of Ankara',
       'The fall of the Jin', 'The great raid', 'Genghis Khan dies', 'Genghis Khan proclaimed'}
MCH = [dict(name=g['name'], color=g['color'], n=g['events'], drawn=g['drawn'], a=g['from'], b=g['to']) for g in DATA['groups']]
def month_when(e):
    s, t = e['sdate'], e['edate']
    if not t: return s
    a, b = s.split(' '), t.split(' ')
    if a[-1] == b[-1]: return f'{a[-2]} – {b[-2]} {b[-1]}' if a[-2] != b[-2] else f'{b[-2]} {b[-1]}'
    return f'{" ".join(a[-2:])} – {" ".join(b[-2:])}'
def short_when(e):
    s, t = e['sdate'], e['edate']
    if not t: return s
    a, b = s.split(' '), t.split(' ')
    if a[-1] == b[-1]: return f'{s.rsplit(" ", 1)[0]} – {t}'
    return f'{" ".join(a[-2:])} – {" ".join(b[-2:])}'
def fmt_when(e):
    s = e['sdate']; t = e['edate']
    if not t: return s
    return f'{s} – {t}'
def m_events():
    out_ = {c['name']: [] for c in MCH}
    for e in DATA['events']:
        out_[e['group']].append(dict(name=e['name'], start=e['start'], end=e['end'], changes=e['changes'], key=e['name'] in KEY,
                                     when=fmt_when(e), short=short_when(e), month=month_when(e), text_=e['text'], planned=True))
    return out_
M_PERIODS = [
    [('The empire united', 1206.25, 1260.34, '#7d8fa6', {}), ('The four khanates', 1260.5, 1368.06, '#a68f6b', {}), ("Timur's empire", 1370.27, 1405.13, '#5f9e8c', {})],
    [('The invasion of Europe', 1236.667, 1242.417, '#e0484f', dict(edges='dashed', wash=.06))],
]
M_PERIODS_CLOSE = [
    [('Ögedei', 1229.7, 1241.944, '#5b8fb9', {}), ('Töregene, regent', 1241.944, 1246.646, '#9b7bb8', {}), ('Güyük', 1246.646, 1248.302, '#4fa37a', {})],
    [('The invasion of Europe', 1236.667, 1242.417, '#e0484f', dict(edges='dashed', wash=.06))],
]
def land_bars(V0, V1):
    acc = {}
    for e in DATA['events']:
        k = round(e['start'] * 2) / 2; acc[k] = acc.get(k, 0) + e['changes']
    return [(k, v) for k, v in acc.items() if v]
def m_marks(): return [(e['start'], G[e['group']]['color']) for e in DATA['events']]

MCH_PILLS = {}
def whole():
    V0, V1 = 1199, 1412
    x0, x1 = LX + 26, W - 26
    evs = m_events(); svg, htm, lab, ys = [], [], [], []
    y = HY; named = 0; counted = 0
    for ch in MCH:
        s, h_, hh = chapter_row(ch, evs[ch['name']], V0, V1, x0, x1, y, mode='names', max_rows=5)
        MCH_PILLS[ch['name']] = ch.get('_pills', [])
        named += sum(1 for e in evs[ch['name']] if e.get('row') is not None)
        counted += sum(len(p['g']) for p in ch.get('_pills', []))
        lab.append(chapter_label(ch, y, hh, f'{ch["n"]} events · {int(ch["a"])}–{int(ch["b"])}' + (' · a theme' if ch['name'] == 'Travellers' else '')))
        svg.append(s); htm.append(h_); y += hh; ys.append(y)
    lab.append(f'<div class="qadd" style="left:14px;top:{y + 14}px"><span class="plus">{ic("plus", 13)}</span>Chapter</div>')
    rul, tk = ruler(V0, V1, x0, x1)
    band, under = periods(M_PERIODS, V0, V1, x0, x1, 124)
    st = strip(x0 - 12, x1 + 12, 92, 1199, 1412, m_marks(), bars=land_bars(V0, V1), ends=(1206, 1405))
    inner = grid(tk, V0, V1, x0, x1, HY, BOT) + under + chapter_lines(ys, W) + ''.join(svg) + band + rul + st
    over = date_line(NOW, '6 Dec 1240', V0, V1, x0, x1)
    pops = ''
    total = sum(len(v) for v in evs.values())
    print('whole: named', named, 'counted', counted, 'of', total)
    return frame('The Mongol Empire', IMG('mini.jpg'), '6 Dec 1240', inner, over,
                 ''.join(htm) + toolbar(LX, W, '6 December 1240', [('All events', '&nbsp;· 116 events · 1206–1405')]), ''.join(lab), pops=pops,
                 status_left='Timeline · 116 events in 6 chapters · 34 still to draw · names shown by importance: zoom in for more'), named

PICS = {'The Rus\' of the northeast': IMG('hun-1238-03-05.jpg'), 'The fall of Kiev': IMG('kiev-1240-12-07.jpg'),
        'Into Poland and Hungary': IMG('hun-1241-04-12.jpg'), 'The Mongols leave Hungary': IMG('hun-1242-06-02.jpg'),
        'Volga Bulgaria destroyed': IMG('hun-1236-12-02.jpg')}

def close():
    V0, V1 = 1235.55, 1244.25
    xr = W - INSP
    x0, x1 = LX + 26, xr - 24
    evs = m_events(); svg, htm, lab, ys = [], [], [], []
    # parts drawn inside their parent at this size
    wc = evs['The western campaigns']
    parent = next(e for e in wc if e['name'] == 'Into Poland and Hungary')
    parent['parts'] = ['Battle of Legnica · 9 April', '★ Battle of Mohi · 11 April']
    parent['changes'] = 46
    evs['The western campaigns'] = [e for e in wc if e['name'] not in ('Battle of Legnica', 'Battle of Mohi')]
    for e in evs['The western campaigns']:
        if e['name'] in ('Ögedei dies', 'Sarai founded'): e['nopic'] = True
    y = HY
    order = ['The western campaigns', 'Genghis Khan', 'China and the east', 'Four khanates', 'Timur', 'Travellers']
    nxt = {'Four khanates': 'next: Batu dies, 1255 ›', 'Timur': 'next: Timur takes power, 1370 ›', 'Travellers': 'next: Carpini at Karakorum, 1246 ›'}
    for name in order:
        ch = G[name] | dict(name=name)
        vis = [e for e in evs[name] if (e['end'] or e['start']) >= V0 and e['start'] <= V1]
        if not vis:
            t, hh = folded_row(ch, y, '', x0, x1)
            svg.append(f'<text x="{x1}" y="{y + 25}" font-size="12.5" fill="#7d828b" text-anchor="end">{esc2(nxt[name])}</text>')
            lab.append(f'<div class="chlab fold" style="top:{y + 9}px"><div class="nm"><span class="chev">{ic("chev", 12)}</span><span class="dot" style="width:10px;height:10px;background:{ch["color"]}"></span>{esc2(name)}<span class="n">nothing in these years</span></div></div>')
            y += hh; ys.append(y); continue
        if name == 'The western campaigns':
            s, h_, hh = chapter_row(ch, evs[name], V0, V1, x0, x1, y, mode='cards', max_rows=5, cw=216, chh=66, pics=PICS, chosen='The fall of Kiev', compact=True)
        else:
            s, h_, hh = chapter_row(ch, evs[name], V0, V1, x0, x1, y, mode='cards', max_rows=2, cw=216, chh=66, pics={}, compact=True)
        n = len(vis)
        lab.append(chapter_label(ch, y, hh, f'{n} of its {G[name]["events"]} events in view'))
        svg.append(s); htm.append(h_); y += hh; ys.append(y)
    rul, tk = ruler(V0, V1, x0, x1)
    band, under = periods(M_PERIODS_CLOSE, V0, V1, x0, x1, 124)
    st = strip(x0 - 12, x1 + 12, 92, 1199, 1412, m_marks(), view=(V0, V1), bars=land_bars(1199, 1412), ends=(1206, 1405))
    inner = grid(tk, V0, V1, x0, x1, HY, BOT) + under + chapter_lines(ys, xr) + ''.join(svg) + band + rul + st
    over = date_line(NOW, '6 Dec 1240', V0, V1, x0, x1)
    e = E['The fall of Kiev']
    insp = f'''<div class="insp2"><div class="ih"><div class="ch"><span class="dot" style="background:{G["The western campaigns"]["color"]}"></span>The western campaigns · Conquest<span style="margin-left:auto;color:#e8b64c">★ key event</span></div>
      <h2>The fall of Kiev</h2><div class="when">1 November – 6 December 1240 · 5 weeks</div></div>
      <div class="sec2"><div class="sh">On the map</div><div class="ba"><div><img src="{IMG("kiev-1240-10-31.jpg")}"><small>Before · 31 Oct 1240</small></div><div><img src="{IMG("kiev-1240-12-07.jpg")}"><small>After · 7 Dec 1240</small></div></div>
        <div style="margin-top:8px;color:#c3c7ce">17 regions changed hands, from the princes of Rus’ to Batu.</div>
        <div class="acts"><span class="pri">Draw in History</span><span>{ic("play", 12)} Play it</span></div></div>
      <div class="sec2"><div class="sh">What happened</div><p>{esc2(e["text"])}</p></div>
      <div class="sec2"><div class="sh">In</div><span class="tagp"><span class="okdot" style="background:#7d8fa6"></span>The empire united</span><span class="tagp"><span class="okdot" style="background:#5b8fb9"></span>Ögedei</span><span class="tagp"><span class="okdot" style="background:#e0484f"></span>The invasion of Europe</span></div>
      <div class="sec2"><div class="kv"><span class="k">Takes part</span>Batu Khan, Subutai</div><div class="kv"><span class="k">Notes</span><span style="color:#9ec1ff">+ a note</span></div></div></div>'''
    return frame('The Mongol Empire', IMG('mini.jpg'), '6 Dec 1240', inner, over,
                 ''.join(htm) + toolbar(LX, xr, '6 December 1240', [('All events', ''), ('The western campaigns', ''), ('1236 to 1244', '')]), ''.join(lab),
                 insp=insp, status_left='Timeline · zoomed in by the path at the top: back to All events with Esc or the arrow', right_x=xr)

# ---------------------------------------------------------------- 6. Six hundred events in 10 chapters
LONG_CH = [  # name, start, end, count, burstiness, kinds, colour
    ('Kings and queens', 1000, 1600, 70, 0.1, ['{k} crowned', '{k} dies', '{k} marries', '{k} is regent'], '#4f8fd9'),
    ('The founding kings', 1000, 1120, 45, 0.5, ['{p} founded', 'Battle of {p}', '{k} takes {p}', 'Treaty of {p}'], '#d9a23f'),
    ('The river wars', 1090, 1180, 70, 0.8, ['Battle of {p}', 'Siege of {p}', '{p} burned', 'Raid on {p}', 'Truce of {p}'], '#4fa36b'),
    ('The church', 1000, 1600, 45, 0.2, ['Council of {p}', 'Abbey of {p} built', 'Bishop of {p} named', 'Heresy in {p}'], '#c8545c'),
    ('The northern clans', 1150, 1300, 60, 0.6, ['Clans gather at {p}', 'Feud at {p}', 'Battle of {p}', '{p} submits'], '#9a7bd0'),
    ('The merchant league', 1250, 1450, 65, 0.3, ['League hall at {p}', 'Fair of {p}', '{p} joins the League', 'Blockade of {p}'], '#3fa5a5'),
    ('The great plague', 1347, 1353, 40, 0.9, ['Plague reaches {p}', '{p} emptied', 'Fires in {p}', 'Riot in {p}'], '#c9b04a'),
    ('The long war', 1337, 1453, 90, 0.7, ['Battle of {p}', 'Siege of {p}', 'Truce of {p}', '{k} invades', 'Fall of {p}'], '#e0718a'),
    ('Voyages', 1400, 1600, 55, 0.4, ['Voyage from {p}', '{p} mapped', 'Colony at {p}', 'Shipwreck off {p}'], '#5aa0e0'),
    ('The reformers', 1500, 1600, 60, 0.6, ['Theses at {p}', 'Riot in {p}', 'Diet of {p}', '{p} turns reformed'], '#d98a4f'),
]
PL = ['Arnholt', 'Belmar', 'Corvin', 'Dunmere', 'Eskeby', 'Farrow', 'Galen', 'Harrow', 'Ilsey', 'Jorvik', 'Kestel', 'Lammas', 'Morrow', 'Norwick',
      'Oldham', 'Pellin', 'Quarry', 'Rennet', 'Stavel', 'Thorne', 'Ulmen', 'Varrow', 'Wendel', 'Yarrow']
KG = ['Aldric', 'Maren', 'Osric', 'Hild', 'Edmar', 'Sunna', 'Brand', 'Ysolde', 'Garet', 'Ivo', 'Leofa', 'Tamsin']
def long_events():
    R = random.Random(7); out_ = {}
    for name, a, b, n, burst, kinds, col in LONG_CH:
        centres = [R.uniform(a, b) for _ in range(max(1, int(n * burst / 8)))]; L = []
        for i in range(n):
            t = min(b, max(a, R.gauss(R.choice(centres), (b - a) * 0.02 + 0.3))) if R.random() < burst else R.uniform(a, b)
            k = R.choice(kinds).format(p=R.choice(PL), k=R.choice(KG)); r = R.random()
            end = t + R.uniform(.05, .3) if r < .25 else (t + R.uniform(1, 6) if r < .38 else None)
            L.append(dict(name=k, start=t, end=min(end, 1600.9) if end else None, changes=0, planned=True, key=(R.random() < .06)))
        out_[name] = L
    return out_

def many():
    V0, V1 = 992, 1612
    x0, x1 = LX + 26, W - 26
    evs = long_events(); svg, htm, lab, ys = [], [], [], []
    y = HY; named = 0; counted = 0
    for name, a, b, n, burst, kinds, col in LONG_CH:
        ch = dict(name=name, color=col)
        s, h_, hh = chapter_row(ch, evs[name], V0, V1, x0, x1, y, mode='names', max_rows=3, size=12, step=16, ldy=15)
        named += sum(1 for e in evs[name] if e.get('row') is not None)
        counted += sum(len(p['g']) for p in ch.get('_pills', []))
        lab.append(chapter_label(ch, y, hh, f'{n} events · {int(min(e["start"] for e in evs[name]))}–{int(max((e["end"] or e["start"]) for e in evs[name]))}', ldy=15))
        svg.append(s); htm.append(h_); y += hh; ys.append(y)
    print('many: named', named, 'counted', counted, 'of 600; rows end at', y)
    rul, tk = ruler(V0, V1, x0, x1)
    P = [[('The early kingdoms', 1000, 1180, '#7d8fa6', {}), ('The high age', 1180, 1347, '#a68f6b', {}), ('The plague and the long war', 1347, 1453, '#b0707a', {}), ('The new world', 1453, 1600, '#5f9e8c', {})]]
    band, under = periods(P, V0, V1, x0, x1, 136)
    acc = {}
    for L in evs.values():
        for e in L: k = round(e['start'] / 5) * 5; acc[k] = acc.get(k, 0) + 1
    marks = [(e['start'], col) for (name, a, b, n, burst, kinds, col) in LONG_CH for e in evs[name]]
    st = strip(x0 - 12, x1 + 12, 92, V0, V1, marks, bars=sorted(acc.items()), ends=(1000, 1600))
    inner = grid(tk, V0, V1, x0, x1, HY, BOT) + under + chapter_lines(ys, W) + ''.join(svg) + band + rul + st
    over = date_line(1348.5, '1348', V0, V1, x0, x1)
    return frame('A long history', LOCAL('earth-2034.jpg'), '1348', inner, over,
                 ''.join(htm) + toolbar(LX, W, '1 July 1348', [('All events', '&nbsp;· 600 events · 1000–1600')]), ''.join(lab),
                 status_left='Timeline · 600 events in 10 chapters · every event a mark; names by importance; the counts open into lists'), named

# ---------------------------------------------------------------- 7. The same events as a list: one row each (the Outline and the Table in one)
def listview():
    V0, V1 = 1219.5, 1262.5
    LW = 660                    # names under the map (300) and four columns (360)
    x0, x1 = LW + 22, W - 26
    X = Xf(V0, V1, x0, x1)
    evs = m_events(); svg, htm, lab, ys = [], [], [], []
    RH = 30; y = HY
    cols = [('When', 300, 178), ('Lasts', 478, 76), ('Drawn', 554, 100)]
    head = ''.join(f'<div class="listhead" style="left:{x + 8}px;top:186px;width:{w}px">{t}</div>' for t, x, w in cols)
    head += f'<div class="listhead" style="left:{LX + 8}px;top:156px;color:#9ec1ff;font-weight:500">{ic("plus", 12)}&nbsp;Columns · sorted by date</div>'
    def lasts(e):
        if not e['end']: return ''
        d = e['end'] - e['start']
        return f'{round(d * 365)} days' if d < 0.12 else (f'{round(d * 12)} months' if d < 1.5 else f'{round(d)} years')
    def chapter_line(ch, open_):
        nonlocal y
        L = evs[ch['name']]
        htm.append(f'<div class="lrow ch" style="left:0;top:{y}px;width:{LW}px;height:{RH + 4}px;padding-left:10px">'
                   f'<span class="chev" style="width:16px;color:#8b9098">{ic("down" if open_ else "chev", 12)}</span><span class="dot" style="background:{ch["color"]};margin-right:8px"></span>{esc2(ch["name"])}'
                   f'<span class="muted2" style="position:absolute;left:{300 + 8}px;font-weight:400;font-size:12.5px">{int(ch["a"])}–{int(ch["b"])}</span>'
                   f'<span class="muted2" style="position:absolute;left:{554 + 8}px;font-weight:400;font-size:12.5px">{ch["drawn"]} of {ch["n"]} drawn</span></div>')
        LY = y + (RH + 4) / 2
        s0, s1 = min(e['start'] for e in L), max((e['end'] or e['start']) for e in L)
        svg.append(f'<line x1="{max(X(s0), x0 - 20):.1f}" y1="{LY}" x2="{min(X(s1), x1 + 20):.1f}" y2="{LY}" stroke="{ch["color"]}" stroke-opacity=".38" stroke-width="2"/>')
        if not open_:
            for e in L:
                if e['start'] < V0 - 1 or e['start'] > V1 + 1: continue
                svg.append(f'<circle cx="{X(e["start"]):.1f}" cy="{LY}" r="3.5" fill="{ch["color"] if e["changes"] else "#16171a"}" stroke="{ch["color"]}" stroke-width="1.4"/>')
        y += RH + 4; ys.append(y)
    for ch in MCH:
        open_ = ch['name'] == 'The western campaigns'
        chapter_line(ch, open_)
        if not open_: continue
        for e in sorted(evs[ch['name']], key=lambda e: e['start']):
            part = e['name'] in ('Battle of Legnica', 'Battle of Mohi')
            on = e['name'] == 'The fall of Kiev'
            nm = ('★ ' if e['key'] else '') + e['name']
            nm_html = esc2(nm).replace('★', '<span style="color:#e8b64c">★</span>')
            drawn = (f'<span class="okdot" style="background:{ch["color"]}"></span>&nbsp; {e["changes"]} {"region" if e["changes"] == 1 else "regions"}' if e['changes']
                     else '<span class="okdot" style="border:1.5px solid #8b9098"></span>&nbsp; to draw')
            htm.append(f'<div class="lrow{" on" if on else ""}" style="left:0;top:{y}px;width:{W - 0}px;height:{RH}px">'
                       f'<span class="c" style="position:absolute;left:{(54 if part else 38)}px;width:{300 - (54 if part else 38) - 8}px;{"font-weight:600;color:#fff" if e["key"] else ""}">{"<span class=muted2>└ </span>" if part else ""}{nm_html}</span>'
                       f'<span class="c" style="position:absolute;left:308px;width:166px">{esc2(e["short"])}</span>'
                       f'<span class="c muted2" style="position:absolute;left:486px;width:70px">{lasts(e)}</span>'
                       f'<span class="c muted2" style="position:absolute;left:562px;width:96px">{drawn}</span></div>')
            LY = y + RH / 2; xs = X(e['start'])
            if e['end'] and e['end'] > e['start']:
                svg.append(f'<rect x="{xs:.1f}" y="{LY - 5}" width="{max(X(e["end"]) - xs, 6):.1f}" height="10" rx="3" fill="{ch["color"]}" fill-opacity="{.95 if e["changes"] else .35}" stroke="{ch["color"]}"/>')
            else:
                svg.append(f'<circle cx="{xs:.1f}" cy="{LY}" r="5" fill="{ch["color"] if e["changes"] else "#16171a"}" stroke="{ch["color"]}" stroke-width="1.6"/>')
            end_x = X(e['end']) if e['end'] else xs
            if end_x + 10 + tw(e['name'], 12) < x1:
                svg.append(f'<text x="{end_x + 10:.1f}" y="{LY + 4}" font-size="12" fill="#8b9098" {HALO}>{esc2(e["name"])}</text>')
            else:
                svg.append(f'<text x="{xs - 10:.1f}" y="{LY + 4}" font-size="12" fill="#8b9098" text-anchor="end" {HALO}>{esc2(e["name"])}</text>')
            y += RH
        htm.append(f'<div class="qadd" style="left:36px;top:{y + 4}px;font-size:12.5px"><span class="plus" style="width:18px;height:18px">{ic("plus", 11)}</span>Add an event to The western campaigns · Enter in the last row does it too</div>')
        y += RH + 2; ys.append(y)
    rul, tk = ruler(V0, V1, x0, x1)
    band, under = periods([M_PERIODS[0], M_PERIODS[1]], V0, V1, x0, x1, 124)
    st = strip(x0 - 12, x1 + 12, 92, 1199, 1412, m_marks(), view=(V0, V1), bars=land_bars(1199, 1412), ends=(1206, 1405))
    inner = (grid(tk, V0, V1, x0, x1, HY, BOT) + under + chapter_lines(ys, W) + ''.join(svg) + band + rul + st
             + f'<line x1="{LW}" y1="{HY}" x2="{LW}" y2="{BOT}" stroke="#2b2c31"/><rect x="{LX}" y="{HY}" width="{LW - LX}" height="{BOT - HY}" fill="#1a1b1e" fill-opacity="0"/>')
    over = date_line(NOW, '6 Dec 1240', V0, V1, x0, x1)
    page_ = frame('The Mongol Empire', IMG('mini.jpg'), '6 Dec 1240', inner, over,
                  head + ''.join(htm) + toolbar(LX, W, '6 December 1240', [('All events', '&nbsp;· 116 events · 1206–1405')], arr='List'), '',
                  status_left='Timeline, as a list · a row an event: write in it as in an outline (Enter, Tab), sort or filter by a column, tick rows to change many')
    # the list's own background behind the names and columns
    return page_.replace('<div class="lcol"></div>', f'<div class="lcol" style="width:{LW}px"></div>', 1)

if __name__ == '__main__':
    out('second-3-empty', empty())
    out('second-1-few', few())
    out('second-2-few-working', few(working=True))
    p, n4 = whole(); out('second-4-whole', p)
    out('second-5-close', close())
    p, n6 = many(); out('second-6-600', p)
    out('second-7-list', listview())
    print('written to', OUT)
