# Mock-ups of the proposed frame (D655's plan): one screen whose parts never move; the studios only change its focus.
# Written as HTML at the user's window size (1,916 x 1,118) over the app's real map and timeline, then photographed.
#   python3 docs/research/workflow/mock/make.py [output folder]   (default: .tmp/workflow-mock)
#   DSF=2 node docs/research/workflow/mock/shoot.cjs <output folder> m1-history m2-timeline m3-looks m4-search
# The map and the timeline's tracks (map.jpg, tracks.jpg) are crops of the app's own pictures (the Mongols example).
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..', '..', '.tmp', 'workflow-mock')
os.makedirs(D, exist_ok=True)
MAP = 'file://' + os.path.join(HERE, 'map.jpg')
TRACKS = 'file://' + os.path.join(HERE, 'tracks.jpg')

ICON = {
    'select': '<path d="M5 3l12 8-5 1.5 3 6-2 1-3-6-4 3.5z" fill="currentColor" stroke="none"/>',
    'hand': '<path d="M7 11V5.5a1.5 1.5 0 013 0V10m0-5.5v-1a1.5 1.5 0 013 0V10m0-4.5a1.5 1.5 0 013 0V12c0 4-2.5 7-6 7s-5-2-6.5-5l-1.5-3a1.4 1.4 0 012.4-1.4L7 11"/>',
    'brush': '<path d="M14 4l6 6-8 8H6v-6z"/><path d="M11 7l6 6"/>',
    'shape': '<path d="M5 6l7-3 7 4-1 9-8 4-6-6z"/>',
    'pen': '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/>',
    'points': '<path d="M4 17l6-9 5 5 5-8"/><circle cx="10" cy="8" r="1.6" fill="currentColor"/><circle cx="15" cy="13" r="1.6" fill="currentColor"/>',
    'split': '<path d="M4 20L20 4"/><path d="M4 9h6M14 15h6"/>',
    'eraser': '<path d="M9 20l-5-5 9-9 7 7-7 7z"/><path d="M8 20h12"/>',
    'pin': '<path d="M12 21s-6-5.5-6-10a6 6 0 0112 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
    'area': '<path d="M4 8l6-4 10 3-2 10-9 3-5-6z" stroke-dasharray="3 2"/>',
    'fire': '<path d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-10 3 2 5 5 5 8 1-1 1-2 1-3 2 2 2 4 2 5 0 3-2 6-6 6z"/>',
    'bolt': '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
    'text': '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    'undo': '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 010 12"/>',
    'redo': '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 000 12"/>',
    'search': '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    'menu': '<path d="M5 7h14M5 12h14M5 17h14"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'chev': '<path d="M9 6l6 6-6 6"/>',
    'down': '<path d="M6 9l6 6 6-6"/>',
    'play': '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
    'first': '<path d="M6 5v14M18 5L9 12l9 7z" fill="currentColor"/>',
    'last': '<path d="M18 5v14M6 5l9 7-9 7z" fill="currentColor"/>',
    'eye': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'export': '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>',
    'layers': '<path d="M12 4l9 5-9 5-9-5z"/><path d="M3 14l9 5 9-5"/>',
}

def ic(name, size=16, cls=''):
    return f'<svg class="ic {cls}" viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{ICON[name]}</svg>'

