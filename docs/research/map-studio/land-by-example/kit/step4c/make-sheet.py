"""Step 4C's sheet list (D4062), made from step 4B's: the same places under the same numbers, the round before beside now.

    python3 -I make-sheet.py <../step4b/sheet.json> <captions.json> <after.html or -> <sheet.json>

Each picture of step 4B's sheet comes again. What was "now" there is "the round before" here (the panel cut from that
sheet's picture, sheet.py's "old:<n>:<i>"), and beside it today's picture of the same view; its own land, step 1 and the
real Earth stay as they stood (cut from the old picture too). The order is the one asked for (STEP4C.md): the great
ranges whose edges were cuts, planet 7, the weak coast, the coasts and islands with the new comparisons, the planets
whole, the rest. captions.json: { "<n>": "text" }; a picture without one keeps the place's name from the old caption.
"""
import json, sys

old_path, cap_path, after_path, out_path = sys.argv[1:5]
old = json.load(open(old_path))
captions = json.load(open(cap_path))
pics = {p['n']: p for part in old['parts'] for p in part['pictures']}
order = [p['n'] for part in old['parts'] for p in part['pictures']]


def again(p):
    of, at = [], []
    ats = p.get('at') or [0.5] * len(p['of'])
    for j, (src, label) in enumerate(p['of']):
        if label == 'the round before':
            continue
        if src.startswith('old:') or src.startswith('earth/') or 'own land' in label:
            of.append([f"old:{p['n']}:{j}", label]); at.append(ats[j])
        else:
            of.append([f"old:{p['n']}:{j}", 'the round before']); at.append(ats[j])
            of.append([src, 'now']); at.append(ats[j])
    if len(p['of']) == 1 and 'world' in p['of'][0][0]:  # (a planet whole and large: today's alone; the round before's stands in the grid before it)
        of, at = [[p['of'][0][0], 'now']], [0.5]
    q = {'n': p['n'], 'of': of, 'caption': captions.get(str(p['n']), p['caption'].split('. ')[0].rstrip('.') + '.')}
    if p.get('grid'):
        q['grid'] = True
    elif p.get('at'):
        q['at'] = at
    return q


NEW = [
    {'n': 108, 'of': [['p11/real-cr-z4.png', 'planet 11, 61° north'], ['earth/earth-norway-z4.png', 'the real Earth, the same scale: Norway, 63° north']]},
    {'n': 109, 'of': [['p11/real-cr-z5.png', 'planet 11, 61° north'], ['earth/earth-norway-z5.png', 'the real Earth, the same scale: Norway, 62° north']]},
    {'n': 110, 'of': [['p11/real-ci-z4.png', 'planet 11, 18° north'], ['earth/earth-visayas-z4.png', 'the real Earth, the same scale: the Philippines, 12° north']]},
    {'n': 111, 'of': [['p11/real-ci-z5.png', 'planet 11, 18° north'], ['earth/earth-visayas-z5.png', 'the real Earth, the same scale: the Visayas, 12° north']]},
    {'n': 112, 'of': [['p11/real-cs-z4.png', 'planet 11, 34° north'], ['earth/earth-morocco-z4.png', 'the real Earth, the same scale: Morocco, 31° north']]},
    {'n': 113, 'of': [['p11/real-cs-z5.png', 'planet 11, 34° north'], ['earth/earth-morocco-z5.png', 'the real Earth, the same scale: Morocco, 31° north']]},
    {'n': 114, 'of': [['p7/real-g-z5.png', 'planet 7, now']]},
]
for q in NEW:
    q['caption'] = captions.get(str(q['n']), '')
new = {q['n']: q for q in NEW}

PARTS = [
    ('The great ranges whose edges were cuts: the round before beside now', 'Fault 1 of the round before: a great range’s high land was a cut-out block or wedge.', [58, 77, 78, 81, 91, 68, 101, 102, 103]),
    ('Planet 7 whole, and its massif', 'No hard bar for “great” any more: a sliding scale by the size of the cause.', [31, 74, 95, 96, 114]),
    ('The weak coast above a trench', 'A weak coast gets the modest real range of a weak coast.', [49, 50, 51, 52, 53, 54, 55]),
    ('Coasts, islands and joins', 'The round’s main work. The new pictures (108 on) stand beside a real coast at the same scale and about the same latitude.', [4, 5, 12, 13, 14, 15, 16, 17, 34, 38, 39, 61, 59, 60, 108, 109, 110, 111, 112, 113]),
    ('The planets whole, with the Earth', 'The Earth, the planet’s own land, the round before, now.', [2, 73, 46, 75, 48, 76]),
]
used = {n for _, _, ns in PARTS for n in ns}
PARTS.append(('The rest of the places, the round before beside now', 'Every other picture of the round before’s sheet, under its number.', [n for n in order if n not in used]))

sheet = {
    'title': 'Land built from the real Earth, the fourth round: the mountains’ last faults, then coasts, islands and joins',
    'lead': open(after_path).read().split('<!--after-->')[0] if after_path != '-' else '',
    'parts': [{'title': t, 'text': x, 'pictures': [again(pics[n]) if n in pics else new[n] for n in ns]} for t, x, ns in PARTS],
    'after': [s for s in open(after_path).read().split('<!--after-->')[1:]] if after_path != '-' else [],
}
json.dump(sheet, open(out_path, 'w'), ensure_ascii=False, indent=1)
print(sum(len(p['pictures']) for p in sheet['parts']), 'pictures')
