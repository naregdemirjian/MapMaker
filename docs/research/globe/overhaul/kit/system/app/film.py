# One film of flights made by frames.mjs (`film: true`), one after the other, 30 pictures a second:
#   python3 -I film.py <out.mp4> <width> <quality: 28 is good, more is smaller> <folder of frames>...
# Each flight begins and ends with a rest; only the pictures its own frames.json counts are taken (a folder can hold older ones).
import json, os, subprocess, sys, tempfile
out, width, crf, rest = sys.argv[1], int(sys.argv[2]), sys.argv[3], float(os.environ.get('REST', 0.7))
lines = []
for d in map(os.path.abspath, sys.argv[4:]):
    n = len(json.load(open(os.path.join(d, 'frames.json')))); fs = [os.path.join(d, f'{i:04d}.jpg') for i in range(0, n, 2)]
    for i, f in enumerate(fs): lines.append((f, rest if i in (0, len(fs) - 1) else 1 / 30))
with tempfile.TemporaryDirectory() as t:
    p = os.path.join(t, 'list.txt')
    with open(p, 'w') as w:
        for f, s in lines: w.write(f"file '{f}'\nduration {s:.5f}\n")
        w.write(f"file '{lines[-1][0]}'\n")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', p, '-vf', f'scale={width}:-2:flags=lanczos,fps=30', '-c:v', 'libx264',
        '-preset', 'veryslow', '-crf', crf, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
print(out, f'{sum(s for _, s in lines):.1f} s, {os.path.getsize(out) / 1e6:.2f} MB')