CSS = '''
* { box-sizing: border-box; }
body { margin: 0; width: 1916px; height: 1118px; overflow: hidden; background: #1b1b1b; color: #e6e6e6;
  font: 13px/1.35 Inter, Arial, sans-serif; font-feature-settings: "tnum" 1; }
.top { position: absolute; left: 0; top: 0; right: 0; height: 40px; background: #222; border-bottom: 1px solid #333;
  display: flex; align-items: center; gap: 16px; padding: 0 12px; }
.menus { display: flex; gap: 2px; } .menus span { padding: 4px 8px; color: #d6d6d6; }
.path { display: flex; align-items: center; gap: 6px; color: #9a9a9a; } .path b { color: #e6e6e6; font-weight: 600; }
.path .mapchip { padding: 3px 8px; border-radius: 4px; background: #2c2c2c; color: #e6e6e6; display: flex; gap: 4px; align-items: center; }
.focus { display: flex; gap: 4px; margin-left: 24px; } .focus span { padding: 0 12px; height: 40px; line-height: 40px; color: #a8a8a8; font-weight: 600; }
.focus span.on { color: #fff; box-shadow: inset 0 -2px 0 #1473e6; }
.spacer { flex: 1; }
.search { width: 300px; height: 28px; border-radius: 6px; background: #161616; border: 1px solid #3a3a3a; display: flex; align-items: center; gap: 8px; padding: 0 10px; color: #8a8a8a; }
.search kbd { margin-left: auto; font: 11px Inter; color: #8a8a8a; border: 1px solid #3a3a3a; border-radius: 4px; padding: 0 4px; }
.iconbtn { width: 28px; height: 28px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #cfcfcf; }
.btn { height: 28px; padding: 0 12px; border-radius: 6px; background: #2e2e2e; border: 1px solid #3c3c3c; display: inline-flex; align-items: center; gap: 6px; font-weight: 500; color: #e6e6e6; white-space: nowrap; }
.btn.main { background: #1473e6; border-color: #1473e6; color: #fff; font-weight: 600; }
.btn.quiet { background: none; border-color: transparent; color: #cfcfcf; }
.btn.sm { height: 24px; padding: 0 8px; font-size: 12px; }
.btn.rec { background: #3a1d24; border-color: #d1495b; color: #ffb3bd; font-weight: 600; }
.dot { width: 9px; height: 9px; border-radius: 50%; background: #e5484d; display: inline-block; }
.tools { position: absolute; left: 0; top: 40px; width: 44px; bottom: 24px; background: #202020; border-right: 1px solid #2f2f2f; display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 8px; }
.tools .t { width: 32px; height: 32px; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #cfcfcf; }
.tools .t.on { background: #1473e6; color: #fff; } .tools .sep { width: 24px; height: 1px; background: #383838; margin: 4px 0; }
.left { position: absolute; left: 44px; top: 40px; width: 268px; background: #232323; border-right: 1px solid #2f2f2f; overflow: hidden; }
.seg { display: flex; margin: 12px; border-radius: 6px; background: #1a1a1a; padding: 2px; } .seg span { flex: 1; text-align: center; height: 24px; line-height: 24px; border-radius: 5px; color: #a8a8a8; font-weight: 600; font-size: 12px; }
.seg span.on { background: #343434; color: #fff; }
.filter { margin: 0 12px 8px; height: 28px; border-radius: 6px; background: #1a1a1a; border: 1px solid #333; display: flex; align-items: center; gap: 8px; padding: 0 8px; color: #8a8a8a; }
.sec { display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 8px 0 12px; color: #e6e6e6; font-weight: 600; }
.sec .n { color: #8a8a8a; font-weight: 400; font-size: 12px; } .sec .add { margin-left: auto; color: #bdbdbd; }
.sec .chev { color: #9a9a9a; }
.row { display: flex; align-items: center; gap: 8px; height: 26px; padding: 0 12px 0 32px; color: #d6d6d6; white-space: nowrap; overflow: hidden; }
.row.on { background: #24384f; color: #fff; } .row .sw { width: 12px; height: 12px; border-radius: 3px; flex: none; }
.row .c { margin-left: auto; color: #8a8a8a; font-size: 11px; }
.map { position: absolute; top: 40px; left: 312px; overflow: hidden; background: #101418 center/cover no-repeat; }
.view { position: absolute; right: 12px; top: 12px; display: flex; background: rgba(20,20,20,.85); border-radius: 7px; padding: 2px; }
.view span { padding: 0 10px; height: 24px; line-height: 24px; color: #bdbdbd; border-radius: 5px; font-size: 12px; font-weight: 600; } .view span.on { background: #3a3a3a; color: #fff; }
.zoom { position: absolute; right: 12px; bottom: 12px; display: flex; flex-direction: column; gap: 4px; }
.zoom span { width: 28px; height: 28px; border-radius: 6px; background: rgba(20,20,20,.85); color: #e6e6e6; display: flex; align-items: center; justify-content: center; font-size: 16px; }
.scale { position: absolute; left: 12px; bottom: 12px; background: rgba(20,20,20,.85); padding: 4px 8px; border-radius: 6px; font-size: 11px; }
.opts { position: absolute; left: 12px; top: 12px; display: flex; align-items: center; gap: 12px; background: rgba(28,28,28,.92); border: 1px solid #3a3a3a; border-radius: 8px; height: 36px; padding: 0 12px; }
.opts .lab { color: #9a9a9a; font-size: 12px; }
.right { position: absolute; top: 40px; right: 0; background: #232323; border-left: 1px solid #2f2f2f; overflow: hidden; }
.head { padding: 16px 16px 12px; border-bottom: 1px solid #2f2f2f; }
.head .name { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; } .head .kind { color: #8a8a8a; font-size: 12px; font-weight: 400; }
.head .acts { display: flex; gap: 8px; margin-top: 12px; }
.isec { border-bottom: 1px solid #2c2c2c; padding: 4px 0 8px; }
.isec .t { display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 16px; font-weight: 600; } .isec .t .more { margin-left: auto; color: #6fa8ee; font-weight: 500; font-size: 12px; }
.isec.closed { padding-bottom: 4px; } .isec .t .n { color: #8a8a8a; font-weight: 400; font-size: 12px; }
.f { display: grid; grid-template-columns: 88px 1fr; align-items: center; gap: 8px; padding: 4px 16px; }
.f .l { color: #9a9a9a; font-size: 12px; }
.val { height: 24px; border-radius: 5px; background: #1a1a1a; border: 1px solid #333; display: flex; align-items: center; gap: 8px; padding: 0 8px; }
.val .grow { flex: 1; } .swatch { width: 16px; height: 16px; border-radius: 3px; }
.slider { height: 4px; background: #3a3a3a; border-radius: 2px; position: relative; flex: 1; } .slider i { position: absolute; left: 0; top: 0; bottom: 0; background: #1473e6; border-radius: 2px; }
.slider b { position: absolute; top: -5px; width: 14px; height: 14px; border-radius: 50%; background: #fff; }
.note { color: #9a9a9a; font-size: 12px; padding: 2px 16px 4px; }
.time { position: absolute; left: 312px; bottom: 24px; background: #202020; border-top: 1px solid #333; }
.trow { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; }
.date { height: 28px; width: 150px; border-radius: 6px; background: #161616; border: 1px solid #3a3a3a; display: flex; align-items: center; padding: 0 10px; font-weight: 600; }
.strip { position: relative; height: 48px; margin: 0 12px; border-radius: 6px; background: #181818; overflow: hidden; }
.strip .yr { position: absolute; top: 4px; font-size: 11px; color: #8a8a8a; } .strip .tk { position: absolute; bottom: 6px; width: 3px; height: 16px; border-radius: 1px; }
.strip .now { position: absolute; top: 20px; bottom: 0; width: 2px; background: #e5484d; }
.status { position: absolute; left: 0; right: 0; bottom: 0; height: 24px; background: #1d1d1d; border-top: 1px solid #2f2f2f; display: flex; align-items: center; gap: 8px; padding: 0 12px; font-size: 12px; color: #a8a8a8; }
.status b { color: #e6e6e6; }
.recbar { display: flex; align-items: center; gap: 8px; height: 28px; padding: 0 10px; border-radius: 6px; background: #3a1d24; border: 1px solid #6b2b37; color: #ffd5da; }
.recbar .ev { height: 22px; border-radius: 4px; background: #1a1a1a; border: 1px solid #6b2b37; padding: 0 8px; display: flex; align-items: center; color: #fff; }
.lib .fold { display: flex; align-items: center; gap: 8px; height: 28px; padding: 0 12px 0 20px; color: #d6d6d6; }
.cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 4px 12px 12px; }
.card { height: 56px; border-radius: 8px; border: 1px solid #3a3a3a; background: #1c1c1c; display: flex; align-items: flex-end; padding: 6px 8px; font-size: 12px; position: relative; overflow: hidden; }
.card .pv { position: absolute; left: 8px; right: 8px; top: 8px; height: 24px; border-radius: 4px; }
.tabsw { display: flex; gap: 4px; } .tabsw span { padding: 0 10px; height: 26px; line-height: 26px; border-radius: 5px; color: #a8a8a8; font-weight: 600; font-size: 12px; } .tabsw span.on { background: #343434; color: #fff; }
.palette { position: absolute; left: 50%; top: 64px; transform: translateX(-50%); width: 640px; background: #262626; border: 1px solid #444; border-radius: 12px; box-shadow: 0 24px 60px rgba(0,0,0,.6); overflow: hidden; }
.palette .q { height: 52px; display: flex; align-items: center; gap: 12px; padding: 0 16px; font-size: 16px; border-bottom: 1px solid #383838; }
.palette .g { padding: 8px 16px 4px; font-size: 11px; color: #8a8a8a; font-weight: 600; letter-spacing: .04em; }
.palette .r { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 16px; } .palette .r.on { background: #24384f; }
.palette .r .k { margin-left: auto; color: #8a8a8a; font-size: 12px; }
'''

