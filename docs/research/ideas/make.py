# Ideas and the plan (D660): pictures of a design, nothing built.
# python3 docs/research/ideas/make.py <out> ; then DSF=2 node docs/research/workflow/mock/shoot.cjs <out> ideas-1-capture ...
#
# One idea carries the design: an idea is pencil, an event is ink. An idea needs only its words and changes nothing;
# a time, a place, a chapter are all optional and may be loose ("after the ceasefire", "the 2030s", "here").
# Ideas are noted from any room in seconds (Ctrl+I), set out on the Plan (the story as columns, one a chapter, its
# events and ideas in order), shown in pencil on the timeline and the map, and made into events when the user wants.
import os, sys, re, html

HERE_I = os.path.dirname(os.path.abspath(__file__))
T2 = os.path.abspath(os.path.join(HERE_I, '..', 'timeline', 'second', 'make.py'))
_src = open(T2).read()
_g = {'__file__': T2, '__name__': 'second'}
exec(compile(_src[:_src.index("if __name__ == '__main__':")], T2, 'exec'), _g)
for _k, _v in _g.items():
    if not _k.startswith('__'): globals()[_k] = _v
# History as the workflow plan drew it (D656), for the first picture
M2 = os.path.abspath(os.path.join(HERE_I, '..', 'workflow', 'mock2', 'make.py'))
_m2 = open(M2).read()
_h = dict(_g)
exec(compile(_m2[_m2.index('# ---------------------------------------------------------------- 1. History'):_m2.index('# ---------------------------------------------------------------- 2. Timeline')], M2, 'exec'), _h)
esc3 = html.escape

def svg(path, size=14, color='currentColor', sw=1.7):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" style="flex:none">{path}</svg>')
BULB = '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V17h5.2v-1.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'
BOX = '<rect x="4" y="4" width="16" height="16" rx="3.5"/>'
QM = '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><path d="M12 17h.01"/>'
PENCIL = '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z"/><path d="M13.5 6.5l3 3"/>'
CLOCK = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
PIN = '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'
LINK = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>'
CHAP = '<circle cx="12" cy="12" r="5"/>'
KIND = {'idea': (BULB, '#e8c35a', 'Idea'), 'todo': (BOX, '#8fb8ff', 'To do'), 'question': (QM, '#c3a6f3', 'Question')}
def kicon(kind, size=15): return svg(KIND[kind][0], size, KIND[kind][1], 1.8)

