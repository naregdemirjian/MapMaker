# The judging kit's whole run (D903; the plan, section 6): the four Hubble twins, today's spirals and the controls, all
# at the judging scale; each measure's band (the twins' range) and its band widened by a quarter (an eighth of its width
# each side); which measures gate (every control outside the widened band) and which only inform; where today's fall.
#   python3 -I run.py <renders folder (shoot.mjs's)> <out folder>
# Writes <out>/results.json, <out>/table.md and the pictures as measured (<out>/judged/*.jpg), and reproduces the
# planning's own figures for the twins (no JPEG, knots from 2 px) to show its bands come back.
import json, os, sys
import numpy as np
from PIL import Image

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import measure as M
import controls as C

# Today's spirals as shoot.mjs draws them (jobs.json): the studio's new spiral first (the gap sheet's).
TODAY = ['studio-default', 'own-default', 'own-two-arms', 'milkyway']

# Every measure: its key, its plain name, what it is (texture: tested by the controls; colour of a region: plain noise
# has none to test; outskirts: texture beyond the disc) and its standing in the plan before this kit.
MEASURES = [
    ('fine0.02', 'Fine detail (light varying at 2 % of the half-light radius)', 'texture', 'gates'),
    ('knots_per_rh2', 'Pink knots, the planning\'s (pinker than red by 0.07), per half-light radius squared', 'texture', 'gates'),
    ('knot_diam_max_over_med', 'Largest of those knots over the median', 'texture', 'gates'),
    ('dark_frac', 'Dark share (darker than around)', 'texture', 'gates'),
    ('core_b/r', 'Middle\'s colour, blue over red', 'colour', 'gates'),
    ('ps_slope', 'Spectrum slope, at the judging scale', 'texture', 'informs'),
    ('outer_b/r', 'Outer colour, blue over red', 'colour', 'informs'),
    ('b/r_spread', 'Large-scale colour variety', 'texture', 'informs'),
    ('colour_fine', 'Small-scale colour variety: colour changing from place to place at a knot\'s size', 'texture', 'new'),
    ('pink_knots_per_rh2', 'Pink knots by hue contrast, per half-light radius squared', 'texture', 'new'),
    ('blue_knots_per_rh2', 'Blue knots by hue contrast, per half-light radius squared', 'texture', 'new'),
    ('knot_size_slope', 'Knot sizes: how fast bigger knots grow rarer (the slope)', 'texture', 'new'),
    ('knot_hue_max_over_med', 'Knot sizes: the biggest pink or blue knot over the typical one (across)', 'texture', 'new'),
    ('dust_arm_frac', 'Dust on the arms: darker and redder features, share of the arms', 'texture', 'new'),
    ('dust_aligned', 'Dust along the arms: long dark-red features lying along them', 'texture', 'new'),
    ('dust_red', 'Dust on the arms: dark places redder than the light round them (step 5a)', 'texture', 'new'),
    ('dust_width_px', 'Dust features: how wide, px at the judging scale (step 5a)', 'texture', 'new'),
    ('dust_length_px', 'Dust features: how long, px at the judging scale (step 5a)', 'texture', 'new'),
    ('arm_contrast', 'Arm contrast: a ring\'s brightest tenth over its faintest', 'texture', 'new'),
    ('arm_m14', 'Arm order: a ring\'s changes made by one to four arms', 'texture', 'new'),
    ('outskirts_light', 'Outskirts (1.6–2.6 radii): their light beside the arms\'', 'outskirts', 'new'),
    ('outskirts_clumps', 'Outskirts: how clumpy round each ring', 'outskirts', 'new'),
    ('outskirts_b/r', 'Outskirts: colour, blue over red', 'outskirts', 'new'),
    ('outskirts_points_per_rh2', 'Outskirts: point sources per half-light radius squared', 'outskirts', 'new'),
]
# (The planning's bands, section 6, as it measured them: no JPEG, knots from 2 px.)
PLANNING = {'fine0.02': (0.137, 0.199), 'knots_per_rh2': (73, 192), 'knot_diam_max_over_med': (5.2, 13.1), 'dark_frac': (0.214, 0.314), 'core_b/r': (0.82, 0.90)}