COUNTRIES = [('Abbasid Caliphate', '#3b8f6a', '1 city'), ('Anatolian beyliks', '#c98a4b', ''), ('Ayyubids', '#c9a14b', '3 cities'), ('Chagatai Khanate', '#4f9c6a', ''),
             ('Chobanids', '#b5675a', ''), ('Cilician Armenia', '#d65a5a', ''), ('Cumans and Kipchaks', '#c9a84b', '1 city'), ('Đại Việt', '#e0a030', '1 city'), ('Dali', '#b65ad6', ''),
             ('Delhi Sultanate', '#8a5ad6', '1 city'), ('Empire of Trebizond', '#e0b030', ''), ('Golden Horde', '#d6a63a', ''), ('Goryeo', '#3a9d8e', '1 city'),
             ('Grand Duchy of Lithuania', '#4fae8a', ''), ('Great Khanate', '#4a7bd6', ''), ('Ilkhanate', '#c0505a', ''), ('Jin dynasty', '#9a9a3a', '2 cities'),
             ('Khwarazmian Empire', '#a25ab0', '10 cities'), ('Mongol Empire', '#3a6fd6', '4 cities'), ('Southern Song', '#e07a3a', '5 cities')]

def top(focus):
    tabs = ''.join(f'<span class="{"on" if f == focus else ""}">{f}</span>' for f in ['Map Studio', 'History', 'Timeline', 'Looks', 'Presentation'])
    return f'''<div class="top"><div class="menus">{''.join(f'<span>{m}</span>' for m in ['File', 'Edit', 'View', 'Map', 'Events', 'Window', 'Help'])}</div>
      <div class="path"><span>The Mongol Empire</span>{ic('chev', 14)}<span class="mapchip"><b>The Earth</b>{ic('down', 14)}</span></div>
      <div class="focus">{tabs}</div><div class="spacer"></div>
      <div class="search">{ic('search')}Search everything<kbd>Ctrl K</kbd></div>
      <span class="iconbtn">{ic('undo', 18)}</span><span class="iconbtn">{ic('redo', 18)}</span>
      <span class="btn">{ic('export')}Export</span></div>'''

