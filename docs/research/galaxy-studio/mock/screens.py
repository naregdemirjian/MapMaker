# The Galaxy Studio mock-up screens, laid out as the plan describes (PLAN.md, section 2).
# Usage (in a scratch copy of docs/research/galaxy-studio, given as an absolute path):
#   python3 mock/icons.py <copy>/mock/icons.json
#   python3 mock/screens.py <copy> [<repo>/src/ui/styles.css]
#   node mock/shot.mjs <copy>/mock/2-shape.html <copy>/mock/2-shape.png 1916 1118 1
import sys, os, json
D = os.path.abspath(sys.argv[1])
M = os.path.join(D, 'mock')
IMG = os.path.join(M, 'img')
ICONS = json.load(open(os.path.join(M, 'icons.json')))
APP_CSS = sys.argv[2] if len(sys.argv) > 2 else '/home/user/MapMaker/src/ui/styles.css'
icon = lambda k: ICONS[k]

STEPS = ['Start', 'Shape', 'Arms', 'Stars and dust', 'Extras', 'Photograph', 'Map']
NOTE = "Mock-up · the galaxy is today's renderer · small pictures are sketches · nothing here is built yet"
PADLOCK = ('<svg class="padlock" viewBox="0 0 12 14" width="11" height="13"><rect x="1.5" y="6" width="9" height="7" rx="1.2" '
           'fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 6 V4.2 a2.5 2.5 0 0 1 5 0 V6" fill="none" '
           'stroke="currentColor" stroke-width="1.3"/></svg>')
NGC1300 = ('real-ngc1300.jpg', 'NGC 1300', 'NASA, ESA, and the Hubble Heritage Team (STScI/AURA)')

def page(name, body, note=NOTE, extra=''):
    html = f'''<!doctype html><html><head><meta charset="utf-8"><title>Galaxy Studio mock-up</title>
<link rel="stylesheet" href="file://{APP_CSS}"><link rel="stylesheet" href="file://{M}/gs.css">
<style>.studio {{ grid-template-columns: 340px 1fr 300px; }}</style></head>
<body><div class="studio">{body}</div>{extra}<div class="gs-mock">{note}</div></body></html>'''
    open(os.path.join(M, name + '.html'), 'w').write(html)

def head(save_open=False):
    s = ' class="on"' if save_open else ''
    return f'''<div class="studio-head">
  <h2>Galaxy Studio <span class="gs-badge">Beta ?</span></h2><input class="name" value="The Veil of Aurin" />
  <button title="Undo (Ctrl+Z)">↶</button><button title="Redo (Ctrl+Y)">↷</button><button>History ▾</button>
  <button>Starting points ▾</button>
  <div class="grow"></div>
  <button{s}>Save as a picture…</button>
  <button class="primary">Use this galaxy for a new map</button><button class="close" aria-label="Close">×</button>
</div>'''

def steps(active, hand=(), locked=(), panel=''):
    b = ''
    for i, n in enumerate(STEPS, 1):
        on = ' class="on"' if i == active else ''
        h = ''
        if i in locked:
            h = f'<span class="hand" title="Holds locked settings">{PADLOCK}</span>'
        elif i in hand:
            h = '<span class="hand" title="Holds settings you set">●</span>'
        b += f'<button{on}><span class="n">{i}</span>{n}{h}</button>'
    find = '<input placeholder="Find a setting" style="margin-top:6px" />'
    return f'<div class="studio-steps">{b}{find}<div class="studio-controls">{panel}</div></div>'

def track(pos, band=None, tick=None, past=(0, 100), tips=()):
    """A dial's track: the pale band where real galaxies of this kind lie, hatched zones past nature,
    a tick where the studio would put it, tipping marks, and the thumb."""
    b = f'<div class="band" style="left:{band[0]}%;width:{band[1] - band[0]}%"></div>' if band else ''
    h = ''
    if past[0] > 0:
        h += f'<div class="past" style="left:0;width:{past[0]}%"></div>'
    if past[1] < 100:
        h += f'<div class="past" style="left:{past[1]}%;width:{100 - past[1]}%"></div>'
    t = f'<div class="tick" style="left:{tick}%"></div>' if tick is not None else ''
    tp = ''.join(f'<div class="tip" style="left:{x}%"></div>' for x, _ in tips)
    return f'<div class="gs-track">{b}{h}<div class="fill" style="width:{pos}%"></div>{t}{tp}<div class="thumb" style="left:{pos}%"></div></div>'

