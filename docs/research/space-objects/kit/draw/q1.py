import marks, numpy as np
fov = lambda W, r, D=60: 2 * np.degrees(np.arctan(np.tan(np.arcsin(2.598 / D)) * (W / 2) / r))
marks.cut('q-sys.png', 450, 300, 28, 0, 9e4, 15, 3.2, fov(450, 26))          # the quasar in its own system
marks.cut('q-star.png', 240, 160, 16, -16, 9e4, 13, 3.2, fov(240, 13))       # and close by on the star map