IDEA_CSS = '''
.ideabtn { height: 28px; padding: 0 9px 0 10px; border-radius: 7px; background: #2a2c31; color: #ececec; display: inline-flex; align-items: center; gap: 7px; font-size: 13px; margin-left: 8px; white-space: nowrap; }
.ideabtn kbd, .cap kbd, .capline kbd { font: 11px Inter, sans-serif; color: #8b9098; border: 1px solid #3a3d44; border-radius: 4px; padding: 0 5px; margin-left: 4px; }
.ideabtn .cnt { background: #e8c35a; color: #1c1a12; border-radius: 8px; padding: 0 6px; font-size: 11px; font-weight: 700; }
.cap { position: absolute; background: #202125; border: 1px solid #3c3f46; border-radius: 12px; box-shadow: 0 18px 50px rgba(0,0,0,.62); padding: 14px 16px 12px; z-index: 5; }
.cap .in { display: flex; align-items: center; gap: 10px; height: 46px; border: 1.5px solid #4a78d2; border-radius: 9px; padding: 0 12px; background: #17181b; font-size: 16px; color: #f2f2f2; font-style: italic; }
.caret { display: inline-block; width: 1.6px; height: 19px; background: #9ec1ff; margin-left: 1px; vertical-align: -3px; }
.chips2 { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.chip2 { display: inline-flex; align-items: center; gap: 6px; height: 27px; padding: 0 10px; border-radius: 14px; background: #2b2e35; color: #dadde2; font-size: 12.5px; white-space: nowrap; }
.chip2 .x { color: #737881; margin-left: 2px; font-size: 13px; }
.chip2 .g { color: #8b9098; }
.chip2.k { background: #39321d; color: #f0d68a; }
.chip2.add { background: transparent; border: 1px dashed #4a4e56; color: #9ea3ab; }
.cap .like { margin-top: 10px; padding: 8px 10px; border-radius: 8px; background: #191a1d; color: #a9adb5; font-size: 12.5px; display: flex; gap: 8px; align-items: center; }
.cap .like b { color: #e3e5e8; font-weight: 600; }
.cap .keys { margin-top: 9px; color: #80858e; font-size: 12px; display: flex; gap: 16px; }
.cap .keys b { color: #c9ccd2; font-weight: 600; }
.note { background: #1d1e22 !important; color: #eceef1 !important; border: 1.4px dashed #6a6e77; font-style: italic; box-shadow: 0 6px 16px rgba(0,0,0,.5) !important; }
.note .by { color: #9ea3ab !important; font-style: normal; }
.icard { position: relative; background: #1d1e22; border: 1.4px dashed #5f636c; border-radius: 9px; padding: 9px 12px; margin-bottom: 8px; }
.icard::after { content: ''; position: absolute; right: -1.4px; top: -1.4px; width: 13px; height: 13px; background: linear-gradient(225deg, #16171a 50%, #4a4e56 50%); border-bottom-left-radius: 3px; }
.icard .w { font-style: italic; color: #eceef1; font-size: 13.5px; line-height: 1.38; display: flex; gap: 8px; }
.icard .w svg { margin-top: 2px; }
.icard .w .st { color: #e8b64c; font-style: normal; }
.icard .meta { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; padding-left: 23px; }
.icard .m { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; color: #a3a8b0; background: #27292e; border-radius: 9px; padding: 1px 7px 1px 6px; white-space: nowrap; }
.icard.new::before { content: ''; position: absolute; left: -5px; top: 12px; width: 9px; height: 9px; border-radius: 50%; background: #4a8dff; box-shadow: 0 0 0 2.5px #16171a; }
.icard.on { border: 1.6px solid #9ec1ff; box-shadow: 0 0 0 3px #9ec1ff26; }
.erow { display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 5px 10px; border-radius: 7px; background: #25272c; margin-bottom: 8px; font-size: 12.5px; color: #e9eaec; }
.erow .dt { color: #8f949c; font-size: 11.5px; white-space: nowrap; margin-left: auto; }
.erow .nm { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.erow .st { color: #e8b64c; }
.divl { color: #7d828b; font-size: 11.5px; margin: 10px 2px 7px; display: flex; align-items: center; gap: 8px; }
.divl::after { content: ''; flex: 1; border-top: 1px dashed #3a3d44; }
.col { position: absolute; }
.colh { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 2px; font-weight: 600; color: #eef0f2; font-size: 14px; white-space: nowrap; }
.colh .n { color: #8b9098; font-weight: 400; font-size: 12px; }
.colh .more { margin-left: auto; color: #737881; display: flex; }
.colh .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
.colempty { border: 1.4px dashed #3a3d44; border-radius: 10px; color: #7d828b; font-size: 12.5px; padding: 16px 14px; line-height: 1.5; text-align: center; }
.addcol { position: absolute; border: 1.4px dashed #3a3d44; border-radius: 10px; color: #8b9098; font-size: 13px; display: flex; align-items: center; justify-content: center; gap: 6px; }
.fade { position: absolute; height: 64px; background: linear-gradient(rgba(22,23,26,0), #16171a 78%); color: #8b9098; font-size: 12px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 6px; }
.filt { position: absolute; display: flex; gap: 6px; align-items: center; white-space: nowrap; }
.fchip { height: 28px; padding: 0 11px; border-radius: 14px; background: #24262b; color: #c9ccd2; font-size: 12.5px; display: inline-flex; align-items: center; gap: 6px; }
.fchip.on { background: #2f4a7a; color: #fff; }
.fchip .c { color: #8b9098; } .fchip.on .c { color: #cfe0ff; }
.fsep { width: 1px; height: 20px; background: #34373e; margin: 0 6px; }
.flab { color: #8b9098; font-size: 12.5px; }
.capline { position: absolute; height: 40px; border: 1px solid #34373e; border-radius: 9px; background: #1b1c1f; display: flex; align-items: center; gap: 10px; padding: 0 12px; color: #858a93; font-size: 14px; white-space: nowrap; }
.capline.focus { border: 1.5px solid #4a78d2; color: #f2f2f2; background: #17181b; font-style: italic; }
.capline .r { margin-left: auto; font-style: normal; color: #737881; font-size: 12px; }
.premise { position: absolute; font-size: 13px; color: #8b9098; white-space: nowrap; display: flex; align-items: center; gap: 7px; }
.premise b { color: #e8e8e8; font-weight: 500; font-style: italic; }
.insp3 { position: absolute; top: 40px; bottom: 24px; background: #1b1c20; border-left: 1px solid #2b2c31; overflow: hidden; font-size: 13px; color: #d9dce1; }
.insp3 .ix-sec { padding: 12px 18px; border-bottom: 1px solid #2a2b30; }
.insp3 .ix-lab { font-size: 11px; letter-spacing: .5px; text-transform: uppercase; color: #8b9098; margin-bottom: 8px; font-weight: 600; display: flex; align-items: center; }
.insp3 .ix-lab .r { margin-left: auto; text-transform: none; letter-spacing: 0; color: #9ec1ff; font-weight: 500; font-size: 12px; }
.insp3 .ix-title { font-size: 19px; font-style: italic; color: #f4f5f7; line-height: 1.3; font-weight: 500; }
.insp3 .ix-txt { color: #b9bdc4; line-height: 1.45; margin-top: 8px; }
.insp3 .ix-row { display: flex; align-items: center; gap: 8px; margin-top: 7px; flex-wrap: wrap; }
.insp3 .ix-kv { display: grid; grid-template-columns: 74px 1fr; row-gap: 9px; align-items: center; }
.insp3 .ix-kv .ix-k { color: #8b9098; font-size: 12.5px; }
.btnp { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 34px; padding: 0 14px; border-radius: 8px; background: #2f6fe0; color: #fff; font-weight: 600; font-size: 13px; }
.btns { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 34px; padding: 0 12px; border-radius: 8px; background: #2a2c31; color: #e6e6e6; font-size: 13px; }
.menu3 { position: absolute; background: #222327; border: 1px solid #3a3d44; border-radius: 10px; box-shadow: 0 14px 40px rgba(0,0,0,.6); padding: 6px 0; font-size: 13px; z-index: 6; }
.menu3 .hd { padding: 6px 14px 8px; color: #8b9098; font-size: 12px; }
.menu3 .it { padding: 7px 14px; display: flex; gap: 10px; align-items: center; color: #e3e5e8; white-space: nowrap; }
.menu3 .it.on { background: #2b3446; }
.menu3 .it .s { color: #8b9098; font-size: 12px; margin-left: auto; padding-left: 14px; }
.menu3 hr { border: 0; border-top: 1px solid #33353b; margin: 5px 0; }
.tipbox { position: absolute; background: #1c2433; border: 1px solid #33496f; color: #dbe5f7; border-radius: 12px; padding: 16px 18px; font-size: 13px; line-height: 1.5; }
.tipbox h3 { margin: 0 0 10px; font-size: 15px; color: #fff; }
.tipbox .st { display: flex; gap: 10px; margin-bottom: 10px; }
.tipbox .st b.n { background: #3a5f9f; color: #fff; border-radius: 50%; min-width: 20px; height: 20px; font-size: 11.5px; display: inline-flex; align-items: center; justify-content: center; margin-top: 1px; }
.pnote { position: absolute; background: #1d1e22; border: 1.3px dashed #63676f; border-radius: 8px; padding: 0 9px 0 7px; height: 26px; font-style: italic; font-size: 12.5px; color: #e3e5e8; white-space: nowrap; display: flex; gap: 6px; align-items: center; overflow: hidden; }
.pnote.go { border: 1.4px solid #9ec1ff; }
.pcount { position: absolute; height: 20px; border-radius: 10px; background: #2b2e35; color: #b4b9c1; font-size: 11.5px; font-weight: 600; padding: 0 8px; display: flex; align-items: center; gap: 4px; }
.fromidea { position: absolute; background: #1c2433; border: 1px solid #33496f; color: #cfdcf3; border-radius: 9px; padding: 7px 11px; font-size: 12.5px; white-space: nowrap; display: flex; gap: 8px; align-items: center; z-index: 4; }
.lanelab { position: absolute; font-size: 12px; color: #8b9098; display: flex; gap: 6px; align-items: center; font-style: italic; }
.welcome2 { position: absolute; }
'''
def pagei(body, css): return f'<!doctype html><html><head><meta charset="utf-8"><style>{css}{IDEA_CSS}</style></head><body>{body}</body></html>'
def outi(name, body, css=None): open(os.path.join(OUT, name + '.html'), 'w').write(pagei(body, CSS3 if css is None else css))

