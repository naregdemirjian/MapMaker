# The lines of p1.sh (one file each) side by side, measure by measure.   python p1side.py <p1 output> ...
import sys, re
cols = []
for f in sys.argv[1:]:
    t = open(f).read(); d = {}
    for part in t.split('|'):
        m = re.match(r'\s*(\w+) ([\d.]+) \(([\d.]+)\.\.([\d.]+)\)(?: E=([\d.]+))?', part)
        if m: d[m.group(1)] = (m.group(2), m.group(5))
    cols.append(d)
keys = list(cols[0].keys())
print('%-14s %8s ' % ('', 'Earth') + ' '.join('%10s' % f.split('/')[-1].replace('p1-', '').replace('.txt', '') for f in sys.argv[1:]))
for k in keys: print('%-14s %8s ' % (k, cols[0][k][1] or '') + ' '.join('%10s' % c.get(k, ('?',))[0] for c in cols))