def tools(kind):
    sets = {'history': ['select', 'hand', None, 'brush', 'shape', 'pen', 'points', 'split', 'eraser', None, 'area', 'pin', None, 'fire', 'bolt'],
            'looks': ['select', 'hand', None, 'pen', 'shape', 'brush', 'text'], 'none': ['select', 'hand']}
    on = {'history': 'brush', 'looks': 'select', 'none': 'select'}[kind]
    return '<div class="tools">' + ''.join('<div class="sep"></div>' if t is None else f'<div class="t {"on" if t == on else ""}">{ic(t, 18)}</div>' for t in sets[kind]) + '</div>'

def contents(open_sec='Countries', h=1054, lib=False, events_open=False):
    if lib:
        styles = [('Empire', '#3a6fd6'), ('Kingdom', '#c9a14b'), ('Tribe', '#4f9c6a'), ('Republic', '#d65a5a'), ('Old map', '#b39b72'), ('Night', '#2a3550')]
        cards = ''.join(f'<div class="card"><div class="pv" style="background:linear-gradient(90deg,{c},{c}99);border:2px solid #111"></div>{n}</div>' for n, c in styles)
        folds = ''.join(f'<div class="fold">{ic("chev", 12)}{n}<span class="c" style="margin-left:auto;color:#8a8a8a;font-size:11px">{c}</span></div>' for n, c in [('Countries', 24), ('Borders', 18), ('Labels', 12), ('Graphics', 9), ('Transitions', 7), ('Saved by you', 3)])
        body = f'''<div class="sec">{ic('down', 12, 'chev')}Styles <span class="n">6</span><span class="add">{ic('plus')}</span></div><div class="cards">{cards}</div>
          <div class="sec">{ic('down', 12, 'chev')}Effects <span class="n">73</span></div><div class="lib">{folds}</div>
          <div class="sec">{ic('chev', 12, 'chev')}Kinds and types <span class="n">14</span></div><div class="sec">{ic('chev', 12, 'chev')}Label styles <span class="n">5</span></div>'''
        return f'<div class="left" style="height:{h}px"><div class="seg"><span>Contents</span><span class="on">Library</span></div><div class="filter">{ic("search", 14)}Filter the library</div>{body}</div>'
    rows = ''
    if open_sec == 'Countries':
        rows = ''.join(f'<div class="row {"on" if n == "Mongol Empire" else ""}"><span class="sw" style="background:{c}"></span>{n}<span class="c">{k}</span></div>' for n, c, k in COUNTRIES)
    secs = [('Countries', 31), ('Characters and cities', 40), ('Areas', 6), ('Events', 126), ('Layers', 4)]
    out = ''
    for n, k in secs:
        isopen = n == open_sec
        out += f'<div class="sec">{ic("down" if isopen else "chev", 12, "chev")}{n} <span class="n">{k}</span><span class="add">{ic("plus")}</span></div>'
        if isopen and n == 'Countries': out += rows
        if isopen and n == 'Events':
            groups = [('Genghis Khan', '#3a6fd6', 20), ('The western campaigns', '#d63a3a', 20), ('China and the east', '#e07a3a', 30), ('Four khanates', '#e0b030', 26), ('Timur', '#3a9d8e', 12), ('Travellers', '#9a7a4a', 8)]
            for g, c, m in groups:
                out += f'<div class="row" style="padding-left:24px">{ic("down" if g == "Genghis Khan" else "chev", 12)}<span class="sw" style="background:{c}"></span>{g}<span class="c">{m}</span></div>'
                if g == 'Genghis Khan':
                    for e in ['The Secret History', 'The destruction of Western Xia', 'Genghis Khan dies', 'Otrar falls', 'Bukhara and Samarkand', 'Jebe and Subutai pursue the shah']:
                        out += f'<div class="row {"on" if e == "Bukhara and Samarkand" else ""}" style="padding-left:52px">{e}</div>'
    return f'<div class="left" style="height:{h}px"><div class="seg"><span class="on">Contents</span><span>Library</span></div><div class="filter">{ic("search", 14)}Filter everything</div>{out}</div>'