def with_idea_button(body, count=4):
    btn = f'<span class="ideabtn">{svg(BULB, 15, "#e8c35a", 1.8)}Idea<span class="cnt">{count}</span><kbd>Ctrl I</kbd></span>'
    return body.replace('Find anything<kbd>Ctrl K</kbd></div>', 'Find anything<kbd>Ctrl K</kbd></div>' + btn, 1)

def toolbar_i(x0, x1, date, crumbs, arr='Plan', find='Find'):
    cr = ''
    for i, (t, sub) in enumerate(crumbs):
        cr += f'<b>{esc3(t)}</b>' + (f'<span>{sub}</span>' if sub else '')
    seg = ''.join(f'<span class="{"on" if a == arr else ""}">{a}</span>' for a in ('Story', 'List', 'Plan'))
    return (f'<div class="tb" style="left:{x0}px;width:{x1 - x0}px">'
            f'<span class="ib">{ic("first", 15)}</span><span class="ib play">{ic("play", 15)}</span><span class="ib">{ic("last", 15)}</span>'
            f'<span class="datepill">{ic("clock", 14)}{date}</span><div class="crumbs2">{cr}</div><div style="flex:1"></div>'
            f'<div class="seg3">{seg}</div><div class="find2">{ic("search", 14)}{find}<kbd>Ctrl F</kbd></div>'
            f'<span class="btns" style="height:30px;background:#39321d;color:#f0d68a">{svg(BULB, 14, "#e8c35a", 1.8)}Idea</span>'
            f'<span class="addbtn">{ic("plus", 14)}Event</span><span class="ib">{ic("menu", 16)}</span></div>')

def frame_plan(project, mapimg, mapdate, inner_html, toolbar_html, status_left, right_x=W, insp='', pops='', count=4):
    return with_idea_button(top2(project), count) + (
        f'<div class="cmap"><img src="{mapimg}"><span class="when">{mapdate}</span><span class="grow">{ic("map", 14)}</span></div>'
        f'<div class="hdr" style="width:{right_x - LX}px"></div>' + toolbar_html + inner_html + insp + pops + status(status_left))

# ---------------------------------------------------------------- the user's example, with ideas
WW_COL = {c['name']: c['color'] for c in WW_CH}
def I(text, kind='idea', ch=None, when=None, t=None, where=None, new=False, star=False, sketch=False, about=0, tags=(), room=None, on=False):
    return dict(text=text, kind=kind, ch=ch, when=when, t=t, where=where, new=new, star=star, sketch=sketch, about=about, tags=tags, room=room, on=on)
IDEAS_WW = [
    I('Refugees flood west during the siege', ch='The war', when='during The siege of the capital', t=dy(2031, 1, 10) + .001, new=True),
    I('Does Russia keep Kaliningrad after the war?', 'question', when='after 2040', t=2040.0, where='Kaliningrad', new=True),
    I('Fix the Baltic coast near Riga', 'todo', where='Riga', new=True),
    I('Names for the new capital: Nordhavn, Varberg', tags=('names',), about=1, new=True),
    I('Poland splits in two after the war', ch='Politics', when='after The ceasefire', t=dy(2036, 11, 11) + .001, where='Poland', star=True, sketch=True, about=2, tags=('borders',), on=True),
    I('A peace conference in Stockholm before the Pact dissolves', ch='Politics', when='before The Pact dissolves', t=dy(2040, 9, 1), where='Stockholm'),
    I('Elections bring a new government', ch='Politics', when='2039', t=2039.0),
    I('Does Japan join the Pact later?', 'question', ch='Politics', when='the 2030s', t=2030.0),
    I('A second front opens in the south', ch='The war', when='around 2032', t=2032.0),
    I('Air raids on the northern ports', ch='The war', when='2031 to 2033', t=2031.0),
    I('Who wins the siege? Maybe neither side', 'question', ch='The war', when='during The siege of the capital', t=dy(2031, 1, 10) + .002),
    I('The ceasefire is broken once, around 2037', ch='The war', when='around 2037', t=2037.2),
    I('The navy blockades the strait', ch='The war'),
    I('The flood leads to a famine', ch='Other events', when='after The great flood', t=dy(2033, 5, 10) + .001),
    I('A pandemic, around 2035?', ch='Other events', when='around 2035', t=2035.0),
    I('Draw the borders of 2036', 'todo', when='2036', t=2036.0),
    I('Make occupied land darker', 'todo', room='Looks'),
    I('Open the film with the flood', room='Presentation'),
]
def idea_card(d, show_ch=False):
    meta = []
    if d['when']: meta.append(f'<span class="m">{svg(CLOCK, 11, "#9ea3ab")}{esc3(d["when"])}</span>')
    if d['where']: meta.append(f'<span class="m">{svg(PIN, 11, "#9ea3ab")}{esc3(d["where"])}</span>')
    if d['sketch']: meta.append(f'<span class="m">{svg(PENCIL, 11, "#9ea3ab")}sketch</span>')
    if d['room']: meta.append(f'<span class="m">for {d["room"]}</span>')
    for t in d['tags']: meta.append(f'<span class="m">#{t}</span>')
    if d['about']: meta.append(f'<span class="m">{svg(LINK, 11, "#9ea3ab")}{d["about"]}</span>')
    if show_ch and d['ch']: meta.append(f'<span class="m"><span class="dot" style="width:7px;height:7px;background:{WW_COL[d["ch"]]}"></span>{d["ch"]}</span>')
    st = '<span class="st">★</span>' if d['star'] else ''
    cls = 'icard' + (' new' if d['new'] else '') + (' on' if d['on'] else '')
    return (f'<div class="{cls}"><div class="w">{kicon(d["kind"])}<span>{st}{" " if st else ""}{esc3(d["text"])}</span></div>'
            + (f'<div class="meta">{"".join(meta)}</div>' if meta else '') + '</div>')
