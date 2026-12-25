# Where a flight's film (frames.mjs) jumps: a frame that differs from the one before by far more than its neighbours do.
#   python3 -I jumps.py <folder of frames>...
# (Filmed with `sharp: false` there is one that should be: the picture gone sharp, half a second after the arrival, some 0.5 to 0.8.
# Only the pictures frames.json counts are looked at: a folder can hold older ones.)
import json, sys, os
import numpy as np
from PIL import Image, ImageFilter
for d in sys.argv[1:]:
    fs = sorted(f for f in os.listdir(d) if f.endswith('.jpg')); told = os.path.join(d, 'frames.json')
    if os.path.exists(told): fs = fs[:len(json.load(open(told)))]
    a = [np.asarray(Image.open(os.path.join(d, f)).convert('RGB').resize((320, 198), Image.BOX).filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32) for f in fs]
    diff = np.array([np.abs(a[i + 1] - a[i]).mean() for i in range(len(a) - 1)]); peak = np.array([np.abs(a[i + 1] - a[i]).max() for i in range(len(a) - 1)])
    out = []
    for i in range(len(diff)):
        near = np.r_[diff[max(0, i - 4):i], diff[i + 1:i + 5]]; m = np.median(near) if len(near) else 0
        if diff[i] > 2.2 * m + 0.12: out.append(f'{fs[i + 1][:4]}: {diff[i]:.2f} (beside it {m:.2f}, the most {peak[i]:.0f})')
    print(os.path.basename(d.rstrip('/')), len(fs), 'frames; jumps:', '; '.join(out) or 'none')
