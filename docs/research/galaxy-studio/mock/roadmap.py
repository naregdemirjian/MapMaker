# The plan's build steps as one picture: cards in phases, the steps where the user's eye decides marked.
# Usage: python3 roadmap.py roadmap.json out.html, then shot.mjs at 1916 × 1118   (steps.json: {"phases": [{"name", "colour", "steps": [{n, title, see, sessions, gate}]}], "total": "..."})
import sys, json, html
data = json.load(open(sys.argv[1]))
e = html.escape
cards = ''
for ph in data['phases']:
    items = ''
    for s in ph['steps']:
        g = s.get('gate')
        gate = f'<div class="gate">→ {e(g if isinstance(g, str) else "You confirm by eye")}</div>' if g else ''
        items += (f'<div class="card"><div class="top"><span class="n">{s["n"]}</span><span class="t">{e(s["title"])}</span></div>'
                  f'<div class="see">{e(s["see"])}</div><div class="sz">{e(s["sessions"])}</div>{gate}</div>')
    cards += (f'<div class="phase" style="--c:{ph["colour"]}"><div class="pname">{e(ph["name"])}</div>'
              f'<div class="cards">{items}</div></div>')
page = f'''<!doctype html><html><head><meta charset="utf-8"><style>
body {{ margin: 0; background: #16181d; color: #e6e8ee; font: 14px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif; }}
.wrap {{ padding: 26px 30px 24px; width: 1856px; }}
h1 {{ font-size: 24px; margin: 0 0 4px; font-weight: 650; }}
.sub {{ color: #9aa3b5; margin-bottom: 18px; font-size: 14px; }}
.phase {{ border-left: 5px solid var(--c); padding: 2px 0 2px 14px; margin-bottom: 16px; }}
.pname {{ font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: var(--c); margin-bottom: 6px; font-weight: 650; }}
.cards {{ display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }}
.card {{ background: #20242c; border: 1px solid #2e3440; border-radius: 6px; padding: 9px 11px 10px; }}
.top {{ display: flex; gap: 8px; align-items: baseline; }}
.n {{ background: var(--c); color: #111; font-weight: 700; border-radius: 10px; padding: 0 7px; font-size: 13px; }}
.t {{ font-weight: 650; font-size: 14.5px; }}
.see {{ color: #c9cfdb; margin-top: 5px; font-size: 13.5px; }}
.sz {{ color: #8a93a6; font-size: 12px; margin-top: 5px; }}
.gate {{ margin-top: 6px; display: inline-block; background: #4a3b12; color: #ffd166; font-size: 12px; padding: 1px 7px; border-radius: 3px; }}
.foot {{ color: #9aa3b5; font-size: 13px; margin-top: 6px; }}
</style></head><body><div class="wrap">
<h1>{e(data["title"])}</h1><div class="sub">{e(data["subtitle"])}</div>
{cards}
<div class="foot">{e(data["total"])}</div></div></body></html>'''
open(sys.argv[2], 'w').write(page)
print('written')