def event_row(name, date, color, drawn=False, key=False):
    dot = (f'<span class="dot" style="width:9px;height:9px;background:{color}"></span>' if drawn else
           f'<span class="dot" style="width:9px;height:9px;background:transparent;border:1.6px solid {color};box-sizing:border-box"></span>')
    return f'<div class="erow">{dot}<span class="nm">{"<span class=st>★</span> " if key else ""}{esc3(name)}</span><span class="dt">{esc3(date)}</span></div>'

def column(x, y, w, title, color, sub, items, bottom=BOT - 8, more=None):
    """items: ('e', html) or ('i', html) or ('d', label), in order; cut with a fade when it runs past the bottom."""
    dot = f'<span class="dot" style="background:{color}"></span>' if color else ''
    body = ''.join(h for _, h in items)
    fade = ''
    if more: fade = f'<div class="fade" style="left:{x}px;top:{bottom - 64}px;width:{w}px">{more}</div>'
    return (f'<div class="col" style="left:{x}px;top:{y}px;width:{w}px;height:{bottom - y}px;overflow:hidden">'
            f'<div class="colh">{dot}{esc3(title)}<span class="n">{sub}</span><span class="more">{ic("menu", 15)}</span></div>{body}</div>{fade}')

def ww_items(chname):
    evs = [(a, ('e', event_row(n, when.split(' · ')[0], WW_COL[chname]))) for n, a, b, ch, when, text in WW if ch == chname]
    ids = [d for d in IDEAS_WW if d['ch'] == chname]
    dated = [(d['t'], ('i', idea_card(d))) for d in ids if d['t'] is not None]
    items = [it for _, it in sorted(evs + dated, key=lambda p: p[0])]
    loose = [('i', idea_card(d)) for d in ids if d['t'] is None]
    if loose: items += [('d', '<div class="divl">no time yet</div>')] + loose
    return items, len(evs), len(ids)

def plan_header(x0, x1, premise, capture, focus=False, filters=(), events_mode='All', tags=('names', 'borders')):
    h = f'<div class="premise" style="left:{x0}px;top:94px">{svg(PENCIL, 13, "#8b9098")}About this story:<b>{premise}</b></div>'
    if focus:
        h += f'<div class="capline focus" style="left:{x0}px;top:120px;width:{x1 - x0 - 380}px">{svg(BULB, 16, "#e8c35a", 1.8)}{capture}<span class="caret"></span><span class="r">Enter keeps it · one per line · paste a list for many</span></div>'
    else:
        h += f'<div class="capline" style="left:{x0}px;top:120px;width:{x1 - x0 - 380}px">{svg(BULB, 16, "#e8c35a", 1.8)}{capture}<span class="r">Enter keeps it · Ctrl I from any room</span></div>'
    h += (f'<div class="filt" style="left:{x1 - 366}px;top:126px"><span class="flab">Events in the columns</span>'
          f'<span class="fchip on">{events_mode} ▾</span></div>')
    def chips(fs, first): return ''.join(f'<span class="fchip{" on" if first and i == 0 else ""}">{a}<span class="c">{n}</span></span>' for i, (a, n) in enumerate(fs))
    fl = chips(filters[:4], True) + '<span class="fsep"></span>' + chips(filters[4:], False)
    tg = ''.join(f'<span class="fchip">#{t}</span>' for t in tags)
    h += f'<div class="filt" style="left:{x0}px;top:172px">{fl}' + (f'<span class="fsep"></span><span class="flab">Tags</span>{tg}' if tags else '') + '</div>'
    return h