def mapbox(x, y, w, h, opts='', small=False):
    sc = '' if small else '<div class="scale">1,000 km</div>'
    return f'''<div class="map" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background-image:url({MAP})">
      <div class="view"><span>Map</span><span class="on">Terrain</span><span>Globe</span></div>{opts}{sc}
      <div class="zoom"><span>+</span><span>−</span><span>{ic('eye', 14)}</span></div></div>'''

def strip(w, recording=False):
    years = ''.join(f'<span class="yr" style="left:{40 + i * (w - 80) / 10:.0f}px">{1180 + i * 22}</span>' for i in range(11))
    import random
    random.seed(4)
    ticks = ''.join(f'<span class="tk" style="left:{random.randint(100, w - 120)}px;background:{random.choice(["#d6a63a", "#5a8ad6", "#c0505a", "#3a9d8e"])}"></span>' for _ in range(70))
    now = f'<span class="now" style="left:{40 + (60 / 220) * (w - 80):.0f}px"></span>'
    return f'<div class="strip">{years}{ticks}{now}</div>'

def timebar(x, w, recording):
    rec = (f'''<span class="btn rec">■ Stop</span><span class="recbar"><span class="dot"></span>Recording into<span class="ev">The fall of Kiev</span>in<span class="ev">The western campaigns {ic('down', 12)}</span></span>'''
           if recording else f'<span class="btn"><span class="dot"></span>Record</span>')
    return f'''<div class="time" style="left:{x}px;width:{w}px;height:96px">
      <div class="trow">{rec}<span style="width:8px"></span><span class="iconbtn">{ic('first', 14)}</span><span class="iconbtn">{ic('play', 14)}</span><span class="iconbtn">{ic('last', 14)}</span>
      <span class="date">1 April 1240</span><span class="btn quiet sm">Compare</span><span class="spacer"></span><span class="btn quiet sm">▴ Timeline</span></div>{strip(w)}</div>'''

