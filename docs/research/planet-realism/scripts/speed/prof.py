# The heaviest functions of a V8 .cpuprofile by their own time.
import json, sys, collections
p = json.load(open(sys.argv[1])); nodes = {n['id']: n for n in p['nodes']}
dt = p['timeDeltas']; own = collections.Counter()
for s, d in zip(p['samples'], dt):
    f = nodes[s]['callFrame']; own[(f['functionName'] or '(anonymous)', f['url'].split('/')[-1], f['lineNumber'] + 1)] += d
tot = sum(own.values())
for (name, url, line), t in own.most_common(int(sys.argv[2]) if len(sys.argv) > 2 else 25):
    print(f'{100*t/tot:5.1f} %  {t/1e6:6.2f} s  {name}  {url}:{line}')
print(f'total {tot/1e6:.1f} s')
