# Phase 1's bench: the middles (least to most) of p1score.ts's lines, beside the Earth's and the marks.
import sys, json, numpy as np
E = json.loads(open(sys.argv[1]).read().strip().splitlines()[-1]); R = [json.loads(l) for l in open(sys.argv[2]) if l.startswith('{')]
MARK = {'masses1M': (4, 7), 'masses1to10': (0, 4), 'top2': (65, 85), 'narrow': (0, 99), 'blocks1M': (2, 5), 'plates1M': (10, 20), 'top7': (70, 90), 'floorAge': (55, 75), 'greatest': (10, 30), 'under200': (22, 32), 'median': (330, 470), 'mid': (25, 40), 'high': (6, 13), 'top': (2, 6), 'lowfar': (8, 22), 'rifts': (10, 40), 'collisions': (10, 35), 'trenches': (35, 70), 'trenchCont': (20, 45), 'slides': (60, 120), 'ridges': (50, 90)}
EARTH_LINES = {'rifts': 27, 'collisions': 23, 'trenches': 51, 'trenchCont': 34, 'slides': 91, 'ridges': 67}   # Bird 2003, thousand km
out = ['%d planets' % len(R)]
for k in ('masses1M', 'masses1to10', 'top2', 'narrow', 'blocks1M', 'land', 'under200', 'median', 'mid', 'high', 'top', 'over4', 'over5', 'highest', 'lowfar', 'rifts', 'collisions', 'trenches', 'trenchCont', 'slides', 'ridges', 'plates1M', 'top7', 'floorAge', 'floorOld', 'crust', 'drowned', 'collided', 'greatest', 'histGreatest', 'histBlocks', 'histMasses', 'histPlates', 'histTop7'):
    a = np.array([r[k] for r in R], float); m = float(np.median(a)); mk = MARK.get(k)
    inside = '' if not mk else (' ok' if mk[0] <= m <= mk[1] else ' MISS')
    within = '' if not mk else ' [%d of %d in]' % (int(((a >= mk[0]) & (a <= mk[1])).sum()), len(a))
    out.append('%s %.4g (%.4g..%.4g)%s%s%s' % (k, m, a.min(), a.max(), ' E=%s' % (E[k] if k in E else EARTH_LINES.get(k)) if (k in E or k in EARTH_LINES) else '', inside, within))
print(' | '.join(out))
