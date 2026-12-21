# The second attempt's drawings (D656): the five rooms kept, the project organised so that old work is found again.
# HTML at the user's window size (1,916 x 1,118) over the app's own map (photos.cjs, prep.py), then photographed:
#   python3 docs/research/workflow/mock2/make.py [output folder]          (default: .tmp/workflow-mock2)
#   DSF=2 node docs/research/workflow/mock/shoot.cjs <output folder> h1-history h2-timeline h3-project h4-find h5-here
# Every name, date, colour and count is the Mongols example's (data.json, replayed from its changes); the notes, the
# diary, the saved views, the statuses and the dates of work are examples: the app keeps none of them today.
import html, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', '.tmp', 'workflow-mock2')
os.makedirs(D, exist_ok=True)
DATA = json.load(open(os.path.join(HERE, 'data.json')))
E = {e['name']: e for e in DATA['events']}
C = {c['name']: c for c in DATA['countries']}
G = {g['name']: g for g in DATA['groups']}
esc = html.escape
def IMG(n): return 'file://' + os.path.join(HERE, n)
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
def my(y): return f'{MON[int(round((y % 1) * 12 - 0.0001)) % 12]} {int(y)}'
def area_at(name, y):
    n = 0
    for yy, k in C[name]['area']:
        if yy <= y: n = k
    return n
NOW = 1240.93  # 6 December 1240: the end of the fall of Kiev, the event recorded into
W, H = 1916, 1118

ICON = {
    'select': '<path d="M5 3l12 8-5 1.5 3 6-2 1-3-6-4 3.5z" fill="currentColor" stroke="none"/>',
    'hand': '<path d="M7 11V5.5a1.5 1.5 0 013 0V10m0-5.5v-1a1.5 1.5 0 013 0V10m0-4.5a1.5 1.5 0 013 0V12c0 4-2.5 7-6 7s-5-2-6.5-5l-1.5-3a1.4 1.4 0 012.4-1.4L7 11"/>',
    'brush': '<path d="M14 4l6 6-8 8H6v-6z"/><path d="M11 7l6 6"/>',
    'shape': '<path d="M5 6l7-3 7 4-1 9-8 4-6-6z"/>',
    'pen': '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/>',
    'split': '<path d="M4 20L20 4"/><path d="M4 9h6M14 15h6"/>',
    'eraser': '<path d="M9 20l-5-5 9-9 7 7-7 7z"/><path d="M8 20h12"/>',
    'pin': '<path d="M12 21s-6-5.5-6-10a6 6 0 0112 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
    'area': '<path d="M4 8l6-4 10 3-2 10-9 3-5-6z" stroke-dasharray="3 2"/>',
    'fire': '<path d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-10 3 2 5 5 5 8 1-1 1-2 1-3 2 2 2 4 2 5 0 3-2 6-6 6z"/>',
    'undo': '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 010 12"/>',
    'redo': '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 000 12"/>',
    'search': '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    'menu': '<path d="M5 7h14M5 12h14M5 17h14"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'chev': '<path d="M9 6l6 6-6 6"/>',
    'down': '<path d="M6 9l6 6 6-6"/>',
    'back': '<path d="M15 6l-6 6 6 6"/>',
    'play': '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
    'first': '<path d="M6 5v14M18 5L9 12l9 7z" fill="currentColor"/>',
    'last': '<path d="M18 5v14M6 5l9 7-9 7z" fill="currentColor"/>',
    'export': '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>',
    'home': '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    'star': '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>',
    'note': '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/>',
    'person': '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
    'city': '<path d="M4 20V9l5-3v14M9 20V4l6 3v13M15 20v-8l5 2v6"/>',
    'book': '<path d="M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1zM20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z"/>',
    'clock': '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    'bookmark': '<path d="M7 4h10v17l-5-4-5 4z"/>',
    'eye': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'filter': '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
    'check': '<path d="M5 12l5 5 9-10"/>',
    'map': '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    'film': '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4"/>',
    'layers': '<path d="M12 4l9 5-9 5-9-5z"/><path d="M3 14l9 5 9-5"/>',
}
def ic(name, size=16, cls=''):
    return f'<svg class="ic {cls}" viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{ICON[name]}</svg>'