def dial(label, value, pos, ends, icons=None, hand=False, grey=None, dim=False, band=None, tick=None,
         past=(0, 100), stops=None, lock=False, tips=(), locked=False):
    cls = 'gs-dial' + (' dim' if dim else '') + (' hover' if lock else '') + (' locked' if locked else '')
    tr = track(pos, band, tick, past, tips) if pos is not None else ''
    trk = (f'<div class="track">{icon(icons[0])}{tr}{icon(icons[1])}</div>' if icons
           else f'<div class="track" style="grid-template-columns:1fr">{tr}</div>' if tr else '')
    st = ''
    if stops:
        st = ('<div class="gs-stops">' + ''.join(f'<span{" class=on" if i == stops[1] else ""}>{icon(k)}<i>{w}</i></span>'
                                                  for i, (k, w) in enumerate(stops[0])) + '</div>')
    tipnote = ''.join(f'<div class="tipnote">▼ {w}</div>' for _, w in tips)
    if grey is None:
        grey = 'set by hand ↺' if hand else 'worked out'
    lk = f'<span class="lock" title="Lock it: Surprise me, variations, Shuffle and starting points leave it alone">{PADLOCK}</span>'
    e = f'<div class="ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>' if ends else ''
    return (f'<div class="{cls}"><span class="label">{label} <span class="val">· {value}</span></span>{lk}{trk}'
            f'{e}{st}{tipnote}<div class="grey">{grey}</div></div>')

def more(n):
    return f'<div class="gs-finer"><div class="head"><span>More settings: {n} ▸</span><span></span></div></div>'

def stepbuttons():
    return ('<div class="gs-row" style="margin-top:10px"><button>⟳ Shuffle this step</button><button>Lock this step</button>'
            '<button>Back to worked out</button></div>')

def viewbar(active='Tilted', status='', before=True):
    vs = ''.join(f'<button{" class=on" if v == active else ""}>{v}</button>'
                 for v in ['From above', 'Tilted', 'From the side', 'Close in', 'Whole system'])
    b = '<button title="Hold it (or B) to see the picture before your last change">Before ▾</button>' if before else ''
    return f'''<div class="gs-viewbar">{vs}<span class="sep"></span>
  {b}
  <button title="The picture at the size of your map">⛶ Whole screen</button>
  <span class="grow"></span><span class="studio-status">{status}</span></div>'''

VARS = [('t2-2arm-open', 'more open'), ('t1-2arm-tight-bar', 'tighter'), ('t3-6arm', 'more arms'),
        ('t5-8arm-open-bar', 'fleecier'), ('t6-4arm-4deg', 'calmer'), ('t4-1arm', 'one arm')]

def under(show_vars=True, kept=0):
    k = f'<br><span style="font-size:10.5px;color:var(--muted)">keeps {kept} locked</span>' if kept else ''
    sm = f'<button style="height:80px;width:92px">Surprise me ▾{k}</button>'
    if not show_vars:
        return f'<div class="gs-variations">{sm}</div>'
    v = ''.join(f'<div style="text-align:center"><div class="gs-variation"><img src="file://{IMG}/var-{n}.jpg"></div>'
                f'<div class="muted" style="font-size:11px">{w}</div></div>' for n, w in VARS)
    return f'''<div class="gs-variations">{sm}{v}
  <div style="margin-left:10px;font-size:12px;color:var(--muted)">How different<br><input type="range" value="30" style="width:120px"><br>
  <span style="font-size:10.5px">a little ↔ a lot</span></div></div>'''

def main(img, over='', active='Tilted', status='', show_vars=True, progress=None,
         hint='Drag to turn · wheel to zoom · click: what is this?', kept=0):
    bar = f'<div class="gs-progress"><div style="width:{progress}%"></div></div>' if progress is not None else ''
    return f'''<div class="studio-main">{viewbar(active, status, show_vars)}
  <div class="gs-picture"><img class="main" src="file://{IMG}/{img}">{over}{bar}<span class="hint">{hint}</span></div>
  {under(show_vars, kept)}</div>'''

