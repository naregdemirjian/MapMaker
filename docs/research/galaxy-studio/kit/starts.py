# One table of every start (D907; the plan, section 6: "the approved starts are measured again at every step that changes
# the look"): each render named measured as the kit measures (face on, the judging scale), against the bands, standings
# and controls of the kit's last run (run.py's results.json), gates first. The studio's one start so far is its default
# spiral; beside it the studio's other designs made now, and today's galaxies as they are (look 1) and as look 4 would
# draw them on their own shapes (shoot.mjs's `older4`: decision 1's "after").
#   python3 -I starts.py <run.py's out folder> <renders folder> <out .md> <name=label> ...
import json, os, sys

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, KIT)
import measure as M


def fmt(v):
    if v is None:
        return '–'
    a = abs(v)
    return f'{v:.0f}' if a >= 100 else f'{v:.1f}' if a >= 10 else f'{v:.2f}' if a >= 1 else f'{v:.3f}'


def main(run_out, renders, out_md, pairs):
    res = json.load(open(os.path.join(run_out, 'results.json')))
    rows = sorted(res['measures'], key=lambda r: (r['standing'] != 'gates', res['measures'].index(r)))
    got = {}
    for p in pairs:
        name, label = p.split('=', 1)
        if name in res['today']:
            got[name] = (label, res['today'][name])
        else:
            got[name] = (label, M.judge(os.path.join(renders, name + '.png'), None, os.path.join(run_out, 'judged', f'start-{name}.jpg')))
        print('measured', name); sys.stdout.flush()
    inside = lambda v, w: v is not None and w is not None and w[0] <= v <= w[1]
    head = '| Measure | Use | Twins\' band, widened | Controls | ' + ' | '.join(l for l, _ in got.values()) + ' |'
    lines = [head, '|' + '---|' * (4 + len(got))]
    gates = {n: 0 for n in got}
    informs = {n: 0 for n in got}
    n_gate = sum(r['standing'] == 'gates' for r in rows)
    n_inform = sum(r['standing'] != 'gates' and bool(r.get('widened')) for r in rows)
    for r in rows:
        w = r.get('widened')
        cells = []
        for n, (_, m) in got.items():
            v = m.get(r['key'])
            ok = inside(v, w)
            if ok:
                (gates if r['standing'] == 'gates' else informs)[n] += 1
            cells.append(f"{fmt(v)} {'✓' if ok else '✗'}" if w else fmt(v))
        band = f"{fmt(w[0])} to {fmt(w[1])}" if w else '–'
        ctl = r.get('controls_range') or [None, None]
        lines.append(f"| {r['name']} | {r['standing']} | {band} | {fmt(ctl[0])} to {fmt(ctl[1])} | " + ' | '.join(cells) + ' |')
    lines.append(f"| **Gates passed** | | | no control more than {max(res['gate']['controls'].values())} of {n_gate} | " + ' | '.join(f'**{gates[n]} of {n_gate}**' for n in got) + ' |')
    lines.append(f"| **Informing measures inside** | | | | " + ' | '.join(f'{informs[n]} of {n_inform}' for n in got) + ' |')
    with open(out_md, 'w') as f:
        f.write('\n'.join(lines) + '\n')
    json.dump({n: {'label': l, 'gates': gates[n], 'informs': informs[n], 'of': [n_gate, n_inform], 'measures': {r['key']: m.get(r['key']) for r in rows}} for n, (l, m) in got.items()},
              open(os.path.splitext(out_md)[0] + '.json', 'w'), indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o))
    print('\n'.join(lines))
    sheet(run_out, got, gates, informs, n_gate, n_inform, os.path.splitext(out_md)[0] + '.jpg')


def sheet(run_out, got, gates, informs, n_gate, n_inform, out_jpg):
    """The table as pictures, at the user's map size: each start face on as measured, with how many gates it passes."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    font = lambda size, bold=False: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Regular'}.otf", size)
    page = Image.new('RGB', (1916, 1118), (11, 11, 11))
    d = ImageDraw.Draw(page)
    d.text((16, 10), f'The studio\'s one start, its other designs, and today\'s galaxies now and in look 4, measured by the judging kit: gates passed of {n_gate}, informing measures inside of {n_inform}', font=font(19, True), fill=(239, 239, 239))
    d.text((16, 36), 'A start passes when it is inside every gate (the twins\' range widened by a quarter, which plain noise fails) and your eye agrees. Informing measures only inform: plain noise reaches them.', font=font(14), fill=(156, 156, 156))
    names = list(got)
    cols, side, gap = 6, 296, 18
    rows = ['Made in the studio now (look 4): the default spiral, the one start so far, then other designs', 'Today\'s galaxies: as the app draws them now (look 1), and as look 4 would draw them on their own shapes']
    for k, said in enumerate(rows[:(len(names) + cols - 1) // cols]):
        d.text((16, 66 + k * (side + 250)), said, font=font(15, True), fill=(239, 239, 239))
    for i, n in enumerate(names):
        label, _ = got[n]
        p = os.path.join(run_out, 'judged', f'today-{n}.jpg')
        if not os.path.exists(p):
            p = os.path.join(run_out, 'judged', f'start-{n}.jpg')
        im = Image.open(p).convert('RGB')
        g = M.geometry(np.asarray(im).astype(np.float64) / 255.0)
        r = int(round(2.2 * g['rh']))
        a = np.asarray(im)
        sky = tuple(int(v) for v in np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)]), axis=0))
        t = Image.new('RGB', (2 * r, 2 * r), sky)
        t.paste(im, (r - g['cx'], r - g['cy']))
        x, y = 16 + (i % cols) * (side + gap), 94 + (i // cols) * (side + 250)
        page.paste(t.resize((side, side), Image.LANCZOS), (x, y))
        ok = gates[n] == n_gate
        words, line, yy = label.split(' '), '', y + side + 8
        for wd in words:
            if d.textlength((line + ' ' + wd).strip(), font=font(14, True)) > side:
                d.text((x, yy), line, font=font(14, True), fill=(239, 239, 239)); yy += 19; line = wd
            else:
                line = (line + ' ' + wd).strip()
        d.text((x, yy), line, font=font(14, True), fill=(239, 239, 239))
        d.text((x, yy + 24), f'gates {gates[n]} of {n_gate}' + (' (all)' if ok else ''), font=font(15, True), fill=(51, 140, 237) if ok else (231, 102, 36))
        d.text((x, yy + 44), f'informing {informs[n]} of {n_inform}', font=font(13), fill=(156, 156, 156))
    page.save(out_jpg, quality=93, subsampling=0)
    print(out_jpg)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:])