CSS = '''
* { box-sizing: border-box; }
body { margin: 0; width: 1916px; height: 1118px; overflow: hidden; background: #1b1b1b; color: #e6e6e6; position: relative;
  font: 13px/1.35 Inter, Arial, sans-serif; font-feature-settings: "tnum" 1; }
.abs { position: absolute; }
.top { position: absolute; left: 0; top: 0; right: 0; height: 40px; background: #222; border-bottom: 1px solid #333; display: flex; align-items: center; gap: 12px; padding: 0 12px; }
.menus { display: flex; gap: 0; } .menus span { padding: 4px 7px; color: #d6d6d6; }
.nav { display: flex; gap: 2px; color: #9a9a9a; } .nav span { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; border-radius: 5px; }
.crumb { display: flex; align-items: center; gap: 6px; color: #b8b8b8; white-space: nowrap; }
.chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 9px; border-radius: 12px; background: #2c2c2c; color: #e6e6e6; white-space: nowrap; font-size: 12px; }
.chip.dark { background: #1a1a1a; border: 1px solid #3a3a3a; }
.chip b { font-weight: 600; }
.dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex: none; }
.rooms { display: flex; gap: 2px; margin-left: 10px; } .rooms span { padding: 0 11px; height: 40px; line-height: 40px; color: #a8a8a8; font-weight: 600; display: flex; align-items: center; gap: 6px; }
.rooms span.on { color: #fff; box-shadow: inset 0 -2px 0 #1473e6; } .rooms span.home { color: #cfcfcf; }
.spacer { flex: 1; }
.search { width: 270px; height: 28px; border-radius: 6px; background: #161616; border: 1px solid #3a3a3a; display: flex; align-items: center; gap: 8px; padding: 0 10px; color: #8a8a8a; }
.search kbd, kbd { font: 11px Inter; color: #8a8a8a; border: 1px solid #3a3a3a; border-radius: 4px; padding: 0 4px; } .search kbd { margin-left: auto; }
.iconbtn { width: 28px; height: 28px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; color: #cfcfcf; }
.btn { height: 28px; padding: 0 11px; border-radius: 6px; background: #2e2e2e; border: 1px solid #3c3c3c; display: inline-flex; align-items: center; gap: 6px; font-weight: 500; color: #e6e6e6; white-space: nowrap; }
.btn.main { background: #1473e6; border-color: #1473e6; color: #fff; font-weight: 600; } .btn.sm { height: 24px; padding: 0 8px; font-size: 12px; }
.btn.quiet { background: none; border-color: transparent; color: #cfcfcf; }
.btn.rec { background: #3a1d24; border-color: #d1495b; color: #ffb3bd; font-weight: 600; }
.rdot { width: 9px; height: 9px; border-radius: 50%; background: #e5484d; display: inline-block; }
.tools { position: absolute; left: 0; top: 40px; width: 44px; bottom: 24px; background: #202020; border-right: 1px solid #2f2f2f; display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 8px; }
.tools .t { width: 32px; height: 32px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #cfcfcf; }
.tools .t.on { background: #1473e6; color: #fff; } .tools .sep { width: 24px; height: 1px; background: #383838; margin: 4px 0; }
.org { position: absolute; background: #232323; border-right: 1px solid #2f2f2f; overflow: hidden; }
.otabs { display: flex; gap: 2px; padding: 8px 8px 0; border-bottom: 1px solid #2f2f2f; }
.otabs span { flex: 1; text-align: center; height: 30px; line-height: 28px; color: #a0a0a0; font-weight: 600; font-size: 12px; border-bottom: 2px solid transparent; }
.otabs span.on { color: #fff; border-bottom-color: #1473e6; }
.scope { display: flex; align-items: center; gap: 6px; padding: 8px 12px 4px; font-size: 12px; color: #bdbdbd; white-space: nowrap; }
.scope b { color: #fff; }
.filter { margin: 6px 12px 6px; height: 28px; border-radius: 6px; background: #1a1a1a; border: 1px solid #333; display: flex; align-items: center; gap: 8px; padding: 0 8px; color: #8a8a8a; }
.filter .chip { margin-left: auto; height: 20px; font-size: 11px; padding: 0 7px; background: #2c2c2c; color: #d6d6d6; }
.sec { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 12px; color: #9fa6ad; font-weight: 700; font-size: 11px; letter-spacing: .05em; text-transform: uppercase; white-space: nowrap; }
.sec .n { color: #7a7a7a; font-weight: 500; } .sec .r { margin-left: auto; color: #8a8a8a; text-transform: none; letter-spacing: 0; font-weight: 500; }
.row { display: flex; align-items: center; gap: 8px; height: 25px; padding: 0 10px 0 22px; color: #d9d9d9; white-space: nowrap; overflow: hidden; }
.row.on { background: #24384f; color: #fff; } .row .sw { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.row .c { margin-left: auto; color: #8a8a8a; font-size: 11.5px; } .row .m { color: #8a8a8a; font-size: 11.5px; }
.row.faded { color: #9a9a9a; }
.map { position: absolute; overflow: hidden; background: #101418 center/100% 100% no-repeat; }
.view { position: absolute; right: 12px; top: 12px; display: flex; background: rgba(20,20,20,.85); border-radius: 7px; padding: 2px; }
.view span { padding: 0 10px; height: 24px; line-height: 24px; color: #bdbdbd; border-radius: 5px; font-size: 12px; font-weight: 600; } .view span.on { background: #3a3a3a; color: #fff; }
.zoom { position: absolute; right: 12px; top: 48px; display: flex; flex-direction: column; gap: 4px; }
.zoom span { width: 28px; height: 28px; border-radius: 6px; background: rgba(20,20,20,.85); color: #e6e6e6; display: flex; align-items: center; justify-content: center; font-size: 16px; }
.opts { position: absolute; left: 12px; top: 12px; display: flex; align-items: center; gap: 12px; background: rgba(28,28,28,.93); border: 1px solid #3a3a3a; border-radius: 8px; height: 36px; padding: 0 12px; white-space: nowrap; }
.opts .lab { color: #9a9a9a; font-size: 12px; }
.val { height: 24px; border-radius: 5px; background: #1a1a1a; border: 1px solid #333; display: inline-flex; align-items: center; gap: 8px; padding: 0 8px; white-space: nowrap; }
.slider { height: 4px; background: #3a3a3a; border-radius: 2px; position: relative; } .slider i { position: absolute; left: 0; top: 0; bottom: 0; background: #1473e6; border-radius: 2px; }
.slider b { position: absolute; top: -5px; width: 14px; height: 14px; border-radius: 50%; background: #fff; }
.box { display: inline-flex; width: 14px; height: 14px; border-radius: 3px; background: #1473e6; align-items: center; justify-content: center; color: #fff; }
.right { position: absolute; background: #232323; border-left: 1px solid #2f2f2f; overflow: hidden; }
.head { padding: 14px 16px 12px; border-bottom: 1px solid #2f2f2f; }
.head .name { display: flex; align-items: center; gap: 8px; font-size: 16px; font-weight: 600; } .head .kind { color: #9a9a9a; font-size: 12px; margin-top: 3px; }
.head .acts { display: flex; gap: 6px; margin-top: 10px; align-items: center; }
.isec { border-bottom: 1px solid #2c2c2c; padding: 4px 0 10px; }
.isec .t { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 16px; font-weight: 700; font-size: 11px; letter-spacing: .05em; text-transform: uppercase; color: #9fa6ad; }
.isec .t .more { margin-left: auto; color: #6fa8ee; font-weight: 500; font-size: 12px; text-transform: none; letter-spacing: 0; }
.ln { display: flex; align-items: center; gap: 8px; padding: 3px 16px; white-space: nowrap; } .ln .m { color: #8a8a8a; font-size: 12px; } .ln .r { margin-left: auto; color: #9a9a9a; font-size: 12px; }
.ln .sw { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.f { display: grid; grid-template-columns: 84px 1fr; align-items: center; gap: 8px; padding: 3px 16px; } .f .l { color: #9a9a9a; font-size: 12px; }
.thumbs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 4px 16px; }
.thumb { border-radius: 6px; overflow: hidden; border: 1px solid #3a3a3a; background: #111; position: relative; }
.thumb img { display: block; width: 100%; } .thumb .cap { position: absolute; left: 0; right: 0; bottom: 0; padding: 2px 6px; font-size: 11px; background: rgba(0,0,0,.62); color: #fff; display: flex; }
.thumb .cap span { margin-left: auto; color: #cfcfcf; } .thumb.on { border-color: #ffd54a; }
.note { background: #f2d36b; color: #2a2410; border-radius: 4px; padding: 7px 9px; font-size: 12px; line-height: 1.35; box-shadow: 0 3px 10px rgba(0,0,0,.45); }
.note .by { color: #6b5a24; font-size: 11px; margin-top: 3px; display: flex; gap: 6px; align-items: center; }
.tip { position: absolute; background: #2b2b2b; border: 1px solid #4a4a4a; border-radius: 8px; padding: 8px 10px; box-shadow: 0 8px 24px rgba(0,0,0,.55); font-size: 12px; white-space: nowrap; }
.tip b { font-size: 13px; }
.status { position: absolute; left: 0; right: 0; bottom: 0; height: 24px; background: #1d1d1d; border-top: 1px solid #2f2f2f; display: flex; align-items: center; gap: 8px; padding: 0 12px; font-size: 12px; color: #a8a8a8; white-space: nowrap; }
.status b { color: #e6e6e6; }
.time { position: absolute; background: #1f1f1f; border-top: 1px solid #383838; }
.trow { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px; border-bottom: 1px solid #2c2c2c; white-space: nowrap; }
.date { height: 26px; border-radius: 6px; background: #161616; border: 1px solid #3a3a3a; display: inline-flex; align-items: center; padding: 0 10px; font-weight: 600; }
.recbar { display: flex; align-items: center; gap: 7px; height: 28px; padding: 0 9px; border-radius: 6px; background: #3a1d24; border: 1px solid #6b2b37; color: #ffd5da; }
.recbar .ev { height: 22px; border-radius: 4px; background: #1a1a1a; border: 1px solid #6b2b37; padding: 0 8px; display: inline-flex; align-items: center; gap: 6px; color: #fff; }
.seg { display: inline-flex; border-radius: 6px; background: #1a1a1a; padding: 2px; } .seg span { padding: 0 10px; height: 24px; line-height: 24px; border-radius: 5px; color: #a8a8a8; font-weight: 600; font-size: 12px; } .seg span.on { background: #343434; color: #fff; }
.card { background: #242424; border: 1px solid #353535; border-radius: 10px; overflow: hidden; }
.h1 { font-size: 26px; font-weight: 700; } .h2 { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.muted { color: #9a9a9a; } .small { font-size: 12px; }
.bar { height: 6px; border-radius: 3px; background: #3a3a3a; overflow: hidden; } .bar i { display: block; height: 100%; border-radius: 3px; }
.tag { display: inline-flex; align-items: center; height: 18px; padding: 0 6px; border-radius: 4px; font-size: 11px; font-weight: 600; }
.dim { position: absolute; inset: 0; background: rgba(0,0,0,.55); }
'''

def page(body): return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>'
def write(n, body): open(os.path.join(D, n + '.html'), 'w').write(page(body))

def top(room, chapter='The western campaigns'):
    tabs = f'<span class="home{" on" if room == "Project" else ""}">{ic("home", 15)}Project</span>' + ''.join(
        f'<span class="{"on" if r == room else ""}">{r}</span>' for r in ['Map Studio', 'History', 'Timeline', 'Looks', 'Presentation'])
    crumb = f'<span>The Mongol Empire</span>'
    if chapter:
        crumb += f'{ic("chev", 13)}<span class="chip"><span class="dot" style="background:{G[chapter]["color"]}"></span><b>{chapter}</b>{ic("down", 12)}</span>'
    else:
        crumb += f'{ic("chev", 13)}<span class="chip">Whole story{ic("down", 12)}</span>'
    return f'''<div class="top"><div class="menus">{''.join(f'<span>{m}</span>' for m in ['File', 'Edit', 'View', 'Map', 'Events', 'Window', 'Help'])}</div>
      <div class="nav"><span>{ic('back', 15)}</span><span style="transform:scaleX(-1)">{ic('back', 15)}</span></div>
      <div class="crumb">{crumb}</div><div class="rooms">{tabs}</div><div class="spacer"></div>
      <div class="search">{ic('search')}Find anything<kbd>Ctrl K</kbd></div>
      <span class="iconbtn">{ic('undo', 18)}</span><span class="iconbtn">{ic('redo', 18)}</span><span class="btn">{ic('export')}Export</span></div>'''

def tools():
    t = ['select', 'hand', None, 'brush', 'shape', 'pen', 'split', 'eraser', None, 'area', 'pin', None, 'fire', 'note']
    return '<div class="tools">' + ''.join('<div class="sep"></div>' if x is None else f'<div class="t {"on" if x == "brush" else ""}">{ic(x, 18)}</div>' for x in t) + '</div>'

def otabs(on):
    return '<div class="otabs">' + ''.join(f'<span class="{"on" if t == on else ""}">{t}</span>' for t in ['Story', 'Cast', 'Maps', 'Shots', 'Notes']) + '</div>'

def spark(series, y0, y1, w, h, color, now=None, fill=True):
    """A small step graph of land over time (series: [year, regions] with the value from that year on)."""
    vals = []
    last = 0
    for yy, k in series:
        if yy <= y0: last = k
    pts = [(y0, last)] + [(yy, k) for yy, k in series if y0 < yy < y1] + [(y1, None)]
    top = max([last] + [k for yy, k in series if y0 < yy < y1] + [1])
    X = lambda y: (y - y0) / (y1 - y0) * w
    Y = lambda k: h - 1 - k / top * (h - 3)
    d, cur = f'M0,{Y(pts[0][1]):.1f}', pts[0][1]
    for yy, k in pts[1:]:
        d += f' L{X(yy):.1f},{Y(cur):.1f}'
        if k is not None: d += f' L{X(yy):.1f},{Y(k):.1f}'; cur = k
    area = f'<path d="{d} L{w},{h} L0,{h}Z" fill="{color}" fill-opacity=".35" stroke="none"/>' if fill else ''
    nl = f'<line x1="{X(now):.1f}" x2="{X(now):.1f}" y1="0" y2="{h}" stroke="#e5484d" stroke-width="1.2"/>' if now else ''
    return f'<svg width="{w}" height="{h}" style="display:block;overflow:visible">{area}<path d="{d}" fill="none" stroke="{color}" stroke-width="1.4"/>{nl}</svg>'

