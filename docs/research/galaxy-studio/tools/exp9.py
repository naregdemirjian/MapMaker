# Each spiral twin brought to the judging view's scale (half-light radius about 220 px), then measured. Review only.
import sys
sys.path.insert(0, '/tmp/claude-0/s/499166887802/scratchpad/gs-plan/review/appearance-lens')
from PIL import Image
import measlib as M
R_ = '/tmp/claude-0/s/499166887802/scratchpad/gs-plan/refs/%s/img.jpg'
OUT = '/tmp/claude-0/s/499166887802/scratchpad/gs-plan/review/appearance-lens/'
for nm, p, crop in (('M51 (72 % crop)', 'heic0506a', 0.72), ('M101', 'heic0602a', 1), ('NGC1300', 'opo0501a', 1), ('NGC4414', 'opo9925a', 1)):
    im = Image.open(R_ % p).convert('RGB')
    if crop < 1: im = im.crop((0, 0, int(crop * im.width), im.height))
    rh0 = M.measure_img(im) if hasattr(M, 'measure_img') else None
    tmp = OUT + f'tw-{p}.png'; im.save(tmp)
    r0 = M.measure(tmp)
    f = 220.0 / r0['r_half_px']
    sm = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    tmp2 = OUT + f'tw-{p}-220.png'; sm.save(tmp2)
    r = M.measure(tmp2)
    print(nm.ljust(16), f"published r_half {r0['r_half_px']}: knots {r0['knots_per_rh2']}, max/med {r0['knot_diam_max_over_med']}, fine {r0['fine0.02']}, dark {r0['dark_frac']}",
          f" | at r_half {r['r_half_px']}: knots {r['knots_per_rh2']}, max/med {r['knot_diam_max_over_med']}, fine {r['fine0.02']}, dark {r['dark_frac']}"); sys.stdout.flush()