# ---------------------------------------------------------------- 2. The Plan: the story as columns
def plan_ww():
    xr = W - INSP
    x = 16; cw = 322; gap = 14; y = 222
    cols = []
    uns = [d for d in IDEAS_WW if d['ch'] is None]
    dated = sorted([d for d in uns if d['t'] is not None], key=lambda d: d['t'])
    loose = [d for d in uns if d['t'] is None]
    items = [('i', idea_card(d)) for d in dated] + [('d', '<div class="divl">no time yet</div>')] + [('i', idea_card(d)) for d in loose]
    cols.append(column(x, y, cw, 'Unsorted', None, f'{len(uns)} ideas · no chapter yet', items))
    for i, ch in enumerate(WW_CH):
        its, ne, ni = ww_items(ch['name'])
        cols.append(column(x + (i + 1) * (cw + gap), y, cw, ch['name'], ch['color'], f'{ne} {"event" if ne == 1 else "events"} · {ni} ideas', its))
    ax = x + 4 * (cw + gap)
    cols.append(f'<div class="addcol" style="left:{ax}px;top:{y + 2}px;width:{xr - ax - 16}px;height:90px">{ic("plus", 14)}Chapter</div>')
    filters = [('In the plan', 18), ('New', 4), ('To do', 3), ('Questions', 3), ('Done', 1), ('In the story', 1), ('Set aside', 2)]
    inner = plan_header(LX + 16, xr - 16, 'A war between the Northern Pact and its neighbours, 2030 to 2040', 'Write an idea, a to-do or a question…', filters=filters) + ''.join(cols)
    # the chosen idea's page
    small_map = (f'<div style="position:relative;height:120px;border-radius:8px;overflow:hidden;margin-top:2px">'
                 f'<img src="{LOCAL("earth-2034.jpg")}" style="width:100%;height:100%;object-fit:cover;object-position:52% 30%;filter:brightness(.92)">'
                 f'<svg style="position:absolute;left:0;top:0" width="324" height="120"><path d="M150 34 C158 52 152 70 160 92" stroke="#4f8fd9" stroke-width="2.6" stroke-dasharray="6 5" fill="none" stroke-linecap="round"/>'
                 f'<circle cx="160" cy="62" r="23" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="3 4"/></svg>'
                 f'<span style="position:absolute;left:8px;bottom:7px;background:#000000b0;color:#eee;font-size:11.5px;padding:2px 8px;border-radius:9px">your sketch: a new border through Poland</span></div>')
    insp = f'''<div class="insp3" style="left:{xr}px;width:{INSP}px">
      <div class="ix-sec" style="padding-top:14px"><div class="ix-row" style="margin-top:0"><span class="chip2 k">{kicon("idea", 14)}Idea ▾</span><span class="chip2" style="background:#3a3320;color:#e8b64c">★ key</span>
        <span style="margin-left:auto;color:#8b9098">{ic("menu", 16)}</span></div>
        <div class="ix-title" style="margin-top:12px">Poland splits in two after the war</div>
        <div class="ix-txt">The west goes with the Pact, the east stays neutral. A wall along the river?</div>
        <div style="color:#7d828b;font-size:12px;margin-top:10px">Noted 3 days ago, in History at 11 Nov 2036</div></div>
      <div class="ix-sec"><div class="ix-kv">
        <span class="ix-k">When</span><span><span class="chip2" style="border:1.5px solid #4a78d2">{svg(CLOCK, 12, "#cfd2d7")}after The ceasefire<span class="g">· 11 Nov 2036</span> ▾</span></span>
        <span class="ix-k">Chapter</span><span><span class="chip2"><span class="dot" style="width:8px;height:8px;background:#4f8fd9"></span>Politics ▾</span></span>
        <span class="ix-k">About</span><span class="ix-row" style="margin-top:0"><span class="chip2">@The ceasefire</span><span class="chip2">@Poland</span></span>
        <span class="ix-k">Tags</span><span><span class="chip2">#borders</span></span></div></div>
      <div class="ix-sec"><div class="ix-lab">Where<span class="r">{svg(PIN, 12, "#9ec1ff")} Pin · {svg(PENCIL, 12, "#9ec1ff")} Sketch</span></div>{small_map}</div>
      <div class="ix-sec"><div class="ix-lab">Make it real</div>
        <div style="display:flex;flex-direction:column;gap:8px"><span class="btnp">{svg(ARROW, 15, "#fff", 2)}Make it an event</span>
        <div style="display:flex;gap:8px"><span class="btns" style="flex:1">{ic("map", 14)}Draw it in History</span><span class="btns" style="flex:1">Set it aside</span></div></div>
        <div style="color:#7d828b;font-size:12px;margin-top:9px;line-height:1.45">The event gets its words, chapter, places and links; you give it a date when you know one. The idea is kept with it.</div></div>
      <div class="ix-sec" style="border-bottom:0"><div class="ix-lab">Its history</div>
        <div style="color:#9ea3ab;font-size:12.5px;line-height:1.7">19 Dec · noted in History, Poland under the pointer<br>20 Dec · put in Politics; sketch added<br>21 Dec · given a time: after The ceasefire</div></div>
    </div>'''
    # the When menu, opened from the chip
    mx = xr - 310
    pops = f'''<div class="menu3" style="left:{mx}px;top:298px;width:296px">
      <div class="hd">When does it happen? As loose as you like.</div>
      <div class="it">{svg(CLOCK, 14, "#8b9098")}No time yet</div>
      <div class="it">Around a date…<span class="s">around 2037</span></div>
      <div class="it">A year or a stretch…<span class="s">2039 · the 2030s</span></div>
      <hr><div class="it on">After an event…<span class="s">✓ The ceasefire</span></div>
      <div class="it">Before an event…</div>
      <div class="it">Between two events…</div>
      <div class="it">During an event or a period…<span class="s">World War 3</span></div>
      <hr><div class="hd" style="padding-bottom:4px;line-height:1.45">Or drag the idea between two events in its column. When an event moves, ideas after or during it move too.</div></div>'''
    return frame_plan('A world war', LOCAL('earth-2034.jpg'), '1 Mar 2034', inner, toolbar_i(LX, xr, '1 March 2034', [('Plan', '&nbsp;· 18 ideas · 7 events')]),
                      'Timeline › Plan · the story as columns, one a chapter: its events in ink, your ideas in pencil, in order', right_x=xr, insp=insp, pops=pops)