def inspector_country(w, h, looks_open=False):
    look_more = '''<div class="f"><span class="l">Fill</span><span class="val"><span class="swatch" style="background:#3a6fd6"></span>Its colour<span class="grow"></span>▾</span></div>
      <div class="f"><span class="l">Border style</span><span class="val">Solid<span class="grow"></span>▾</span></div>
      <div class="f"><span class="l">Label font</span><span class="val">Inter Semibold, 16<span class="grow"></span>▾</span></div>
      <div class="f"><span class="l">Effects</span><span class="val">Inner glow, Shadow<span class="grow"></span>+</span></div>
      <div class="f"><span class="l">Special borders</span><span class="val">None<span class="grow"></span>▾</span></div>
      <div class="note" style="padding-top:8px"><span class="btn sm">Save as a style</span> <span class="btn quiet sm">Give this look to…</span></div>''' if looks_open else '<div class="note">More: fill and pictures, effects, special borders, label design</div>'
    return f'''<div class="right" style="width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span class="swatch" style="background:#3a6fd6"></span>Mongol Empire <span class="kind">Country</span></div>
        <div class="acts"><span class="btn sm">{ic('brush', 14)}Draw land</span><span class="btn sm"><span class="dot"></span>New event</span><span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div></div>
      <div class="isec"><div class="t">{ic('down', 12)}When</div>
        <div class="f"><span class="l">From – to</span><span class="val">1206<span class="grow"></span>1368</span></div></div>
      <div class="isec"><div class="t">{ic('down', 12)}Land<span class="more">23 changes ›</span></div>
        <div class="note">On 1 April 1240: about 9.4 million km²</div></div>
      <div class="isec"><div class="t">{ic('down', 12)}Look<span class="more">{'Less' if looks_open else 'More'}</span></div>
        <div class="f"><span class="l">Style</span><span class="val">Empire<span class="grow"></span>▾</span></div>
        <div class="f"><span class="l">Colour</span><span class="val"><span class="swatch" style="background:#3a6fd6"></span>Blue<span class="grow"></span></span></div>
        <div class="f"><span class="l">Border</span><span class="val"><span class="slider"><i style="width:38%"></i><b style="left:34%"></b></span>1.5 px</span></div>
        <div class="f"><span class="l">Label</span><span class="val">Mongol Empire<span class="grow"></span></span></div>{look_more}</div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}Story <span class="n">12 events · 0 relationships</span></div></div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}Notes and pictures</div></div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}Used in <span class="n">3 shots · no map of its own</span></div></div></div>'''

def inspector_event(w, h):
    return f'''<div class="right" style="width:{w}px;height:{h}px">
      <div class="head"><div class="name"><span class="swatch" style="background:#d6503a"></span>Bukhara and Samarkand <span class="kind">Event</span></div>
        <div class="acts"><span class="btn sm"><span class="dot"></span>Record into it</span><span class="btn sm">Make a shot</span><span class="spacer"></span><span class="iconbtn">{ic('menu', 16)}</span></div></div>
      <div class="isec"><div class="t">{ic('down', 12)}When</div>
        <div class="f"><span class="l">Starts</span><span class="val">1 March 1220</span></div><div class="f"><span class="l">Ends</span><span class="val">1 April 1220</span></div></div>
      <div class="isec"><div class="t">{ic('down', 12)}Kind and group</div>
        <div class="f"><span class="l">Type</span><span class="val"><span class="swatch" style="background:#d6503a"></span>Conquest<span class="grow"></span>▾</span></div>
        <div class="f"><span class="l">Group</span><span class="val"><span class="swatch" style="background:#3a6fd6"></span>Genghis Khan<span class="grow"></span>▾</span></div></div>
      <div class="isec"><div class="t">{ic('down', 12)}What changes <span class="n">2</span></div>
        <div class="note">“Samarkand” takes its shape (15 March 1220)</div><div class="note">Khwarazmian Empire loses Transoxiana</div></div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}Who takes part <span class="n">nobody yet</span></div></div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}How it plays <span class="n">0.4 s per change</span></div></div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}Notes and pictures</div></div>
      <div class="isec closed"><div class="t">{ic('chev', 12)}Used in <span class="n">1 shot</span></div></div></div>'''

