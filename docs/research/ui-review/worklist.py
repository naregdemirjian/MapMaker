"""The work list of the overhaul (plan D486, stage 0, D494): every point of review.json given its stage and step, and
its state kept (to do, done, not kept and why). Run again after a step to rewrite CHECKLIST.md; the states already
in worklist.json are kept.

    python3 docs/research/ui-review/worklist.py              # (re)write worklist.json and CHECKLIST.md
    python3 docs/research/ui-review/worklist.py step 1.4     # the points of one step, for its helper
    python3 docs/research/ui-review/worklist.py done 1.4 <pid> ... [--note "..."]   # mark points done
    python3 docs/research/ui-review/worklist.py skip <pid> --note "why"             # not kept, and why
"""
import json, os, re, sys, collections

HERE = os.path.dirname(os.path.abspath(__file__))
R = json.load(open(os.path.join(HERE, 'review.json')))
WL = os.path.join(HERE, 'worklist.json')

# Stage 1: the shared parts, in order. Each: the step, its name, the review's big ideas (by number) it builds, and
# words that put a point of the eight "across the whole app" parts (or any part) into it.
SHARED = [
    ('1.1', 'Quiet maps: a preview shows only the picture, one faint ☰', [1, 5],
     r'\bsmall map\b|faint ☰|only there to look|quiet preview'),
    ('1.2', 'Never drop work: a click beside, Esc, × keep it; drafts', [2],
     r'click beside|click outside|throws? away|without asking|keep the changes|\blost\b|\blose\b|\bdraft|discard'),
    ('1.3', 'Keys go to the open window; after a click keys go back to the map', [4, 8],
     r'\bkeys?\b|\bEnter\b|Escape|\bEsc\b|\bfocus|Space presses|Delete deletes|shortcut'),
    ('1.4', "One Undo: named steps, a drag one step, views out of Undo", [9, 17],
     r'\bundo\b|redo'),
    ('1.5', 'Messages: × and one button, red only for failures, the last twenty kept', [19],
     r'\bmessages?\b|toast|warning|\bred\b|banner'),
    ('1.6', 'The small ? and first-day help that folds', [11],
     r'small \?|question mark|first-day|first day|getting started'),
    ('1.7', 'Room for the work: one key hides the panels; columns fold', [12],
     r'\bfolds?\b|collapse|hide every panel|side column'),
    ('1.8', 'Long jobs in one place, with how far and Stop', [23],
     r'long job|progress|\bStop\b|minutes left'),
    ('1.9', 'Interface size, contrast, focus outline', [25],
     r'interface size|text size|contrast|readab'),
    ('1.10', 'One rule for hands: pinch, Space-drag, right-drag', [21],
     r'pinch|touchpad|trackpad|right-drag|Space held|gesture'),
]
CROSS_HOME = {'input': '1.3', 'feedback': '1.5', 'longwork': '1.8', 'continuity': '1.2', 'comfort': '1.9'}
GROUPS = [  # stage 3: the screens, in the plan's order
    ('3a', 'Timeline and story line', ['timeline', 'storyline']),
    ('3b', 'History', ['history']),
    ('3c', 'Map Studio', ['mapstudio']),
    ('3d', 'Looks', ['looks']),
    ('3e', 'Shots and Export', ['present']),
    ('3f', 'Space maps, planets and the Galaxy Studio', ['space', 'planets', 'galaxystudio']),
    ('3g', 'Star maps', ['starmap']),
    ('3h', 'Flat maps, city maps, building a city', ['flatcity', 'citybuild']),
    ('3i', 'Views, the globe, Properties', ['views', 'properties']),
    ('3j', 'Menus and bars, the start and projects, windows', ['shell', 'start', 'dialogs']),
]
GROUP_OF = {a: g for g, _, areas in GROUPS for a in areas}
# Where a point of a cross part with no shared step lands, by the words of its place.
WHERE_GROUP = [(r'timeline|story', '3a'), (r'history', '3b'), (r'map studio|new map', '3c'), (r'looks', '3d'),
               (r'shot|export|presentation', '3e'), (r'solar|galax|planet|space', '3f'), (r'star map', '3g'),
               (r'city|flat', '3h'), (r'view|globe|properties', '3i')]
PER_STEP = 32  # points of stage 3 in one step, about