def side(about, kind='Yours: a barred spiral · <b>common</b>', real=NGC1300,
         figures='About 110,000 light-years across · about 90 billion stars · about 3 new suns a year', snaps=True):
    k = ''
    if snaps:
        thumbs = ''.join(f'<div class="gs-variation" style="width:88px;height:56px"><img src="file://{IMG}/var-{n}.jpg"></div>'
                         for n, _ in VARS[:3])
        k = (f'<h3 style="margin-top:14px;display:flex;justify-content:space-between;align-items:center">Snapshots '
             f'<button class="small">+ Snapshot</button></h3><div style="display:flex;gap:6px">{thumbs}</div>')
    items = ''.join(f'<li>{x}</li>' for x in about)
    return f'''<div class="studio-side">
  <h3>What it is</h3>
  <div class="muted" style="font-size:11.5px;margin:-2px 0 4px">A real galaxy like yours (Hubble photograph)</div>
  <div class="gs-real" style="margin-top:0"><img src="file://{IMG}/{real[0]}">
  <div class="cap"><b style="color:var(--text)">{real[1]}</b> · {real[2]} · <a>beside yours</a></div></div>
  <div style="font-size:12.5px;margin-top:6px">{kind}</div>
  <div class="muted" style="font-size:12px;margin-top:3px">{figures}</div>
  <h3 style="margin-top:14px">About this</h3><ol class="gs-about">{items}</ol>{k}
</div>'''

# ---- Screen 1: the first visit, Start --------------------------------------------------------------------------
GROUPS = [('Spirals', [('milkyway', 'Like the Milky Way'), ('grand', 'Two bold arms'), ('many', 'Many arms'), ('barred', 'Barred'),
                       ('bigmiddle', 'Big middle'), ('edgeon', 'Thin, side on'), ('fluffy', 'Fleecy'), ('sombrero', 'Sombrero')]),
          ('Smooth', [('round', 'Smooth, round'), ('smooth', 'Lens-shaped'), ('ghost', 'Soft giant')]),
          ('Rings', [('ring', 'Ring round a core'), ('collision', 'Collision ring'), ('polar', 'Across the poles')]),
          ('Lively', [('irregular', 'Ragged dwarf'), ('starburst', 'Starburst'), ('bcd', 'Blue compact')]),
          ('Faint', [('faintdwarf', 'Faint dwarf'), ('faintwide', 'Faint and wide'), ('ghostgiant', 'Ghostly giant')]),
          ('Together <span class="gs-badge">Beta ?</span>', [('pair', 'Colliding pair'), ('mice', 'Tails'), ('tadpole', 'Long tail'),
                                                             ('merger', 'Merging'), ('jellyfish', 'Stripped')]),
          ('Beyond nature', [('square', 'Square spiral'), ('ringring', 'Ring in a ring'), ('bothways', 'Arms both ways'),
                             ('emerald', 'Emerald, violet'), ('three', 'Three dancing')])]

def start_screen():
    g = ''
    for name, tiles in GROUPS:
        t = ''.join(f'<div class="gs-tile sm{" on" if k == "barred" else ""}">{icon(k)}<span>{n}</span></div>' for k, n in tiles)
        g += f'<div class="gs-group">{name}</div><div class="gs-tiles sm">{t}</div>'
    g += '<div class="gs-group">Yours</div><div class="gs-row" style="margin:2px 0"><button>Where you left off</button><button>My galaxies</button></div>'
    panel = f'''<div class="gs-section" style="margin-top:0">{g}</div>'''
    about = ['<b>Barred</b>: a bar of old stars across the middle, two arms from its ends, dust lanes along it.',
             'Hover a picture to see it here; click to start from it; what you locked stays.',
             'Next, <b>2 Shape</b> changes its kind, bar, middle and size.']
    page('1-start', head() + steps(1, (), (), panel) + main('main-tilt.jpg', show_vars=False, status='Like NGC 1300 · drawn')
         + side(about, snaps=False), note=NOTE + ' · a start appears once its build step can draw it')

# ---- Screen 2: Shape, with one setting set by hand -------------------------------------------------------------
KIND_STOPS = [('round', 'round'), ('smooth', 'lens'), ('bigmiddle', 'big middle'), ('milkyway', 'middle, arms'),
              ('many', 'open'), ('fluffy', 'loose'), ('lopsided', 'lop-sided'), ('irregular', 'ragged')]