# ---------------------------------------------------------------- 3. Ideas in pencil on the story; one made into an event
def pencil_lane(ideas, X, x0, x1, y, color, maxw=290, rows=2):
    """Each idea a small pencil note at its rough time, with a soft bar for a stretch; no room: a count."""
    h, s = [], []
    lanes = [[] for _ in range(rows)]
    left = []
    for d in sorted(ideas, key=lambda d: d['t']):
        x = X(d['t']); w = min(maxw, 44 + tw(d['text'], 12.5) * 1.12)
        a = x - 2 if x - 2 + w <= x1 + 8 else x1 + 8 - w
        for r in range(rows):
            if all(a >= q + 8 or a + w + 8 <= p for p, q in lanes[r]):
                lanes[r].append((a, a + w)); d['_lane'] = (r, a, w); break
        else:
            d['_lane'] = None; left.append(d)
    for d in ideas:
        if d.get('_lane') is None: continue
        r, a, w = d['_lane']; ty = y + 10 + r * 32
        x = X(d['t'])
        s.append(f'<line x1="{x:.1f}" y1="{y - 2}" x2="{x:.1f}" y2="{ty}" stroke="{color}" stroke-opacity=".55" stroke-dasharray="2 3"/>')
        s.append(f'<circle cx="{x:.1f}" cy="{y - 2}" r="3.2" fill="#16171a" stroke="{color}" stroke-width="1.3" stroke-dasharray="2 1.6"/>')
        go = ' go' if d.get('go') else ''
        h.append(f'<div class="pnote{go}" style="left:{a:.1f}px;top:{ty:.1f}px;max-width:{w:.0f}px">{kicon(d["kind"], 13)}<span style="overflow:hidden;text-overflow:ellipsis">{esc3(d["text"])}</span></div>')
    for d in left:
        x = X(d['t'])
        s.append(f'<circle cx="{x:.1f}" cy="{y - 2}" r="3.2" fill="#16171a" stroke="{color}" stroke-width="1.3" stroke-dasharray="2 1.6"/>')
    extra = 0
    if left:
        pw = 66; best = None
        for r in range(rows):
            a = X(left[0]['t'])
            for _ in range(8):
                hit = [q for p, q in lanes[r] if not (a >= q + 6 or a + pw + 6 <= p)]
                if not hit: break
                a = max(hit) + 6
            if a + pw <= x1 + 8 and not [1 for p, q in lanes[r] if not (a >= q + 6 or a + pw + 6 <= p)]:
                if best is None or a < best[1]: best = (r, a)
        if best is None: best = (rows, X(left[0]['t'])); extra = 1
        r, a = best
        h.append(f'<div class="pcount" style="left:{a:.1f}px;top:{y + 10 + r * 32 + 3:.1f}px">+{len(left)} {"idea" if len(left) == 1 else "ideas"}</div>')
    used = max([d['_lane'][0] + 1 for d in ideas if d.get('_lane')] + [0]) + extra
    return ''.join(s), ''.join(h), (12 + used * 32 + 6 if ideas else 0)

CHH = 76; LANES = {'Politics': 2, 'The war': 2, 'Other events': 1}
def story_ideas():
    V0, V1 = 2028.45, 2041.95
    x0, x1 = LX + 26, W - 26
    X = Xf(V0, V1, x0, x1)
    evs = ww_events(); svgs, htm, lab, ys = [], [], [], []
    y = HY
    # ideas with a time but no chapter: their own thin row at the top
    top_ideas = [dict(d) for d in IDEAS_WW if d['ch'] is None and d['t'] is not None]
    s, h_, hh = pencil_lane(top_ideas, X, x0, x1, y + 22, '#9ea3ab', rows=1)
    lab.append(f'<div class="lanelab" style="left:18px;top:{y + 16}px">{svg(BULB, 13, "#e8c35a", 1.8)}Ideas in no chapter</div>')
    svgs.append(s); htm.append(h_); y += hh + 12; ys.append(y)
    for ch in WW_CH:
        g = None
        if ch['name'] == 'The war':
            g = dict(start=2037.2, typed='The ceasefire is broken', when='12 March 2037', row=1)
        s, h_, hh = chapter_row(ch, evs[ch['name']], V0, V1, x0, x1, y, mode='cards', max_rows=2, cw=292, chh=CHH, ghost=g)
        h_ = h_.replace('Enter adds it · Tab: the next box · Esc: leave it', 'From your idea · Esc keeps it an idea')
        n = len(evs[ch['name']])
        ids = [dict(d) for d in IDEAS_WW if d['ch'] == ch['name'] and d['t'] is not None]
        for d in ids:
            if d['text'].startswith('The ceasefire is broken'): d['go'] = True
        ps, ph, pl = pencil_lane(ids, X, x0, x1, y + hh + 6, ch['color'], rows=LANES[ch['name']])
        lab.append(chapter_label(ch, y, hh, f'{n} {"event" if n == 1 else "events"} · {len([d for d in IDEAS_WW if d["ch"] == ch["name"]])} ideas'))
        lab.append(f'<div class="lanelab" style="left:48px;top:{y + hh + 12}px">{svg(PENCIL, 12, "#8b9098")}its ideas, in pencil</div>')
        svgs.append(s + ps); htm.append(h_ + ph); y += hh + pl + 8; ys.append(y)
    print('story: rows end at', y)
    rul, tk = ruler(V0, V1, x0, x1)
    band, under = periods(WW_PERIOD, V0, V1, x0, x1, 128)
    st = strip(x0 - 12, x1 + 12, 92, V0, V1, [(e[1], dict((c['name'], c['color']) for c in WW_CH)[e[3]]) for e in WW], label=f'All 7 events and {sum(1 for d in IDEAS_WW if d["t"] is not None)} ideas with a time in view', ends=(2029, 2041))
    inner = grid(tk, V0, V1, x0, x1, HY, BOT) + under + chapter_lines(ys, W) + ''.join(svgs) + band + rul + st
    over = date_line(dy(2034, 3, 1), '1 Mar 2034', V0, V1, x0, x1)
    gx = X(2037.2)
    note = (f'<div class="fromidea" style="left:{gx - 2:.0f}px;top:{HY + 0:.0f}px;display:none"></div>')
    tb = toolbar_i(LX, W, '1 March 2034', [('All events', '&nbsp;· 7 events · 18 ideas')], arr='Story', find='Find')
    tb = tb.replace('<div class="seg3">', '<span class="fchip on" style="margin-right:8px">' + svg(BULB, 13, '#e8c35a', 1.8) + 'Ideas: in pencil ▾</span><div class="seg3">', 1)
    body = frame('A world war', LOCAL('earth-2034.jpg'), '1 Mar 2034', inner, over, ''.join(htm) + tb + note, ''.join(lab),
                 status_left='Timeline › Story · ideas in pencil under each chapter (Ideas ▾: in pencil, as dots, hidden) · Esc keeps it an idea')
    return with_idea_button(body) + '<style>.card3 .x { -webkit-line-clamp: 1 !important; }</style>'