def widened(lo, hi):
    w = (hi - lo) / 8
    return lo - w, hi + w


def main(renders, out):
    os.makedirs(os.path.join(out, 'judged'), exist_ok=True)
    twins = json.load(open(os.path.join(KIT, 'twins.json')))
    res = {'twins': {}, 'today': {}, 'controls': {}, 'planning_repro': {}}
    for t in twins:
        path = os.path.join(KIT, t['file'])
        res['twins'][t['name']] = M.judge(path, t['crop'], os.path.join(out, 'judged', f"twin-{t['name'].replace(' ', '')}.jpg"))
        # (The planning's way: no JPEG, knots from 2 px.)
        M.KNOT_MIN = 2
        p = M.judge(path, t['crop'], jpeg=False)
        M.KNOT_MIN = 3
        res['planning_repro'][t['name']] = {k: p.get(k) for k in PLANNING}
        print('twin', t['name'], 'measured'); sys.stdout.flush()
    for name in TODAY + [n for n in ('studio-default-s4',) if os.path.exists(os.path.join(renders, n + '.png'))]:
        path = os.path.join(renders, name + '.png')
        if not os.path.exists(path):
            print('no render of', name); continue
        res['today'][name] = M.judge(path, None, os.path.join(out, 'judged', f'today-{name}.jpg'))
        M.KNOT_MIN = 2
        p = M.judge(path, None, jpeg=False)
        M.KNOT_MIN = 3
        res['planning_repro'][name] = {k: p.get(k) for k in PLANNING}
        print('today', name, 'measured'); sys.stdout.flush()
    # The controls, made from the twins as measured.
    cdir = os.path.join(out, 'controls')
    tw = [os.path.join(out, 'judged', f"twin-{t['name'].replace(' ', '')}.jpg") for t in twins]
    os.makedirs(cdir, exist_ok=True)
    xs, prof = C.profile(tw)
    aim = float(np.median([res['twins'][t['name']]['fine0.02'] for t in twins]))
    res['control_settings'] = {'aim_fine0.02': aim, 'beta': C.BETA, 'strengths': C.STRENGTHS, 'seeds': C.SEEDS}
    for colour in (False, True):
        base, sky = C.disc(xs, prof, colour)
        for kind in ('fractal', 'grain'):
            a1 = C.strength(base, sky, kind, aim)
            for s in C.STRENGTHS:
                for seed in C.SEEDS:
                    name = f"{kind}-{'colour' if colour else 'grey'}-x{s:g}-seed{seed}"
                    png = os.path.join(cdir, name + '.png')
                    Image.fromarray(np.round(C.picture(base, sky, kind, a1 * s, seed) * 255).astype(np.uint8)).save(png)
                    res['controls'][name] = {'kind': kind, 'colour': 'twins\'' if colour else 'grey', 'strength': s, 'amplitude': round(a1 * s, 4), 'seed': seed,
                                             **M.judge(png, None, os.path.join(out, 'judged', f'control-{name}.jpg'))}
            print('controls', kind, 'colour' if colour else 'grey', 'amplitude', round(a1, 4)); sys.stdout.flush()
    # Bands and standing. The controls at the twins' own texture (strength 1: two kinds, two discs, two seeds) decide,
    # and must miss clearly: outside the range widened by half (a quarter of its width each side; a render passes inside
    # it widened by a quarter). Those at half and twice the texture say how far a gate holds. Outskirts inform while the
    # photographs show too little of them (under nine tenths of the zone in any twin).
    decisive = {n: c for n, c in res['controls'].items() if c['strength'] == 1.0}
    inside = lambda v, w: v is not None and w[0] <= v <= w[1]
    clear = lambda lo, hi: (lo - (hi - lo) / 4, hi + (hi - lo) / 4)
    rows = []
    for key, name, what, before in MEASURES:
        tv = [res['twins'][t['name']].get(key) for t in twins]
        have = [v for v in tv if v is not None]
        row = {'key': key, 'name': name, 'what': what, 'before': before, 'twins': tv}
        if len(have) < len(tv):
            row['band'] = None
            row['standing'] = 'informs'
            row['why'] = 'not every twin has it'
        else:
            lo, hi = min(have), max(have)
            row['band'], row['widened'] = [lo, hi], [round(x, 4) for x in widened(lo, hi)]
            row['controls_passing'] = sorted(n for n, c in decisive.items() if inside(c.get(key), clear(lo, hi)))
            row['sweep_passing'] = sorted(n for n, c in res['controls'].items() if c['strength'] != 1.0 and inside(c.get(key), row['widened']))
            seen = min(res['twins'][t['name']].get('outskirts_seen') or 0 for t in twins)
            if what == 'colour':
                row['standing'] = before
                row['why'] = 'the colour of a region: plain noise has none of its own (the grey controls fail it, the coloured ones carry the twins\')'
            elif row['controls_passing']:
                row['standing'] = 'informs'
                row['why'] = f"{len(row['controls_passing'])} of {len(decisive)} controls at the twins' texture come within it"
            elif what == 'outskirts' and seen < 0.9:
                row['standing'] = 'informs'
                row['why'] = f'the photographs show only {seen:.0%} of the outskirts in the least of them'
            else:
                row['standing'] = 'gates'
                row['why'] = 'every control at the twins\' texture fails it' + (f"; at half or twice it {len(row['sweep_passing'])} of {len(res['controls']) - len(decisive)} pass" if row['sweep_passing'] else '; at half and twice it too')
        vals = [c[key] for c in res['controls'].values() if c.get(key) is not None]
        row['controls_range'] = [min(vals), max(vals)] if vals else [None, None]
        row['today'] = {n: res['today'][n].get(key) for n in res['today']}
        if row.get('widened'):
            row['today_in'] = {n: inside(v, row['widened']) for n, v in row['today'].items()}
        rows.append(row)
    # The gate as a whole (every gating measure inside its band) against every control, at every strength.
    gating = [r for r in rows if r['standing'] == 'gates']
    res['gate'] = {'measures': [r['key'] for r in gating], 'controls': {n: sum(inside(c.get(r['key']), r['widened']) for r in gating) for n, c in res['controls'].items()},
                   'today': {n: sum(inside(res['today'][n].get(r['key']), r['widened']) for r in gating) for n in res['today']}}
    res['gate']['any_control_passes'] = any(v == len(gating) for v in res['gate']['controls'].values())
    res['measures'] = rows
    with open(os.path.join(out, 'results.json'), 'w') as f:
        json.dump(res, f, indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o))
    # A plain table.
    fmt = lambda v: '–' if v is None else (f'{v:.3g}' if isinstance(v, float) else str(v))
    lines = ['| Measure | Twins (M51, M101, NGC 1300, NGC 4414) | Band, widened | Controls (lowest–highest) | Today: studio default (others) | Use |', '|---|---|---|---|---|---|']
    for r in rows:
        today = r['today']
        first = today.get('studio-default')
        others = ', '.join(fmt(today[n]) for n in today if n not in ('studio-default', 'studio-default-s4'))
        band = f"{fmt(r['widened'][0])}–{fmt(r['widened'][1])}" if r.get('widened') else '–'
        lines.append(f"| {r['name']} | {', '.join(fmt(v) for v in r['twins'])} | {band} | {fmt(r['controls_range'][0])}–{fmt(r['controls_range'][1])} | {fmt(first)} ({others}) | {r['standing']} |")
    with open(os.path.join(out, 'table.md'), 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print('\n'.join(lines))
    print('gating:', res['gate']['measures'])
    print('most gating measures any control passes:', max(res['gate']['controls'].values()), 'of', len(gating), '; whole gate passed by a control:', res['gate']['any_control_passes'])
    print('today, gating measures passed:', res['gate']['today'])


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