def shape_screen():
    panel = '<div class="gs-section"><h4>What shape is it?</h4>'
    panel += dial('Kind of galaxy', 'small middle, open arms', None, None, stops=(KIND_STOPS, 3), grey='from the starting point: Barred')
    panel += dial('Bar', 'strong', 82, ('none', 'strong'), ('grand', 'barred'), hand=True, band=(0, 80), tick=55, past=(0, 88),
                  grey='set by hand · worked out it would be medium ↺', lock=True,
                  tips=((45, 'from here the arms start at its ends'),))
    panel += dial('The middle', '20 % of the light', 22, ('small', 'all of it'), ('grand', 'round'), band=(10, 40), tick=22,
                  grey='worked out from the kind')
    panel += dial('Size', '110,000 light-years', 50, ('dwarf', 'giant'), ('dwarf', 'many'), band=(30, 72), past=(12, 88),
                  grey='locked · Surprise me, variations and starts leave it alone', locked=True)
    panel += '</div>' + more(17) + stepbuttons()
    about = ['You moved: <b>Bar → strong</b>.',
             'With it: the arms start at its ends <span class="arrow">→</span> <b>2 arms</b>; dust lanes along it; from the side the middle looks <b>boxy</b>.',
             'Yours, unchanged: <b>winding 25°</b>.',
             'Bars often have a ring at their ends: <a>add one in Extras</a>.',
             'Look <a>From the side</a> for the boxy middle.']
    page('2-shape', head() + steps(2, (2,), (), panel) + main('main-tilt.jpg', status='Sharpening (about a minute here)', progress=35, kept=1)
         + side(about))

# ---- Screen 3: Extras, with a ring being edited ---------------------------------------------------------------
def extras_screen():
    adds = ''.join(f'<div class="gs-tile sm">{icon(k)}<span>{n}</span></div>' for k, n in
                   [('ring', 'Ring'), ('pair', 'Neighbour β'), ('jellyfish', 'Swept by gas β'), ('shells', 'Leftovers'),
                    ('starburst', 'Jets and wind'), ('dwarf', 'Little galaxies'), ('irregular', 'Your touches')])
    ring = f'''<div class="gs-card"><div class="top">{icon('ring')}<b>Ring</b><span class="muted" style="font-size:11.5px">at the bar's ends</span><span class="x">×</span></div>
  {dial('Where', "inner, at the bar's ends", 45, ('nuclear', 'outer'), hand=True, band=(5, 95), tick=45,
        grey='set by hand · rings here are about as wide as the bar ↺')}
  {dial('Tilt', 'flat', 4, ('flat', 'across the poles'), grey='worked out')}
  {dial('Its light', 'faint', 30, ('faint', 'bright'), band=(10, 60), tick=30, past=(0, 80), grey='worked out from the bar')}
  {more(8)}</div>'''
    nb = f'''<div class="gs-card folded"><div class="top">{icon('pair')}<b>Neighbour galaxy</b><span class="gs-badge">Beta ?</span><span class="muted" style="font-size:11.5px">a dwarf, just passed</span><span class="x">▸</span></div></div>'''
    sug = f'''<div class="gs-card suggested"><div class="top">{icon('dwarf')}<b>Little galaxies</b><span class="muted" style="font-size:11.5px">a galaxy this size usually has a few</span><span class="x"><a>Add</a></span></div></div>'''
    panel = f'''<div class="gs-section"><h4>Anything else?</h4><div class="gs-tiles sm">{adds}</div>
  <div class="gs-cards">{ring}{nb}{sug}</div></div>'''
    over = '''<svg class="over" viewBox="0 0 1000 640" preserveAspectRatio="none">
  <ellipse cx="505" cy="318" rx="215" ry="128" transform="rotate(-8 505 318)" fill="none" stroke="#ffd166" stroke-width="2.2" stroke-dasharray="9 7"/>
  <text x="700" y="205" fill="#ffd166" font-size="17" font-family="sans-serif">the ring, while its drawing is made</text>
  <circle cx="870" cy="120" r="24" fill="none" stroke="#5ea3f0" stroke-width="2" stroke-dasharray="6 5"/>
  <text x="745" y="84" fill="#5ea3f0" font-size="16" font-family="sans-serif">the neighbour (placed from above)</text></svg>'''
    about = ['You added: <b>a ring</b>, worked out to sit at the bar\'s ends.',
             'With it: the arms start evenly round it.',
             'Yours, unchanged: <b>Bar, strong</b>.',
             'The neighbour, just passed <span class="arrow">→</span> <b>bolder two arms</b>, a faint tail, a little more star birth.']
    page('3-extras', head() + steps(5, (2, 5), (), panel)
         + main('main-tilt.jpg', over, status='Making the ring\'s drawing (seconds, once)', progress=60, kept=1) + side(about),
         note="Mock-up · new parts are drawn as outlines: today's renderer cannot draw them · times are examples")

