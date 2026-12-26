import hole, numpy as np
D = 30; c = hole.camera(D, 9, fov=60); c = dict(c, f=-c['f'], r=-c['r'])   # looking away from it: the app's plain sky
P = hole.Paths(D); hole.save(hole.draw(918, 404, c, None, ss=2, paths=P, turn=np.eye(3)), 'c-sky.png')
