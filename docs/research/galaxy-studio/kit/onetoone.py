# The 1:1 kit (D907; the plan, section 6, "Your eye and the blind sheet"): arm, inter-arm and middle pieces of the
# studio's default spiral beside Hubble's full M51 and M101, at the same light-years a pixel (onetoone.json). One page a
# twin, at the user's map size (1,916 × 1,118), every piece one pixel to one: the render's drawn at the twin's scale by
# the app's own 3D (shoot.mjs), Hubble's cut from its full-size picture (fetch-blind.sh).
#   python3 -I onetoone.py jobs <jobs.json to write>
#   python3 -I onetoone.py pages <renders folder> <photographs folder> <out folder>
# Writes <out>/onetoone-M51.jpg and <out>/onetoone-M101.jpg.
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont

KIT = os.path.dirname(os.path.abspath(__file__))
Image.MAX_IMAGE_PIXELS = None
PAGE = (1916, 1118)
BG, INK, INK2 = (11, 11, 11), (239, 239, 239), (156, 156, 156)
NAMES = {'arm': 'An arm', 'gap': 'Between the arms', 'middle': 'The middle'}


def font(size, bold=False):
    for f in (f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def jobs(path):
    """The render's pieces as shoot.mjs jobs: from straight above, circling each piece's middle, at each twin's scale."""
    cfg = json.load(open(os.path.join(KIT, 'onetoone.json')))
    w, h = cfg['piece']
    r = cfg['render']
    out = []
    for t in cfg['twins']:
        # (makeSpaceView: pixels a light-year at the point circled = min(w, h) × 0.46 / radius × 2^zoom.)
        zoom = math.log2(r['radius_ly'] / (min(w, h) * 0.46 * t['ly_per_px']))
        for part, at in r['pieces'][t['name']].items():
            # (From straight above with the galaxy's x to the right and y up: longitude -90, no turn.)
            out.append({'name': f"onetoone-{t['name']}-{part}", 'galaxy': r['galaxy'], 'size': w, 'height': h, 'samples': r['samples'], 'smallSamples': 24,
                        'camera': {'lon': -90, 'lat': 89.9, 'zoom': round(zoom, 5), 'rotation': 0}, 'target': [at[0], at[1], 0]})
    json.dump(out, open(path, 'w'), indent=0)
    print(len(out), 'jobs')


def pages(renders, photos, out):
    cfg = json.load(open(os.path.join(KIT, 'onetoone.json')))
    w, h = cfg['piece']
    os.makedirs(out, exist_ok=True)
    for t in cfg['twins']:
        big = Image.open(os.path.join(photos, t['id'] + '.jpg')).convert('RGB')
        sheet = Image.new('RGB', PAGE, BG)
        d = ImageDraw.Draw(sheet)
        d.text((16, 10), f"One pixel to one: the new default spiral beside Hubble's full {t['name']}, both at {t['ly_per_px']:.2f} light-years a pixel", font=font(19, True), fill=INK)
        d.text((16, 36), f"Each piece {w} × {h} px, about {w * t['ly_per_px']:,.0f} × {h * t['ly_per_px']:,.0f} light-years. Left: drawn by the app (look 4, from straight above). Right: Hubble's picture, not resampled.", font=font(14), fill=INK2)
        y = 64
        for part in ('arm', 'gap', 'middle'):
            d.text((16, y), f"{NAMES[part]} · made by the app", font=font(14, True), fill=INK)
            d.text((16 + w + 16, y), f"{NAMES[part]} · {t['name']}, Hubble", font=font(14, True), fill=INK)
            y += 22
            r = Image.open(os.path.join(renders, f"onetoone-{t['name']}-{part}.png")).convert('RGB')
            if r.size != (w, h):
                raise SystemExit(f'{part}: the render is {r.size}, not {(w, h)}')
            cx, cy = t['pieces'][part]
            sheet.paste(r, (16, y))
            sheet.paste(big.crop((cx - w // 2, cy - h // 2, cx - w // 2 + w, cy - h // 2 + h)), (16 + w + 16, y))
            y += h + 12
        credit = {'M51': 'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA) (CC BY 4.0)',
                  'M101': 'European Space Agency & NASA; K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), Y.-H. Chu (University of Illinois, Urbana), Davide De Martin (ESA/Hubble); CFHT, NOAO (CC BY 4.0)'}[t['name']]
        # (The credit wrapped to the page's width.)
        words, line, ty = f"Hubble {t['id']}, full size ({t['width_px']:,} px across {t['fov_arcmin']}′, at {t['distance_ly'] / 1e6:.0f} million light-years as ESA/Hubble gives it): {credit}. For this sheet only, not in the app.".split(' '), '', y + 2
        for wd in words:
            if d.textlength((line + ' ' + wd).strip(), font=font(12)) > PAGE[0] - 32:
                d.text((16, ty), line, font=font(12), fill=INK2)
                ty, line = ty + 16, wd
            else:
                line = (line + ' ' + wd).strip()
        d.text((16, ty), line, font=font(12), fill=INK2)
        sheet.save(os.path.join(out, f"onetoone-{t['name']}.jpg"), quality=92, subsampling=0)
        print(os.path.join(out, f"onetoone-{t['name']}.jpg"))


if __name__ == '__main__':
    if sys.argv[1] == 'jobs':
        jobs(sys.argv[2])
    else:
        pages(*sys.argv[2:5])