# ---------------------------------------------------------------- 1. Noting an idea while drawing in History
def capture_history():
    body = _h['history'](True, False)
    body = with_idea_button(body, 4)
    assert body.count('>Notes</span></div>') == 1
    body = body.replace('>Notes</span></div>', '>Ideas</span></div>')
    body = body.replace('>Notes<span class="more">+ note</span>', '>Ideas<span class="more">+ idea</span>')
    body = body.replace('3 December · on this country', 'an idea · 3 December · on this country')
    body = body.replace('The border along the Volga is a guess', kicon('todo', 13) + ' The border along the Volga is a guess')
    body = body.replace('Note on this place, 1236 to 1260', 'To do · on this place · 1236 to 1260')
    body = body.replace('2 notes here · Saved', '2 ideas here · Saved')
    m = re.search(r'note abs" style="left:[^;]*;top:[^;]*;', body); assert m
    body = body.replace(m.group(0), 'note abs" style="left:986px;top:262px;')
    col = G['The western campaigns']['color']
    # the sketch made while noting: an arrow into Poland, in pencil (a dark edge under it, to read on any land)
    path = 'M694 396 C660 386 616 384 572 390'
    head = 'M584 380 L569 391 L585 400'
    sk = (f'<svg class="abs" style="left:0;top:0;pointer-events:none" width="{W}" height="{H}">'
          f'<path d="{path}" stroke="#16171a" stroke-opacity=".7" stroke-width="6.5" fill="none" stroke-linecap="round"/>'
          f'<path d="{head}" stroke="#16171a" stroke-opacity=".7" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
          f'<path d="{path}" stroke="{col}" stroke-width="3.2" stroke-dasharray="9 6" fill="none" stroke-linecap="round"/>'
          f'<path d="{head}" stroke="{col}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
          f'<path d="M560 384 l0 17 l4.5 -4.3 l3.2 7 l2.6 -1.2 l-3.1 -6.8 l6.2 -.2 z" fill="#fff" stroke="#000" stroke-width="1"/></svg>')
    cap = f'''<div class="cap" style="left:560px;top:98px;width:800px">
      <div class="in">{svg(BULB, 18, "#e8c35a", 1.8)}A second raid into Poland, about 1259<span class="caret"></span></div>
      <div class="chips2">
        <span class="chip2">{svg(CLOCK, 13, "#cfd2d7")}about 1259<span class="x">✕</span></span>
        <span class="chip2">{svg(PIN, 13, "#cfd2d7")}Poland<span class="x">✕</span></span>
        <span class="chip2">{svg(PENCIL, 13, "#cfd2d7")}1 arrow<span class="x">✕</span></span>
        <span class="chip2"><span class="dot" style="width:8px;height:8px;background:{col}"></span>The western campaigns<span class="x">✕</span></span>
        <span class="chip2 k">{kicon("idea", 13)}Idea ▾</span>
        <span class="chip2 add">{svg(PENCIL, 13, "#9ea3ab")}Sketch more</span></div>
      <div class="like">{svg(LINK, 13, "#9ea3ab")}Close to something already in the story: <b>Into Poland and Hungary</b> (an event, Feb to Apr 1241) ›</div>
      <div class="keys"><span><b>Enter</b> keeps it and you carry on</span><span><b>Tab</b> the chips</span><span><b>Shift Enter</b> a line of notes</span><span><b>Esc</b> later: the words wait here</span></div></div>'''
    return body + sk + cap

# ---------------------------------------------------------------- 4. A new story: planning before anything is drawn
def start_plan():
    x = 16; cw = 340; gap = 14; y = 222
    new = [I('The war begins with a border incident', new=True), I('A long siege of the capital', new=True),
           I('A ceasefire, then a fragile peace', new=True), I('The Pact dissolves after the war', new=True)]
    cols = [column(x, y, cw, 'Unsorted', None, '4 ideas · no chapter yet', [('i', idea_card(d)) for d in new])]
    cols.append(f'<div class="col" style="left:{x + cw + gap}px;top:{y}px;width:{cw}px"><div class="colh"><span class="dot" style="background:#e2873b"></span>The war<span class="n">a new chapter</span></div>'
                f'<div class="colempty">Drag ideas here, or write in this column.<br>Its events will stand here too, in order.</div></div>')
    cols.append(f'<div class="addcol" style="left:{x + 2 * (cw + gap)}px;top:{y + 2}px;width:{cw}px;height:90px">{ic("plus", 14)}Chapter</div>')
    filters = [('In the plan', 4), ('New', 4), ('To do', 0), ('Questions', 0), ('Done', 0), ('In the story', 0), ('Set aside', 0)]
    inner = plan_header(LX + 16, W - 16, 'A war between the Northern Pact and its neighbours, 2030 to 2040', 'A flood in the middle of the war', focus=True, filters=filters, events_mode='All', tags=())
    tip = f'''<div class="tipbox" style="left:1100px;top:226px;width:780px">
      <h3>Plan first, draw later</h3>
      <div class="st"><b class="n">1</b><span><b>Write ideas as they come</b>, one per line: only the words are needed. Here, or from any room with <b>Ctrl I</b>.</span></div>
      <div class="st"><b class="n">2</b><span><b>Sort them into chapters</b> by dragging; put them in order. A to-do or a question is an idea with a tick box or a question mark.</span></div>
      <div class="st"><b class="n">3</b><span><b>Give a time when you know one</b>, as loose as you like: "about 2032", "after the ceasefire", or drop it between two events.</span></div>
      <div class="st" style="margin-bottom:0"><b class="n">4</b><span><b>Make it an event when it is ready</b>; then draw it. Ideas never change the map or the story by themselves, and never show in what you export.</span></div></div>'''
    return frame_plan('A world war', LOCAL('earth-2034.jpg'), '1 Jan 2030', inner + ''.join(cols) + tip,
                      toolbar_i(LX, W, '1 January 2030', [('Plan', '&nbsp;· 4 ideas · no events yet')]),
                      'Timeline › Plan · a new project: write ideas one per line; Enter after each', count=4)

