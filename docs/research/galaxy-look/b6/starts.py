# Every starting galaxy photographed at its real twin's angle, and small from above, aslant and from the side (step 6e; the angles, photographs and credits: starts.json).
# (D3026: its small ones are photographed straight at that size, where the sky's stars are giants; the software makes a large one small: stages/small.js.)
#   node live.mjs <folder> 4701 &     then     python3 starts.py 4701 <name of the try> [tiny|draft|whole] [ids by commas]
# Finished ones (whole) take some 3 minutes each alone, 4 to 6 with four benches side by side (each its own port and ids).
import json, os, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__)); port, name = sys.argv[1:3]; fine = sys.argv[3] if len(sys.argv) > 3 else 'draft'
starts = json.load(open(os.path.join(here, 'starts.json'))); ids = sys.argv[4].split(',') if len(sys.argv) > 4 else list(starts)


def ask(*a):
    r = subprocess.run(['node', os.path.join(here, 'live.mjs'), 'ask', port, *a], capture_output=True, text=True)
    if r.returncode:
        print('FAILED', a, r.stdout[-1500:], r.stderr[-500:], flush=True)
    return r.stdout


for i in ids:
    t, one = time.time(), json.dumps({i: {'start': i}})
    out = ask('side', fine, '1278x746', name, one, *starts[i]['views']) + ask('side', fine, '639x373', name + '-small', one, '89.9,-60,0', '28,-60,0', '3,-60,0')
    ask('forget')
    print(f'{i}: {time.time() - t:.0f} s', *[x for x in out.split('\n') if 'photographed' in x], sep='\n  ', flush=True)
