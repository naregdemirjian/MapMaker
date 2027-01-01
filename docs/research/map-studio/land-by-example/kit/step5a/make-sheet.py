# Makes kit/step5a/sheet.json's parts B and C and the rest from the round before's sheet (kit/step4c/sheet.json):
# the round before's "now" panel becomes "the round before", the new picture "now". Part A is kept as it stands in
# sheet.json. The words: captions.json (by picture number); the parts, their order and the closing tables: plan.json.
#   python3 kit/step5a/make-sheet.py kit/step5a/captions.json kit/step5a/plan.json kit/step5a/sheet.json
import json, os, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
old = json.load(open(K + '/step4c/sheet.json'))
cur = json.load(open(K + '/step5a/sheet.json'))
cap = json.load(open(sys.argv[1]))
byn = {}
for part in old['parts']:
    for pic in part['pictures']: byn[pic['n']] = pic
def of(n):
    """The new panels of picture n, and for each the old panel it stands for."""
    out, frm = [], []
    for i, (src, label) in enumerate(byn[n]['of']):
        if label == 'the round before': continue
        if src.startswith('hand/'): return None, None
        if src.startswith('old:') or src.startswith('earth/'): out.append([f'old:{n}:{i}', label]); frm.append(i)
        else:
            out.append([f'old:{n}:{i}', 'the round before']); frm.append(i)
            out.append([src, 'now']); frm.append(i)
    return out, frm
def pic(n):
    if isinstance(n, dict): n = dict(n); n['caption'] = cap.get(str(n['n']), n.get('caption', 'CAPTION')); return n
    o, frm = of(n)
    extra = {k: v for k, v in byn[n].items() if k not in ('n', 'of', 'caption', 'at')}
    if o and 'at' in byn[n]: extra['at'] = [byn[n]['at'][i] for i in frm]
    return {**extra, 'n': n, 'of': o, 'caption': cap.get(str(n), 'CAPTION')}
plan = json.load(open(sys.argv[2]))
parts = [cur['parts'][0]]
used = set()
for part in plan['parts']:
    pics = []
    for n in part['pictures']:
        p = pic(n)
        if p['of'] is None: continue
        pics.append(p); used.add(p['n'])
    parts.append({'title': part['title'], 'text': part.get('text', ''), 'pictures': pics})
rest = [n for n in byn if n not in used and of(n)[0] is not None]
parts.append({'title': plan['rest']['title'], 'text': plan['rest'].get('text', ''), 'pictures': [pic(n) for n in rest]})
cur['parts'] = parts
cur['lead'] = plan['lead']; cur['after'] = plan.get('after', [])
json.dump(cur, open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)
print(sum(len(p['pictures']) for p in parts), 'pictures;', sum(1 for p in parts for q in p['pictures'] if q['caption'] == 'CAPTION'), 'without a caption; rest:', rest)
