import marks, numpy as np
fov = lambda W, r, D=60: 2 * np.degrees(np.arctan(np.tan(np.arcsin(2.598 / D)) * (W / 2) / r))
# on a system's map, 28 degrees over its plane: the dark middle 11 points in radius
marks.cut('sys-true.png', 150, 100, 28, 0, 5e6, 11.5, 1.35, fov(150, 11)); marks.cut('sys-warm.png', 150, 100, 28, 0, 6200, 11.5, 1.35, fov(150, 11), tint=marks.warm); marks.cut('sys-dark.png', 60, 60, 28, 0, 1, 13, 0, fov(60, 11), disc=False, rim=.5)
# the same three times as large, for the sheet of ways
marks.cut('big-true.png', 450, 300, 28, 0, 5e6, 11.5, 1.35, fov(450, 33)); marks.cut('big-warm.png', 450, 300, 28, 0, 6200, 11.5, 1.35, fov(450, 33), tint=marks.warm); marks.cut('big-dark.png', 180, 180, 28, 0, 1, 13, 0, fov(180, 33), disc=False, rim=.4)
# on a star map: seen a little more from the side, small
marks.cut('star-hole.png', 72, 48, 16, -16, 5e6, 10, 1.6, fov(72, 6.2)); marks.cut('star-hole-big.png', 216, 144, 16, -16, 5e6, 10, 1.6, fov(216, 18.6))
