# The second attempt's drawings (D656): from photos.cjs's output, the facts and crops the drawings use.
#   python3 docs/research/workflow/mock2/prep.py <photos folder>
# Writes data.json (chapters, events, each country's land over time, where the land went) and the crops (*.jpg, ghost.png)
# beside this file. The land is replayed from the example's own changes: each change's regions given to their new owner.
import json, os, sys, collections
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(SRC, 'mongols.json')))
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

def jd(day):
    """A day number (days from 1 January 1970; the example's dates are Julian) as (year, month, day)."""
    c = day + 2440588 + 32082
    dd = (4 * c + 3) // 1461; e = c - (1461 * dd) // 4; m = (5 * e + 2) // 153
    return dd - 4800 + m // 10, m + 3 - 12 * (m // 10), e - (153 * m + 2) // 5 + 1
def yr(day):
    if day is None: return None
    if day < -10 ** 8: return 1150.0
    y, m, dd = jd(day); return round(y + (m - 1) / 12 + (dd - 1) / 365, 3)
def fmt(day):
    if day is None or day < -10 ** 8: return ''
    y, m, dd = jd(day); return f'{dd} {MON[m - 1]} {y}'

ev = {e['id']: e for e in d['event']}
ent = {e['id']: e for e in d['entity']}
grp = {g['id']: g for g in d['event_group']}
mem = collections.defaultdict(list)
for m in d['event_group_member']: mem[m['event_id']].append(grp[m['group_id']]['name'])
fx = collections.Counter(f['event_id'] for f in d['effect'])
events = [{'name': e['name'], 'type': e['type_id'], 'start': yr(e['start_day']), 'end': yr(e['end_day']), 'sdate': fmt(e['start_day']),
           'edate': fmt(e['end_day']), 'group': (mem[e['id']] or [''])[0], 'changes': fx[e['id']], 'text': e['description'], 'seq': e['created_seq']}
          for e in d['event'] if e['type_id'] != 'base']
events.sort(key=lambda e: e['start'])
groups = []
for g in sorted(d['event_group'], key=lambda g: g['sort_order']):
    es = [e for e in events if e['group'] == g['name']]
    groups.append({'name': g['name'], 'color': g['color'], 'from': min(e['start'] for e in es), 'to': max(e['end'] or e['start'] for e in es),
                   'events': len(es), 'drawn': sum(1 for e in es if e['changes'])})

# The political layer's changes, played in order (as the app does: date, precedence, order made, place in the event).
layer = collections.Counter(f['layer_id'] for f in d['effect'] if f['kind'] == 'assign').most_common(1)[0][0]
def day_of(f):
    if f['at_day'] is not None: return f['at_day']
    s = ev[f['event_id']]['start_day']; return -10 ** 9 if s < -10 ** 12 else s
effs = sorted((f for f in d['effect'] if f['layer_id'] == layer and f['resolution']),
              key=lambda f: (day_of(f), ev[f['event_id']]['precedence'], ev[f['event_id']]['created_seq'], f['ordinal']))
owner, area, marks = {}, collections.defaultdict(list), collections.defaultdict(collections.Counter)
flows, net, hist = collections.defaultdict(list), collections.defaultdict(collections.Counter), collections.defaultdict(list)
count = collections.Counter()
for f in effs:
    day, moved = day_of(f), collections.Counter()
    for cells, who in json.loads(f['resolution']).get('set', []):
        for c in cells:
            old = owner.get(c)
            if old == who: continue
            if old: count[old] -= 1; marks[old][yr(day)] -= 1; net[f['event_id']][old] -= 1
            if who: count[who] += 1; marks[who][yr(day)] += 1; net[f['event_id']][who] += 1
            moved[(old, who)] += 1; owner[c] = who; hist[c].append((yr(day), who, f['event_id']))
    for (a, b), n in moved.items():
        if a and b: flows[(a, b)].append([yr(day), n, ev[f['event_id']]['name']])
    for k in list(count):
        if not area[k] or area[k][-1][1] != count[k]:
            if area[k] and area[k][-1][0] == yr(day): area[k][-1] = [yr(day), count[k]]
            else: area[k].append([yr(day), count[k]])
name = lambda k: ent[k]['name'] if k in ent else ''
countries = []
for k, a in area.items():
    if k not in ent or ent[k]['type_id'] not in ('polity', 'faction'): continue
    countries.append({'name': ent[k]['name'], 'color': ent[k]['color'], 'area': a, 'marks': sorted([y, n] for y, n in marks[k].items() if n)})
me = next(k for k in ent if ent[k]['name'] == 'Mongol Empire')
took = collections.defaultdict(list); gave = collections.defaultdict(list)
for (a, b), L in flows.items():
    if b == me: took[name(a)] += L
    if a == me: gave[name(b)] += L
