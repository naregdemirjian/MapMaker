"""Turns an invented planet made by the app's tool into the two pictures the globe concept loads.

    node docs/research/planet-realism/scripts/stage3/s3.ts <cache folder> 3 <planet folder>     (about 4 minutes)
    python planet.py <planet folder> <prepared pictures folder>

Reads world.png (the ground as seen from space, 4096 x 2048) and planet-base-heights.i16 (metres); writes
planet_day.jpg, its seas coloured by depth (a narrow light shelf, dark deep water), and planet_heights.i16.
"""
import shutil
import sys

import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
day = np.asarray(Image.open(f'{src}/world.png').convert('RGB')).astype(np.float32)
h = np.fromfile(f'{src}/planet-base-heights.i16', dtype='<i2').reshape(day.shape[:2]).astype(np.float32)
deep, shelf = np.array([3, 8, 26], np.float32), np.array([10, 32, 54], np.float32)
t = np.clip(-h / 300, 0, 1)[..., None] ** 0.6
sea = shelf + (deep - shelf) * t
out = np.where((h < 0)[..., None], sea, day)
Image.fromarray(out.round().astype(np.uint8)).save(f'{dst}/planet_day.jpg', quality=92)
shutil.copyfile(f'{src}/planet-base-heights.i16', f'{dst}/planet_heights.i16')
print('sea share %.3f' % (h < 0).mean())
