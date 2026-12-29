# The trial's little library: real regions of the Earth, 800 km square, cells of 1 km (python3 -I kit/sources.py)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, tiles, time
REGIONS = [('alps', 10, 46.3), ('caucasus', 44, 42), ('zagros', 51, 31), ('himalaya', 84, 28.5), ('andes', -70, -33), ('newzealand', 170, -44),
  ('pyrenees', 0.5, 42.5), ('coastmts', -124, 51), ('norway', 8, 61), ('japan', 138, 36), ('taiwan', 121, 24), ('atlas', -5, 32),
  ('appalachians', -79, 38), ('anatolia', 33, 38), ('apennines', 13, 42), ('dinarides', 18, 44), ('galicia', -7, 42), ('scotland', -4.5, 57),
  ('sumatra', 101, 0), ('newguinea', 145, -6), ('plains', -100, 40), ('amazon', -62, -5), ('ethiopia', 39, 9), ('borneo', 115, 2),
  ('madagascar', 47, -19), ('alaska', -150, 62), ('patagonia', -72, -48), ('carpathians', 24, 46), ('kamchatka', 159, 55), ('yunnan', 101, 26),
  ('mexico', -100, 19), ('iran-ne', 58, 36), ('altai', 88, 49), ('tienshan', 78, 42), ('colorado', -110, 37), ('nevada', -116, 39.5),
  ('california', -120, 37), ('morocco-coast', -9, 30), ('turkey-n', 37, 41), ('greece', 22, 39), ('korea', 128, 37), ('vietnam', 106, 16),
  ('ghats', 76, 12), ('drakensberg', 29, -29), ('tasmania', 146.5, -42), ('queensland', 146, -19), ('urals', 59, 58), ('siberia', 100, 62),
  ('sahara', 8, 24), ('arabia', 45, 22), ('europe-plain', 20, 52), ('china-plain', 116, 33), ('ganges', 82, 26), ('congo', 22, 0)]
if __name__ == '__main__':
    for name, lon, lat in REGIONS:
        t = time.time(); z = 8 if abs(lat) < 30 else 7
        h = tiles.local(lon, lat, 400, 1.0, z)
        np.save(os.environ.get('LBE_OUT', 'out').rstrip('/') + f'/src-{name}.npy', h.astype(np.float32))
        print(name, h.shape, int(h.min()), int(h.max()), 'land', round(float((h > 0).mean()), 2), round(time.time() - t, 1), 's', flush=True)
