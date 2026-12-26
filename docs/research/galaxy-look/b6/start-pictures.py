# The starting galaxies' pictures that come with the software (D3026; src/space/galaxy6-starts.ts hands them out): each start
# finished, at its real twin's angle (starts.json: `picture`, else the first of `views`), photographed ten times as large and
# made small as the app makes its small pictures. Make them again whenever a start's numbers or the look's laws change: the test
# test/galaxy6-starts.test.ts says which. (A change of the programs on the graphics card alone it cannot see: then all of them.)
#   node live.mjs <folder> 4701 &     then     python3 start-pictures.py <folder> 4701 [ids by commas] [draft]
# Some two to three minutes each on a computer without a graphics card. `draft`: quick ones, left in the folder, to choose an angle by.
import json, os, subprocess, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.normpath(os.path.join(here, '../../../..')); out = os.path.join(root, 'data/galaxies/starts')
folder, port = sys.argv[1:3]; draft = sys.argv[-1] == 'draft'; starts = json.load(open(os.path.join(here, 'starts.json')))
ids = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] != 'draft' else list(starts)
ask = "import('./src/space/galaxy6-starts.ts').then(async (m) => { const { startById } = await import('./src/space/galaxy-starts.ts'); console.log(JSON.stringify({ size: m.START_PICTURE, made: Object.fromEntries(process.argv.slice(1).map((id) => [id, m.startMadeFrom(startById(id))])) })); })"
told = json.loads(subprocess.run(['node', '--disable-warning=ExperimentalWarning', '-e', ask, *ids], capture_output=True, text=True, check=True, cwd=root).stdout)
w, h = told['size']['width'], told['size']['height']; k = 3 if draft else 10; listed = os.path.join(out, 'made-from.json')
for i in ids:
    view = starts[i].get('picture', starts[i]['views'][0])
    r = subprocess.run(['node', os.path.join(here, 'live.mjs'), 'ask', port, 'side', 'draft' if draft else 'whole', f'{w * k}x{h * k}', 'start', json.dumps({i: {'start': i}}), view], capture_output=True, text=True)
    print(i, view, 'FAILED' if r.returncode else '', *[x for x in r.stdout.split('\n') if 'photographed' in x or r.returncode], flush=True)
    if r.returncode:
        continue
    subprocess.run(['node', os.path.join(here, 'live.mjs'), 'ask', port, 'forget'], capture_output=True)
    small = Image.open(os.path.join(folder, f'start-{i}-{view}.png')).convert('RGB').reduce(k)
    if draft:
        small.save(os.path.join(folder, f'start-small-{i}.png')); continue
    os.makedirs(out, exist_ok=True); small.save(os.path.join(out, f'{i}.jpg'), quality=90, subsampling=0, optimize=True)
    made = json.load(open(listed)) if os.path.exists(listed) else {}
    made[i] = told['made'][i]; json.dump(dict(sorted(made.items())), open(listed, 'w'), indent=1); open(listed, 'a').write('\n')