kiev = next(e['id'] for e in d['event'] if e['name'] == 'The fall of Kiev')
kcells = [c for c, h in hist.items() if any(e == kiev for _, _, e in h)]
paths = collections.Counter(tuple((y, name(w), ev[e]['name']) for y, w, e in hist[c]) for c in kcells)
meevents = collections.Counter(mem[e][0] if mem[e] else '' for e, ch in net.items() if ch.get(me))
data = {'groups': groups, 'events': events, 'countries': countries, 'took': took, 'gave': gave,
        'kiev_path': [list(x) for x in paths.most_common(1)[0][0]], 'kiev_cells': len(kcells), 'me_events': meevents,
        'net': {ev[e]['name']: {name(k): v for k, v in ch.items()} for e, ch in net.items() if ev[e]['name'] in ('The fall of Kiev', 'Battle of Mohi', 'The Mongols leave Hungary')},
        'characters': [e['name'] for e in d['entity'] if e['type_id'] == 'character'], 'cities': [e['name'] for e in d['entity'] if e['type_id'] == 'settlement']}
json.dump(data, open(os.path.join(HERE, 'data.json'), 'w'), separators=(',', ':'))

# The crops. The History page's map is 1,280 x 936 here; the drawings' History map is 1,232 x 720 (the same width, cut top and bottom).
def img(n): return Image.open(os.path.join(SRC, n + '.png')).convert('RGB')
def save(im, n, q=86): im.save(os.path.join(HERE, n), quality=q, optimize=True)
HIST = (0, 94, 1280, 842)
save(img('west-1240-12-07').crop(HIST), 'hist-map.jpg', 88)
# The land that changed hands when Kiev fell: where the map differs before and after, labels left out, the largest patch.
a = np.asarray(img('west-1240-10-31')).astype(int); b = np.asarray(img('west-1240-12-07')).astype(int)
label = lambda x: (x.min(2) > 200) | (x.max(2) < 60)
m = Image.fromarray((((np.abs(a - b).sum(2) > 10) & ~label(a) & ~label(b)) * 255).astype(np.uint8))
m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(13)).filter(ImageFilter.MaxFilter(9))
arr = np.asarray(m) > 0; ys, xs = np.nonzero(arr[380:520, 250:600]); seed = (int(np.median(xs)) + 250, int(np.median(ys)) + 380)
ImageDraw.floodfill(m, seed, 128); blob = np.asarray(m) == 128
B = Image.fromarray((blob * 255).astype(np.uint8))
ring = (np.asarray(B.filter(ImageFilter.MaxFilter(5))) > 0) & ~(np.asarray(B.filter(ImageFilter.MinFilter(3))) > 0)
ov = np.zeros(blob.shape + (4,), np.uint8); ov[blob] = (255, 255, 255, 64); ov[ring] = (255, 213, 74, 255)
Image.fromarray(ov, 'RGBA').crop(HIST).save(os.path.join(HERE, 'ghost.png'), optimize=True)
save(img('full-1240-12-07').crop((0, 105, 1280, 830)).resize((600, 340), Image.LANCZOS), 'mini.jpg')
EMPIRE = (200, 120, 1180, 600)
for y in (1206, 1221, 1241, 1259): save(img(f'map-{y}').crop(EMPIRE).resize((300, 147), Image.LANCZOS), f'empire-{y}.jpg')
WIDE = (100, 100, 1200, 650)
for y in (1227, 1259, 1280, 1300, 1340, 1400): save(img(f'map-{y}').crop(WIDE).resize((380, 190), Image.LANCZOS), f'wide-{y}.jpg')
# Each chapter's cover: its own part of the world at its end (the whole map: about 8 pixels a degree around 84 E, 35 N).
COVERS = [(1227, (560, 250, 1040, 490)), (1259, (60, 220, 580, 480)), (1280, (660, 360, 1060, 560)), (1300, (150, 200, 1130, 690)), (1400, (280, 330, 700, 540)), (1340, (200, 330, 940, 700))]
for i, (y, box) in enumerate(COVERS): save(img(f'map-{y}').crop(box).resize((380, 190), Image.LANCZOS), f'cover-{i}.jpg')
KIEV = (144, 296, 704, 596)
for n in ('west-1240-10-31', 'west-1240-12-07'): save(img(n).crop(KIEV).resize((300, 160), Image.LANCZOS), f'kiev-{n[5:]}.jpg')
HUNGARY = (40, 360, 620, 670)
for n in ('west-1236-12-02', 'west-1238-03-05', 'west-1241-04-01', 'west-1241-04-12', 'west-1242-06-02'):
    save(img(n).crop(HUNGARY).resize((300, 160), Image.LANCZOS), f'hun-{n[5:]}.jpg')
cont = Image.alpha_composite(img('west-1240-12-07').convert('RGBA'), Image.fromarray(ov, 'RGBA')).convert('RGB')
save(cont.crop((40, 240, 840, 690)).resize((480, 270), Image.LANCZOS), 'continue.jpg')
print('prepared', len(events), 'events,', len(countries), 'countries,', len(kcells), "regions moved by Kiev's fall")