def lanes(items, X, labw=6.4, gap=10, maxl=9):
    """Lay events into lanes so that no bar or label overlaps: [(event, lane, x0, x1)]."""
    ends, out = [], []
    for e in items:
        x0 = X(e['start']); x1 = max(X(e['end']) if e['end'] else x0, x0 + 3)
        need = max(x1, x0 + 14 + len(e['name']) * labw)
        lane = next((i for i, end in enumerate(ends) if end + gap < x0), None)
        if lane is None:
            if len(ends) >= maxl: continue
            ends.append(need); lane = len(ends) - 1
        else: ends[lane] = need
        out.append((e, lane, x0, x1))
    return out, len(ends)

def compact(items, X, nl, right):
    """A few lanes; each label as long as the room before the next event in its lane (cut with …, left out under 28 px)."""
    ends, full, laid = [0.0] * nl, [0.0] * nl, []
    for e in items:
        x0 = X(e['start']); x1 = max(X(e['end']) if e['end'] else x0, x0 + 3)
        whole = max(x1, x0 + 14) + len(e['name']) * 6.6 + 12
        lane = next((i for i in range(nl) if full[i] + 6 < x0), None)
        if lane is None: lane = next((i for i in range(nl) if ends[i] + 6 < x0), None)
        if lane is None: lane = min(range(nl), key=lambda i: ends[i])
        ends[lane] = max(ends[lane], x1 + 16); full[lane] = max(full[lane], whole); laid.append([e, lane, x0, x1, ''])
    for lane in range(nl):
        row = sorted((r for r in laid if r[1] == lane), key=lambda r: r[2])
        for i, r in enumerate(row):
            e, _, x0, x1, _ = r
            inside = e['end'] and (x1 - x0) > len(e['name']) * 6.6 + 12
            start = x0 + 6 if inside else (x1 + 5 if e['end'] and x1 - x0 > 4 else x0 + 11)
            room = (row[i + 1][2] if i + 1 < len(row) else right) - start - 8
            if inside: room = min(room, x1 - x0 - 10)
            text = e['name'] if len(e['name']) * 6.6 <= room else (e['name'][:max(0, int(room / 6.6) - 1)] + '…' if room >= 28 else '')
            r[4] = (start, text)
    return laid

TYPE_COL = {'founding': '#3f8f5f', 'conquest': '#c0583a', 'war': '#a8423f', 'treaty': '#3f7fb8', 'revolution': '#8a5cc2', 'collapse': '#6d6d6d', 'disaster': '#8d6e63', 'general': '#5f7280'}
LAND = ('war', 'treaty', 'revolution', 'conquest', 'disaster')

def status(left, right='Saved'):
    return f'<div class="status">{left}<span class="spacer"></span>{right}</div>'

# ---------------------------------------------------------------- 1. History: the map 70 %, its timeline 30 %
L, R = 344, 340
MX, MW = L, W - L - R            # the middle column: 1,232 wide
MAPH = 720                        # 70 % of the middle's height (1,054)
TY = 40 + MAPH                    # the History timeline: 334 high

def organiser_cast(x, y, w, h):
    pinned = [('Mongol Empire', 'country'), ('Batu Khan', 'person'), ('Subutai', 'person')]
    inview = ['Kingdom of Georgia', 'Sultanate of Rum', 'Ayyubids', 'Kingdom of Hungary', "Rus' principalities", 'Abbasid Caliphate', 'Poland', 'Delhi Sultanate', 'Empire of Trebizond', 'Cilician Armenia', 'Nizari Ismailis']
    def crow(n, extra=''):
        c = C[n]
        return f'''<div class="row {extra}"><span class="sw" style="background:{c["color"]}"></span>{esc(n)}<span class="spacer"></span>
          {spark(c["area"], 1236, 1244.5, 54, 14, c["color"], fill=False)}<span class="c" style="width:26px;text-align:right">{area_at(n, NOW)}</span></div>'''
    out = otabs('Cast')
    out += f'<div class="scope">{ic("filter", 13)}<span class="dot" style="background:{G["The western campaigns"]["color"]}"></span><b>The western campaigns</b> · <b>6 Dec 1240</b></div>'
    out += f'<div class="filter">{ic("search", 14)}Filter the cast<span class="chip">In view ▾</span></div>'
    out += f'<div class="sec">{ic("star", 12)}Pinned <span class="n">3</span></div>'
    out += crow('Mongol Empire', 'on')
    for n, k in pinned[1:]:
        out += f'<div class="row">{ic("person", 13)}{n}<span class="c">in this chapter</span></div>'
    out += f'<div class="sec">On the map now <span class="n">11</span><span class="r">regions</span></div>' + ''.join(crow(n) for n in inview)
    out += f'<div class="sec">Gone before this date <span class="n">2</span></div>'
    out += f'<div class="row faded"><span class="sw" style="background:{C["Cumans and Kipchaks"]["color"]}"></span>Cumans and Kipchaks<span class="c">ended Jun 1238</span></div>'
    out += f'<div class="row faded"><span class="sw" style="background:{C["Volga Bulgaria"]["color"]}"></span>Volga Bulgaria<span class="c">ended Sep 1236</span></div>'
    out += f'<div class="sec">Coming later in this chapter <span class="n">3</span></div>'
    for n, when in [('Mamluk Sultanate', 'May 1250'), ('Golden Horde', 'May 1260'), ('Ilkhanate', 'May 1260')]:
        out += f'<div class="row faded"><span class="sw" style="background:{C[n]["color"]}"></span>{n}<span class="c">from {when}</span></div>'
    for n, k in [('Cities in view', 7), ('People in this chapter', 4), ('Every country', 41)]:
        out += f'<div class="sec">{ic("chev", 11)}{n} <span class="n">{k}</span></div>'
    out += f'<div class="sec" style="margin-top:6px">{ic("clock", 12)}Recent</div><div class="row" style="flex-wrap:wrap;height:auto;gap:5px;padding:2px 12px 8px">' + ''.join(
        f'<span class="chip dark" style="height:20px;font-size:11px">{n}</span>' for n in ['The fall of Kiev', 'Mongol Empire', 'Battle of Mohi', "Rus' principalities"]) + '</div>'
    return f'<div class="org" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{out}</div>'

def history_map(ghost=True, here=False):
    k = MW / 1280
    opts = f'''<div class="opts"><b>Territory brush</b><span class="lab">Gives land to</span><span class="val"><span class="sw" style="width:12px;height:12px;border-radius:3px;background:{C["Mongol Empire"]["color"]}"></span>Mongol Empire ▾</span>
      <span class="lab">Size</span><span class="slider" style="width:80px"><i style="width:40%"></i><b style="left:36%"></b></span>
      <span class="box">{ic('check', 11)}</span><span class="lab" style="color:#d6d6d6">Onion skin: the land before</span></div>'''
    g = f'<img src="{IMG("ghost.png")}" style="position:absolute;left:0;top:0;width:{MW}px;height:{MAPH}px">' if ghost else ''
    # Kiev lies at about (421, 440) of the 1,280 x 936 picture: (30.5 E, 50.45 N) with 19 pixels a degree around (42 E, 49 N).
    kx, ky = 421 * k, (440 - 94) * k
    lab = (f'<div class="tip" style="left:{kx + 150}px;top:{ky + 8}px;padding:4px 8px"><b>16 regions</b> · Rus\' principalities → Mongol Empire · Nov 1240</div>' if ghost else '')
    note = f'''<div class="abs" style="left:{773 * k - 9}px;top:{(354 - 94) * k - 22}px;color:#f2d36b">{ic('pin', 22)}</div>
      <div class="note abs" style="left:{773 * k + 16}px;top:{(354 - 94) * k - 30}px;width:210px">The border along the Volga is a guess: check it against a second atlas.<div class="by">{ic('note', 11)}Note on this place, 1236 to 1260</div></div>'''
    pinat = (f'<div class="abs" style="left:{kx - 11}px;top:{ky - 26}px;color:#fff;filter:drop-shadow(0 2px 3px #000)">{ic("pin", 24)}</div>' if here else '')
    return f'''<div class="map" style="left:{MX}px;top:40px;width:{MW}px;height:{MAPH}px;background-image:url({IMG('hist-map.jpg')})">{g}{lab}{note}{pinat}
      <div class="view"><span>Map</span><span class="on">Terrain</span><span>Globe</span></div>{opts}
      <div class="zoom"><span>+</span><span>−</span></div></div>'''

