import hole, time
t = time.time(); D = 30; P = hole.Paths(D); a = hole.draw(938, 964, hole.camera(D, 9, roll=-14, fov=58), dict(T=1.5e6, rin=3, rout=16, gain=1.6, soft=.5), ss=2, paths=P); hole.save(a, 'c-globe.png'); print(round(time.time() - t, 1))