# ---------------------------------------------------------------- 5. A big story: the Mongols with 27 ideas
M_IDEAS = {
    None: [I('Ögedei dies: show the armies turning back as one long arrow', sketch=True, new=True),
           I('Did Batu keep the Hungarian plain for a winter?', 'question', new=True),
           I('Check the Volga border against a second atlas', 'todo', where='the Volga', new=True),
           I('Open the film on the steppe in winter', room='Presentation'),
           I('Karakorum spellings: Qaraqorum, Kharkhorin', tags=('names',))],
    'Genghis Khan': [I('A short scene for the kurultai of 1206', when='1206', t=1206.0),
                     I('Show the Tangut wars as three raids, not one', when='1205 to 1209', t=1205.5),
                     I('Was Zhongdu besieged twice?', 'question', when='1213 to 1215', t=1213.0),
                     I('Name the Khwarazmian cities on the map', 'todo', t=None),
                     I('The Secret History as a quiet end to the chapter', when='after Genghis Khan dies', t=1228.0)],
    'The western campaigns': [I('Daniel of Galicia submits to Batu', when='around 1245', t=1245.0, where='Galicia'),
                              I('A second raid into Poland, about 1259', when='about 1259', t=1259.0, where='Poland', sketch=True),
                              I('Draw the Cumans fleeing into Hungary', 'todo', when='1239', t=1239.0),
                              I('Legnica and Mohi: one event or two?', 'question', when='April 1241', t=1241.3)],
    'China and the east': [I('Kublai moves the capital to Dadu', when='1264 to 1272', t=1264.0, where='Dadu'),
                           I('Split the Song conquest into three campaigns', when='1268 to 1279', t=1268.0),
                           I('Colour the Yuan a little lighter than the Great Khanate', 'todo', room='Looks'),
                           I('The invasions of Japan: show the storms?', 'question', when='1274 and 1281', t=1274.0)],
    'Four khanates': [I('The Golden Horde turns Muslim under Özbeg', when='1313', t=1313.0),
                      I('Berke and Hulagu at war: a border that moves back and forth', when='1262 to 1266', t=1262.0, sketch=True),
                      I("Check the Ilkhanate's eastern border in 1300", 'todo', when='1300', t=1300.0)],
    'Timur': [I("Timur's campaigns as one sweep on the map", when='1370 to 1405', t=1370.0, sketch=True),
              I("Show Ankara's aftermath in Anatolia?", 'question', when='after the Battle of Ankara', t=1402.6)],
    'Travellers': [I("Ibn Battuta's journey as a dotted line", when='1325 to 1354', t=1325.0),
                   I("Marco Polo's route: two sources disagree", 'question', tags=('research',))],
}
def many_plan():
    chs = [ch for ch in MCH]
    n = len(chs) + 1
    gap = 12; x = 14; addw = 92
    cw = (W - 2 * x - n * gap - addw) / n
    y = 222
    cols = []
    uns = M_IDEAS[None]
    cols.append(column(x, y, cw, 'Unsorted', None, f'{len(uns)}', [('i', idea_card(d)) for d in uns]))
    keyev = {}
    for e in DATA['events']:
        if e['name'] in KEY: keyev.setdefault(e['group'], []).append(e)
    for i, ch in enumerate(chs):
        ids = M_IDEAS.get(ch['name'], [])
        evs = [(e['start'], ('e', event_row(e['name'], str(int(e['start'])), ch['color'], drawn=True, key=True))) for e in keyev.get(ch['name'], [])]
        dated = [(d['t'], ('i', idea_card(d))) for d in ids if d['t'] is not None]
        items = [it for _, it in sorted(evs + dated, key=lambda p: p[0])]
        loose = [('i', idea_card(d)) for d in ids if d['t'] is None]
        if loose: items += [('d', '<div class="divl">no time yet</div>')] + loose
        cols.append(column(x + (i + 1) * (cw + gap), y, cw, ch['name'], ch['color'], f'{len(ids)} ideas', items))
    ax = x + n * (cw + gap)
    cols.append(f'<div class="addcol" style="left:{ax}px;top:{y + 2}px;width:{addw}px;height:90px;flex-direction:column">{ic("plus", 14)}Chapter</div>')
    total = sum(len(v) for v in M_IDEAS.values())
    todo = sum(1 for v in M_IDEAS.values() for d in v if d['kind'] == 'todo')
    qs = sum(1 for v in M_IDEAS.values() for d in v if d['kind'] == 'question')
    filters = [('In the plan', total), ('New', 3), ('To do', todo), ('Questions', qs), ('Done', 6), ('In the story', 4), ('Set aside', 2)]
    inner = plan_header(LX + 16, W - 16, 'The Mongol Empire, from Genghis Khan to Timur, 1206 to 1405', 'Write an idea, a to-do or a question…', filters=filters, events_mode='Key events only', tags=('names', 'research'))
    print('many: ideas', total, 'to do', todo, 'questions', qs)
    return frame_plan('The Mongol Empire', IMG('mini.jpg'), '6 Dec 1240', inner + ''.join(cols),
                      toolbar_i(LX, W, '6 December 1240', [('Plan', f'&nbsp;· {total} ideas · 116 events in 6 chapters')]),
                      f'Timeline › Plan · {total} ideas beside 116 events; only the key events shown in the columns (all, key only or none)', count=3)

if __name__ == '__main__':
    outi('ideas-1-capture', capture_history(), CSS)
    outi('ideas-2-plan', plan_ww())
    outi('ideas-3-story', story_ideas())
    outi('ideas-4-start', start_plan())
    outi('ideas-5-many', many_plan())
    print('written to', OUT)