def history_timeline(hover=True):
    h = H - 24 - TY
    head = f'''<div class="trow"><span class="btn rec sm">■ Stop</span><span class="recbar"><span class="rdot"></span>Recording into<span class="ev">The fall of Kiev</span>in
        <span class="ev"><span class="dot" style="background:{G["The western campaigns"]["color"]}"></span>The western campaigns ▾</span></span>
      <span class="iconbtn">{ic('first', 13)}</span><span class="iconbtn">{ic('play', 13)}</span><span class="iconbtn">{ic('last', 13)}</span><span class="date">6 December 1240</span>
      <span class="spacer"></span><span class="muted small">Rows</span><span class="val">Countries in view ▾</span><span class="muted small">Span</span><span class="val">1236 – 1244</span>
      <span class="iconbtn">−</span><span class="iconbtn">+</span></div>'''
    sw, sh = MW, h - 36
    NC, X0, X1, Y0, Y1 = 176, 186, sw - 14, 1236.0, 1244.2
    X = lambda y: X0 + (y - Y0) / (Y1 - Y0) * (X1 - X0)
    s = [f'<rect x="0" y="0" width="{sw}" height="20" fill="#1a1a1a"/>']
    for y in range(1236, 1245):
        s.append(f'<line x1="{X(y):.1f}" x2="{X(y):.1f}" y1="0" y2="{sh}" stroke="#2a2a2a"/>')
        s.append(f'<text x="{X(y) + 4:.1f}" y="14" fill="#9a9a9a" font-size="11">{y}</text>')
        for q in (0.25, 0.5, 0.75): s.append(f'<line x1="{X(y + q):.1f}" x2="{X(y + q):.1f}" y1="15" y2="20" stroke="#444"/>')
    s.append('<text x="12" y="14" fill="#7a7a7a" font-size="11" font-weight="700" letter-spacing=".05em">TIME</text>')
    # The chapters: the one worked in as a band, the others as lines under it.
    wc = G['The western campaigns']
    s.append(f'<rect x="{X0}" y="25" width="{X1 - X0}" height="16" rx="3" fill="{wc["color"]}"/><text x="{X0 + 8}" y="37" fill="#fff" font-size="11.5" font-weight="700">The western campaigns · 1221 to 1260 · 20 events</text>')
    s.append(f'<rect x="{X0}" y="44" width="{X1 - X0}" height="3" fill="{G["China and the east"]["color"]}"/><rect x="{X0}" y="49" width="{X(1240.5) - X0:.1f}" height="3" fill="{G["Genghis Khan"]["color"]}"/>')
    s.append('<text x="12" y="37" fill="#9fa6ad" font-size="11" font-weight="700" letter-spacing=".05em">CHAPTERS</text><text x="12" y="51" fill="#7a7a7a" font-size="10.5">China and the east, Genghis Khan</text>')
    # Its events, laid in lanes; the one recorded into outlined.
    evs = [e for e in DATA['events'] if e['group'] == 'The western campaigns' and Y0 <= e['start'] <= Y1]
    laid, n = lanes(evs, X, 7.3, 16, 4)
    ey = 58
    s.append(f'<text x="12" y="{ey + 14}" fill="#9fa6ad" font-size="11" font-weight="700" letter-spacing=".05em">EVENTS</text><text x="12" y="{ey + 28}" fill="#7a7a7a" font-size="10.5">this chapter · 12 here</text>')
    for e, lane, x0, x1 in laid:
        yy = ey + lane * 20
        rec = e['name'] == 'The fall of Kiev'
        col = TYPE_COL[e['type']]
        if e['end']:
            s.append(f'<rect x="{x0:.1f}" y="{yy}" width="{x1 - x0:.1f}" height="17" rx="3" fill="{col}" {"stroke=\"#fff\" stroke-width=\"2\"" if rec else ""}/>')
        else:
            s.append(f'<path d="M{x0:.1f},{yy + 1} l7,7.5 -7,7.5 -7,-7.5z" fill="{col}" stroke="#ddd" stroke-width=".8"/>')
        lx, anchor = ((x1 + 5) if (x1 - x0) < len(e['name']) * 6.2 + 10 else x0 + 6), 'start'
        if lx + len(e['name']) * 6.6 > X1: lx, anchor = x0 - 10, 'end'
        s.append(f'<text x="{lx:.1f}" y="{yy + 12.5}" fill="#eee" font-size="11.5" text-anchor="{anchor}" {"font-weight=\"700\"" if rec else ""}>{esc(e["name"])}</text>')
    # The countries: each a band as tall as its land, with a mark where it gains (filled) or loses (hollow).
    rows = ['Mongol Empire', "Rus' principalities", 'Kingdom of Hungary', 'Poland', 'Kingdom of Georgia', 'Cumans and Kipchaks']
    cy0, rh = ey + n * 20 + 6, 23
    s.append(f'<line x1="0" x2="{sw}" y1="{cy0 - 3}" y2="{cy0 - 3}" stroke="#333"/>')
    for i, name in enumerate(rows):
        c, y = C[name], cy0 + i * rh
        shown = [k for yy, k in c['area'] if Y0 < yy < Y1] + [area_at(name, Y0)]
        lo, hi = min(k for k in shown), max(shown)
        bh = rh - 6
        if i % 2: s.append(f'<rect x="0" y="{y}" width="{sw}" height="{rh}" fill="#232323"/>')
        s.append(f'<rect x="12" y="{y + 6}" width="11" height="11" rx="3" fill="{c["color"]}"/>')
        s.append(f'<text x="30" y="{y + 15.5}" fill="{"#fff" if i == 0 else "#d9d9d9"}" font-size="12" {"font-weight=\"600\"" if i == 0 else ""}>{esc(name)}</text>')
        s.append(f'<text x="{NC - 4}" y="{y + 15.5}" fill="#8a8a8a" font-size="11" text-anchor="end">{area_at(name, NOW) or "—"}</text>')
        # the band
        last = 0
        for yy, k in c['area']:
            if yy <= Y0: last = k
        pts = [(Y0, last)] + [(yy, k) for yy, k in c['area'] if Y0 < yy < Y1]
        d, cur = '', None
        hk = lambda k: 0 if k <= 0 else (bh * .6 if hi == lo else 4 + (k - lo) / (hi - lo) * (bh - 4)) if lo > 0 else (bh * .6 if hi == lo else 4 + k / hi * (bh - 4))
        Yb = lambda k: y + rh - 3 - hk(k)
        segs = []
        for j, (yy, k) in enumerate(pts):
            x_end = X(pts[j + 1][0]) if j + 1 < len(pts) else X1
            if k > 0: segs.append(f'<rect x="{X(yy):.1f}" y="{Yb(k):.1f}" width="{x_end - X(yy):.1f}" height="{hk(k):.1f}" fill="{c["color"]}" fill-opacity="{.75 if i == 0 else .55}"/>')
        s.extend(segs)
        for yy, k in c['marks']:
            if not (Y0 < yy < Y1): continue
            mx, my_ = X(yy), y + 4
            if k > 0: s.append(f'<path d="M{mx:.1f},{my_} l5.5,9 -11,0z" fill="{c["color"]}" stroke="#fff" stroke-width="1"/>')
            else: s.append(f'<path d="M{mx - 5.5:.1f},{my_} l11,0 -5.5,9z" fill="#1f1f1f" stroke="#f0f0f0" stroke-width="1.2"/>')
            if hover and name == 'Mongol Empire' and abs(yy - 1240.833) < .01:
                s.append(f'<circle cx="{mx:.1f}" cy="{my_ + 5}" r="10" fill="none" stroke="#ffd54a" stroke-width="2"/>')
                hov = (mx, y)
        if c['area'][-1][1] == 0 and Y0 < c['area'][-1][0] < Y1:
            s.append(f'<text x="{X(c["area"][-1][0]) + 6:.1f}" y="{y + 15.5}" fill="#8a8a8a" font-size="11">ended</text>')
    s.append(f'<text x="12" y="{cy0 + len(rows) * rh + 14}" fill="#6fa8ee" font-size="11.5">and 6 more in view ▾</text>')
    nx = X(NOW)
    s.append(f'<line x1="{nx:.1f}" x2="{nx:.1f}" y1="0" y2="{sh}" stroke="#e5484d" stroke-width="1.6"/><rect x="{nx - 3:.1f}" y="0" width="6" height="20" rx="2" fill="#e5484d"/>')
    tip = ''
    if hover:
        hx, hy = hov
        tip = f'''<div class="tip" style="left:{MX + hx - 348:.0f}px;top:{TY + 36 + hy + 24:.0f}px;line-height:1.45"><b>The fall of Kiev</b> · Nov 1240<br>+16 regions from the Rus' principalities<br>
      <span style="color:#ffd54a">shown on the map</span> <span class="muted">· drag the mark to move it in time</span></div>'''
    svg = f'<svg width="{sw}" height="{sh}" style="display:block;font-family:Inter,Arial">{"".join(s)}</svg>'
    return f'<div class="time" style="left:{MX}px;top:{TY}px;width:{MW}px;height:{h}px">{head}{svg}</div>' + tip

