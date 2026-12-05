# (D342) How much of a bench world's land lies under 1, 2, 5 and 10 % slope from one cell of its relief at about
# 5 km to the next (the steeper of the slopes to the cell on the right and the cell below; D283's measure, whose
# marks for the Earth's ground at 4.4 km are 70.8, 83.4, 94.6 and 98.8 %). Ice-free land is not told apart here.
#   python slope-shares.py <scratch> <name> ...
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phase0'))
from planetlib import *
S = sys.argv[1]
for name in sys.argv[2:]:
    P = Planet(S + '/s2/' + name, water=False); h = P.h.astype(np.float32); n = P.N
    side = np.sqrt(cube_area(n)) * 1000
    sx = np.abs(h[:, :-1, 1:] - h[:, :-1, :-1]); sy = np.abs(h[:, 1:, :-1] - h[:, :-1, :-1])
    s = np.maximum(sx, sy) / side[:, :-1, :-1]; land = (h[:, :-1, :-1] > 0) & (h[:, :-1, 1:] > 0) & (h[:, 1:, :-1] > 0)
    lat = np.degrees(np.arcsin(cube_xyz(n)[:, :-1, :-1, 2])); ok = land & (np.abs(lat) < 60); w = cube_area(n)[:, :-1, :-1][ok]
    print(name, 'land under 1, 2, 5, 10 % slope:', ', '.join('%.1f' % (100 * w[s[ok] < t].sum() / w.sum()) for t in (0.01, 0.02, 0.05, 0.10)), '%%; middle cell %.2f km' % np.median(side / 1000))