def status(text):
    return f'<div class="status">{text}<span class="spacer"></span>Messages</div>'

def page(body):
    return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>'

W, H = 1916, 1118
L, R = 312, 340
MW = W - L - R
# 1. History focus, during the job: recording, the brush in hand.
opts = f'''<div class="opts"><b>Territory brush</b><span class="lab">Gives land to</span><span class="val" style="height:26px"><span class="swatch" style="background:#3a6fd6"></span>Mongol Empire ▾</span>
  <span class="lab">Size</span><span class="slider" style="width:90px;flex:none"><i style="width:40%"></i><b style="left:36%"></b></span><span class="lab">Each stroke: a new change from this date ▾</span></div>'''
m1 = top('History') + tools('history') + contents(h=H - 64) + mapbox(L, 40, MW, H - 40 - 96 - 24, opts) + timebar(L, MW, True) + inspector_country(R, H - 64) + status('<b>Territory brush (B)</b> · drag over land to give it to the Mongol Empire · Enter: finish · Esc: cancel')
open(os.path.join(D, 'm1-history.html'), 'w').write(page(m1))
# 2. Timeline focus: the same frame, the time area pulled up to fill the middle.
TH = 640
tl = f'''<div class="time" style="left:{L}px;width:{MW}px;height:{TH}px">
  <div class="trow"><div class="tabsw"><span class="on">Tracks</span><span>Story line</span><span>Table</span><span>Outline</span></div><span style="width:16px"></span>
  <span class="btn"><span class="dot"></span>Record</span><span class="iconbtn">{ic('play', 14)}</span><span class="date">1 April 1220</span><span class="btn quiet sm">Compare</span>
  <span class="spacer"></span><span class="btn quiet sm">Fit</span><span class="btn quiet sm">▾ Timeline</span></div>
  <div style="position:absolute;left:12px;right:12px;top:44px;bottom:8px;border-radius:6px;background:#1a1a1a url({TRACKS}) left top/100% auto no-repeat"></div></div>'''
m2 = top('Timeline') + tools('none') + contents('Events', H - 64, events_open=True) + mapbox(L, 40, MW, H - 40 - TH - 24, '', True) + tl + inspector_event(R, H - 64) + status('<b>Timeline</b> · double-click empty time for a new event · drag a bar to move it')
open(os.path.join(D, 'm2-timeline.html'), 'w').write(page(m2))
# 3. Looks focus: the same frame, the Library at the left, the Look section open in full at the right.
R3 = 400
m3 = top('Looks') + tools('looks') + contents(h=H - 64, lib=True) + mapbox(L, 40, W - L - R3, H - 40 - 96 - 24) + timebar(L, W - L - R3, False) + inspector_country(R3, H - 64, True) + status('<b>Looks</b> · drag a style or an effect onto anything: the map, a row, this panel')
open(os.path.join(D, 'm3-looks.html'), 'w').write(page(m3))
# 4. Search everything, over the History focus.
pal = f'''<div class="palette"><div class="q">{ic('search', 18)}<span>mongol bor</span><span style="width:2px;height:20px;background:#fff"></span></div>
  <div class="g">THINGS</div><div class="r on"><span class="swatch" style="background:#3a6fd6"></span>Mongol Empire<span class="k">Country · its border</span></div>
  <div class="r"><span class="swatch" style="background:#d6503a"></span>The Mongols cross the border into Khwarazm<span class="k">Event · 1219</span></div>
  <div class="g">DO</div><div class="r">{ic('brush', 16)}Draw land for the Mongol Empire<span class="k">B</span></div>
  <div class="r">{ic('layers', 16)}Border width of all countries<span class="k">Map › Look</span></div>
  <div class="g">SETTINGS AND HELP</div><div class="r">{ic('search', 16)}Special borders: contested, disputed, front lines<span class="k">Help</span></div></div>'''
m4 = top('History') + tools('history') + contents(h=H - 64) + mapbox(L, 40, MW, H - 40 - 96 - 24) + timebar(L, MW, False) + inspector_country(R, H - 64) + '<div style="position:absolute;inset:0;background:rgba(0,0,0,.35)"></div>' + pal + status('Search: things, dates, what to do, settings and help, in one box')
open(os.path.join(D, 'm4-search.html'), 'w').write(page(m4))
print('written')