def inspector_country(x, y, w, h):
    me = C['Mongol Empire']
    th = ''.join(f'<div class="thumb {"on" if yy == 1241 else ""}"><img src="{IMG(f"empire-{yy}.jpg")}"><div class="cap">{yy}<span>{area_at("Mongol Empire", yy + .45)} regions</span></div></div>' for yy in (1206, 1221, 1241, 1259))
    took = DATA['took']
    def span(L): a, b = min(t[0] for t in L), max(t[0] for t in L); return f'{int(a)}' if int(a) == int(b) else f'{int(a)}–{int(b)}'
    order = ['Jin dynasty', 'Khwarazmian Empire', "Rus' principalities", 'Cumans and Kipchaks', 'Kingdom of Hungary', 'Kingdom of Georgia']
    came = ''.join(f'<div class="ln"><span class="sw" style="background:{C[n]["color"]}"></span>{esc(n)}<span class="m">{span(took[n])}</span><span class="r">{sum(t[1] for t in took[n])}{" · back 1242" if n == "Kingdom of Hungary" else ""}</span></div>' for n in order)
    gave = sorted(((n, sum(t[1] for t in L)) for n, L in DATA['gave'].items() if n != 'Kingdom of Hungary'), key=lambda t: -t[1])
    became = ''.join(f'<span class="chip dark" style="height:22px"><span class="dot" style="background:{C[n]["color"]}"></span>{n} <span class="muted">{k}</span></span>' for n, k in gave)
    evs = ''.join(f'<span class="chip dark" style="height:22px"><span class="dot" style="background:{G[g]["color"]}"></span>{g} <span class="muted">{k}</span></span>' for g, k in sorted(((g, k) for g, k in DATA['me_events'].items() if g), key=lambda t: -t[1]))
    return f'''<div class="right" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span class="sw" style="width:16px;height:16px;border-radius:4px;background:{me["color"]}"></span>Mongol Empire<span class="spacer"></span><span style="color:#f2d36b">{ic('star', 15)}</span><span class="iconbtn">{ic('menu', 16)}</span></div>
        <div class="kind">Country · from 1206 · in 1260 it became four khanates</div>
        <div class="acts"><span class="btn sm">{ic('brush', 14)}Draw land <kbd>B</kbd></span><span class="btn sm"><span class="rdot"></span>New event</span><span class="btn sm">{ic('book', 14)}Its page</span></div></div>
      <div class="isec"><div class="t">Its land over time<span class="more">every change ›</span></div><div class="thumbs">{th}</div>
        <div style="padding:8px 16px 0">{spark(me["area"], 1200, 1265, 306, 34, me["color"], NOW)}</div>
        <div class="ln" style="padding-top:2px"><span class="m">1200</span><span class="spacer"></span><span style="font-size:12px"><b>263 regions</b> on 6 Dec 1240</span><span class="spacer"></span><span class="m">1265</span></div></div>
      <div class="isec"><div class="t">Where its land came from<span class="more">and 8 more</span></div>{came}</div>
      <div class="isec"><div class="t">What it became<span class="more">1260 · The empire divides</span></div><div style="display:flex;flex-wrap:wrap;gap:6px;padding:2px 16px">{became}</div></div>
      <div class="isec"><div class="t">Its events<span class="more">24 changed its land</span></div><div style="display:flex;flex-wrap:wrap;gap:6px;padding:2px 16px">{evs}</div></div>
      <div class="isec"><div class="t">Its people<span class="more">5</span></div><div class="ln" style="white-space:normal">{ic('person', 13)}Genghis Khan · Subutai · Batu Khan · Hulagu · Kublai Khan</div></div>
      <div class="isec"><div class="t">Notes<span class="more">+ note</span></div><div style="padding:2px 16px"><div class="note">Its steppe borders are a guess before 1220.<div class="by">{ic('note', 11)}3 December · on this country</div></div></div></div>
      <div class="isec" style="border:0"><div class="t">Used in</div><div class="ln m">9 shots · the map The Earth</div></div></div>'''

def history(ghost=True, here=False):
    body = top('History') + tools() + organiser_cast(44, 40, L - 44, H - 64) + history_map(ghost, here) + history_timeline(ghost) + inspector_country(W - R, 40, R, H - 64)
    left = '<b>● Recording into The fall of Kiev</b> · Territory brush: drag over land to give it to the Mongol Empire · Enter: finish · Esc: cancel'
    return body + status(left, '2 notes here · Saved')
write('h1-history', history())

# ---------------------------------------------------------------- 2. Timeline: the timeline takes the room, a very small map in the corner
LW, TR = 300, 340
def organiser_story(x, y, w, h):
    out = otabs('Story') + f'<div class="filter">{ic("search", 14)}Filter the story<span class="chip">Everything ▾</span></div>'
    out += f'<div class="sec">The Mongol Empire <span class="n">116 events</span><span class="r">1206–1405</span></div>'
    def chap(g, open_=False):
        c = G[g]
        ring = f'<span class="bar" style="width:26px;flex:none"><i style="width:{100 * c["drawn"] / c["events"]:.0f}%;background:{c["color"]}"></i></span>'
        return f'''<div class="row" style="padding-left:10px;gap:6px;{"background:#2a2a2a" if open_ else ""}">{ic("down" if open_ else "chev", 11)}<span class="dot" style="background:{c["color"]}"></span><b style="font-weight:600">{g}</b>
          <span class="c">{int(c["from"])}–{int(c["to"])}</span>{ring}</div>'''
    out += chap('Genghis Khan') + chap('The western campaigns', True)
    for e in [e for e in DATA['events'] if e['group'] == 'The western campaigns'][:12]:
        on = e['name'] == 'The fall of Kiev'
        mark = ''
        if e['name'] == 'Battle of Mohi': mark = f'<span style="color:#f2d36b">{ic("note", 12)}</span>'
        if e['changes'] == 0 and e['type'] in LAND: mark = '<span class="tag" style="background:#3a3326;color:#e8c46a">to draw</span>'
        out += f'<div class="row {"on" if on else ""}" style="padding-left:44px">{esc(e["name"])}{mark}<span class="c">{int(e["start"])}</span></div>'
    out += '<div class="row faded" style="padding-left:44px">and 8 more</div>'
    out += chap('China and the east') + chap('Four khanates') + chap('Timur')
    out += f'<div class="sec" style="margin-top:6px">Themes <span class="n">1</span><span class="r">{ic("plus", 13)}</span></div>'
    out += f'<div class="row" style="padding-left:12px"><span class="dot" style="background:{G["Travellers"]["color"]}"></span>Travellers<span class="c">8</span></div>'
    out += f'<div class="sec" style="margin-top:6px">Smart lists <span class="r">{ic("plus", 13)}</span></div>'
    for n, k in [('Still to draw', 34), ('To check', 2), ('Changed this week', 9), ('Wars', 39)]:
        out += f'<div class="row" style="padding-left:12px">{ic("filter", 12)}{n}<span class="c">{k}</span></div>'
    out += f'<div class="sec" style="margin-top:6px">Unsorted <span class="n">0</span></div>'
    return f'<div class="org" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{out}</div>'