def assign():
    top_pids = {}
    for i, t in enumerate(R['top'], 1):
        for pid in t.get('pids', []):
            top_pids.setdefault(pid, i)
    idea_step = {n: s for s, _, ns, _ in SHARED for n in ns}
    rows = []
    for a in R['areas']:
        for p in a['points']:
            pid, kind, prio, size = p['pid'], p['kind'], int(p['priority']), p['size']
            text = p['where'] + ' ' + p['text']
            step = None
            if pid in top_pids and top_pids[pid] in idea_step:
                step = idea_step[top_pids[pid]]
            elif a['id'] in CROSS_HOME:
                step = CROSS_HOME[a['id']]
                for s, _, _, rx in SHARED:  # a point of the part about another shared thing goes there
                    if s != step and re.search(rx, text, re.I) and not re.search(SHARED[[x[0] for x in SHARED].index(step)][3], text, re.I):
                        step = s
                        break
            elif a.get('acrossTheApp'):
                for s, _, _, rx in SHARED:
                    if re.search(rx, text, re.I):
                        step = s
                        break
                if not step:
                    step = CROSS_HOME.get(a['id'])
                if not step:  # journeys, session, scale: to the screen they are about, or stage 5
                    g = next((g for rx, g in WHERE_GROUP if re.search(rx, p['where'], re.I)), None)
                    step = g or '5'
            elif a['id'] == 'words':
                step = '5'
            elif kind == 'fault' and prio == 1:
                step = '2'
            elif size == 'large':
                step = '4' if prio > 1 else GROUP_OF[a['id']]
            else:
                step = GROUP_OF[a['id']]
            rows.append({'pid': pid, 'area': a['id'], 'step': step, 'kind': kind, 'priority': prio, 'size': size,
                         'where': p['where'], 'text': p['text'], 'done': p.get('done', '')})
    # Stage 3 groups split into steps of about PER_STEP, big gains first; stage 2 into steps by group.
    by = collections.defaultdict(list)
    for r in rows:
        by[r['step']].append(r)
    for g, _, _ in GROUPS:
        ps = sorted(by.get(g, []), key=lambda r: (r['priority'], r['area'], r['where']))
        n = max(1, round(len(ps) / PER_STEP))
        for i, r in enumerate(ps):
            r['step'] = f'{g}.{i * n // len(ps) + 1}'
    TWO = {'a': '1', 'b': '1', 'c': '2', 'd': '2', 'e': '2', 'f': '3', 'g': '3', 'h': '3', 'i': '4', 'j': '4'}
    for r in by.get('2', []):
        r['step'] = '2.' + TWO[GROUP_OF.get(r['area'], '3j')[1]]
    return rows


def load():
    old = {r['pid']: r for r in json.load(open(WL))['points']} if os.path.exists(WL) else {}
    rows = assign()
    for r in rows:
        o = old.get(r['pid'])
        if o:
            r['step'] = o.get('step', r['step'])  # a step once given stays (a helper may have moved it)
            r['state'], r['note'] = o.get('state', 'to do'), o.get('note', '')
        else:
            r['state'], r['note'] = ('done', r['done']) if r['done'].startswith('Done') else ('to do', '')
        r.pop('done', None)
    return rows


def save(rows):
    json.dump({'about': __doc__.strip().split('\n')[0], 'points': rows}, open(WL, 'w'), indent=1, ensure_ascii=False)
    names = {s: n for s, n, _, _ in SHARED}
    names.update({g: n for g, n, _ in GROUPS})
    names.update({'2': 'The worst faults', '4': 'Big additions', '5': 'One name for each thing; the checklist closed'})
    def name(step):
        base = step.split('.')[0] if step[0] in '25' else step.rsplit('.', 1)[0] if step[0] == '3' else step
        return names.get(step) or names.get(base, '')
    def order(s):
        head, _, tail = s.partition('.')
        return (int(head[0]), head[1:], int(tail) if tail.isdigit() else 0)
    steps = sorted({r['step'] for r in rows}, key=order)
    L = ['# The overhaul\'s checklist (plan D486, `docs/UI_REVIEW_PLAN.md`)', '',
         'Made by `worklist.py` from `worklist.json`; do not edit by hand. Every point of the review, by stage and step: '
         'to do, done, or not kept (and why).', '']
    tot = collections.Counter(r['state'] for r in rows)
    L.append(f"**{tot['done']} done, {tot['not kept']} not kept, {tot['to do']} to do** of {len(rows)}.")
    L.append('')
    L.append('| Step | What | Points | Done |')
    L.append('|---|---|---|---|')
    for s in steps:
        rs = [r for r in rows if r['step'] == s]
        L.append(f"| {s} | {name(s)} | {len(rs)} | {sum(1 for r in rs if r['state'] != 'to do')} |")
    L.append('')
    for s in steps:
        L.append(f'## {s}. {name(s)}')
        L.append('')
        for r in sorted((r for r in rows if r['step'] == s), key=lambda r: (r['priority'], r['pid'])):
            box = {'to do': '[ ]', 'done': '[x]', 'not kept': '[-]'}[r['state']]
            note = f" — {r['note']}" if r['note'] else ''
            L.append(f"- {box} `{r['pid']}` P{r['priority']} {r['kind']}: {r['text'][:110]}{'…' if len(r['text']) > 110 else ''}{note}")
        L.append('')
    open(os.path.join(HERE, 'CHECKLIST.md'), 'w').write('\n'.join(L))


if __name__ == '__main__':
    rows = load()
    a = sys.argv[1:]
    note = ''
    if '--note' in a:
        i = a.index('--note'); note = a[i + 1]; a = a[:i] + a[i + 2:]
    if a and a[0] == 'step':
        full = {p['pid']: p for ar in R['areas'] for p in ar['points']}
        sel = [r for r in rows if r['step'] == a[1] or r['step'].startswith(a[1] + '.')]
        print(json.dumps([dict(full[r['pid']], step=r['step'], state=r['state']) for r in sel], indent=1, ensure_ascii=False))
        sys.exit()
    if a and a[0] in ('done', 'skip'):
        pids = a[2:] if a[0] == 'done' else a[1:]
        for r in rows:
            if r['pid'] in pids:
                r['state'] = 'done' if a[0] == 'done' else 'not kept'
                r['note'] = note or (f'Done in step {a[1]}' if a[0] == 'done' else r['note'])
    save(rows)
    c = collections.Counter(r['step'].split('.')[0] if r['step'][0] != '1' else '1' for r in rows)
    print(len(rows), 'points;', dict(sorted(c.items())))