# ---- Screen 4: Photograph, with the Save sheet open ------------------------------------------------------------
def photo_screen():
    cams = ''.join(f'<div class="gs-tile sm{" on" if k == "hubble" else ""}"><img src="file://{IMG}/cam-{k}.jpg"><span>{n}</span></div>'
                   for k, n in [('hubble', 'Hubble-like'), ('eye', 'Natural colour'), ('webb', 'Webb-like'),
                                ('ground', 'Big ground telescope'), ('amateur', 'Amateur'), ('plate', 'Old plate'),
                                ('negative', 'Atlas print')])
    panel = f'''<div class="gs-section"><h4>How is it photographed?</h4>
  <div style="font-size:12.5px;margin:4px 0">Camera <span class="muted">· Hubble-like</span></div><div class="gs-tiles sm cams">{cams}</div>
  <div class="grey" style="font-size:10.5px;color:var(--muted2);margin:2px 0 8px">Six only re-colour the same picture, at once; Webb-like draws it again (seconds)</div>
  {dial('Brightness', '× 1.0', 50, ('darker', 'brighter'), grey='worked out: the automatic exposure')}
  {dial('Spikes', 'four, as Hubble', 55, ('none', 'strong'), grey='worked out from the camera')}
  {more(11)}</div>'''
    over = '''<svg class="over" viewBox="0 0 1000 640" preserveAspectRatio="none">
   <rect x="47" y="40" width="905" height="560" fill="none" stroke="#e8e8e8" stroke-width="1.6" stroke-dasharray="10 6"/>
  <text x="52" y="32" fill="#e8e8e8" font-size="15" font-family="sans-serif">Poster A2, wide: what will be saved</text></svg>'''
    sheet = '''<div class="gs-sheet"><b>Save as a picture</b>
  <div class="gs-sizes">
    <label><input type="radio" name="s"> The map's size, 1,916 × 1,118 · about 5½ minutes · 10 MB</label>
    <label class="on"><input type="radio" name="s" checked> Poster A2 · 9–20 hours without a graphics card · 0.1–0.2 GB</label>
    <label class="warn"><input type="radio" name="s"> Poster A0 · 35–80 hours without a graphics card · 0.4–0.8 GB · longer than a working day</label>
    <label><input type="radio" name="s"> Zoomable picture, or your own size…</label>
  </div>
  <div class="gs-row"><select><option>Good</option></select><select><option>Wide</option></select>
  <select><option>PNG</option></select><select><option>Sky behind</option></select></div>
  <label class="check"><input type="checkbox" checked> For printing and editing (larger file)</label>
  <label class="check"><input type="checkbox"> Also give the map this photograph</label>
  <div class="est">Times and sizes are estimates until your computer is timed. The job goes on if the studio closes; it has Stop and Resume.</div>
  <div class="gs-row"><button>Check the detail · 2–4½ minutes</button><span class="grow"></span><button class="primary">Save…</button></div></div>'''
    about = ['Camera: <b>Hubble-like</b>, the first choice.',
             'With it: four spikes on bright stars, sharp detail, natural colour, a little camera grain in the dark sky.',
             'Yours, unchanged: <b>Bar, strong</b>; <b>the ring</b>.',
             'Changing the camera never moves the galaxy: the six other cameras only re-colour the same picture, at once; Webb-like draws it again (seconds).']
    page('4-photograph', head(True) + steps(6, (2, 5), (), panel) + main('main-tilt.jpg', over, status='Ready', kept=1) + side(about),
         note="Mock-up · the camera pictures are rough sketches made by recolouring today's render · times are estimates",
         extra=sheet)

if __name__ == '__main__':
    start_screen(); shape_screen(); extras_screen(); photo_screen()
    print('written')