def timeline_room():
    MINI_H = 170
    mini = f'''<div class="map" style="left:0;top:40px;width:{LW}px;height:{MINI_H}px;background-image:url({IMG('mini.jpg')});border-right:1px solid #2f2f2f;border-bottom:1px solid #2f2f2f">
      <span class="chip" style="position:absolute;left:8px;bottom:8px;height:20px;background:rgba(20,20,20,.85);font-size:11px">6 Dec 1240</span>
      <span class="chip" style="position:absolute;right:8px;top:8px;height:20px;background:rgba(20,20,20,.85);font-size:11px">⤢</span></div>'''
    org = organiser_story(0, 40 + MINI_H, LW, H - 64 - MINI_H)
    mx, mw = LW, W - LW - TR
    head = f'''<div class="trow" style="height:40px"><span class="seg"><span class="on">Tracks</span><span>Story line</span><span>Table</span><span>Outline</span></span>
      <span class="btn sm"><span class="rdot"></span>Record</span><span class="iconbtn">{ic('first', 13)}</span><span class="iconbtn">{ic('play', 13)}</span><span class="iconbtn">{ic('last', 13)}</span>
      <span class="date">6 December 1240</span><span class="spacer"></span><span class="muted small">Tracks</span><span class="val">By chapter ▾</span><span class="muted small">Colour</span><span class="val">By type ▾</span>
      <span class="iconbtn">−</span><span class="iconbtn">+</span><span class="btn quiet sm">Fit</span></div>'''
    sw, sh = mw, H - 24 - 40 - 40
    s = []
    # The overview: the whole story, the chapters as lines, the stretch shown framed.
    O0, O1, ox0, ox1 = 1200, 1410, 12, sw - 12
    OX = lambda y: ox0 + (y - O0) / (O1 - O0) * (ox1 - ox0)
    s.append(f'<rect x="0" y="0" width="{sw}" height="52" fill="#1a1a1a"/>')
    for i, g in enumerate(DATA['groups']):
        s.append(f'<rect x="{OX(g["from"]):.1f}" y="{8 + i * 6}" width="{OX(g["to"]) - OX(g["from"]):.1f}" height="4" rx="2" fill="{g["color"]}"/>')
    for y in range(1200, 1411, 25):
        s.append(f'<text x="{OX(y) + 3:.1f}" y="49" fill="#7a7a7a" font-size="10">{y}</text>')
    V0, V1 = 1226.0, 1262.0
    s.append(f'<rect x="{OX(V0):.1f}" y="3" width="{OX(V1) - OX(V0):.1f}" height="40" rx="3" fill="#ffffff" fill-opacity=".07" stroke="#e6e6e6" stroke-width="1.4"/>')
    s.append(f'<line x1="{OX(NOW):.1f}" x2="{OX(NOW):.1f}" y1="3" y2="44" stroke="#e5484d" stroke-width="1.5"/>')
    for y in (1241.28, 1300.0, 1362.7): s.append(f'<rect x="{OX(y) - 2:.1f}" y="40" width="5" height="5" fill="#f2d36b"/>')
    # The ruler, then a track for each chapter.
    HX, X0, X1 = 222, 236, sw - 16
    X = lambda y: X0 + (y - V0) / (V1 - V0) * (X1 - X0)
    s.append(f'<rect x="0" y="54" width="{sw}" height="22" fill="#1d1d1d"/>')
    for y in range(1226, 1263):
        s.append(f'<line x1="{X(y):.1f}" x2="{X(y):.1f}" y1="{64 if y % 5 == 0 else 71}" y2="76" stroke="#555"/>')
    for y in range(1230, 1263, 5):
        s.append(f'<text x="{X(y) + 3:.1f}" y="68" fill="#9a9a9a" font-size="11">{y}</text>')
    ty = 80
    tracks = ['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Travellers']
    covers = {g: f'cover-{i}.jpg' for i, g in enumerate(['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur', 'Travellers'])}
    notes, west_top = [], 0
    for g in tracks:
        c = G[g]
        evs = [e for e in DATA['events'] if e['group'] == g and V0 <= e['start'] <= V1]
        on = g == 'The western campaigns'
        nl = 7 if on else 4
        if on: west_top = ty
        laid = compact(evs, X, nl, X1)
        th = nl * 22 + 14
        s.append(f'<rect x="0" y="{ty}" width="{sw}" height="{th}" fill="{"#262a30" if on else "#212121"}"/><line x1="0" x2="{sw}" y1="{ty + th}" y2="{ty + th}" stroke="#333"/>')
        s.append(f'<rect x="0" y="{ty}" width="4" height="{th}" fill="{c["color"]}"/>')
        s.append(f'<image href="{IMG(covers[g])}" x="12" y="{ty + 10}" width="64" height="36" preserveAspectRatio="xMidYMid slice"/><rect x="12" y="{ty + 10}" width="64" height="36" fill="none" stroke="#444"/>')
        s.append(f'<text x="84" y="{ty + 22}" fill="#fff" font-size="12.5" font-weight="700">{esc(g)}</text>')
        sub = 'theme' if g == 'Travellers' else f'{int(c["from"])}–{int(c["to"])}'
        s.append(f'<text x="84" y="{ty + 37}" fill="#9a9a9a" font-size="11">{sub} · {c["events"]} events{" · open" if on else ""}</text>')
        if g != 'Travellers':
            s.append(f'<rect x="84" y="{ty + 44}" width="110" height="5" rx="2.5" fill="#3a3a3a"/><rect x="84" y="{ty + 44}" width="{110 * c["drawn"] / c["events"]:.0f}" height="5" rx="2.5" fill="{c["color"]}"/>')
        for e, lane, x0, x1, (lx, text) in laid:
            yy = ty + 8 + lane * 22
            col, todo, chosen = TYPE_COL[e['type']], e['changes'] == 0 and e['type'] in LAND, e['name'] == 'The fall of Kiev'
            stroke = ' stroke="#fff" stroke-width="2"' if chosen else (' stroke="#e8c46a" stroke-width="1.4" stroke-dasharray="4 3"' if todo else '')
            fillop = '.35' if todo else '1'
            if e['end'] and x1 - x0 > 4:
                s.append(f'<rect x="{x0:.1f}" y="{yy}" width="{x1 - x0:.1f}" height="18" rx="3" fill="{col}" fill-opacity="{fillop}"{stroke}/>')
            else:
                s.append(f'<path d="M{x0:.1f},{yy} l8,9 -8,9 -8,-9z" fill="{col}" fill-opacity="{fillop}"{stroke if (chosen or todo) else " stroke=\"#ddd\" stroke-width=\".8\""}/>')
            if text: s.append(f'<text x="{lx:.1f}" y="{yy + 13}" fill="#f0f0f0" font-size="11.5" {"font-weight=\"700\"" if chosen else ""}>{esc(text)}</text>')
            if e['name'] == 'Battle of Mohi': notes.append((x0, yy))
        ty += th
    s.append(f'<rect x="0" y="{ty}" width="{sw}" height="30" fill="#212121"/><rect x="0" y="{ty}" width="4" height="30" fill="{G["Timur"]["color"]}"/>')
    s.append(f'<text x="14" y="{ty + 19}" fill="#9a9a9a" font-size="12">{ic("chev", 11) and "▸"} Timur · 1370–1405 · later on: 12 events</text>')
    ty += 30
    # The changes of the land, all chapters, under the tracks.
    s.append(f'<rect x="0" y="{sh - 34}" width="{sw}" height="34" fill="#1a1a1a"/><text x="14" y="{sh - 13}" fill="#9fa6ad" font-size="11" font-weight="700" letter-spacing=".05em">LAND CHANGES</text>')
    for e in DATA['events']:
        if e['changes'] and V0 <= e['start'] <= V1 and e['group'] in G:
            hh = min(26, 5 + e['changes'] ** .5 * 3)
            s.append(f'<rect x="{X(e["start"]) - 1.5:.1f}" y="{sh - 4 - hh:.1f}" width="3" height="{hh:.1f}" fill="{G[e["group"]]["color"]}"/>')
    s.append(f'<line x1="{X(NOW):.1f}" x2="{X(NOW):.1f}" y1="54" y2="{sh}" stroke="#e5484d" stroke-width="1.6"/><rect x="{X(NOW) - 3:.1f}" y="69" width="6" height="7" rx="2" fill="#e5484d"/>')
    svg = f'<svg width="{sw}" height="{sh}" style="display:block;font-family:Inter,Arial">{"".join(s)}</svg>'
    nx, ny = notes[0]
    tx, tyy = mx + X(1247.6), 40 + 40 + west_top + 8 + 4 * 22 + 2
    note = (f'<svg class="abs" style="left:0;top:0" width="{W}" height="{H}"><path d="M{mx + nx + 8:.0f},{40 + 40 + ny + 9:.0f} L{tx:.0f},{tyy + 18:.0f}" stroke="#f2d36b" stroke-width="1.5" stroke-dasharray="3 3" fill="none"/></svg>'
            f'<div class="note abs" style="left:{tx:.0f}px;top:{tyy:.0f}px;width:236px">Check the night crossing of the Sajó: the sources give two dates.<div class="by">{ic("note", 11)}Note on Battle of Mohi · to check</div></div>')
    mid = f'<div class="time" style="left:{mx}px;top:40px;width:{mw}px;height:{H - 64}px;border-top:0">{head}{svg}</div>' + note
    return mini + org + mid

def inspector_event(x, y, w, h):
    e = E['The fall of Kiev']
    return f'''<div class="right" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span class="dot" style="width:12px;height:12px;background:{TYPE_COL["conquest"]}"></span>The fall of Kiev<span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div>
        <div class="kind">Conquest · in <b style="color:#e6e6e6">The western campaigns</b></div>
        <div class="acts"><span class="btn sm"><span class="rdot"></span>Record into it</span><span class="btn sm">{ic('play', 12)}Play it</span><span class="btn sm">{ic('film', 14)}Make a shot</span></div></div>
      <div class="isec"><div class="t">Before and after<span class="more">31 Oct → 7 Dec</span></div><div class="thumbs">
        <div class="thumb"><img src="{IMG('kiev-1240-10-31.jpg')}"><div class="cap">before</div></div><div class="thumb on"><img src="{IMG('kiev-1240-12-07.jpg')}"><div class="cap">after</div></div></div></div>
      <div class="isec"><div class="t">When</div><div class="f"><span class="l">From – to</span><span class="val">1 Nov 1240 – 6 Dec 1240</span></div></div>
      <div class="isec"><div class="t">Where it belongs</div>
        <div class="f"><span class="l">Chapter</span><span class="val"><span class="dot" style="background:{G["The western campaigns"]["color"]}"></span>The western campaigns ▾</span></div>
        <div class="f"><span class="l">Themes</span><span><span class="chip dark" style="height:22px">Sieges ×</span> <span class="chip dark" style="height:22px">+</span></span></div>
        <div class="f"><span class="l">Status</span><span class="seg"><span>Draft</span><span>To check</span><span class="on">Done</span></span></div></div>
      <div class="isec"><div class="t">What changes<span class="more">16 regions</span></div>
        <div class="ln"><span class="sw" style="background:{C["Rus' principalities"]["color"]}"></span>Rus' principalities → <span class="sw" style="background:{C["Mongol Empire"]["color"]}"></span>Mongol Empire<span class="r">16</span></div></div>
      <div class="isec"><div class="t">Who takes part<span class="more">nobody yet</span></div>
        <div class="ln m">On the map near it then: {ic('person', 13)} Batu Khan, Subutai</div><div class="ln"><span class="btn sm">Add both</span></div></div>
      <div class="isec"><div class="t">Text</div><div class="ln" style="white-space:normal;color:#cfcfcf">{esc(e["text"])}</div></div>
      <div class="isec"><div class="t">Notes<span class="more">+ note</span></div><div class="ln m">none</div></div>
      <div class="isec" style="border:0"><div class="t">Its history</div><div class="ln m">Made 14 December · last changed yesterday, 21:40</div><div class="ln m">In the shot Into Europe, 1236 to 1242</div></div></div>'''

write('h2-timeline', top('Timeline') + timeline_room() + inspector_event(W - TR, 40, TR, H - 64) + status('<b>Timeline</b> · the chapters are tracks; drag an event to another track to move it to that chapter', '34 still to draw · Saved'))

