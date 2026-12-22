# Reads a recording of kit/page-held.e2e.ts (D4015): which functions held the page, and by which path they were called.
#   python3 -I page_held.py <recording.cpuprofile> [from s] [to s] [a function's name: when it ran, and for whom]
import collections, json, sys

p = json.load(open(sys.argv[1]))
lo, hi = float(sys.argv[2]) if len(sys.argv) > 2 else 0, float(sys.argv[3]) if len(sys.argv) > 3 else 1e9
want = sys.argv[4] if len(sys.argv) > 4 else None
nodes = {n['id']: n['callFrame'] for n in p['nodes']}
parent = {c: n['id'] for n in p['nodes'] for c in n.get('children', [])}
name = lambda k: nodes[k]['functionName'] or '(no name)'
own, paths, runs, t = collections.Counter(), collections.Counter(), [], 0.0
for k, d in zip(p['samples'], p['timeDeltas']):
    t += d / 1e6
    if not lo <= t <= hi or name(k) == '(idle)':
        continue
    path = [k]
    while path[-1] in parent:
        path.append(parent[path[-1]])
    names = [name(q) for q in path[:-1]] or [name(k)]
    if want:
        if want not in names:
            continue
        names = names[names.index(want):]
        if runs and t - runs[-1][1] < 0.05:
            runs[-1][1] = t
        else:
            runs.append([t, t])
    own[f"{name(k)} (line {nodes[k]['lineNumber'] + 1})"] += d / 1e6
    paths[' < '.join(names[:9])] += d / 1e6
print(f'busy {sum(own.values()):.1f} s; by function:')
for n, s in own.most_common(12):
    print(f'  {s:6.1f} s  {n}')
print('by path:')
for n, s in paths.most_common(9):
    print(f'  {s:6.1f} s  {n[:260]}')
if want:
    print('ran at:', '; '.join(f'{a:.1f} to {b:.1f} s' for a, b in runs if b - a > 0.1))
