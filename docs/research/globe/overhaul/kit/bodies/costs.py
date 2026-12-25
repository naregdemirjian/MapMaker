# python3 -I costs.py <costs.json>: the table of costs from the photographer's samples. The sets are timed turn about, so each
# round gives a ratio to the first set measured beside it; other work on the computer only ever adds time. For each half of the
# rounds (the two runs): the middle of the rounds' ratios; and for all rounds the middle, and the ratio of the least times.
import json, sys
got = json.load(open(sys.argv[1]))
def middle(l): l = sorted(l); n = len(l); return (l[(n - 1) // 2] + l[n // 2]) / 2
for view, sets in got.items():
    names = list(sets); print(view)
    for k in names:
        line = [k.ljust(12)]
        for how, word in (('quick', 'on the move'), ('sharp', 'at rest')):
            a, b = sets[k][how], sets[names[0]][how]; r = [x / y for x, y in zip(a, b)]; h = len(r) // 2
            line.append(f'{word}: {middle(a):.0f} ms, x {middle(r[:h]):.2f} {middle(r[h:]):.2f} (all {middle(r):.2f}, of the least {min(a) / min(b):.2f})')
        print('  ' + ' | '.join(line))
