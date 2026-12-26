import sys, time, numpy as np, hole, sky
from PIL import Image
which = sys.argv[1]; t = time.time(); D = 30; P = hole.Paths(D); fed = dict(T=1.5e6, rin=3, rout=16, gain=1.6, soft=.5)
if which == 'close': hole.save(hole.draw(930, 714, hole.camera(D, 9, roll=-14), fed, ss=3, paths=P), 'c-close.png')
if which == 'fed': hole.save(hole.draw(950, 520, hole.camera(D, 9, roll=-14, fov=66), fed, ss=3, paths=P), 'c-fed.png')
if which == 'quiet': hole.save(hole.draw(950, 520, hole.camera(D, 9, roll=-14, fov=66), None, ss=3, paths=P), 'c-quiet.png')
if which == 'row':   # for the strip of three distances: the small one and the quasar
    hole.save(hole.draw(604, 424, hole.camera(D, 9, roll=-14, fov=58), fed, ss=3, paths=P), 'c-row-ossa.png')
    a = hole.draw(604, 424, hole.camera(D, 13, roll=12, fov=58), dict(T=9e4, rin=3, rout=22, gain=5.5, soft=.6), ss=3, paths=P, glare=2.6); hole.save(a, 'c-row-ishkar.png')
print(which, round(time.time() - t, 1))