# ---------------------------------------------------------------- 3. The project's home: where you come back to after weeks away
def project():
    out = top('Project', None)
    x0, x1 = 28, 1236
    out += f'''<div class="abs" style="left:{x0}px;top:62px;width:{x1 - x0}px;display:flex;align-items:flex-end;gap:16px">
      <div><div class="h1">The Mongol Empire</div><div class="muted" style="margin-top:4px">1206 – 1405 · 116 events in 5 chapters and 1 theme · 41 countries · 36 cities · 9 people · 1 map</div></div>
      <span class="spacer"></span><span class="btn">{ic('book', 15)}Read the story so far</span><span class="btn">Project settings</span></div>'''
    out += f'''<div class="card abs" style="left:{x0}px;top:140px;width:{x1 - x0}px;height:250px;display:flex">
      <img src="{IMG('continue.jpg')}" style="width:444px;height:250px;object-fit:cover">
      <div style="padding:20px 24px;flex:1"><div class="muted small" style="font-weight:700;letter-spacing:.05em">CONTINUE WHERE YOU LEFT OFF · YESTERDAY, 21:40</div>
        <div style="font-size:20px;font-weight:700;margin-top:10px">History · The western campaigns · 6 December 1240</div>
        <div style="margin-top:8px;color:#cfcfcf"><span class="rdot"></span> Recording into <b>The fall of Kiev</b>: 16 regions drawn for the Mongol Empire</div>
        <div class="muted" style="margin-top:6px">The map where you were, the layers you had on, the chapter you were in.</div>
        <div style="margin-top:18px;display:flex;gap:10px"><span class="btn main" style="height:34px;padding:0 18px">{ic('play', 13)}Continue</span><span class="btn" style="height:34px">Before that: Timeline · Battle of Mohi</span></div></div></div>'''
    # The chapters as a shelf.
    out += f'<div class="abs h2" style="left:{x0}px;top:414px;width:{x1 - x0}px">Chapters <span class="muted small" style="font-weight:500">5 and a theme · drag to reorder · a chapter can hold chapters</span><span class="spacer"></span><span class="btn sm">{ic("plus", 13)}Chapter</span></div>'
    covers = {g: f'cover-{i}.jpg' for i, g in enumerate(['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur', 'Travellers'])}
    when = {'Genghis Khan': '3 weeks ago', 'The western campaigns': 'yesterday', 'China and the east': '2 weeks ago', 'Four khanates': '9 days ago', 'Timur': '12 December', 'Travellers': '5 December'}
    st = {'Genghis Khan': ('Done', '#2f6b45'), 'The western campaigns': ('Working on', '#1d4f8c'), 'China and the east': ('To check', '#6b5420'), 'Four khanates': ('Working on', '#1d4f8c'), 'Timur': ('Done', '#2f6b45'), 'Travellers': ('Theme', '#4a4a4a')}
    cw, gap = 192, 11
    for i, g in enumerate(['Genghis Khan', 'The western campaigns', 'China and the east', 'Four khanates', 'Timur', 'Travellers']):
        c = G[g]; xx = x0 + i * (cw + gap); on = g == 'The western campaigns'
        need = c['events'] - c['drawn']
        out += f'''<div class="card abs" style="left:{xx}px;top:448px;width:{cw}px;height:236px;{"border-color:#1473e6" if on else ""}">
          <div style="height:96px;background:url({IMG(covers[g])}) center/cover;position:relative"><span class="tag" style="position:absolute;left:8px;top:8px;background:{st[g][1]};color:#fff">{st[g][0]}</span></div>
          <div style="height:4px;background:{c["color"]}"></div>
          <div style="padding:10px 12px"><div style="font-weight:700">{g}</div><div class="muted small" style="margin-top:2px">{"theme · " if g == "Travellers" else ""}{int(c["from"])} – {int(c["to"])} · {c["events"]} events</div>
            <div class="bar" style="margin-top:10px"><i style="width:{100 * c["drawn"] / c["events"]:.0f}%;background:{c["color"]}"></i></div>
            <div class="muted small" style="margin-top:6px">{c["drawn"]} drawn · {need} with no land yet</div><div class="muted small" style="margin-top:2px">{ic("clock", 11)} changed {when[g]}</div></div></div>'''
    # The diary.
    out += f'<div class="abs h2" style="left:{x0}px;top:708px">The diary <span class="muted small" style="font-weight:500">kept by the app as you work · click a line to go there</span></div>'
    out += f'<div class="abs" style="left:{x0 + 760}px;top:704px"><span class="seg"><span class="on">Everything</span><span>Drawing</span><span>Events</span><span>Looks</span><span>Shots</span></span></div>'
    diary = [('Yesterday', [('21:40', 'brush', 'Drew land into <b>The fall of Kiev</b>: 16 regions for the Mongol Empire'), ('21:05', 'plus', 'Made 3 events in <b>The western campaigns</b>: Into Poland and Hungary, Battle of Legnica, Battle of Mohi'), ('20:55', 'note', 'Pinned a note on <b>Battle of Mohi</b>: “Check the night crossing of the Sajó”')]),
             ('18 December', [('16:20', 'brush', 'Changed the look of the <b>Golden Horde</b>: colour and border'), ('15:02', 'film', 'Made the shot <b>Into Europe, 1236 to 1242</b>')]),
             ('12 December', [('19:30', 'plus', 'Made the chapter <b>Timur</b> and its 12 events')]),
             ('November', [('', 'layers', f'<b>China and the east</b>: 30 events, {sum(e["changes"] for e in DATA["events"] if e["group"] == "China and the east")} changes, over 9 evenings')])]
    yy = 740
    for day, items in diary:
        out += f'<div class="abs muted small" style="left:{x0}px;top:{yy + 6}px;font-weight:700;letter-spacing:.04em">{day.upper()}</div>'
        for t, icn, txt in items:
            out += f'<div class="abs" style="left:{x0 + 130}px;top:{yy}px;width:{x1 - x0 - 130}px;height:28px;display:flex;align-items:center;gap:10px;border-bottom:1px solid #2a2a2a"><span class="muted small" style="width:40px">{t}</span><span class="muted">{ic(icn, 14)}</span><span>{txt}</span><span class="spacer"></span><span class="muted small">go there ›</span></div>'
            yy += 30
        yy += 6
    # The right column: to do, loose ends, saved views, recent, maps.
    rx, rw = 1264, 624
    out += f'<div class="card abs" style="left:{rx}px;top:62px;width:{rw}px;height:176px;padding:14px 16px"><div class="h2">To do <span class="muted small" style="font-weight:500">notes with a box</span><span class="spacer"></span><span class="btn sm">{ic("plus", 12)}</span></div>'
    for done, txt, where in [(False, 'Check the night crossing of the Sajó', 'Battle of Mohi · 1241'), (False, 'Add Carpini passing through Kiev', 'Kiev · 1246'), (True, 'Colour the four khanates apart', 'Four khanates')]:
        out += f'<div style="display:flex;align-items:center;gap:10px;height:34px;border-bottom:1px solid #2f2f2f"><span class="box" style="{"" if done else "background:none;border:1.5px solid #777"}">{ic("check", 11) if done else ""}</span><span style="{"color:#8a8a8a;text-decoration:line-through" if done else ""}">{txt}</span><span class="spacer"></span><span class="muted small">{where}</span></div>'
    out += '</div>'
    out += f'''<div class="card abs" style="left:{rx}px;top:252px;width:{rw}px;height:188px;padding:14px 16px"><div class="h2">Loose ends <span class="muted small" style="font-weight:500">found by the app; each can be dismissed</span></div>
      <div class="ln" style="padding:8px 0 4px"><b>34 events have no land drawn</b><span class="r"><span class="btn sm">Show</span></span></div>
      <div class="muted small">28 are deaths, foundings and journeys that may need none: <span style="color:#6fa8ee">mark them “nothing to draw”</span> · 6 may need land: 2 wars, 2 treaties, a revolution, a disaster</div>
      <div class="ln" style="padding:10px 0 4px">Two countries share one colour: <span class="sw" style="background:#3e6db3"></span> Mongol Empire, Great Khanate<span class="r"><span class="btn sm">Show</span></span></div>
      <div class="ln" style="padding:4px 0">Events in no chapter: <b>none</b><span class="r muted">✓</span></div></div>'''
    out += f'<div class="abs h2" style="left:{rx}px;top:458px;width:{rw}px">Saved views <span class="muted small" style="font-weight:500">a place, a date, a room, the layers</span><span class="spacer"></span><span class="btn sm">{ic("bookmark", 13)}Save this view</span></div>'
    views = [('continue.jpg', 'Kiev falls', '6 Dec 1240 · History'), ('wide-1259.jpg', 'The empire at its widest', 'Sep 1259 · History'), ('wide-1300.jpg', 'The four khanates', '1300 · Presentation'), ('wide-1400.jpg', "Timur's empire", '1400 · Timeline')]
    for i, (img, name, sub) in enumerate(views):
        xx, yy = rx + (i % 2) * (rw // 2 + 6), 490 + (i // 2) * 138
        out += f'''<div class="card abs" style="left:{xx}px;top:{yy}px;width:{rw // 2 - 6}px;height:128px;display:flex"><div style="width:160px;background:url({IMG(img)}) center/cover"></div>
          <div style="padding:12px"><div style="font-weight:700">{name}</div><div class="muted small" style="margin-top:4px">{sub}</div><div class="muted small" style="margin-top:22px">{ic("bookmark", 12)} saved view</div></div></div>'''
    out += f'<div class="abs h2" style="left:{rx}px;top:774px">Recently opened</div><div class="abs" style="left:{rx}px;top:804px;width:{rw}px;display:flex;flex-wrap:wrap;gap:8px">' + ''.join(
        f'<span class="chip dark" style="height:28px;font-size:12.5px">{n}</span>' for n in ['The fall of Kiev', 'Mongol Empire', 'Battle of Mohi', "Rus' principalities", 'Golden Horde', 'Subutai', 'Into Europe, 1236 to 1242 (shot)']) + '</div>'
    out += f'''<div class="abs h2" style="left:{rx}px;top:890px">Maps <span class="muted small" style="font-weight:500">1 · linked maps sit under the map they open from</span></div>
      <div class="card abs" style="left:{rx}px;top:920px;width:{rw}px;height:84px;display:flex;align-items:center;gap:14px;padding:0 12px"><div style="width:120px;height:62px;border-radius:6px;background:url({IMG('wide-1259.jpg')}) center/cover"></div>
        <div><div style="font-weight:700">The Earth</div><div class="muted small">the whole story · 41 countries · last opened yesterday</div></div><span class="spacer"></span><span class="btn sm">{ic("plus", 12)}New map</span></div>'''
    out += status('<b>The project</b> · its chapters, its diary, what is left to do', 'Saved')
    return out
write('h3-project', project())

# ---------------------------------------------------------------- 4. Find: by what you remember (a word, a time, a place, who, which chapter)
def find():
    out = history(ghost=False) + '<div class="dim"></div>'
    x, y, w, h = 300, 70, 1316, 980
    out += f'<div class="card abs" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:#262626;border-color:#454545;box-shadow:0 24px 70px rgba(0,0,0,.65)">'
    out += f'''<div style="height:60px;display:flex;align-items:center;gap:12px;padding:0 18px;border-bottom:1px solid #3a3a3a;font-size:18px">{ic('search', 20)}<span>hungary</span><span style="width:2px;height:22px;background:#fff"></span>
      <span class="spacer"></span><span class="btn sm">{ic('filter', 13)}Save as a smart list</span><kbd>Esc</kbd></div>
      <div style="display:flex;gap:8px;padding:12px 18px;border-bottom:1px solid #333;flex-wrap:wrap">
        <span class="chip" style="background:#1d3b5e">When: 1235 – 1245 ×</span><span class="chip dark">Kind: anything ▾</span><span class="chip dark">Chapter: any ▾</span><span class="chip dark">Who: anyone ▾</span>
        <span class="chip dark">Where: anywhere ▾</span><span class="chip dark">Status: any ▾</span><span class="chip dark">Changed: any time ▾</span><span class="spacer"></span><span class="muted small" style="align-self:center">Sort</span><span class="val">Best match ▾</span></div>'''
    facets = [('Chapters', [('The western campaigns', 4, G['The western campaigns']['color'])]), ('Kinds', [('Events', 3, ''), ('Countries', 1, ''), ('Notes', 1, '')]),
              ('Who', [('Kingdom of Hungary', 3, C['Kingdom of Hungary']['color']), ('Mongol Empire', 2, C['Mongol Empire']['color']), ('Subutai', 1, '')]), ('Status', [('Done', 2, ''), ('To check', 1, '')])]
    fz = '<div style="position:absolute;left:0;top:118px;width:260px;bottom:40px;border-right:1px solid #333;padding:10px 0">'
    for t, items in facets:
        fz += f'<div class="sec">{t}</div>' + ''.join(f'<div class="row" style="padding-left:14px">{"<span class=dot style=background:" + col + "></span>" if col else ""}{n}<span class="c">{k}</span></div>' for n, k, col in items)
    fz += '</div>'
    out += fz
    res = [('hun-1241-04-12.jpg', 'Battle of Mohi', 'War · 11 Apr 1241 · The western campaigns', E['Battle of Mohi']['text'], 'Kingdom of Hungary −44 regions → Mongol Empire', 'To check', 'note'),
           ('hun-1241-04-01.jpg', 'Into Poland and Hungary', 'War · 1 Feb – 11 Apr 1241 · The western campaigns', E['Into Poland and Hungary']['text'], '', 'Done', ''),
           ('hun-1242-06-02.jpg', 'The Mongols leave Hungary', 'Treaty · 1 Mar – 1 Jun 1242 · The western campaigns', E['The Mongols leave Hungary']['text'], 'Kingdom of Hungary +44 regions back', 'Done', ''),
           ('hun-1238-03-05.jpg', 'Kingdom of Hungary', 'Country · on the map from the start · 44 regions in 1240', 'Taken in April 1241, given back in 1242. 3 events changed its land.', '', '', '')]
    yy = y + 0
    for i, (img, name, sub, txt, chg, st, nt) in enumerate(res):
        top_ = 128 + i * 172
        badge = f'<span class="tag" style="background:#6b5420;color:#fff">{st}</span>' if st == 'To check' else (f'<span class="tag" style="background:#2f6b45;color:#fff">{st}</span>' if st else '')
        out += f'''<div class="abs" style="left:280px;top:{top_}px;width:{w - 300}px;height:160px;display:flex;gap:16px;{"background:#24384f;border-radius:10px" if i == 0 else ""};padding:10px">
          <div style="width:262px;height:140px;border-radius:6px;background:url({IMG(img)}) center/cover;flex:none;border:1px solid #444"></div>
          <div style="flex:1;min-width:0"><div style="display:flex;gap:8px;align-items:center"><span style="font-size:16px;font-weight:700">{esc(name)}</span>{badge}{f'<span style="color:#f2d36b">{ic("note", 14)}</span><span class="muted small">1 note</span>' if nt else ''}</div>
            <div class="muted" style="margin-top:3px">{sub}</div><div style="margin-top:8px;color:#d0d0d0;white-space:normal">{esc(txt).replace("Hungary", "<b style=color:#fff;background:#5a4a1a>Hungary</b>")}</div>
            <div class="muted small" style="margin-top:8px">{chg}</div></div>
          <div style="display:flex;flex-direction:column;gap:6px;justify-content:center"><span class="btn sm">Open</span><span class="btn sm">Show on the map</span></div></div>'''
    out += f'''<div class="abs" style="left:280px;top:{128 + 4 * 172}px;width:{w - 300}px;height:64px;display:flex;gap:14px;align-items:center;padding:0 10px">
        <div class="note" style="width:262px">Check the night crossing of the Sajó: the sources give two dates.</div><div><b>Note</b> <span class="muted">on Battle of Mohi · 20 December · to check</span></div></div>'''
    out += f'<div class="abs muted small" style="left:18px;bottom:12px;width:{w - 36}px;display:flex">Searches names, earlier names, texts, notes and who takes part · ↑↓ choose · Enter: open · Alt+Enter: show on the map<span class="spacer"></span>5 found</div>'
    out += '</div>'
    return out
write('h4-find', find())

# ---------------------------------------------------------------- 5. What happened here? (right-click on the map)
def here():
    out = history(ghost=False, here=True)
    k = MW / 1280
    kx, ky = MX + 421 * k, 40 + (440 - 94) * k
    x, y, w = kx + 22, ky - 40, 430
    path = DATA['kiev_path']
    R0, R1, rw = 1150, 1405, w - 32
    RX = lambda yy: (max(yy, R0) - R0) / (R1 - R0) * rw
    rib = ''
    for i, (yy, who, evn) in enumerate(path):
        nxt = path[i + 1][0] if i + 1 < len(path) else R1
        rib += f'<div style="position:absolute;left:{RX(yy):.1f}px;width:{RX(nxt) - RX(yy):.1f}px;top:0;bottom:0;background:{C[who]["color"]}"></div>'
    whens = ['from the start', 'Nov 1240 – May 1260', 'May 1260 – Sep 1362', 'from Sep 1362']
    rows = ''.join(f'<div class="ln" style="padding:3px 0"><span class="sw" style="background:{C[who]["color"]}"></span>{esc(who)}<span class="m">{whens[i]}</span><span class="r">{"" if i == 0 else esc(evn)}</span></div>' for i, (yy, who, evn) in enumerate(path))
    evs = [('The fall of Kiev', 'The western campaigns'), ('The empire divides', 'Four khanates'), ('Battle of Blue Waters', 'Four khanates')]
    erows = ''.join(f'<div class="ln" style="padding:3px 0"><span class="dot" style="background:{G[g]["color"]}"></span>{n}<span class="m">{int(E[n]["start"])}</span><span class="r">{g}</span></div>' for n, g in evs)
    out += f'''<div class="card abs" style="left:{x:.0f}px;top:{y:.0f}px;width:{w}px;background:#262626;border-color:#4a4a4a;box-shadow:0 18px 50px rgba(0,0,0,.6);padding:14px 16px">
      <div style="display:flex;align-items:center;gap:8px"><span style="font-size:15px;font-weight:700">What happened here?</span><span class="spacer"></span><span class="muted">×</span></div>
      <div class="muted small" style="margin-top:2px">Kiev · 30.5° E, 50.4° N · the 16 regions around it</div>
      <div class="muted small" style="margin-top:12px;font-weight:700;letter-spacing:.05em">WHO HELD IT</div>
      <div style="position:relative;height:16px;margin-top:6px;border-radius:3px;overflow:hidden">{rib}<div style="position:absolute;left:{RX(NOW):.1f}px;top:-2px;bottom:-2px;width:2px;background:#e5484d"></div></div>
      <div class="muted small" style="display:flex;margin-top:2px"><span>1150</span><span class="spacer"></span><span>1405</span></div>{rows}
      <div class="muted small" style="margin-top:12px;font-weight:700;letter-spacing:.05em">EVENTS THAT CHANGED IT · 3</div>{erows}
      <div class="muted small" style="margin-top:12px;font-weight:700;letter-spacing:.05em">NOTES HERE · 1</div>
      <div class="note" style="margin-top:6px">Carpini passes through in 1246: “barely two hundred houses”.<div class="by">{ic('note', 11)}Note on this place · 1246</div></div>
      <div class="muted small" style="margin-top:12px;font-weight:700;letter-spacing:.05em">CITIES HERE</div><div class="ln" style="padding:3px 0">{ic('city', 13)}Kiev</div>
      <div style="display:flex;gap:8px;margin-top:14px"><span class="btn sm">Show on the timeline</span><span class="btn sm">{ic('note', 13)}Pin a note here</span><span class="btn sm">{ic('bookmark', 13)}Save this view</span></div></div>'''
    return out
write('h5-here', here())
print('written to', D)
