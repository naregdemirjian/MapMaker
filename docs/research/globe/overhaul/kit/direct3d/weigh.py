# What each function of a program weighs for Direct3D (D1228): the program is compiled as it is, then once without each function (it gives 0 back), and the
# instructions that are gone are its weight. Instructions, not seconds: under wine the seconds wander by a fifth, the count is the one Windows comes to.
#
#   sh times.sh <scratch folder> <shaders.ts> invented          (writes the text: <scratch folder>/out/scene-invented.hlsl)
#   python3 -I weigh.py <scratch folder> scene-invented [functions, by comma; else the dozen longest, by their text and how often called]      (four at a time: a minute
#   or two; a number holds what the function calls, and what is dropped once its answer is 0: a function that everything hangs on weighs everything)
import concurrent.futures as cf, os, re, subprocess, sys

work, name = os.path.abspath(sys.argv[1]), sys.argv[2]
text = open(f'{work}/out/{name}.hlsl').read()
env = {'HOME': f'{work}/home', 'PATH': '/usr/bin:/bin', 'USER': 'u', 'LANG': 'C.UTF-8', 'WINEPREFIX': f'{work}/prefix', 'WINEDEBUG': '-all', 'WINEDLLOVERRIDES': 'd3dcompiler_47=n;mscoree=;mshtml='}
os.makedirs(f'{work}/weigh', exist_ok=True)


def functions(s):
    """name -> (where its body begins, where it ends, what it gives back, its arguments)"""
    out = {}
    for m in re.finditer(r'^(void|float[234]?|int|bool|uint) (\w+)\(([^\n]*)\)\s*\n\{', s, re.M):
        i, deep = m.end(), 1
        while deep: deep += {'{': 1, '}': -1}.get(s[i], 0); i += 1
        out[m.group(2)] = (m.end(), i - 1, m.group(1), m.group(3))
    return out


def without(s, f):
    a, b, gives, args = functions(s)[f]
    outs = [x.split() for x in args.split(',') if x.strip().startswith('out ')]
    zero = lambda t: '0' if t in ('float', 'int', 'uint') else 'false' if t == 'bool' else f'{t}(' + ', '.join('0' * int(t[-1])) + ')'
    return s[:a] + '\n' + ''.join(f'    {n} = {zero(t)};\n' for _, t, n in outs) + ('' if gives == 'void' else f'    return {zero(gives)};\n') + s[b:]


def count(job):
    label, s = job
    path = f'weigh/{name}-{label}.hlsl'
    open(f'{work}/{path}', 'w').write(s)
    said = subprocess.run(['/usr/lib/wine/wine64', 'fxc.exe', 'Z:' + work.replace('/', '\\') + '\\d3dcompiler_47.dll', path], cwd=work, env=env, capture_output=True, text=True).stdout
    m = re.search(r'ok\s+([\d.]+) s\s+(\d+) instructions', said)
    return label, int(m.group(2)) if m else None


calls = lambda f: len(re.findall(rf'\b{f}\(', text)) - 1
long_ = {f: (b - a) * calls(f) for f, (a, b, _, _) in functions(text).items() if f not in ('main', 'frag_main')}
asked = [f for f in sys.argv[3].split(',') if f in long_] if len(sys.argv) > 3 else sorted(long_, key=long_.get, reverse=True)[:12]
with cf.ThreadPoolExecutor(4) as pool:
    got = dict(pool.map(count, [('whole', text)] + [(f, without(text, f)) for f in asked]))
print(f'{name}: {got["whole"]} instructions')
for f in sorted(asked, key=lambda f: got[f] if got[f] is not None else 1e9):
    print(f'  {f:24s} {"(does not compile without it)" if got[f] is None else got["whole"] - got[f]:>6}   called at {calls(f)} places')
